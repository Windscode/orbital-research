"""Reproduce the Mars Express HRSC comparison at 269 E, 13 N (planetocentric).

Python 3.11+   python -m pip install numpy requests spiceypy
Use a SpiceyPy release with CSPICE N0067 or newer (CK type 6).

python hrsc_pass.py --cache mex-cache --output hrsc --images
python hrsc_pass.py --cache mex-cache --output hrsc --check-catalogue

The first run reads about 90 MB of MEX kernels and streams the beginning
of 18 public ESA PSA ZIP products. Budget 1 GB for the disposable cache.
Only line timing, label fields, checksums and computed geometry are retained
in the output. No pixel values are extracted. --images also saves four
unaltered press JPEGs (ESA/DLR/FU Berlin, CC BY-SA 3.0 IGO).
--check-catalogue queries the live EXT9 catalogue separately. Its contents
may have grown since the snapshot and do not change this replay.

Sources
    https://www.geo.fu-berlin.de/en/geol/fachrichtungen/planet/presse/2026_TharsisTholus/_content/faq_info/index.html
    https://www.dlr.de/en/research-and-transfer/projects-and-missions/mars-express/how-hrsc-works
    https://astrogeology.usgs.gov/docs/manuals/usgscsm/sensors/MarsExpress.html
    https://isis.astrogeology.usgs.gov/dev/Application/presentation/Tabbed/hrsc2isis/hrsc2isis.html
    https://pds-geosciences.wustl.edu/missions/mgs/megdr.html
    https://www.cosmos.esa.int/web/spice/spice-for-mex
    https://creativecommons.org/licenses/by-sa/3.0/igo/

Convention and limits
    UTC is the spacecraft epoch, not Earth receipt. Each anchor is in a
    leap-free interval. ET is seconds past J2000 TDB. Use the prefix ET,
    not the sequence-wide SCLK counts in the attached PDS label.
    SPICE geometric vectors, NONE, IAU_MARS, no aberration corrections.
    The predicted ATNM attitude does not verify actual line pointing.
    The IK provides centre and edge directions, not the full distortion map.
    A quadratic interpolates each line in direction coordinates. The sampling
    estimate intersects neighbouring rays with a smooth reference ellipsoid
    scaled to pass through the point. It excludes terrain slope. The second
    surface changes one radial coordinate, not the full regional terrain.
    No orthorectification, pixel identification, DTM inversion or flight
    pointing accuracy is implied. The 2026 timing has no line-prefix check.
"""

import argparse
import csv
from hashlib import sha256
import io
import json
from pathlib import Path
import re
import struct
import zlib

import numpy as np
import requests
import spiceypy as sp

ARCHIVES = ("https://naif.jpl.nasa.gov/pub/naif/MEX/kernels/",
            "https://spiftp.esac.esa.int/data/SPICE/MARS-EXPRESS/kernels/")
META = "mk/MEX_OPS_V325_20261225_001.TM"
KERNELS = {
    "lsk/NAIF0012.TLS": "678e32bdb5a744117a467cd9601cd6b373f0e9bc9bbde1371d5eee39600a039b",
    "pck/PCK00010.TPC": "59468328349aa730d18bf1f8d7e86efe6e40b75dfb921908f99321b3a7a701d2",
    "sclk/MEX_261217_STEP.TSC": "d927aabec6633f5b034a4fb56e7f0767ac4248c7293ded3363844d789c9fd692",
    "fk/MEX_V16.TF": "b15f9fa650bd861a08203dc83314cb0afbf0d57a44942029edcde4e93d469f8a",
    "ik/MEX_HRSC_V09.TI": "1efd48d7c8402ecc56651563a7c34a2724f8bf37519f479eecdf91cd1445c8ec",
    "spk/ORMM_T19_170601000000_01358.BSP": "e36e2298451236bd90a9b3b81cc83303670324fa81cb37f0a23b06d32a9a8188",
    "spk/ORMM_T19_171001000000_01383.BSP": "b5ca779222b00e16c843773a2dfdef46e57766b85f79154a5dede8151ee6c4e8",
    "ck/ATNM_SGS_P170331235152_01958.BC": "e68a23b0ac77c36e2b6a296fe80e30f55b9676ed061562563a3ac86b52fec5e4",
    "spk/ORMM_T19_260601000000_01964.BSP": "fbdc1e17ec398c6d772e5db0ef7335da39d6d7148b55a2c9c27e4b1cdd6c517a",
    "ck/ATNM_SGS_P241231235930_01985.BC": "183ac68b73d211fd1a7ac3cb3b86edf1ce7f82180260abeeb9fa883b211d872b"
}
PSA = "https://psa.esa.int/psa-tap/"
DATASET = "MEX-M-HRSC-3-RDR-EXT6-V4.0"
PRODUCT = PSA + "data?retrieval_access=DIRECT&retrieval_type=PRODUCT&tapclient=EPN-TAP&id=" + DATASET + ":DATA:"
MOLA = "https://pds-geosciences.wustl.edu/mgs/mgs-m-mola-5-megdr-l3-v1/mgsl_300x/meg128/"
BANDS = {
    "megc44n180hb.img": "632360e8573005183bfbc2c5ff4fc493a48b0f43ccaea33466668eee59f8e4a7",
    "megc44n180hb.lbl": "60ab1d39d2faabe5027c70107fd3d1332177be6e77a0d3b392b454dd96672bc8",
    "megr44n180hb.img": "e2f0f25ba392c06a100a407aeabc53d3fad2ab581f7fce8e1835f9924cd26da0",
    "megr44n180hb.lbl": "cb978020b0c7ae5bdf741601fb002525e20a242dab38f16c346ac3677a17d03a",
    "megt44n180hb.img": "eae49ff475ca9d6d6e9d3a9e4bc1b602e5cd6c2938e77f95dbc97473c07afef0",
    "megt44n180hb.lbl": "7baf5c98a89bd903b81f654c4f7b79274b32d24d64e3eb98694cd44865afdbdf"
}
FU = "https://www.geo.fu-berlin.de/en/geol/fachrichtungen/planet/presse/2026_TharsisTholus/"
PHOTOS = {
    "colour": [
        "galerie_re/1246-s331-col-TharsisTholus.jpg",
        "efbbc4f07b1c03a94f23b6ac09ed6d22d3c3b604c9a03bbe99d188df898e03d0"
    ],
    "relief": [
        "galerie_re/1245-s331-ht-TharsisTholus.jpg",
        "db8aa06c975e6db6940921c791478593cdcef2469984600db4ccea8c08125b73"
    ],
    "perspective": [
        "galerie_li/1247-s331-3d-1-TharsisTholus.jpg",
        "c4f6e28ec6f9ae49b112fde0844a4c71d099cfeecda384f41dc082a5b4942874"
    ],
    "stereo": [
        "galerie_re/1251-s331-an-TharsisTholus.jpg",
        "400f84ab7e7e1cf79020f761b068602fe089a99172a85fc3b7b0a335386a39f5"
    ]
}
# name, anchor UTC, half-window (ET s), sample interval (ET s), product prefix
PASSES = (
    (28331, "2026-06-15T08:24:57", 52, 2, None),
    (17050, "2017-06-19T10:14:35", 148, 4, "HH050_0000_"),
    (17444, "2017-10-12T07:37:39", 144, 4, "HH444_0000_"),
)
CODES = ("S2", "RE", "P2", "BL", "ND", "GR", "P1", "IR", "S1")
TARGET = (269., 13.)
FRAME = "MEX_HRSC_HEAD"
F = 175.


def digest(buf):
    return sha256(buf).hexdigest()


def download(cache, roots, key, expected, span=None):
    # For MOLA .img keys, the saved cache item covers only four full-width rows.
    name = key.rsplit("/", 1)[-1]
    path = cache / (name + ".rows" if span else name)
    if path.exists():
        if digest(path.read_bytes()) != expected:
            raise ValueError("Cached version mismatch for " + key)
        return path
    error = None
    for base in roots:
        try:
            headers = {"Accept-Encoding": "identity"}
            if span:
                a, b, total = span
                headers["Range"] = f"bytes={a}-{b}"
            with requests.get(base + key, headers=headers, stream=True, timeout=180) as r:
                r.raise_for_status()
                if span:
                    if r.status_code == 200:
                        r.raw.read(a)
                    elif r.headers.get("Content-Range") != f"bytes {a}-{b}/{total}":
                        raise ValueError("Unexpected byte interval")
                    data = r.raw.read(b - a + 1)
                else:
                    data = r.content
            if digest(data) != expected:
                raise ValueError(f"Digest mismatch for {key}. Check the original publication version.")
            path.write_bytes(data)
            return path
        except (requests.RequestException, ValueError) as exc:
            error = exc
    raise RuntimeError("Unable to validate " + key) from error


def terrain(cache):
    samples, source = {}, {}
    for kind in "rct":
        key = "meg" + kind + "44n180hb"
        label = download(cache, [MOLA], key + ".lbl", BANDS[key + ".lbl"]).read_text("ascii")
        assert "LINE_PROJECTION_OFFSET" in label and "5632.5" in label and "11520" in label
        width = 11520 * (1 if kind == "c" else 2)
        span = (3966 * width, 3970 * width - 1, 5632 * width)
        file = download(cache, [MOLA], key + ".img", BANDS[key + ".img"], span)
        array = np.frombuffer(file.read_bytes(), "u1" if kind == "c" else ">i2").reshape(4, 11520)
        # Zero-based column (269-180)*128-.5, row (44-13)*128-.5.
        # All four adjacent cell centres have equal bilinear weights.
        samples[kind] = array[1:3, 11391:11393].reshape(-1).tolist()
        source[key] = dict(firstByte=span[0], lastByte=span[1],
                           sha256=BANDS[key + ".img"], labelSha256=BANDS[key + ".lbl"])
    return (3396000 + np.mean(samples["r"])) / 1000, samples, source


def field(label, key):
    return re.search(r'(?m)^\s*' + re.escape(key) + r'\s*=\s*"?([^"\s]+)', label)[1]


def read_product(cache, product):
    path = cache / (product + ".part")
    if not path.exists():
        # ESA returns a streaming ZIP with bit 3 (data descriptor) set.
        # Inflate only the beginning of its first, named .IMG member.
        inflater = zlib.decompressobj(-15)
        data = bytearray()
        with requests.get(PRODUCT + product, stream=True, timeout=180) as response:
            response.raise_for_status()
            header = response.raw.read(30)
            assert header[:4] == b"PK\x03\x04" and struct.unpack_from("<H", header, 8)[0] == 8
            namesize, extra = struct.unpack_from("<HH", header, 26)
            assert response.raw.read(namesize).decode("ascii").split("/")[-1] == product
            response.raw.read(extra)
            while not inflater.eof:
                block = response.raw.read(262144)
                if not block:
                    raise ValueError("Incomplete product " + product)
                data.extend(inflater.decompress(block))
                if len(data) < 30000:
                    continue
                if len(data) > 180_000_000:
                    raise ValueError("Unexpected product size")
                label = data[:14000].decode("latin1")
                header_records = int(field(label, "^IMAGE")) - 1
                fraction = .29 if product.startswith("HH050") else .415
                count = int(field(label, "LINES"))
                if len(data) >= (header_records + int(count * fraction)) * int(field(label, "RECORD_BYTES")):
                    break
        path.write_bytes(data)
    buf = path.read_bytes()
    label = buf[:14000].decode("latin1")
    assert field(label, "PRODUCT_ID") == product and field(label, "DATA_SET_ID") == DATASET
    assert field(label, "LINE_PREFIX_BYTES") == "68" and "BREALFMT='RIEEE'" in buf[:30000].decode("latin1")
    stride = int(field(label, "RECORD_BYTES"))
    head = (int(field(label, "^IMAGE")) - 1) * stride
    # Bytes 0..7 = line start ET (double), 8..11 = exposure ms (float).
    # The sample data are MSB integers but the binary prefix uses RIEEE.
    # Use a fixed prefix length regardless of the network chunk boundary.
    fraction = .29 if product.startswith("HH050") else .415
    nread = int(int(field(label, "LINES")) * fraction)
    records = np.ndarray((nread,), dtype=[("et", "<f8"), ("ms", "<f4")],
                         buffer=buf, offset=head, strides=(stride,))
    mid = records["et"] + records["ms"].astype(float) / 2000
    assert np.all(np.diff(mid) > 0)
    start = field(label, "START_TIME")
    stop = field(label, "STOP_TIME")
    assert abs(records[0]["et"] - sp.str2et(start)) < .00051
    # Diagnose long intervals only within the examined prefix. Do not infer
    # a cause or extrapolate the result to the rest of the image.
    gaps = np.diff(records["et"]) * 1000 - records["ms"][:-1]
    intervals = [dict(line=int(j)+1, timing=records[j-1:j+2].tobytes().hex(),
                      delayMs=round(gaps[j], 5)) for j in np.flatnonzero(gaps > 1)]
    return dict(file=product, orbit=int(field(label, "ORBIT_NUMBER")), detector=field(label, "DETECTOR_ID"),
                event=field(label, "EVENT_TYPE"), start=start, stop=stop, firstEt=float(records[0]["et"]),
                macro=int(field(label, "MACROPIXEL_SIZE")), samples=int(field(label, "LINE_SAMPLES")),
                lines=int(field(label, "LINES")), prefix=head, recordBytes=stride, nread=nread, intervals=intervals,
                labelHash=digest(buf[:int(field(label, "LABEL_RECORDS")) * stride])), mid, records


def match(data, et):
    product, mid, records = data
    assert sp.str2et(product["start"]) < et < sp.str2et(product["stop"])
    j = int(np.argmin(np.abs(mid - et)))
    assert 0 < j < len(mid) - 1
    # Preserve the 12 timing bytes for this row and its neighbours so the
    # nearest-midpoint calculation can be independently checked offline.
    return dict(line=j + 1, timing=records[j-1:j+2].tobytes().hex(),
                midpoint=sp.et2utc(mid[j], "ISOC", 6) + "Z",
                deltaMs=round((mid[j] - et) * 1000, 5))

def field_geometry(i):
    ik = -41211 - i
    _, ref, b, n, corners = sp.getfov(ik, 8)
    assert n == 4 and ref == FRAME and sp.gdpool(f"INS{ik}_FOCAL_LENGTH", 0, 1)[0] == F
    assert np.allclose(sp.gdpool(f"INS{ik}_PIXEL_SIZE", 0, 2), 7)
    assert sp.gdpool(f"INS{ik}_PIXEL_SAMPLES", 0, 1)[0] == 5184
    xy = corners[:, :2] * F / corners[:, 2:]
    points = np.array([xy[:2].mean(0), b[:2] * F / b[2], xy[2:].mean(0)])
    return dict(key=CODES[i], ik=ik, sensor=sp.bodc2n(ik), points=np.round(points, 6).tolist())


def project(t, target):
    eye = sp.spkpos("-41", t, "IAU_MARS", "NONE", "499")[0]
    ray = sp.pxform("IAU_MARS", FRAME, t) @ (target - eye)
    assert ray[2] > 0
    return F * ray[:2] / ray[2], eye


def crossing(t0, half, target, sensor, shell):
    points = np.array(sensor["points"])
    # Solve a separate continuous sight-line equation for each CCD.
    coeff = np.polyfit(points[:, 0], points[:, 1], 2)

    def residual(t):
        (x, y), _ = project(t, target)
        return y - np.polyval(coeff, x)

    left, right = t0 - half, t0 + half
    sign = residual(left)
    assert sign * residual(right) < 0
    for _ in range(38):
        t = (left + right) / 2
        if sign * residual(t) > 0:
            left = t
        else:
            right = t
    (x, y), eye = project(t, target)
    assert points[2, 0] < x < points[0, 0] and abs(residual(t)) < 1e-6
    rot = sp.pxform(FRAME, "IAU_MARS", t)

    def hit(dx):
        return sp.surfpt(eye, rot @ [x + dx, y, F], *shell)

    assert np.linalg.norm(hit(0.) - target) < 1e-7
    # Full 7 micrometre pitch, along the HRSC_HEAD x direction; no summing.
    sample = np.linalg.norm(hit(.0035) - hit(-.0035)) * 1000
    normal = sp.surfnm(*shell, target)
    look = eye - target
    return t, look, dict(key=sensor["key"], sec=round(t - t0, 7),
                         xy=np.round([x, y], 7).tolist(),
                         slant=round(np.linalg.norm(look), 6), step=round(sample, 5),
                         emission=round(np.degrees(sp.vsep(normal, look)), 6),
                         direction=np.round(sp.vhat(look), 10).tolist())


def scan(utc, half, step, target, radii, sensors, products):
    t0 = sp.str2et(utc)
    shell = radii * np.linalg.norm(target) / np.linalg.norm(sp.srfrec(499, *np.radians(TARGET)))
    events, views = [], {}
    for sensor in sensors:
        key = sensor["key"]
        t, views[key], event = crossing(t0, half, target, sensor, shell)
        if products:
            event["record"] = match(products[key], t)
        events.append(event)
    events.sort(key=lambda event: event["sec"])
    # Sparse image-space samples for continuous highlighting. Crossings above
    # use the original SPICE solution, independently of the browser spline.
    samples = [np.round(project(t0 + i, target)[0], 8).tolist() for i in range(-half, half + 1, step)]
    return dict(events=events, path=samples, duration=round(events[-1]["sec"] - events[0]["sec"], 6),
                convergence=round(np.degrees(sp.vsep(views["S1"], views["S2"])), 7))


def catalogue():
    query = ("SELECT TOP 1 obs_id,time_min,time_max FROM psa.epn_core WHERE "
             "granule_gid='MEX-M-HRSC-3-RDR-EXT9-V4.0:DATA' ORDER BY time_min DESC")
    target = ("SELECT obs_id,time_min,time_max FROM psa.epn_core WHERE "
              "granule_gid='MEX-M-HRSC-3-RDR-EXT9-V4.0:DATA' AND obs_id LIKE '%:HS331%'")
    for statement in (query, target):
        r = requests.get(PSA + "tap/sync", params=dict(REQUEST="doQuery", LANG="ADQL", FORMAT="csv",
                                                       QUERY=statement), timeout=120)
        r.raise_for_status()
        if "obs_id" not in r.text[:100]:
            raise ValueError("Unexpected TAP response")
        print(statement, list(csv.DictReader(io.StringIO(r.text))))


def write_json(path, data):
    path.write_bytes((json.dumps(data, separators=(",", ":"), allow_nan=False) + "\n").encode("ascii"))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cache", type=Path, default=Path("mex-cache"))
    parser.add_argument("--output", type=Path, default=Path("hrsc"))
    parser.add_argument("--images", action="store_true")
    parser.add_argument("--check-catalogue", action="store_true")
    args = parser.parse_args()
    cache, out = args.cache, args.output
    cache.mkdir(parents=True, exist_ok=True)
    out.mkdir(parents=True, exist_ok=True)
    sp.kclear()
    for key, expected in KERNELS.items():
        sp.furnsh(str(download(cache, ARCHIVES, key, expected)))
    radius, mola, bands = terrain(cache)
    sensors = [field_geometry(i) for i in range(9)]
    radii = sp.bodvrd("MARS", "RADII", 3)[1]
    ellipsoid = sp.srfrec(499, *np.radians(TARGET))
    lifted = sp.vhat(ellipsoid) * radius
    passes = []
    for orbit, utc, half, step, prefix in PASSES:
        products = {}
        if prefix:
            for sensor in sensors:
                key = sensor["key"]
                data = read_product(cache, prefix + key + "3.IMG")
                assert data[0]["orbit"] == orbit and data[0]["detector"] == sensor["sensor"]
                products[key] = data
        item = dict(orbit=orbit, utc=utc + "Z", et=sp.str2et(utc), half=half, step=step,
                    labels={key: row[0] for key, row in products.items()})
        for name, body in (("mola", lifted), ("ellipsoid", ellipsoid)):
            result = scan(utc, half, step, body, radii, sensors, products)
            print(orbit, name, result["duration"], result["convergence"],
                  " ".join(event["key"] for event in result["events"]))
            item[name] = result
        passes.append(item)
    write_json(out / "pass.json", dict(location=TARGET, axes=radii.tolist(), samples=mola,
               ellipsoidRadius=round(np.linalg.norm(ellipsoid), 8), molaRadius=round(radius, 8),
               sensors=sensors, passes=passes))
    photos = {}
    for name, (slug, expected) in PHOTOS.items():
        key = "_content/" + slug + "?width=1000"
        photos[name] = dict(url=FU + key, sha256=expected)
        if args.images:
            # Avoid question marks in local filenames on Windows.
            path = cache / (name + ".jpg")
            buf = path.read_bytes() if path.exists() else requests.get(FU + key, timeout=120).content
            if digest(buf) != expected:
                raise ValueError("Photo revision mismatch for " + name)
            (out / (name + ".jpg")).write_bytes(buf)
    write_json(out / "sources.json", dict(kernelRoots=ARCHIVES, meta=META, kernelSha256=KERNELS,
               mola=MOLA, bands=bands, psa=PRODUCT,
               check=dict(date="2026-12-26", gid="MEX-M-HRSC-3-RDR-EXT9-V4.0:DATA",
                          latest="HR999_0000_S23.IMG", time_min=2461110.2481106366, hs331Rows=0),
               press=FU + "_content/faq_info/index.html", credit="ESA/DLR/FU Berlin",
               licence="https://creativecommons.org/licenses/by-sa/3.0/igo/", unmodified=photos))
    sp.kclear()
    if args.check_catalogue:
        catalogue()


if __name__ == "__main__":
    main()
