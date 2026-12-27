#!/usr/bin/env python3
"""Rebuild the JunoCam Ganymede spin experiment from NASA PDS + NAIF.

Python 3.14 / NumPy 2.5.5 / SpiceyPy 8.4.0. No image-processing library.
Usage:
  python junocam_spin.py --cache juno-cache --out table --write
  python junocam_spin.py --cache juno-cache --out table --offline --check

Data: NASA/JPL-Caltech/SwRI/MSSS, Michael Caplinger, Juno JunoCam EDR
and RDR V1.0, NASA PDS, 2014. Juno SPICE archive (doi:10.17189/1520117).
See docs/JUNOCAM_V26.md for detector layout, processing and limitations.
"""
import argparse
import hashlib
import json
from pathlib import Path
import re
import struct
import urllib.request

import numpy as np
import spiceypy as sp

# Immutable provenance for one sample. Only the derived arrays are deployed.
PDS = "https://planetarydata.jpl.nasa.gov/img/data/juno/JNOJNC_0018/DATA/"
NAIF = "https://naif.jpl.nasa.gov/pub/naif/"
FILES = {
    "JNCE_2021158_34C00003_V01.LBL": (
        PDS + "EDR/JUPITER/ORBIT_34/JNCE_2021158_34C00003_V01.LBL", 2493,
        "0aa2a5648b80bd218f4efda9c29db3bf08260e702b7a53770c3bf5588022fdcf",
    ),
    "JNCE_2021158_34C00003_V01.IMG": (
        PDS + "EDR/JUPITER/ORBIT_34/JNCE_2021158_34C00003_V01.IMG", 17719296,
        "128e898ee6a97eaf2a608ce8841f3a7940967300b62618283fda4af2e57fac3a",
    ),
    "JNCR_2021158_34C00003_V01.LBL": (
        PDS + "RDR/JUPITER/ORBIT_34/JNCR_2021158_34C00003_V01.LBL", 2503,
        "f06c5ef0a0c91b8b4d502903dc89c2a0b4b0a3d094444cdadb690ecf77e20667",
    ),
    "JNCR_2021158_34C00003_V01.IMG": (
        PDS + "RDR/JUPITER/ORBIT_34/JNCR_2021158_34C00003_V01.IMG", 35438592,
        "b51d3f2f93401206d91cbde2d4eaebee8be999990bc22b853e23e3020e0c2a62",
    ),
    "juno_v12.tf": (
        NAIF + "JUNO/kernels/fk/juno_v12.tf", 153074,
        "12a30da08609c1cd1b631b93910b4b6f4114380a761aafabbef077368860ef02",
    ),
    "juno_junocam_v03.ti": (
        NAIF + "JUNO/kernels/ik/juno_junocam_v03.ti", 17535,
        "5dbbcefdf640829ebbb5430f6f9bc0b36481857b473459dc735954279708c7ab",
    ),
    "spk_rec_210513_210630_210707.bsp": (
        NAIF + "JUNO/kernels/spk/spk_rec_210513_210630_210707.bsp", 5071872,
        "1f7adf63f0ebd1d341b58dfa118a8639380918e0ceb8c6031508e039ff2a6643",
    ),
    "JNO_SCLKSCET.00214.tsc": (
        NAIF + "JUNO/kernels/sclk/JNO_SCLKSCET.00214.tsc", 43715,
        "3ca9f3476da1800eb73107ce244095a2a3426c7e716108be5ed069c24c0636d6",
    ),
    "juno_sc_rec_210607_210608_v01.bc": (
        NAIF + "JUNO/kernels/ck/juno_sc_rec_210607_210608_v01.bc", 8120320,
        "9839a85c805dd7f4763800b76afb3720b9e12ff53d475150ec8319e414116e4f",
    ),
    "pck00011.tpc": (
        NAIF + "generic_kernels/pck/pck00011.tpc", 131226,
        "3dff7b1dbeceaa01f25467767d3fa25816051c85d162d1edf04acb310ee28bb1",
    ),
    "naif0012.tls": (
        NAIF + "generic_kernels/lsk/naif0012.tls", 5257,
        "678e32bdb5a744117a467cd9601cd6b373f0e9bc9bbde1371d5eee39600a039b",
    ),
}
CAMERA = "JUNO_JUNOCAM"
BODY = "GANYMEDE"
FIXED = "IAU_GANYMEDE"
N, H, W = 28, 128, 1648
STRIDE = 4
CAM_IDS = (-61501, -61502, -61503)
# Coarse framelets are independently sampled, not averages and never JPEG.
X0, Y0 = 25, 3
# Packed edge row: frame, band, row, seed column (little-endian), 65 full-rate codes.
PREFIX = struct.Struct("<BBBH")


def require(condition, message):
    if not condition:
        raise ValueError(message)


def digest(data):
    return hashlib.sha256(data).hexdigest()


def sources(cache, offline):
    cache.mkdir(parents=True, exist_ok=True)
    for name, (url, length, checksum) in FILES.items():
        path = cache / name
        if not path.exists() and not offline:
            print("Downloading", name, length)
            with urllib.request.urlopen(url, timeout=90) as response:
                b = response.read(length+1)
            require(len(b) == length and digest(b) == checksum, "archive changed: " + name)
            path.write_bytes(b)
        require(path.stat().st_size == length and digest(path.read_bytes()) == checksum,
                "unexpected local input: " + name)
        if not name.endswith((".IMG", ".LBL")):
            sp.furnsh(str(path))


def read_product(cache, level):
    stem = "JNC" + level + "_2021158_34C00003_V01"
    label = (cache / (stem + ".LBL")).read_text(encoding="ascii")
    data = (cache / (stem + ".IMG")).read_bytes()
    fields = {key: value.strip().strip('"') for key, value in
              re.findall(r"^\s*([\^:\w]+)\s*=\s*([^\r\n]+)", label, flags=re.M)}
    depth = 1 if level == "E" else 2
    # MD5 is only the PDS3 label's file checksum. Pinned SHA-256 is checked first.
    require(hashlib.md5(data, usedforsecurity=False).hexdigest() == fields["MD5_CHECKSUM"], stem)
    expected = {
        "PRODUCT_ID": stem, "TARGET_NAME": BODY, "^IMAGE": stem + ".IMG",
        "RECORD_BYTES": str(W*depth), "FILE_RECORDS": str(N*3*H),
        "LINES": str(N*3*H), "LINE_SAMPLES": str(W),
        "SAMPLE_TYPE": "UNSIGNED_INTEGER", "SAMPLE_BITS": str(depth*8),
        "FILTER_NAME": "('BLUE', 'GREEN', 'RED')", "SAMPLING_FACTOR": "1",
        "JNO:TDI_STAGES_COUNT": "1", "SAMPLE_BIT_MODE_ID": "SQROOT",
        "COMPRESSION_TYPE": "HUFFMAN", "EXPOSURE_DURATION": "3.200000 <ms>",
        "INTERFRAME_DELAY": "0.371 <s>", "LINE_PREFIX_BYTES": "0", "LINE_SUFFIX_BYTES": "0",
    }
    for key, value in expected.items():
        require(fields[key] == value, f"{key}: {fields[key]} != {value}")
    # PDS3 UNSIGNED_INTEGER is most-significant byte first.
    array = np.frombuffer(data, dtype=np.uint8 if depth == 1 else ">u2")
    return fields, array.reshape(N, 3, H, W)


def expand(code):
    """Piecewise representation of SIS appendix C (not a literal square)."""
    return (code + max(0, code-23) + 2*max(0, code-43) + 4*max(0, code-89)
            + 8*max(0, code-184) + 16*max(0, code-209))


def calibrate(edr, rdr):
    # Infer only a bound from even indices; test disjoint odd indices.
    channels = []
    for band in range(3):
        counts = {}
        for parity in range(2):
            a = edr[parity::2, band].astype(np.int32)
            b = rdr[parity::2, band]
            pairs, weights = np.unique(a*65536 + b, return_counts=True)
            for pair, n in zip(pairs, weights):
                code, value = divmod(int(pair), 65536)
                row = counts.setdefault(code, [code, value, 0, 0])
                require(row[1] == value, "one EDR code mapped to multiple RDR values")
                row[2+parity] = int(n)
        rows = [counts[c] for c in sorted(counts)]
        train = [(expand(c), r) for c, r, n, _ in rows if n and c]
        low = max(r/u for u, r in train)
        high = min((r+1)/u for u, r in train)
        require(low < high, "uniform truncation model rejected")
        scale = (low+high)*.5
        mismatch = sum(b for c, r, _, b in rows if int(scale*expand(c)) != r)
        require(mismatch == 0, "check holdout counts")
        channels.append({"pairs": rows, "lo": low, "hi": high, "testMiss": mismatch})
    return channels


def get_instrument():
    def value(key, n):
        return float(sp.gdpool(f"INS{n}_{key}", 0, 1)[0])

    def common(key):
        values = [value(key, n) for n in CAM_IDS]
        require(len(set(values)) == 1, "channel-dependent " + key)
        return values[0]

    return {
        "focalMm": common("FOCAL_LENGTH"), "pixelMm": common("PIXEL_SIZE"),
        "k1": common("DISTORTION_K1"), "k2": common("DISTORTION_K2"),
        "cx": common("DISTORTION_X"), "cy": [value("DISTORTION_Y", n) for n in CAM_IDS],
        "bias": common("START_TIME_BIAS"), "intervalBias": common("INTERFRAME_DELTA"),
    }


def rounded(a, digits):
    return [round(float(x), digits) for x in np.ravel(a)]


def pose(t0, dt):
    t = t0+dt
    centre, lt = sp.spkpos(BODY, t, CAMERA, "CN+S", "JUNO")
    # Camera at reception; body rotation frozen at centre emission for this readout.
    rotation = sp.pxfrm2(CAMERA, FIXED, t, t-lt)
    sun = sp.spkpos("SUN", t-lt, FIXED, "CN+S", BODY)[0]
    spin = sp.xf2rav(sp.sxform("J2000", "JUNO_SPACECRAFT", t))[1]
    require(abs(np.linalg.det(rotation)-1) < 1e-12, "improper camera rotation")
    return {"utc": sp.et2utc(t, "ISOC", 5), "dt": round(dt, 5),
            "centre": rounded(centre, 8), "light": round(lt, 12),
            "toBody": rounded(rotation, 13), "sun": rounded(sun/np.linalg.norm(sun), 11),
            "rpm": round(float(np.linalg.norm(spin))*30/np.pi, 9)}


def epoch_info(fields, instrument):
    start, stop = (sp.str2et(fields[k]) for k in ("START_TIME", "STOP_TIME"))
    interval = float(fields["INTERFRAME_DELAY"].split()[0])
    require(abs(stop-start - N*interval) < 1e-5, "PDS time bounds changed")
    clock = sp.sce2s(-61, start)
    require(clock == "5/0676357527.034" and fields["SPACECRAFT_CLOCK_START_COUNT"] == "676357527:34",
            "unexpected spacecraft clock")
    radii = sp.bodvrd(BODY, "RADII", 3)[1]
    require(np.all(radii == radii[0]), "non-spherical radii in PCK")
    radius = float(radii[0])
    # The PDS3 label's spacecraft altitude refers to mid-acquisition, not t0.
    mid = sp.spkpos("JUNO", (start+stop)/2, FIXED, "NONE", BODY)[0]
    offset = instrument["bias"]
    step = interval + instrument["intervalBias"]
    modes = {"label": (0., interval), "bias": (offset, interval), "ik": (offset, step),
             "early": (offset-.020, step), "late": (offset+.020, step)}
    poses = {key: [pose(start, a+i*b) for i in range(N)] for key, (a,b) in modes.items()}
    return {"start": fields["START_TIME"], "stop": fields["STOP_TIME"], "clock": clock,
            "tickDiffMs": round((sp.scs2e(-61, clock)-start)*1000, 6),
            "interval": interval, "exposureMs": float(fields["EXPOSURE_DURATION"].split()[0]),
            "radius": radius, "altitude": float(fields["SPACECRAFT_ALTITUDE"].split()[0]),
            "midAltitude": round(float(np.linalg.norm(mid))-radius, 6), "poses": poses}


def pack(edr):
    binary = bytearray(edr[:, :, Y0::STRIDE, X0:1631:STRIDE].tobytes())
    require(len(binary) == N*3*32*402, "unexpected subsample size")
    count = 0
    # Data-only selection: no ephemeris or predicted limb enters the search.
    for i in range(N):
        for b in range(3):
            for y in range(3, 128, 8):
                a = edr[i, b, y]
                candidates = np.flatnonzero((a[55:1598] >= 30) & (a[56:1599] >= 30)
                                            & (a[57:1600] >= 30))
                if candidates.size == 0:
                    continue
                x = int(candidates[0])+55
                strip = a[x-32:x+33]
                if strip[:15].mean() > 16 or np.median(strip[-15:]) < 40:
                    continue
                binary.extend(PREFIX.pack(i, b, y, x))
                binary.extend(strip.tobytes())
                count += 1
    return binary, count


def references(packed, count, camera, times):
    """NumPy cross-check of the web calculation for all 733 independent rows."""
    observations = []
    for offset in range(N*3*32*402, len(packed), 70):
        i, b, y, x = PREFIX.unpack_from(packed, offset)
        strip = np.frombuffer(packed, np.uint8, count=65, offset=offset+5).astype(float)
        threshold = (strip[:15].mean()+np.median(strip[-15:]))*.5
        j = np.flatnonzero((strip[:-1] <= threshold) & (strip[1:] > threshold))[0]
        edge = x-32+j+(threshold-strip[j])/(strip[j+1]-strip[j])
        observations.append([i, edge-camera["cx"], y-camera["cy"][b]])
    require(len(observations) == count, "row packing mismatch")
    index, u, v = np.array(observations).T
    dx, dy = u, v
    for _ in range(5):
        r2 = dx*dx+dy*dy
        scale = 1+camera["k1"]*r2+camera["k2"]*r2*r2
        dx, dy = u/scale, v/scale
    f = camera["focalMm"]/camera["pixelMm"]
    ray = np.stack([dx, dy, np.full(count, f)], -1)
    values = {}
    for key, mode in times["poses"].items():
        p = np.array([m["centre"] for m in mode])[index.astype(int)]
        sep = np.arctan2(np.linalg.norm(np.cross(ray, p), axis=1), np.sum(ray*p, axis=1))
        errors = (sep-np.arcsin(times["radius"]/np.linalg.norm(p, axis=1)))*f
        values[key] = round(float(np.sqrt(np.mean(errors**2))), 7)
    return values


def surface_checks(packed, camera, times):
    """Independent CSPICE retarded-surface points for the default edge rows.

    Missing intersections intentionally remain null; they are not discarded
    from the angular residual statistic. Extra controls probe the disk interior.
    """
    start = sp.str2et(times["start"])
    f = camera["focalMm"]/camera["pixelMm"]

    def intercept(i, b, x, y):
        u, v = x-camera["cx"], y-camera["cy"][b]
        dx, dy = u, v
        for _ in range(5):
            r2 = dx*dx+dy*dy
            k = 1+camera["k1"]*r2+camera["k2"]*r2*r2
            dx, dy = u/k, v/k
        t = start+times["poses"]["ik"][i]["dt"]
        with sp.no_found_check():
            q, _, _, found = sp.sincpt("ELLIPSOID", BODY, t, FIXED, "CN+S", "JUNO",
                                       CAMERA, np.array([dx, dy, f]))
        return rounded(q, 6) if found else None

    inputs = [(9, 0, 1033, 95), (8, 1, 1033, 55), (7, 2, 1029, 15),
              (8, 1, 732, 67), (8, 1, 710, 67)]
    controls = [{"i": i, "b": b, "x": x, "y": y, "q": intercept(i, b, x, y)}
                for i, b, x, y in inputs]
    points = []
    for offset in range(N*3*32*402, len(packed), 70):
        i, b, y, x = PREFIX.unpack_from(packed, offset)
        strip = np.frombuffer(packed, np.uint8, count=65, offset=offset+5).astype(float)
        threshold = (strip[:15].mean()+np.median(strip[-15:]))*.5
        j = np.flatnonzero((strip[:-1] <= threshold) & (strip[1:] > threshold))[0]
        edge = x-32+j+(threshold-strip[j])/(strip[j+1]-strip[j])
        points.append(intercept(i, b, edge, y))
    return {"controls": controls, "points": points}


def generate(cache):
    e, edr = read_product(cache, "E")
    r, rdr = read_product(cache, "R")
    for key in ("START_TIME", "STOP_TIME", "SPACECRAFT_CLOCK_START_COUNT", "FILTER_NAME"):
        require(e[key] == r[key], "unmatched pair: " + key)
    camera = get_instrument()
    times = epoch_info(e, camera)
    channels = calibrate(edr, rdr)
    data, count = pack(edr)
    index = {
        "version": 1, "product": e["PRODUCT_ID"], "reduced": r["PRODUCT_ID"],
        "created": e["PRODUCT_CREATION_TIME"], "credits": "NASA/JPL-Caltech/SwRI/MSSS",
        "inputs": [{"name": name, "url": url, "bytes": n, "sha256": h}
                   for name, (url, n, h) in FILES.items()],
        "camera": camera, "times": times, "channels": channels,
        "profiles": count, "bytes": len(data), "sha256": digest(data),
        "expected": references(data, count, camera, times),
        "sincpt": surface_checks(data, camera, times),
    }
    print(count, "edge profiles", index["expected"])
    print("Holdout samples", edr.size//2, "mismatches", sum(x["testMiss"] for x in channels))
    header = json.dumps(index, separators=(",", ":"), allow_nan=False)+"\n"
    return {"index.json": header.encode("utf-8"), "scan.bin": data}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cache", required=True, type=Path)
    parser.add_argument("--out", required=True, type=Path)
    parser.add_argument("--offline", action="store_true")
    action = parser.add_mutually_exclusive_group(required=True)
    action.add_argument("--write", action="store_true")
    action.add_argument("--check", action="store_true")
    args = parser.parse_args()
    try:
        sources(args.cache, args.offline)
        items = generate(args.cache)
    finally:
        sp.kclear()
    if args.write:
        args.out.mkdir(parents=True, exist_ok=True)
    for name, data in items.items():
        path = args.out/name
        if args.check:
            require(path.read_bytes() == data, "derived file differs: " + name)
        else:
            path.write_bytes(data)
        print(name, len(data), digest(data))


if __name__ == "__main__":
    main()
