"""Reproduce the Cydonia numerical samples with Python 3.10+ (stdlib only).

python themis_pair.py --cache kernels --output themis [--check-ode]
The five complete PDS3 products total about 39 MB. Output stores original
integer samples, without stretch, filling, or a change of projection.
Use only with this specific ISIS 2.0 / THEMIS IRPBT1 archive.

Sources: P. R. Christensen et al., NASA PDS, doi:10.17189/1520259
https://pds-imaging.jpl.nasa.gov/software/geometry.pdf pp. 34-35
https://isis.astrogeology.usgs.gov/Isis2/html/key_defs.html
https://ode.rsl.wustl.edu/mars/ (solar time, Ls and incidence from ODE)
"""

import argparse
import hashlib
import json
from math import cos, radians, floor
from pathlib import Path
from urllib.request import urlopen

ROOT = "https://static.mars.asu.edu/pds/ODTGEO_v2/data/"
ODE = ("https://oderest.rsl.wustl.edu/live2/?query=product&target=mars"
       "&ihid=ODY&iid=THEMIS&pt=IRPBT1&output=json&results=mf"
       "&minlat=40.748&maxlat=40.752&westernlon=350.538&easternlon=350.542&limit=200")
# PDS file, SHA-256, ODE observation UTC, decimal solar hour, solar longitude,
# incidence at scene centre, ODE product number. Verified 2026-12-26.
PRODUCTS = [
    ("odtip1_0032/i353xxpbt/I35393009PBT.IMG",
     "882d85aa676837802c65bee8f5bc392d922a6f33ac7883c99c454770bf24649b",
     "2009-12-06T14:32:53.137", 15.247, 19.842, 53.329, 23834202),
    ("odtip1_0032/i354xxpbt/I35462033PBT.IMG",
     "868828a5e1d6a6244496c19f7f18c7cbe9ff3ced342bd3bda29fc801a2ae5670",
     "2009-12-12T06:20:35.387", 3.421, 22.496, 111.345, 23836381),
    ("odtip1_0005/i050xxpbt/I05081018PBT.IMG",
     "f4b4cfc9caa6f7624b066f2bd9db2cb85f90c03d03d84dcc9003c07fe4502e69",
     "2003-02-05T20:55:27.164", 17.183, 133.455, 69.065, 23619790),
    ("odtip1_0005/i049xxpbt/I04975002PBT.IMG",
     "5afb7d36ab7baaafcfbc7f5f8435adbd3766e18e3d167030901940016f6082ab",
     "2003-01-28T02:57:08.901", 4.803, 129.23, 91.848, 23616653),
    ("odtip1_0004/i038xxpbt/I03814002PBT.IMG",
     "2310bab04691b890099c734b819c556f91ae51dc2b1e42e6b1c29093ea035832",
     "2002-10-24T13:25:18.848", 4.395, 85.687, 90.333, 23597483),
]

LAT, LON, RES = 40.75, 350.54, 592.747
WIDTH, HEIGHT = 241, 181
sha = lambda b: hashlib.sha256(b).hexdigest()


def check_ode():
    with urlopen(ODE, timeout=60) as response:
        rows = json.load(response)["ODEResults"]["Products"]["Product"]
    for filename, _, time, solar, ls, incidence, product in PRODUCTS:
        row, = [r for r in rows if r["FilesURL"].endswith("=" + str(product))]
        assert row["Observation_time"] == time and Path(filename).stem in row["FilesURL"]
        assert float(row["Solar_time"]) == solar and float(row["Solar_longitude"]) == ls
        assert float(row["Incidence_angle"]) == incidence
        assert any(f["URL"] == ROOT + filename for f in row["Product_files"]["Product_file"])


def extract(spec, cache, output):
    filename, digest, time, solar, ls, incidence, product = spec
    file = cache / Path(filename).name
    if not file.exists():
        with urlopen(ROOT + filename, timeout=180) as response:
            data = response.read()
        if sha(data) != digest:
            raise ValueError("Unexpected archive payload " + filename)
        file.write_bytes(data)
    data = file.read_bytes()
    if sha(data) != digest:
        raise ValueError("Unexpected archive revision " + filename)
    label = data.split(b"\r\nEND\r\n", 1)[0].decode("ascii")
    fields = (line.split("=", 1) for line in label.splitlines() if "=" in line)
    t = {k.strip(): v.strip().strip('"') for k, v in fields}
    assert t["DATA_SET_ID"] == "ODY-M-THM-5-IRPBT-V1.0"
    assert t["PRODUCT_ID"] == file.stem and t["TARGET_NAME"] == "MARS"
    assert t["BAND_NUMBER"] == "9" and t["BAND_CENTER"].startswith("12.57 ")
    assert t["MAP_PROJECTION_TYPE"] == "SINUSOIDAL"
    assert t["PROJECTION_LATITUDE_TYPE"] == "PLANETOCENTRIC"
    assert t["SAMPLE_UNIT"] == "K" and t["NULL_CONSTANT"] == "0"
    assert t["SAMPLE_BITS"] == "8" and t["SAMPLE_TYPE"] == "UNSIGNED_INTEGER"
    nw, nh = int(t["LINE_SAMPLES"]), int(t["LINES"])
    assert nw == int(t["RECORD_BYTES"])
    start = (int(t["^IMAGE"]) - 1) * nw
    core = data[start:]
    assert len(core) == nw * nh
    assert hashlib.md5(core, usedforsecurity=False).hexdigest() == t["MD5_CHECKSUM"]
    res, mid = float(t["MAP_RESOLUTION"]), float(t["CENTER_LONGITUDE"])
    assert res == RES and float(t["MAP_SCALE"]) == 0.1
    dx, dy = float(t["SAMPLE_PROJECTION_OFFSET"]), float(t["LINE_PROJECTION_OFFSET"])
    offset, slope = float(t["OFFSET"]), float(t["SCALING_FACTOR"])

    def source(i, j):
        lat = LAT + (HEIGHT // 2 - j) / RES
        lon = LON + (i - WIDTH // 2) / (RES * cos(radians(LAT)))
        # ISIS2 offsets describe the centre of line/sample 1. Return zero-based indices.
        return (floor(res * (lon - mid) * cos(radians(lat)) - dx + 0.5),
                floor(-res * lat - dy + 0.5))

    def point(i, j):
        x, y = source(i, j)
        dn = core[y * nw + x]
        return [i, j, x + 1, y + 1, dn, round(offset + slope * dn, 6) if dn else None]

    # Keep an unmodified rectangular subset. All display-time remapping uses the label.
    xo, yo = source(WIDTH // 2, HEIGHT // 2)
    left, top, width, height = xo - 128, yo - 94, 257, 189
    assert 0 <= left <= nw - width and 0 <= top <= nh - height
    raw = b"".join(core[y*nw+left:y*nw+left+width] for y in range(top, top + height))
    (output / (file.stem + ".bin")).write_bytes(raw)
    projected = []
    for j in range(HEIGHT):
        for i in range(WIDTH):
            x, y = source(i, j)
            assert left <= x < left + width and top <= y < top + height
            projected.append(core[y * nw + x])
    print(file.stem, "central sample:", point(120, 90), "missing:", projected.count(0))
    return dict(id=file.stem, url=ROOT + filename, sha256=digest, observed=time + "Z",
                solar=solar, ls=ls, incidence=incidence, product=product,
                version=t["PRODUCT_VERSION_ID"], lines=nh, samples=nw,
                sampleOffset=dx, lineOffset=dy, central=mid, scale=slope, offset=offset,
                width=width, height=height, left=left, top=top, digest=sha(raw),
                checks=[point(i, j) for i in (0, 18, 120, 162, 240) for j in (0, 90, 157, 180)],
                projectedDigest=sha(bytes(projected)), missing=projected.count(0))


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--cache", type=Path, default=Path("kernels"))
    cli.add_argument("--output", type=Path, default=Path("themis"))
    cli.add_argument("--check-ode", action="store_true")
    args = cli.parse_args()
    if args.check_ode:
        check_ode()
    for folder in (args.cache, args.output):
        folder.mkdir(exist_ok=True, parents=True)
    obj = dict(archive="ODY-M-THM-5-IRPBT-V1.0", lat=LAT, lon=LON, res=RES,
               width=WIDTH, height=HEIGHT, query=ODE,
               scenes=[extract(s, args.cache, args.output) for s in PRODUCTS])
    (args.output / "catalog.json").write_text(json.dumps(obj, separators=(",", ":")) + "\n",
                                               encoding="utf-8", newline="\n")
