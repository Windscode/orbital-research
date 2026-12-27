#!/usr/bin/env python3
"""Recheck Tianwen-1/MAVEN on 2021-12-23. Python 3.10+, standard library.

    python momag.py --source 41467_2026_76861_MOESM3_ESM.zip --output event.json
    python momag.py --check event.json           # fetch the pinned 1.07 MB ZIP
    python momag.py --source original.zip --check event.json  # entirely offline

The ZIP is Source Data of Lin et al. (2026), Nature Communications 17:8727,
https://doi.org/10.1038/s41467-026-76861-1, © The Author(s) 2026, CC BY 4.0
https://creativecommons.org/licenses/by/4.0/. Thanks to the Tianwen-1 / MOMAG
and MAVEN / MAG teams. This derivation selects the first event, checks the
clock angles, re-encodes observations and rounds reference curves. No figure
artwork, original level-2 archives or hybrid simulation software is included.
"""
from __future__ import annotations

import argparse
import csv
import datetime as dt
import hashlib
import io
import json
import math
import struct
import urllib.request
import zipfile
from pathlib import Path

SRC = "https://pmc-oa-opendata.s3.amazonaws.com/PMC13494003.1/41467_2026_76861_MOESM3_ESM.zip"
ZIP_SHA = "6be961e9edede985976cdfbe0a2a76344c4eff987a3a6dea58d58f2a6f4242da"
ZIP_SIZE = 1_070_950
EPOCH = int(dt.datetime(2021, 12, 23, 23, 7, 45, tzinfo=dt.timezone.utc).timestamp()) * 1000
DOI = "10.1038/s41467-026-76861-1"
CALIBRATION = ["10.26464/epp2023028", "10.1007/s11431-023-2401-2", "10.1029/2023JA031757"]
HEADERS = {
    "1a": "X_MVN,rou_MVN,X_TW1,rou_TW1",
    "1b": "t,Bx_TW1,By_TW1,Bz_TW1",
    "1c": "t,Bx_MVN,By_MVN,Bz_MVN",
    "1h": "Y_MVN,Z_MVN,Y_TW1,Z_TW1",
    "2a": "t,Bx_TW1,By_TW1,Bz_TW1",
    "2b": "t,Bx_MVN,By_MVN,Bz_MVN",
    "2c": "t,CA_MSO_MVN,CA_MSO_TW1,CA_MSO_CF,CA_MSO_noCF",
    "2d": "t,CA_MSE_MVN,CA_MSE_model,CA_MSE_CF,CA_MSE_noCF",
    "2e": "t,dCA_MSE_MVN-model,dCA_MSE_MVN-CF,dCA_MSE_MVN-noCF",
}


def require(test, message):
    if not test:
        raise ValueError(message)


def sha(blob):
    return hashlib.sha256(blob).hexdigest()


def read_archive(source):
    if source:
        blob = source.read_bytes()
    else:
        with urllib.request.urlopen(SRC, timeout=40) as resp:
            blob = resp.read(ZIP_SIZE + 1)
    require(len(blob) == ZIP_SIZE and sha(blob) == ZIP_SHA, "Unrecognised Source Data ZIP")
    tables, hashes = {}, {}
    with zipfile.ZipFile(io.BytesIO(blob)) as archive:
        for suffix, header in HEADERS.items():
            path = f"Source Data/Figure_{suffix}.csv"
            raw = archive.read(path)
            hashes[suffix] = sha(raw)
            reader = csv.reader(io.StringIO(raw.decode("ascii")))
            require(next(reader) == header.split(","), f"{suffix} header")
            rows = [tuple(map(float, row)) for row in reader]
            require(all(len(row) == len(header.split(",")) for row in rows), f"{suffix} width")
            require(len(rows) == (1502 if suffix[0] == "1" else 782), f"{suffix} count")
            tables[suffix] = rows
    return tables, hashes


def azimuth(y, z):
    if y == 0 and z == 0:
        return math.nan
    return math.degrees(math.atan2(y, z)) % 360


def wrap(x):
    return (x + 180) % 360 - 180


def rms(xs):
    valid = [v for v in xs if math.isfinite(v)]
    return math.sqrt(math.fsum(v*v for v in valid) / len(valid))


def max_error(pairs, context):
    residuals = []
    for a, b in pairs:
        require(math.isnan(a) == math.isnan(b), context + " gap mismatch")
        if math.isfinite(a):
            residuals.append(abs(wrap(a-b)))
    value = max(residuals)
    require(value < 2e-10, context + " angle mismatch")
    return value


def time_ms(row):
    return round(row[0]*1000) - EPOCH


def first_fall(times, angles):
    # Count positive-to-nonpositive crossings after onset only. The two
    # hybrid curves also change sign *upward* during initial rotation.
    for i, (a, b) in enumerate(zip(angles, angles[1:])):
        if times[i] >= 0 and 0 < a and b <= 0 and a-b < 180:
            return [times[i], times[i+1]]
    return None


def audit(tables):
    a, b, c, d, e = (tables["2" + k] for k in "abcde")
    # Figure 1 has 781 observations in common with Figure 2. Match actual
    # timestamps, compare all components including their NaN masks.
    for part, rows in [("1b", a), ("1c", b)]:
        raw = {time_ms(row): row for row in tables[part]}
        pairs = [(row, raw[time_ms(row)]) for row in rows if time_ms(row) in raw]
        require(len(pairs) == 781 and all(
            x == y or (math.isnan(x) and math.isnan(y))
            for u, v in pairs for x, y in zip(u, v)
        ), f"Inconsistent observations in {part}")
    # 1a/h have no timestamps. Only check internal consistency, never
    # assume exact times for the projected source positions.
    for row, yz in zip(tables["1a"], tables["1h"]):
        for i in (0, 2):
            require(abs(row[i+1] - math.hypot(*yz[i:i+2])) < 1e-8, "rho vs Y,Z")
    for k, rows in [("TW1", a), ("MVN", b)]:
        require(all(0.998 < v[0] - u[0] < 1.002 for u, v in zip(rows, rows[1:])), k + " cadence")
        require(all(sum(map(math.isnan, row)) in (0, 3) for row in rows), k + " partial vector")
    require(all(v[0] == w[0] == x[0] == y[0] for v, w, x, y in zip(b,c,d,e)), "MAVEN timestamps")
    ta, tb = (list(map(time_ms, rows)) for rows in (a, b))
    alpha, beta = ([azimuth(r[2], r[3]) for r in arr] for arr in (a, b))
    require(sum(map(math.isnan, alpha)) == 11 and all(map(math.isfinite, beta)), "Observation gaps")
    # Compare both orders, both signs and either Y or Z as angular origin.
    # No rearrangement of Figure_2c.csv or its header is saved to disk.
    tests = {}
    for swapped in [False, True]:
        for ysign in [1, -1]:
            for zsign in [1, -1]:
                def angle(row):
                    y, z = row[2:4]
                    if swapped:
                        y, z = z, y
                    return azimuth(ysign*y, zsign*z)
                key = f"{ysign:+}{'Z' if swapped else 'Y'},{zsign:+}{'Y' if swapped else 'Z'}"
                err = [
                    rms(wrap(measured - published)
                        for x, y, z in zip(a,b,c)
                        for measured, published in [(angle(x), z[ti]), (angle(y), z[mi])]
                        if all(map(math.isfinite, x)))
                    for ti, mi in [(2, 1), (1, 2)]
                ]
                tests[key] = [round(v, 8) for v in err]
    require(min(err[0] for err in tests.values()) > 1, "Unexpected direct label agreement")
    tw_max = max_error(zip(alpha, (r[1] for r in c)), "Fig. 2c / TW1")
    mv_max = max_error(zip(beta, (r[2] for r in c)), "Fig. 2c / MVN")

    # Nearest timestamp first, *then* respect the gap mask. No interpolation.
    nearest = [min(range(len(ta)), key=lambda j: abs(ta[j]-t)) for t in tb]
    require(nearest == [0] + list(range(len(ta)-1)), "Pairing pattern changed")
    delta = [ta[j] - tb[i] for i, j in enumerate(nearest)]
    per_row = [t-u for t, u in zip(ta, tb)]
    mse = [(beta[i] - alpha[j] + 90) % 360 for i,j in enumerate(nearest)]
    mse_max = max_error(zip(mse, (r[1] for r in d)), "Fig. 2d")
    line_rms = rms(wrap(v-u+90-r[1]) for u,v,r in zip(alpha,beta,d))
    falls, errors = {}, []
    for k, key in enumerate(["empirical","cf","nocf"],start=1):
        residual = [wrap(angle - ref[k+1]) for angle, ref in zip(mse,d)]
        errors.append(max_error(zip(residual, (row[k] for row in e)), "Fig. 2e / " + key))
        falls[key] = first_fall(tb, residual)
    require(falls == {"empirical":[243486,244487],"cf":None,"nocf":[246486,247487]}, "Zero brackets")
    print(f"2c cross-column maximum errors (deg): {tw_max:.3g}, {mv_max:.3g}")
    print(f"2d nearest maximum {mse_max:.3g} deg, row-pair RMS {line_rms:.8f} deg")
    print(f"2e maximum {max(errors):.3g} deg, falling zero brackets (ms): {falls}")
    return {
        "overlapRowsEach":781, "missingTW1":[i+1 for i,t in enumerate(alpha) if math.isnan(t)],
        "nearestOffsetMs":[delta[0], min(delta[1:]), max(delta[1:])],
        "rowOffsetMs":[min(per_row),max(per_row)], "rowMseRmsDeg":round(line_rms,8),
        "axisTestRmsDeg_direct_crossed":tests,
        "fullPrecisionToleranceDeg":2e-10, "firstFallingMs":falls,
    }


def quantize(value, factor):
    return round(value * factor) if math.isfinite(value) else None


def double_to_float(x):
    return struct.unpack("<f", struct.pack("<f", x))[0]


def encode(tables, hashes, checks):
    rows = []
    for tw, mv, ref in zip(tables["2a"], tables["2b"], tables["2d"]):
        first = [quantize(v, 1000) for v in tw[1:]]
        second = [quantize(v, 100) for v in mv[1:]]
        require(all((n is None and math.isnan(v)) or (n is not None and v == n / 1000)
                    for n, v in zip(first,tw[1:])), "TW1 scale")
        require(all(abs(double_to_float(n / 100) - v) < 1e-12
                    for n, v in zip(second,mv[1:])), "MVN float32 reconstruction")
        rows.append([time_ms(tw),*first,time_ms(mv),*second,
                     *(quantize(v,1_000_000) for v in ref[1:])])
    result = {
        "schema":"momag-1", "epochMs":EPOCH, "crustalLimitMs":165000,
        "source":{
            "title":"Induced magnetosphere of Mars responds fast to interplanetary magnetic field rotation",
            "doi":DOI, "published":"2026-08-19", "archive":SRC, "bytes":ZIP_SIZE,
            "sha256":ZIP_SHA, "csvSha256":hashes, "license":"https://creativecommons.org/licenses/by/4.0/",
            "credit":"Rentong Lin et al., Nature Communications 17, 8727 (2026), © The Author(s). Thanks to Tianwen-1/MOMAG and MAVEN/MAG.",
            "methods":CALIBRATION,
            "changes":"First event, Figure 2a,b vectors, Figure 2d angles. UTC offsets, integer packing, microdegree rounding, no gap filling. Independently checked Figure 1a,b,c,h and Figure 2c,d,e.",
        },
        "columns":["TW_ms","TW_Bx_millinT","TW_By_millinT","TW_Bz_millinT",
                   "MV_ms","MV_Bx_centinT_f32","MV_By_centinT_f32","MV_Bz_centinT_f32",
                   "MV_MSE_udeg","empirical_udeg","CF_udeg","noCF_udeg"],
        "checks":checks,
        "rows":rows,
    }
    raw = json.dumps(result,ensure_ascii=False,allow_nan=False,separators=(",",":")) + "\n"
    return raw.encode("utf-8")


def main():
    cli=argparse.ArgumentParser(description=__doc__,formatter_class=argparse.RawDescriptionHelpFormatter)
    cli.add_argument("--source",type=Path,help="original source ZIP, or fetch from PMC if omitted")
    files=cli.add_mutually_exclusive_group()
    files.add_argument("--output",type=Path,help="write derived event JSON")
    files.add_argument("--check",type=Path,help="require an exact match to an existing JSON")
    args=cli.parse_args()
    tables, hashes = read_archive(args.source)
    built=encode(tables, hashes, audit(tables))
    if args.output:
        args.output.parent.mkdir(parents=True,exist_ok=True)
        args.output.write_bytes(built)
    if args.check:
        require(built == args.check.read_bytes(), "File does not match this extraction")
    print(f"{len(built)} bytes, SHA-256 {sha(built)}")


if __name__ == "__main__":
    main()
