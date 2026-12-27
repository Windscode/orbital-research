"""Repack numeric DISR EDR tables losslessly and recover nominal camera frames.

python -m pip install spiceypy==8.4.0 numpy==2.5.5
python huygens_disr.py --cache sources --download --out products
python huygens_disr.py --cache sources --check products

No image files are read or generated. Row order and each DN remain unchanged.
Credit: ESA/NASA/JPL/University of Arizona. PDS4, doi:10.17189/rx1a-ek51.
See docs/HUYGENS_DISR_V26.md for measurement limits and projection assumptions.
"""
import argparse
from hashlib import sha256
import json
import math
from pathlib import Path
import re
from urllib.request import urlopen
from xml.etree import ElementTree as ET

import numpy as np
import spiceypy as sp

PDS4 = "https://atmos.nmsu.edu/PDS/data/PDS4/Huygens/hpdisr_bundle/data_raw/IMAGER/TABLE_FORMAT/"
SPICE = {
    "HUYGENS_V02.TF": "https://spiftp.esac.esa.int/data/SPICE/HUYGENS/kernels/fk/HUYGENS_V02.TF",
    "HUYGENS_DISR_V02.TI": "https://spiftp.esac.esa.int/data/SPICE/HUYGENS/kernels/ik/HUYGENS_DISR_V02.TI",
    "pck00011.tpc": "https://naif.jpl.nasa.gov/pub/naif/generic_kernels/pck/pck00011.tpc",
}
FILES = {
    "HUYGENS_V02.TF": (22436, "75d427fafeca67afeead3cb0e0556174c3b6010de8abecfb2dddaed6571c0b2b"),
    "HUYGENS_DISR_V02.TI": (7838, "b3a2aa213463b874fff3b1dfafb575ecf7c88b9784d0874adf6e07548d362eec"),
    "pck00011.tpc": (131226, "3dff7b1dbeceaa01f25467767d3fa25816051c85d162d1edf04acb310ee28bb1"),
    "IMAGE_0466_06415_S_013_KM.LBL": (83992, "66cb114e856eb61dd0db52f04560b65fb644d6f20836aa9a7c6d29a027cccac9"),
    "IMAGE_0466_06415_S_013_KM.TAB": (366226, "f517eb8c3756d1312d4574349ea2f7094b4a72b6ea568687584f6565dfb3adbf"),
    "IMAGE_0466_06415_S_013_KM.xml": (76168, "fd5bfa3a5c6bd097fe0f1c4ca256736a5c66794168135ee62d65b1f4b2a785f9"),
    "IMAGE_0467_06415_S_013_KM.LBL": (63304, "94032966cbfab5a734843a5dd81cb682b350ca24e229ef296c0b67c0d5fa86d7"),
    "IMAGE_0467_06415_S_013_KM.TAB": (266770, "154db6505b29ac7c1902398683e3206d059510a66e07dfe85b7f966223156cb7"),
    "IMAGE_0467_06415_S_013_KM.xml": (56776, "52554b31af28b937f8348396879b54cd4e4d0566c17b947e759fa2d7493ef51c"),
    "IMAGE_0468_06415_S_013_KM.LBL": (77096, "93e4b318b51d48c7520583f4a604d15e781914497c540926aa3a3e2dbfa5586d"),
    "IMAGE_0468_06415_S_013_KM.TAB": (333074, "107a6abcd0ddf9e73823abc7cae8932d16fe69bc603b32f614802e613478c692"),
    "IMAGE_0468_06415_S_013_KM.xml": (69704, "fa4c907701746c67aaea90748900d12598f55e87c281c1e11bbb6840a6232e01"),
    "IMAGE_0619_07761_S_5300_M.LBL": (83992, "0ddab534878c853a4d5fa4849ea3cb79be7a0f6e3f049413d3b667385f85766c"),
    "IMAGE_0619_07761_S_5300_M.TAB": (366226, "318ca7ef5838d6633415cb46f6d4573431eb2c8b5bf1e967fd5a9596b9f4a11c"),
    "IMAGE_0619_07761_S_5300_M.xml": (76168, "7fcc66c91a309853b91888e10cfa0ffd67f555e83d244c26b0d85886e3585f12"),
    "IMAGE_0620_07761_S_5300_M.LBL": (63304, "97f26f8403e8ab5d97a69bb6b5c9f363d709c0eeef86637170eb70e9d478b60a"),
    "IMAGE_0620_07761_S_5300_M.TAB": (266770, "ee0b69e19b8a6aa476661e11132526a3ad3ad5f6e64a279c12e8d77fbb60beac"),
    "IMAGE_0620_07761_S_5300_M.xml": (56776, "b3e09513975ae65a175907b925c1085f6ec1ae31f9c124fdd45c71dd9889bd29"),
    "IMAGE_0621_07761_S_5300_M.LBL": (77096, "6129ccbc7a4bd6c137b7f70cbbc05ab1d2498cbe041951f894ae03bf0c387024"),
    "IMAGE_0621_07761_S_5300_M.TAB": (333074, "e3eabb3c2ab9266da2851789a3d1e17dcc5f6aebf32d826d01c6c91356ca0f3f"),
    "IMAGE_0621_07761_S_5300_M.xml": (69704, "c6da467d5eea74f5560e7690206a70c9574a03f7a2e8caff0a8a5c1407f12df1"),
}
CAPTURES = {"near": 619, "high": 466}
ORDER = ("SLI", "MRI", "HRI")
SATURATION = 519168


def url(name):
    if name in SPICE:
        return SPICE[name]
    return PDS4 + "IMAGE_" + name[6:8] + "XX/" + name


def acquire(cache, download):
    for name, (size, digest) in FILES.items():
        path = cache / name
        new = not path.exists() and download
        if new:
            with urlopen(url(name), timeout=120) as r:
                data = r.read(size + 1)
        else:
            data = path.read_bytes()
        if len(data) != size or sha256(data).hexdigest() != digest:
            raise ValueError(f"Unexpected archive bytes: {name}")
        if new:
            cache.mkdir(exist_ok=True, parents=True)
            with path.open("xb") as out:
                out.write(data)
        if name in SPICE:
            sp.furnsh(str(path))


def camera(band):
    # The IK has a +Y width reference and a +Z optical axis. Use the FK
    # to convert one axis and the four rectangular FOV corners to probe axes.
    code = -150101 - ORDER.index(band)
    shape, frame, bore, n, corners = sp.getfov(code, 4)
    if shape != "RECTANGLE" or n != 4 or frame != "HUYGENS_DISR_" + band:
        raise ValueError("Unexpected camera frame")
    matrix = sp.pxform(frame, "HUYGENS_PROBE", 0.)
    axis = matrix @ bore
    np.testing.assert_allclose(matrix[:, 1], [0., 1., 0.], rtol=0, atol=1e-14)
    angles = np.rad2deg(np.arctan2(np.abs(corners[:, :2]), corners[:, 2:]))
    np.testing.assert_allclose(angles, np.tile(angles[0], (4, 1)), rtol=0, atol=1e-10)
    return dict(instrument=code, frame=frame, boresight=axis.round(13).tolist(),
                depressionDeg=round(math.degrees(math.atan2(-axis[0], axis[2])), 9),
                halfWidthDeg=round(float(angles[0, 1]), 9),
                halfHeightDeg=round(float(angles[0, 0]), 9),
                corners=(corners @ matrix.T).round(13).tolist())


def read_product(base, cache):
    stem = cache / base
    pds3 = stem.with_suffix(".LBL").read_text(encoding="ascii")
    pds4 = ET.parse(stem.with_suffix(".xml")).getroot()

    def val(key):
        m = re.search(r"^[ \t]*" + re.escape(key) + r'\s*=\s*"?([^"\s]+)', pds3, re.M)
        if m is None:
            raise ValueError(f"{key} not in PDS3 label")
        return m[1]

    def number(key):
        return float(val("HUYGENS:" + key))

    def pair(key):
        return [number(key + "_START"), number(key + "_END")]

    if val("PRODUCT_TYPE") != "EDR" or val("LAMP_STATE") != "0000":
        raise ValueError("Expected unilluminated EDR observations")
    start, stop = val("START_TIME")+"Z", val("STOP_TIME")+"Z"
    if start != pds4.findtext(".//{*}start_date_time") or stop != pds4.findtext(".//{*}stop_date_time"):
        raise ValueError("Time mismatch between PDS labels")
    alt = pair("SPACECRAFT_ALTITUDE")
    if alt[0] != alt[1]:
        raise ValueError("Altitude varies during observation")
    times = [float(val("NATIVE_START_TIME")), float(val("NATIVE_STOP_TIME"))]
    ms = float(val("EXPOSURE_DURATION"))
    if abs((times[1] - times[0])*1e3 - ms) > 1e-6:
        raise ValueError("Inconsistent native times")
    sequence = dict(startUtc=start, stopUtc=stop, nativeSeconds=times,
                    altitudeKm=alt[0], predictedKm=number("PREDICTED_ALTITUDE"),
                    exposureMs=ms, azimuthDeg=pair("AZIMUTH_NORTH"),
                    solarAzimuthDeg=pair("AZIMUTH"), eastTiltDeg=pair("EW_TILT_ANGLE"),
                    rpm=float(val("SPIN_RATE")), lampState=val("LAMP_STATE"))
    # PDS3 RECORD_BYTES excludes one byte of each CRLF. PDS4 describes the
    # actual physical stride, the offset and the location of every integer.
    table = pds4.find(".//{*}Table_Character")
    rows = int(table.findtext("{*}records"))
    offset = int(table.findtext("{*}offset"))
    stride = int(table.findtext(".//{*}record_length"))
    raw = stem.with_suffix(".TAB").read_bytes()
    if len(raw) != offset + rows * stride or offset != 3 * stride or rows != 256:
        raise ValueError("Unexpected table dimensions")
    fields = table.findall(".//{*}Field_Character")
    width = len(fields) - 1
    if width != int(val("COLUMNS")) - 1 or rows != int(val("ROWS")):
        raise ValueError("Inconsistent pixel array")
    cols = []
    for i, field in enumerate(fields):
        start = int(field.findtext("{*}field_location")) - 1
        end = start + int(field.findtext("{*}field_length"))
        values = [int(raw[j+start:j+end]) for j in range(offset, len(raw), stride)]
        if i == 0:
            if field.findtext("{*}name") != "ROW" or values != list(range(1, 257)):
                raise ValueError("The first column must be a row counter")
        else:
            cols.append(values)
    dn = np.asarray(cols, dtype=np.int64).T
    if dn.min() <= 0 or dn.max() >= SATURATION:
        raise ValueError("Revisit missing or saturated samples")
    # A three-byte record for each original integer, in transmitted table order.
    raw_bytes = b"".join(int(d).to_bytes(3, "little") for d in dn.flat)
    # The first and last rows contain corrupted pixels (DISR guide p.68).
    # Preserve all DN, using only the inner 254 rows for display percentiles.
    stats = np.percentile(dn[1:-1], [1, 99], method="nearest")
    band = val("IMAGE_ID")
    meta = dict(band=band, number=int(val("SEQUENCE_NUMBER")), width=width, height=rows,
                lid=pds4.findtext(".//{*}logical_identifier"), **camera(band),
                min=int(dn.min()), max=int(dn.max()), p01=int(stats[0]), p99=int(stats[1]),
                missing=0, saturated=0, excludedRows=[1, 256], tableUrl=url(base+".TAB"), labelUrl=url(base+".LBL"),
                xmlUrl=url(base+".xml"), recordBytes=stride, tableOffset=offset,
                sha256=sha256(raw_bytes).hexdigest())
    return sequence, meta, raw_bytes


def triplet(key, first, cache):
    parts = {}
    times = None
    for index in range(first, first+3):
        base = next(name[:-4] for name in FILES if name.startswith(f"IMAGE_{index:04d}_"))
        sequence, frame, values = read_product(base, cache)
        if times is not None and sequence != times:
            raise ValueError(f"Asynchronous triplet at {base}")
        times = sequence
        parts[frame["band"]] = (frame, values)
    out = bytearray()
    labels = {}
    for channel in ORDER:
        label, source = parts[channel]
        labels[channel] = dict(offsetBytes=len(out), **label)
        out.extend(source)
    return dict(id=key, **times, frames=labels, bytes=len(out), sha256=sha256(out).hexdigest()), bytes(out)


def build(cache):
    radii = sp.bodvrd("TITAN", "RADII", 3)[1]
    labels, files = {}, {}
    for key, first in CAPTURES.items():
        labels[key], files[key+".bin"] = triplet(key, first, cache)
    meta = dict(version=1, format="uint24le", frame="HUYGENS_PROBE",
                toolkit=sp.tkvrsn("TOOLKIT"), spiceypy=sp.__version__,
                titanRadiiKm=radii.tolist(), sphereRadiusKm=round(float(np.mean(radii)), 4),
                bundle="urn:nasa:pds:hp_disr::1.0", doi="10.17189/rx1a-ek51",
                credit="ESA/NASA/JPL/University of Arizona, DISR team, NASA PDS Atmospheres Node",
                captures=labels, inputs=[dict(url=url(name), bytes=size, sha256=digest)
                                        for name, (size, digest) in FILES.items()])
    files["index.json"] = (json.dumps(meta, indent=2, allow_nan=False)+"\n").encode()
    return files


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cache", type=Path, default=Path("sources"))
    parser.add_argument("--download", action="store_true")
    dest = parser.add_mutually_exclusive_group(required=True)
    dest.add_argument("--out", type=Path)
    dest.add_argument("--check", type=Path)
    args = parser.parse_args()
    try:
        acquire(args.cache, args.download)
        files = build(args.cache)
    finally:
        sp.kclear()
    for name, data in files.items():
        if args.check:
            if data != (args.check/name).read_bytes():
                raise ValueError(f"Changed product: {name}")
        else:
            args.out.mkdir(exist_ok=True, parents=True)
            (args.out/name).write_bytes(data)
        print(name, len(data), sha256(data).hexdigest())


if __name__ == "__main__":
    main()
