"""Recalculate the 7,129 Cassini Rev 007 egress samples at DSS-43.

python -m pip install spiceypy==8.4.0 numpy==2.5.5
python cassini_rss_geometry.py --profiles . --cache kernels --download --out result
python cassini_rss_geometry.py --profiles . --cache kernels --check result

Place the two unmodified 10 km X/S PDS .TAB files in --profiles.
--download applies only to the ten NAIF kernels, never to the profiles.
Paths default to the site's layout. No kernels or event times are inferred.
See docs/CASSINI_RSS_V26.md for physics, units and interpretation.
"""
import argparse
from hashlib import sha256
import json
import math
from pathlib import Path
from struct import Struct
from urllib.request import urlopen

import numpy as np
import spiceypy as sp

ROOT = "https://naif.jpl.nasa.gov/pub/naif/"
KERNELS = {
    "generic_kernels/lsk/naif0012.tls": (5257, "678e32bdb5a744117a467cd9601cd6b373f0e9bc9bbde1371d5eee39600a039b"),
    "generic_kernels/pck/pck00011.tpc": (131226, "3dff7b1dbeceaa01f25467767d3fa25816051c85d162d1edf04acb310ee28bb1"),
    "generic_kernels/pck/earth_620120_260806.bpc": (12274688, "652b02c0b3a5a283d393497f7f96e1fe4aa47ee6dcc035a089eb9e6b5df86643"),
    "generic_kernels/spk/stations/earthstns_itrf93_260814.bsp": (26624, "007eb0aad5dd022c6d61bdbfb2395680bd1eb31c49a8637d0b0a1cfbea737c6b"),
    "CASSINI/kernels/fk/cas_v43.tf": (196583, "09b1f6f27a74d3cc64b28ef91fcea02bed78fe63c93035b8434a6b67e5224b5a"),
    "CASSINI/kernels/ik/cas_iss_v10.ti": (31060, "518c50a1c837f525e10ee71a97c9971ba419850ac05fcaa2df99cf3cddda5c68"),
    "CASSINI/kernels/ik/cas_rss_v03.ti": (30870, "d6103b463c13a38a9475b41a0ec4dc29b3b634b8733fec345dc399e0e2299a8d"),
    "CASSINI/kernels/sclk/cas00172.tsc": (18954, "9aebd8d2783d06c12c33d2c5794a04a7bcde26c95efd4fee974acd9b356442f8"),
    "CASSINI/kernels/ck/05122_05127ra.bc": (6906880, "5a010c8ad30ea142b32ce4fa513662c9869faea9286b3242e48c81f07c5f599c"),
    "CASSINI/kernels/spk/050606R_SCPSE_05114_05132.bsp": (3283968, "694efb4f9ef48f26bfddad21bf568efdc071652d04922e23c2ab489761ed99e3"),
}
PDS = "https://pds-rings.seti.org/holdings/volumes/CORSS_8xxx/CORSS_8001/data/Rev007/Rev007E/"
TABLES = {
    "RSS_2005_123_X43_E_TAU_10KM.TAB": (5199840, "0a1a39498833bb4fa9583a4db178c99c757948acb91ea6dda834919c9dd4c9a4"),
    "RSS_2005_123_S43_E_TAU_10KM.TAB": (5133420, "08c09b72fd333d2b14afc24a0434f8abc4a570045deea4fb1cf7448f9e7a212d"),
}
SC, STATION, FRAME = "-82", "DSS-43", "CASSINI_SC_COORD"
DATE = "2005-05-03"
C = sp.clight()
RADII = range(73700, 144981, 10)
ROW = Struct("<QIIiiiIIiiiih")
FIELDS = [
    "scetUtcUs", "retMinusScetUs", "ertMinusScetMinus4600sUs",
    "aimX1e9", "aimY1e9", "radiusDeltaMm",
    "xcnLtMinus4600sUs", "ringFlightNs", "elevationMicroDeg", "azimuthMicroDeg",
    "pdsPoleCorrectionMm", "pdsTimingCorrectionMm", "fit7MinusPoleCorrectedMm",
]
INSTRUMENTS = dict(X=-82186, S=-82182, Ka=-82180, X_compat=-82183, NAC=-82360, WAC=-82361)
# The X43 and S43 product labels specify French et al. (2017), fit 7,
# including its own epoch. Only apply this substitution in the second solve.
FIT_7 = dict(BODY6_CONSTANTS_JED_EPOCH=[2454467.00075440],
             BODY699_POLE_RA=[40.579425, -0.03062, 0.],
             BODY699_POLE_DEC=[83.537202, -0.00461, 0.])


def verify(data, expected, name):
    if len(data) != expected[0] or sha256(data).hexdigest() != expected[1]:
        raise ValueError(f"Unexpected bytes or digest: {name}")


def acquire(cache, download):
    for key, proof in KERNELS.items():
        path = cache / Path(key).name
        if not path.exists() and download:
            with urlopen(ROOT + key, timeout=120) as r:
                data = r.read(proof[0] + 1)
            verify(data, proof, key)
            cache.mkdir(parents=True, exist_ok=True)
            with path.open("xb") as out:
                out.write(data)
        else:
            verify(path.read_bytes(), proof, key)
        sp.furnsh(str(path))


def read_profiles(base):
    selections = []
    for key, proof in TABLES.items():
        path = base / key
        verify(path.read_bytes(), proof, key)
        q = np.loadtxt(path, delimiter=",", usecols=(0, 9, 10, 11, 1, 2))
        q = q[(q[:, 0] >= RADII[0]) & (q[:, 0] <= RADII[-1]) & (q[:, 0] % 10 == 0)]
        np.testing.assert_array_equal(q[:, 0], list(RADII))
        selections.append(np.rint(q[:, 1:] * 1e6).astype(np.int64))
    np.testing.assert_array_equal(*selections)
    samples = selections[0]
    if np.any(np.diff(samples[:, :3], axis=0) <= 0) or np.any(np.diff(samples[:, :3], axis=1) >= 0):
        raise ValueError("Unexpected PDS event ordering")
    return samples.tolist()


def epoch(us):
    # UTC is not TDB. Parse all three epochs separately to account for drift.
    hh, rest = divmod(us, 3600000000)
    mm, rest = divmod(rest, 60000000)
    ss, us = divmod(rest, 1000000)
    return sp.str2et(f"{DATE}T{hh:02}:{mm:02}:{ss:02}.{us:06}")


def boresights(et):
    axes = {}
    for name, code in INSTRUMENTS.items():
        shape, frame, bore, _, bounds = sp.getfov(code, 10)
        v = sp.vhat(sp.pxform(frame, FRAME, et) @ bore)
        obj = dict(instrument=code, frame=frame, frameId=sp.namfrm(frame),
                   axis=[round(float(z), 14) or 0 for z in v])
        if shape == "CIRCLE":
            obj["halfAngleDeg"] = round(math.degrees(sp.vsep(bore, bounds[0])), 10)
        axes[name] = obj
    for key in ("axis", "halfAngleDeg"):
        if axes["X_compat"][key] != axes["Ka"][key] or axes["X"][key] == axes["Ka"][key]:
            raise ValueError("Recheck Cassini RSS FK/IK compatibility frames")
    return axes


def fit_pole(t):
    # Linear right ascension and declination, degrees per Julian century.
    years100 = (t / 86400 + 2451545.0 - FIT_7["BODY6_CONSTANTS_JED_EPOCH"][0]) / 36525
    ra, dec = (math.radians(v[0] + v[1] * years100)
               for v in (FIT_7["BODY699_POLE_RA"], FIT_7["BODY699_POLE_DEC"]))
    return sp.radrec(1, ra, dec)


def verify_pole(times):
    # Compare the independent polynomial to CSPICE without changing the default
    # PCK used for the principal solution (called only after building all rows).
    for key, values in FIT_7.items():
        sp.pdpool(key, values)
    for row in (times[0], times[len(times)//2], times[-1]):
        t = epoch(row[1])
        np.testing.assert_allclose(fit_pole(t), sp.pxform("IAU_SATURN", "J2000", t)[:, 2],
                                   atol=2e-14, rtol=0)


def intercept(et, direction, fit7=False):
    """Newton iteration on the signed height above Saturn's moving equator.

    direction is a barycentric J2000 unit vector at emission, not the
    stellar-aberration-corrected antenna pointing in the instrument frame.
    The derivative neglects pole drift, but the pole is updated each step.
    """
    origin = sp.spkpos(SC, et, "J2000", "NONE", "0")[0]
    dt = 0.0
    for iteration in range(8):
        t = et + dt
        pole = fit_pole(t) if fit7 else sp.pxform("IAU_SATURN", "J2000", t)[:, 2].copy()
        saturn = sp.spkgeo(699, t, "J2000", 0)[0]
        # Subtract the two large barycentric positions first, then add the
        # shorter ray segment in local coordinates to avoid cancellation.
        v = (origin - saturn[:3]) + C * dt * direction
        height = np.dot(v, pole)
        if iteration >= 3 and abs(height) < 1e-6:  # numerical tolerance only
            break
        dt -= height / np.dot(C * direction - saturn[3:], pole)
    else:
        raise ArithmeticError("No ring-plane solution")
    # +x is the outgoing ray projected into the equatorial plane; +y = pole × x.
    x = sp.vhat(direction - np.dot(direction, pole) * pole)
    y = np.cross(pole, x)
    azimuth = math.degrees(math.atan2(np.dot(v, y), np.dot(v, x))) % 360
    elevation = math.degrees(math.asin(np.dot(pole, direction)))
    return dt, sp.vnorm(v), elevation, azimuth, abs(height)


def solve(radius, t, axes):
    ert, ret, scet, pole_mm, timing_mm = t
    et = epoch(scet)
    ray, lt = sp.spkpos(STATION, et, "J2000", "XCN", SC)
    aim, aim_lt = sp.spkpos(STATION, et, FRAME, "XCN+S", SC)
    aim = sp.vhat(aim)
    if abs(aim_lt - lt) > 1e-8 or aim[2] > -0.99:
        raise ArithmeticError(f"Wrong sense of transmission at {radius} km")
    # Independent of archived RET, ERT, B, azimuth and radius.
    direction = sp.vhat(ray)
    dt, rho, elevation, azimuth, height = intercept(et, direction)
    _, alt, _, _, _ = intercept(et, direction, fit7=True)
    residual = rho - radius
    fit_residual = alt - (radius + pole_mm / 1e6)
    angles = {f"{name}Deg": math.degrees(sp.vsep(aim, entry["axis"]))
              for name, entry in axes.items()}
    check = dict(offsetM=residual * 1000, normalResidualMm=height * 1e6,
                 retDeltaUs=(et + dt - epoch(ret)) * 1e6,
                 ertDeltaUs=(et + lt - epoch(ert)) * 1e6, fit7MinusPckM=(alt - rho) * 1000,
                 fit7MinusPoleCorrectedM=fit_residual * 1000, **angles)
    row = ROW.pack(scet, ret - scet, ert - scet - 4600_000000,
                   round(aim[0] * 1e9), round(aim[1] * 1e9), round(residual * 1e6),
                   round((lt - 4600) * 1e6), round(dt * 1e9),
                   round(elevation * 1e6), round(azimuth * 1e6),
                   pole_mm, timing_mm, round(fit_residual * 1e6))
    return row, check


def inputs():
    out = []
    for name, (size, digest) in TABLES.items():
        out.append(dict(url=PDS + "Rev007E_" + name.split("_TAU")[0] + "/" + name,
                        bytes=size, sha256=digest))
    for key, (size, digest) in KERNELS.items():
        out.append(dict(url=ROOT + key, bytes=size, sha256=digest))
    return out


def build(profiles):
    times = read_profiles(profiles)
    axes = boresights(epoch(times[0][2]))
    if boresights(epoch(times[-1][2])) != axes:
        raise ValueError("Instrument axes are not fixed")
    records = bytearray()
    checks = []
    for radius, timing in zip(RADII, times, strict=True):
        row, check = solve(radius, timing, axes)
        records.extend(row)
        checks.append(check)
    verify_pole(times)
    audit = {key: [round(float(f(item[key] for item in checks)), 5) for f in (min, max)]
             for key in checks[0]}
    product = dict(version=2, date=DATE, utcOrigin="00:00:00 UTC", station=STATION,
                   frame=FRAME, toolkit=sp.tkvrsn("TOOLKIT"), spiceypy=sp.__version__,
                   firstKm=RADII[0], lastKm=RADII[-1], stepKm=RADII.step,
                   count=len(times), bytesPerRow=ROW.size, rowFormat=ROW.format, fields=FIELDS,
                   sha256=sha256(records).hexdigest(), boresights=axes, extrema=audit,
                   fit7=FIT_7, inputs=inputs())
    return {"samples.bin": bytes(records),
            "profile.json": (json.dumps(product, indent=2, allow_nan=False) + "\n").encode()}


def main():
    data = Path(__file__).resolve().parent.parent / "data"
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--profiles", type=Path, default=data / "saturn-rings-v25")
    parser.add_argument("--cache", type=Path, default=Path("kernels"))
    parser.add_argument("--download", action="store_true")
    target = parser.add_mutually_exclusive_group(required=True)
    target.add_argument("--out", type=Path)
    target.add_argument("--check", type=Path)
    args = parser.parse_args()
    try:
        acquire(args.cache, args.download)
        files = build(args.profiles)
    finally:
        sp.kclear()
    for key, data in files.items():
        if args.check:
            if data != (args.check / key).read_bytes():
                raise ValueError(f"Reproduction differs: {key}")
        else:
            args.out.mkdir(parents=True, exist_ok=True)
            (args.out / key).write_bytes(data)
        print(key, len(data), sha256(data).hexdigest())


if __name__ == "__main__":
    main()
