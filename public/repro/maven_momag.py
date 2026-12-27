#!/usr/bin/env python3
"""Compare the 2021-12-23 MAVEN event with the NASA MAG and SPICE archives.

Run with Python 3.11+, SpiceyPy 8.4.0 (CSPICE N0067) and NumPy 2.5.5.
The first online run caches ~203 MB. Later runs support --offline.
Input event.json is produced separately by momag.py (Lin et al. 2026).
See docs/MAVEN_V27.md for sources, coverage, limitations and attribution.
Only derived values are published. No kernels or original STS rows are embedded.
"""
from __future__ import annotations

import argparse
from datetime import datetime, timedelta, timezone
from hashlib import sha256
import json
from pathlib import Path
from tempfile import NamedTemporaryFile
from urllib.request import urlopen
import xml.etree.ElementTree as ET

import numpy as np
import spiceypy as sp

NAIF = "https://naif.jpl.nasa.gov/pub/naif/MAVEN/kernels/"
LSK = "https://naif.jpl.nasa.gov/pub/naif/generic_kernels/lsk/"
MAG = "https://lasp.colorado.edu/maven/sdc/public/data/sci/mag/l2/2021/12/"
HISTORICAL = ("fk/maven_v09.tf", "sclk/MVN_SCLKSCET.00096.tsc")
INPUTS = [
    (LSK, "naif0012.tls", 5_257,
     "678e32bdb5a744117a467cd9601cd6b373f0e9bc9bbde1371d5eee39600a039b"),
    (NAIF, "spk/maven_struct_v12.bsp", 23_552,
     "42138bc29e7ea387d6ee083d3905696865750d69760db51d9cdb3c3b62af49bb"),
    (NAIF, "spk/maven_orb_rec_211001_220101_v1.bsp", 32_399_360,
     "7e61b2ae29436ac08a45ab7459bed5f4db639c810baec5adc43597c03f10b5f3"),
    (NAIF, "ck/mvn_sc_rel_211220_211226_v01.bc", 24_771_584,
     "a244ed993977c35aa6e0d0a4b9a0f2de96b423b3afd0358c2a2cfef372496879"),
    (NAIF, "ck/mvn_app_rel_211220_211226_v01.bc", 21_187_584,
     "8f4f1415be7451dc4d06893571f793c84a0b8035cbef2c4c134983fe42e89075"),
    (NAIF, "sclk/MVN_SCLKSCET.00133.tsc", 24_605,
     "e7545d1d2a616f42c748254a4ba131fdd399eb353fdb832742b0d112b26a8fa8"),
    (NAIF, "pck/pck00009.tpc", 114_011,
     "70cadf93951040aa8593f8a052148f660ccf8972868355cffb95f2f8b8b0a973"),
    (NAIF, "spk/de430s.bsp", 4_364_288,
     "488970e63ddc0537964431da007336005be0a79ad36b041471b8a043f6457787"),
    (NAIF, "spk/mar097s.bsp", 93_998_080,
     "cbe84c5d6830e2fa1086b8f71d51b811a94be9345d22a5cc94167489cfe65f38"),
    (NAIF, "fk/maven_v11.tf", 100_876,
     "45a195ca8d34fff7665628b2fa44fd837379d7e51f9f50251a55a64e580af5c2"),
    (NAIF, HISTORICAL[0], 97_223,
     "4f80941a1580ed9a8e8dab393970aa989f95a0288d96a779639aa10090cdab26"),
    (NAIF, HISTORICAL[1], 18_710,
     "aedd9618584d331f0291613c91bc2c3069ee550962c52aab34026960a6084fba"),
    (NAIF, "ck/mvn_swea_nom_131118_300101_v02.bc", 11_264,
     "c5079c1b368aa19f974c182de94df654622141563705648314cd11f365889fe0"),
    (NAIF, "ik/maven_ant_v10.ti", 5_165,
     "b4da1062fee38acd87df5eaeaa09e9d028bbda7d6429fbe7702f9369ffbe019d"),
    (NAIF, "ik/maven_euv_v10.ti", 5_952,
     "cc63e014406bba1ec62edae4c2cac97ec7cef41d00e2aa3a56576379204889f0"),
    (NAIF, "ik/maven_iuvs_v11.ti", 17_671,
     "34b882feec7d4f23c312f13f05f56a6782a1a5b6b82d3b6890c617b63b0c6164"),
    (NAIF, "ik/maven_ngims_v10.ti", 5_440,
     "6902349720df1f0b585d5c8b1b23a293e68238954470e493f5a1a2acb4b2756a"),
    (NAIF, "ik/maven_sep_v12.ti", 13_778,
     "d97f0ce502c5782e5bd2d393aa0427f290b6cde99adcf06c23d4aac30f4ae8ef"),
    (NAIF, "ik/maven_static_v11.ti", 25_432,
     "c063df4f079fc70e2fac836c3d3dc779c0db84c40c7b8a621a21f5f12583f72b"),
    (NAIF, "ik/maven_swea_v11.ti", 23_952,
     "6927399805ed627b94d4f8c8f6cdb5df6daa18aeeda83bd84374d332f3821d63"),
    (NAIF, "ik/maven_swia_v10.ti", 30_160,
     "b011b9a0b3055e24f2391f6fa8009f4521d40cbb59b8d9c8eec5259937051ac1"),
    (MAG, "mvn_mag_l2_2021357ss1s_20211223_v01_r01.sts", 12_970_983,
     "a1505dd0d50173e92c61b1fc98e51269363c726fd0210b0930dc995cbd1e3ace"),
    (MAG, "mvn_mag_l2_2021357ss1s_20211223_v01_r01.xml", 11_358,
     "510e289a0e94742d04a135a954b2388974e6c49784098f2099803f0a419d9e1a"),
    (MAG, "mvn_mag_l2_2021357pl1s_20211223_v01_r01.sts", 12_970_981,
     "d54e94583b7325fd92defcfe1a18794d3c0ad64e01c95131659a598b6eb13fcf"),
    (MAG, "mvn_mag_l2_2021357pl1s_20211223_v01_r01.xml", 11_373,
     "ba7731126c858a9b893d554a2f470af5c6dedf6af622d8b387654b7b7ba3c9a1"),
]
EVENT_HASH = "bc98f27b774664122d34c85887355bc57c5e9da794f9ed307f852ac894216e9d"
T0 = datetime(2021, 12, 23, 23, 7, 45, tzinfo=timezone.utc)
REF = 355  # zero-based, Figure 2b row 356
SC, MSO = "MAVEN_SPACECRAFT", "MAVEN_MSO"
Q_SCALE = 10**10


def verify(ok, what):
    if not ok:
        raise ValueError(what)


def read_files(cache, offline):
    """Reject changed files before invoking the native SPICE toolkit."""
    cache.mkdir(parents=True, exist_ok=True)
    for root, key, length, expected in INPUTS:
        p = cache / ("mvn-" + Path(key).name)
        if not p.exists():
            if offline:
                raise FileNotFoundError(p)
            print("Fetch", root + key)
            with urlopen(root + key, timeout=120) as stream:
                content = stream.read(length + 1)
            verify(len(content) == length and sha256(content).hexdigest() == expected, key)
            with NamedTemporaryFile(dir=cache, delete=False) as tmp:
                tmp.write(content)
            Path(tmp.name).replace(p)
        verify(p.stat().st_size == length and sha256(p.read_bytes()).hexdigest() == expected, key)
        if root != MAG and key not in HISTORICAL:
            sp.furnsh(str(p))


def read_event(path):
    data = path.read_bytes()
    verify(sha256(data).hexdigest() == EVENT_HASH, path)
    record = json.loads(data)
    verify(record["epochMs"] == int(T0.timestamp() * 1000) and len(record["rows"]) == 782,
           "Unexpected Figure 2b epoch or count")
    times = [r[4] for r in record["rows"]]
    # Reconstruct the IEEE single-precision values of Lin et al.'s Figure 2b.
    field = np.array([r[5:8] for r in record["rows"]], dtype=float) / 100
    field = field.astype(np.float32).astype(float)
    utc = [(T0 + timedelta(milliseconds=dt)).strftime("%Y-%m-%dT%H:%M:%S.%f")[:23]
           for dt in times]
    verify(utc[REF] == "2021-12-23T23:07:54.488", "Changed reference UTC")
    return times, utc, field


def read_sts(cache, kind, times):
    """Use PDS4 field offsets and record boundaries. Never match by row number."""
    source = cache / f"mvn-mvn_mag_l2_2021357{kind}_20211223_v01_r01.sts"
    label = ET.parse(source.with_suffix(".xml")).getroot()
    table = label.find(".//{*}Table_Character")
    offset = int(table.findtext("{*}offset"))
    count = int(table.findtext("{*}records"))
    length = int(table.findtext(".//{*}record_length"))
    fields = table.findall(".//{*}Field_Character")
    names = [f.findtext("{*}name") for f in fields]
    sun = kind == "ss1s"
    suffix = "SUN-STATE" if sun else "PAYLOAD"
    verify(names[0] == "SAMPLE UTC"
           and names[2:5] == [f"B{i} {suffix}" for i in "XYZ"]
           and names[6:9] == list("XYZ"), "STS column names")
    # The position fields in the Payload product refer to J2000, not the
    # spacecraft basis. The short XML title alone does not establish this.
    expected_frame = "Sun-State" if sun else "J2000"
    for f in fields[6:9]:
        verify(expected_frame in f.findtext("{*}description"), "STS position frame")
    slices = []
    for f in fields:
        start = int(f.findtext("{*}field_location")) - 1
        slices.append(slice(start, start + int(f.findtext("{*}field_length"))))
    buf = source.read_bytes()
    header = buf[:offset].decode("ascii")
    verify(len(buf) == offset + count * length and count == 86400 and length == 150,
           "STS table extent")
    ob = "OB_B" if sun else "OB_BPL"
    verify(ob in header.splitlines()[3].upper().split() and "KILOMETERS" in header
           and "UNITS  =  NT" in header, "STS sensor or units")
    wanted, results = set(times), {}
    for start in range(offset, len(buf), length):
        rec = buf[start:start + length]
        y, day, h, m, s, ms = (int(x) for x in rec[slices[0]].split())
        # The last STS record is 2021-358 00:00:00.500 in both products.
        verify(y == 2021 and day in (357, 358) and 0 <= ms < 1000, "Unexpected UTC")
        dt = ((day - 357) * 86400 + (h - 23) * 3600 + (m - 7) * 60 + s - 45) * 1000 + ms
        if dt in wanted:
            verify(dt not in results, "Duplicate MAG UTC")
            results[dt] = [float(rec[slices[i]]) for i in (2, 3, 4, 6, 7, 8)]
    verify(len(results) == len(times), "Missing MAG UTC")
    matrix = np.array([results[t] for t in times])
    return matrix[:, :3], matrix[:, 3:]


def axes(t):
    """Each row gives one local unit axis expressed in spacecraft coordinates."""
    points = {"HGA": -202010, "LGA_FWD": -202030, "LGA_AFT": -202040,
              "APP": -202507, "MAG_PY": -202310, "MAG_MY": -202410, "CG": -202}
    origins = {k: np.round(sp.spkpos(str(v), t, SC, "NONE", "-202000")[0] * 1000, 7).tolist()
               for k, v in points.items()}
    frames = ("MAG_PY", "MAG_MY", "LPW_PY", "LPW_MY", "APP", "APP_IG", "APP_OG",
              "SWIA", "SWEA", "STATIC", "NGIMS", "SEP1", "SEP2", "IUVS_BASE")
    local = {f: np.round(sp.pxform("MAVEN_" + f, SC, t).T, 10).tolist() for f in frames}
    # Fixed IUVS aperture references. No instantaneous scan angle is implied.
    instruments = {"HGA": 10, "UHF": 20, "LGA_FWD": 30, "LGA_AFT": 40, "EUV": 111,
                   "SEP1_FRONT": 121, "SEP2_FRONT": 126, "SWEA_FRONT": 131,
                   "SWIA_FRONT": 143, "IUVS_LIMB": 511, "IUVS_LIMB_BOS": 512,
                   "IUVS_NADIR": 513, "IUVS_NADIR_BOS": 514,
                   "STATIC_FRONT": 522, "NGIMS_OPEN": 531}
    sights = {}
    for name, code in instruments.items():
        _, frame, boresight, _, _ = sp.getfov(-202000 - code, 500)
        vector = sp.pxform(frame, SC, t) @ boresight
        sights[name] = np.round(vector, 10).tolist()
    return {"originsScM": origins, "localAxesSc": local, "boresightsSc": sights}


def arc(matrix):
    return np.degrees(sp.raxisa(matrix)[1])


def angles(b):
    return np.degrees(np.arctan2(b[:, 1], b[:, 2])) % 360


def length(v):
    return np.linalg.norm(v, axis=1)


def from_boresight(v):
    """Angular separation from the body-fixed +Z axis, in degrees."""
    return np.degrees(np.arctan2(length(v[:, :2]), v[:, 2]))


def rounded(v):
    return round(float(v), 7)


def rotation_pack(rotations):
    quats = np.array([sp.m2q(r) for r in rotations])
    # In this event the scalar part stays positive and far from zero.
    verify(np.min(quats[:, 0]) > .08, "Unexpected quaternion discontinuity")
    packed = np.rint(quats * Q_SCALE).astype(np.int64)
    unpacked = np.array([sp.q2m(q / Q_SCALE) for q in packed])
    error = max(arc(a @ b.T) for a, b in zip(unpacked, rotations))
    verify(error < 2e-8, "Quaternion coding loss")
    return packed[REF].tolist(), packed - packed[REF]


def sensitivity(cache, et, rotations, body):
    """Two controls. Neither is a replacement for the delivered reconstruction."""
    # The frame kernel quotes a measured alignment matrix in its comments,
    # then explicitly says the MAG team adopted nominal axes. What would
    # applying this alternative coordinate convention do to a single vector?
    fk = (cache / "mvn-maven_v11.tf").read_text(encoding="ascii")
    block = fk.split("Measured DCM, +Y Mag (deployed)", 1)[1].split("\n\n", 2)[1]
    measured = np.fromstring(block, sep=" ").reshape(3, 3)
    nominal = sp.pxform("MAVEN_MAG_PY", SC, et[REF])
    separation = arc(measured @ nominal.T)
    vector_difference = np.linalg.norm((measured - nominal).T @ body[REF])
    verify(abs(separation - .8188751) < 1e-6 and abs(vector_difference - .3837273) < 1e-6,
           "MAG reference orientation check")
    print(f"Different axis convention: {separation:.7f} deg, {vector_difference:.7f} nT")

    # Replay only the FK and SCLK versions named in the two STS headers.
    # Reconstructed orbit and CK are held fixed. This is not a rerun of
    # the full 2022 MAG processing pipeline.
    sp.kclear()
    for root, key, _, _ in INPUTS:
        if root != MAG and key not in ("fk/maven_v11.tf", "sclk/MVN_SCLKSCET.00133.tsc"):
            sp.furnsh(str(cache / ("mvn-" + Path(key).name)))
    previous = np.array([sp.pxform(SC, MSO, t) for t in et])
    discrepancy = max(arc(a @ b.T) for a, b in zip(previous, rotations))
    verify(discrepancy < 2e-7, "Historical FK/SCLK sensitivity")
    print(f"Historical FK/SCLK vs. primary run: {discrepancy:.3g} deg maximum")


def ellipsoid_crossing(et):
    """Check all centre rays against both sincpt and an independent quadric."""
    radii = sp.bodvrd("MARS", "RADII", 3)[1]
    origin = sp.spkpos("-202", et, "IAU_MARS", "NONE", "499")[0] / radii
    aperture = "MAVEN_IUVS_NADIR"
    rays = np.array([sp.pxform(aperture, "IAU_MARS", t)[:, 2] / radii for t in et])
    a = np.sum(rays * rays, axis=1)
    b = np.sum(origin * rays, axis=1)
    c = np.sum(origin * origin, axis=1) - 1
    hits = (b < 0) & (b * b >= a * c)
    verified = []
    for t, expect in zip(et, hits):
        try:
            sp.sincpt("ELLIPSOID", "499", t, "IAU_MARS", "NONE", "-202",
                      aperture, [0, 0, 1])
            found = True
        except sp.utils.exceptions.NotFoundError:
            found = False
        verify(found == expect, "PCK ellipsoid and independent ray calculation differ")
        verified.append(found)
    indices = (np.flatnonzero(verified) + 1).tolist()
    verify(indices == list(range(630, len(et) + 1)), "Unexpected disk intervals")
    return {"radiiKm": radii.tolist(), "nadirRows": [indices[0], indices[-1]]}


def calculate(cache, event):
    times, utc, field = read_event(event)
    et = np.array([sp.str2et(s) for s in utc])
    ss, published_pos = read_sts(cache, "ss1s", times)
    pl, j2000_pos = read_sts(cache, "pl1s", times)
    verify(np.array_equal(ss.astype(np.float32), field), "MAG and Figure 2b disagree")

    rotations = np.array([sp.pxform(SC, MSO, t) for t in et])
    app = np.array([sp.pxform("MAVEN_APP", SC, t) for t in et])
    j_to_mso = np.array([sp.pxform("J2000", MSO, t) for t in et])
    crosscheck = length(np.einsum("nij,nj->ni", j_to_mso, j2000_pos) - published_pos) * 1000
    verify(crosscheck.max() < 1.5, "MAG J2000 to Sun-State positions")
    # Work in double precision after decoding the Figure 2b single-precision data.
    body = np.einsum("nji,nj->ni", rotations, field)
    field_diff = length(body - pl)
    verify(field_diff.max() < .014, "MAG field vs. spacecraft Payload product")
    frozen = angles(body @ rotations[REF].T)
    real = angles(field)
    correction = (frozen - real + 180) % 360 - 180
    drift = np.array([arc(r @ rotations[REF].T) for r in rotations])
    app_drift = np.array([arc(a @ app[REF].T) for a in app])
    verify(np.ptp(real) < 180 and length(field[:, 1:]).min() > 10, "Unstable clock angle")

    # Geometric spacecraft position at t is used for all displayed altitudes.
    # Independently compare apparent position of Mars from the spacecraft,
    # negated. 'LT' has no stellar aberration and is not symmetric in observer.
    pos = sp.spkpos("-202", et, MSO, "NONE", "499")[0]
    geo = length(pos - published_pos) * 1000
    errors = {}
    for mode in ("LT", "CN", "LT+S"):
        mars = sp.spkpos("499", et, MSO, mode, "-202")[0]
        errors[mode] = length(-mars - published_pos) * 1000
    verify(geo.min() > 280 and errors["LT"].max() < 5 and errors["LT+S"].min() > 210,
           "Unexpected position comparison")
    sc_base, ds = rotation_pack(rotations)
    app_base, da = rotation_pack(app)
    # Observer = spacecraft centre, target = geocentre. XCN+S models
    # transmission to a moving target. It does not assert a DSN contact.
    earth, _ = sp.spkpos("399", et, SC, "NONE", "-202")
    forward, travel = sp.spkpos("399", et, SC, "XCN+S", "-202")
    sun, _ = sp.spkpos("10", et, SC, "NONE", "-202")
    earth_sep, fwd_sep, sun_sep = map(from_boresight, (earth, forward, sun))
    verify(earth_sep.max() < .005 and fwd_sep.min() > .009 and sun_sep.min() > 15,
           "Unexpected spacecraft pointing")
    # Also cross-check the fixed IUVS opening axes against a spherical limb.
    # This says nothing about the moving scan mirror or detector operation.
    mars = sp.spkpos("499", et, SC, "NONE", "-202")[0]
    disk = np.degrees(np.arcsin(3390 / length(mars)))
    for slit in ("IUVS_LIMB", "IUVS_NADIR"):
        n = np.array([sp.pxform("MAVEN_" + slit, SC, t)[:, 2] for t in et])
        dist = np.degrees(np.arccos(np.sum(n * mars, axis=1) / length(mars))) - disk
        changes = np.flatnonzero(np.diff(np.sign(dist))) + 1
        verify(changes.tolist() == ([] if slit.endswith("LIMB") else [626]), slit)
    rows = np.column_stack((times, ds, np.rint(pos * 1000), da, np.rint(field_diff * 1e5),
                            np.rint(geo * 100), np.rint(errors["LT"] * 100),
                            np.rint(earth_sep * 1e7), np.rint(fwd_sep * 1e7),
                            np.rint((travel - 1188) * 1e6), np.rint((sun_sep - 15) * 1e6)))
    stats = {
        "fieldSpanDeg": rounded(np.ptp(real)),
        "fieldMaxAbsFrozenShiftDeg": rounded(abs(correction).max()),
        "minByzNT": rounded(length(field[:, 1:]).min()),
        "maxDriftDeg": rounded(drift.max()),
        "maxAppDriftDeg": rounded(app_drift.max()),
        "maxFieldDiffNT": rounded(field_diff.max()),
        "maxPositionJ2000DiffM": rounded(crosscheck.max()),
        "positionDiffM": {k: [rounded(v.min()), rounded(v.max())]
                          for k, v in {"NONE": geo, **errors}.items()},
    }
    print(f"Validated {len(times)} epochs: {utc[0]} - {utc[-1]} UTC.")
    print(json.dumps(stats, indent=2))
    result = {
        "schema": "maven-1", "eventHash": EVENT_HASH, "referenceRow": REF + 1,
        "referenceUtc": utc[REF] + "Z", "sourceDois": ["10.17189/1414251",
            "10.17189/1414249", "10.17189/1520434", "10.1038/s41467-026-76861-1"],
        "spacecraft": axes(et[REF]), "summary": stats, "quaternionScale": Q_SCALE,
        "iauMars": ellipsoid_crossing(et),
        "scToMso": sc_base, "appToSc": app_base,
        "fields": ["dtMs", "dW", "dX", "dY", "dZ", "xM", "yM", "zM",
                   "dAppW", "dAppX", "dAppY", "dAppZ", "deltaB1e5NT",
                   "posGeoDiffCm", "posLtDiffCm", "earthNone1e7Deg", "earthTx1e7Deg",
                   "txBeyond1188sUs", "sunBeyond15Deg1e6"],
        "rows": rows.astype(np.int64).tolist(),
    }
    sensitivity(cache, et, rotations, body)
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--event", default=Path("public/data/momag/event.json"), type=Path)
    parser.add_argument("--cache", default=Path("maven-cache"), type=Path)
    parser.add_argument("--offline", action="store_true")
    out = parser.add_mutually_exclusive_group(required=True)
    out.add_argument("--check", type=Path, help="Require byte-identical reconstruction")
    out.add_argument("--output", type=Path, help="Write new JSON file")
    args = parser.parse_args()
    print(sp.tkvrsn("TOOLKIT"), "SpiceyPy", sp.__version__, "NumPy", np.__version__)
    sp.kclear()
    try:
        read_files(args.cache, args.offline)
        result = calculate(args.cache, args.event)
    finally:
        sp.kclear()
    encoded = (json.dumps(result, separators=(",", ":"), allow_nan=False) + "\n").encode()
    print(len(encoded), "bytes", sha256(encoded).hexdigest())
    if args.check:
        verify(encoded == args.check.read_bytes(), "Reconstruction differs")
    else:
        args.output.parent.mkdir(parents=True, exist_ok=True)
        args.output.write_bytes(encoded)


if __name__ == "__main__":
    main()
