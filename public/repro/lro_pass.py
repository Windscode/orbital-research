"""Reproduce the LRO pass with the PDS flight kernels and the SVS LOLA grid.

Python 3.11+ with numpy, pillow, spiceypy. Run in a clean directory.
    python -m pip install numpy pillow spiceypy
    python lro_pass.py --cache kernels --output .
The five ephemeris/frame/time files, constants and elevation grid (~60 MB)
are fetched once. No SPICE installation, web service key or local UE data needed.
"""

import argparse
from hashlib import sha256
import json
from pathlib import Path
from urllib.request import urlopen

import numpy as np
from PIL import Image
import spiceypy as sp

PDS = "https://naif.jpl.nasa.gov/pub/naif/pds/data/lro-l-spice-6-v1.0/lrosp_1000/data/"
SVS = "https://assets.science.nasa.gov/content/dam/science/cds/svs/a000000/a004700/a004720/"
FILES = {
    PDS + "lsk/naif0012.tls": "89ca987f0a09a20515dca2d23043e39208f583337d69691149556ba01806a1a0",
    PDS + "pck/pck00010.tpc": "cfe705897e4230c5aeb157e0eb81bddab2a039b8f9106aa3ff02219bf95ca38b",
    PDS + "pck/moon_pa_de421_1900_2050.bpc": "35157dd052a40449498d046cb246aaaa9f2205d3e8c2c4eb970add85f94dad9e",
    PDS + "fk/moon_080317.tf": "93d7de9f32b7775bae705c9820b645b1d4dc35f82a452b3f008bf997b4fd2df9",
    PDS + "spk/de421.bsp": "7b69803b2001ad4790f819f988e1df877e81ad3373b1f2d1def98b58891424fe",
    PDS + "spk/lrorg_2026166_2026258_v01.bsp": "b110b7e25f0cbfec291662c9f9c0ed4c07272012093c5882c67a1712ad465c03",
    SVS + "ldem_16_uint.tif": "45a2b32d56e81ed30db07fead8abc842b249b6511219d9ca2c53f81bc2dc5d62",
}
FRAME = "MOON_ME_DE421"
START = "2026-09-02T00:30:00"
SPAN, STEP = 7200, 30


def download(cache, url, digest):
    file = cache / url.split("/")[-1]
    if not file.exists():
        with urlopen(url, timeout=180) as response:
            data = response.read()
        if sha256(data).hexdigest() != digest:
            raise ValueError("Unexpected payload: " + url)
        file.write_bytes(data)
    if sha256(file.read_bytes()).hexdigest() != digest:
        raise ValueError("Unexpected local file: " + str(file))
    return file


def heights(grid, states):
    """Bilinear sample of a pixel-centred 16 px/deg equirectangular grid."""
    x, y, z = states[:, :3].T
    u = (np.degrees(np.arctan2(y, x)) + 180) * 16 - 0.5
    v = (90 - np.degrees(np.arctan2(z, np.hypot(x, y)))) * 16 - 0.5
    i, j = np.floor(u).astype(int), np.floor(v).astype(int)
    a, b = u - i, v - j
    assert min(j) >= 0 and max(j) < grid.shape[0] - 1
    def row(k):
        return (1 - a) * grid[k, i % 5760] + a * grid[k, (i + 1) % 5760]
    # Unsigned TIFF: half metres above a sphere of radius 1,727,400 m.
    return np.rint(((1 - b) * row(j) + b * row(j + 1)) * 0.5 - 10000).astype(int)


def occultation(et, target, mode):
    """Independent CSPICE Geometry Finder search for a spherical Moon."""
    span, events = sp.cell_double(2), sp.cell_double(24)
    sp.wninsd(et, et + SPAN, span)
    shape, axes = ("POINT", " ") if mode == "CENTER" else ("ELLIPSOID", "IAU_" + target)
    sp.gfoclt("ANY" if mode == "CENTER" else mode, "MOON", "ELLIPSOID", FRAME,
              target, shape, axes, "NONE", "-85", 10.0, span, events)
    assert sp.wncard(events) == 1
    return [round(x - et, 5) for x in sp.wnfetd(events, 0)]


def interpolation_check(rows, states, et):
    """Compare the rounded web table with direct SPICE states at each integer ET offset.

    The 241 knots are included to check rounding at endpoints. The remaining
    6,960 times are independent of the interpolating data, but share the same
    trajectory kernel. Neither peak bounds continuous time or orbit accuracy.
    """
    table = np.asarray(rows, dtype=float)
    t = np.arange(SPAN + 1)
    k = np.minimum(t // STEP, len(table) - 2)
    u = ((t - k * STEP) / STEP)[:, None]
    # Expand the cubic as a polynomial in u. The browser uses Hermite basis
    # functions. Differentiate this same position polynomial for velocity.
    a, b = table[k, :6], table[k + 1, :6]
    delta = b[:, :3] - a[:, :3]
    c1 = STEP * a[:, 3:]
    c2 = 3 * delta - STEP * (2 * a[:, 3:] + b[:, 3:])
    c3 = STEP * (a[:, 3:] + b[:, 3:]) - 2 * delta
    pos = a[:, :3] + u * (c1 + u * (c2 + u * c3))
    vel = (c1 + u * (2 * c2 + u * 3 * c3)) / STEP

    def summarize(residual):
        magnitude = np.linalg.norm(residual, axis=1) * 1e6  # km to mm, or km/s to mm/s
        if not np.all(np.isfinite(magnitude)):
            raise ValueError("Non-finite state residual")
        peak = int(np.argmax(magnitude))
        return {
            "peak": round(float(magnitude[peak]), 9),
            "rms": round(float(np.sqrt(np.mean(magnitude ** 2))), 9),
            "midpointPeak": round(float(np.max(magnitude[STEP//2::STEP])), 9),
            "peakSecond": peak,
            "peakUtc": sp.et2utc(et + peak, "ISOC", 6) + "Z",
            "spiceState": states[peak].tolist(),
        }

    return {
        "epochUtc": START + "Z", "epochEt": float(et),
        "timeScale": "ET (TDB seconds past J2000)", "firstSecond": 0, "lastSecond": SPAN,
        "stepSeconds": 1, "count": len(t), "knots": len(table),
        "reference": "spkezr(-85, ET, MOON_ME_DE421, NONE, MOON), km and km/s",
        "positionMm": summarize(pos - states[:, :3]),
        "velocityMmPerS": summarize(vel - states[:, 3:]),
    }


def generate(cache, output):
    paths = [download(cache, u, h) for u, h in FILES.items()]
    for file in paths[:-1]:
        sp.furnsh(str(file))
    et = sp.str2et(START)
    grid = np.asarray(Image.open(paths[-1]))
    assert grid.shape == (2880, 5760) and grid.dtype == np.uint16
    epochs = et + np.arange(SPAN + 1, dtype=float)
    states = np.array(sp.spkezr("-85", epochs, FRAME, "NONE", "MOON")[0])
    samples = epochs[::STEP]
    targets = [sp.spkpos(body, samples, FRAME, "NONE", "MOON")[0] for body in ("EARTH", "SUN")]
    radii = {k.lower(): sp.bodvrd(k, "RADII", 3)[1].tolist() for k in ("MOON", "EARTH", "SUN")}
    # MOON_ME velocities are the derivatives of lunar body-fixed positions.
    table = np.column_stack((states[::STEP], *targets))
    rows = [[round(float(x), p) for x, p in zip(row, [7]*3 + [10]*3 + [5]*3 + [2]*3)] for row in table]
    trajectory = {
        "utc": START + "Z", "step": STEP, "span": SPAN, "frame": FRAME, "observer": "MOON",
        "correction": "NONE", "radii": radii,
        "columns": "LRO x y z (km), vx vy vz (km/s), Earth x y z (km), Sun x y z (km)",
        "samples": rows,
    }
    reference = {
        "utc": START + "Z", "source": FILES, "frame": FRAME, "abcorr": "NONE",
        "reference": {
            target.lower(): {mode.lower(): occultation(et, target, mode) for mode in ("ANY", "CENTER", "FULL")}
            for target in ("SUN", "EARTH")
        },
        "controlStep": 15, "control": np.round(states[15::STEP], 9).tolist(),
        "terrain": {"product": "SVS 4720 / LOLA 16 px/deg", "step": 1,
                    "unit": "m above 1737.4 km", "values": heights(grid, states).tolist()},
        "interpolation": interpolation_check(rows, states, et),
    }
    for name, data in (("orbit", trajectory), ("control", reference)):
        (output / (name + ".json")).write_text(json.dumps(data, separators=(",", ":")) + "\n", encoding="utf8")
    print("SPICE events (s after start)", reference["reference"])
    print("Integer-second interpolation check", reference["interpolation"])
    print("Altitude range (km)", np.ptp(np.linalg.norm(states[:, :3], axis=1)))
    sp.kclear()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cache", type=Path, default=Path("kernels"))
    parser.add_argument("--output", type=Path, default=Path("."))
    args = parser.parse_args()
    args.cache.mkdir(exist_ok=True, parents=True)
    args.output.mkdir(exist_ok=True, parents=True)
    generate(args.cache, args.output)
