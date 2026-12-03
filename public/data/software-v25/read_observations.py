"""Re-read one Cassini WAC frame and one Gaia DR3 cone from their archived files.

Run beside the files with Python 3.9+. Add --images for tone-mapped, lossless
WebP previews (requires Pillow). Scientific outputs use the original samples.
"""
import argparse
import csv
import json
import math
import re
import struct
from pathlib import Path


HERE = Path(__file__).resolve().parent
WEB = "/data/software-v25/"
EXPOSURE = "W1866600688_1"


def read_vicar(name):
    blob = (HERE / name).read_bytes()
    length = int(re.match(rb"LBLSIZE=\s*(\d+)", blob)[1])
    label = blob[:length].decode("ascii").rstrip("\x00 ")
    fields = dict(re.findall(r"\b([A-Z0-9_]+)=\s*('[^']*'|[^\s\x00]+)", label))
    return blob, fields, length


def plane_row(name, row):
    blob, fields, header_size = read_vicar(name)
    assert fields["NB"] == "1" and fields["ORG"] == "'BSQ'"
    nx, ny = int(fields["NS"]), int(fields["NL"])
    if not 1 <= row <= ny:
        raise ValueError("Row outside file")
    record_length = int(fields["RECSIZE"])
    binary_headers, prefix = int(fields["NLB"]), int(fields["NBB"])
    assert len(blob) == header_size + (ny + binary_headers) * record_length
    start = header_size + (binary_headers + row - 1) * record_length + prefix
    if fields["FORMAT"] == "'BYTE'":
        return list(blob[start:start + nx])
    assert fields["FORMAT"] == "'REAL'" and fields["REALFMT"] == "'RIEEE'"
    return list(struct.unpack_from(f"<{nx}f", blob, start))


def make_images():
    from PIL import Image

    for suffix, name in [("", "iss-dn.webp"), ("_CALIB", "iss-iof.webp")]:
        blob, fields, header_size = read_vicar(EXPOSURE + suffix + ".IMG")
        nx, ny = int(fields["NS"]), int(fields["NL"])
        record = int(fields["RECSIZE"])
        base = header_size + int(fields["NLB"]) * record + int(fields["NBB"])
        pixels = bytearray(nx * ny)
        for y in range(ny):
            offset = base + y * record
            if suffix:
                values = struct.unpack_from(f"<{nx}f", blob, offset)
                mapped = (round(255 * math.sqrt(max(0, min(1, n / 0.32)))) for n in values)
            else:
                values = blob[offset:offset + nx]
                mapped = (round(255 * max(0, min(1, (n - 28) / 227))) for n in values)
            pixels[y*nx:(y+1)*nx] = bytes(mapped)
        Image.frombytes("L", (nx, ny), bytes(pixels)).save(HERE / name, lossless=True)


def cassini():
    meta = json.loads((HERE / "opus-metadata.json").read_bytes())
    times = meta["General Constraints"]
    profiles = []
    for row in (256, 512, 768):
        profiles.append({"row": row, "dn": plane_row(EXPOSURE + ".IMG", row),
                         "iof": [round(x, 9) for x in plane_row(EXPOSURE + "_CALIB.IMG", row)]})
    return {
        "width": 1024, "height": 1024,
        "images": {"raw": WEB + "iss-dn.webp", "calibrated": WEB + "iss-iof.webp"},
        "profiles": profiles, "defaults": {"row": 512, "column": 512},
        "units": {"raw": "DN", "calibrated": "I/F"},
        "observation": {
            "product": EXPOSURE, "opusId": "co-iss-w1866600688", "camera": "Cassini ISS / WAC",
            "target": times["target"], "startUtc": times["time1"] + "Z", "stopUtc": times["time2"] + "Z",
            "exposureSeconds": float(times["observationduration"]), "filters": ["CL1", "VIO"],
            "calibration": "CISSCAL 4.0beta · stage 10",
            "encoding": "原片归档为 8 位 BYTE。外标签注明 DATA_CONVERSION_TYPE=TABLE，255 是归档编码的上限。判断探测器是否饱和还要查仪器转换表与质量记录。",
            "orientation": "行列从 1 开始。保留归档图像的行列顺序，第一行在上方。",
            "rendering": "DN 在 28–255 间线性显示，I/F 在 0–0.32 间作平方根拉伸。两幅图的亮度标尺不同。",
            "recordNote": "此标定文件的外置 PDS3 标签把图像指向第 2 条记录。文件内 VICAR 头给出 NLB=1，在 4096 字节文本头后还有一整条二进制头，实际像元从第 3 条记录起。按内标逐行读取后恰好得到 1024 行。",
            "source": "https://opus.pds-rings.seti.org/opus/api/metadata/co-iss-w1866600688.json",
            "credit": "NASA / JPL-Caltech / Space Science Institute · PDS Ring-Moon Systems Node"
        }
    }


def number(text):
    return None if text == "" else float(text)


def gaia():
    stars = []
    with (HERE / "gaia-m67-dr3.csv").open(encoding="utf-8", newline="") as file:
        for r in csv.DictReader(file):
            stars.append({
                "id": r["source_id"], "ra": number(r["ra"]), "dec": number(r["dec"]),
                "pmra": number(r["pmra"]), "pmdec": number(r["pmdec"]), "g": number(r["phot_g_mean_mag"]),
                "color": number(r["bp_rp"]), "parallax": number(r["parallax"]),
                "parallaxError": number(r["parallax_error"]), "ruwe": number(r["ruwe"])
            })
    motion_ra, motion_dec = -10.94, -2.95
    distances = [math.hypot(s["pmra"]-motion_ra, s["pmdec"]-motion_dec)
                 for s in stars if s["pmra"] is not None and s["pmdec"] is not None]
    return {
        "center": {"ra": 132.825, "dec": 11.8, "radiusDeg": 0.2},
        "motionCenter": {"pmra": motion_ra, "pmdec": motion_dec},
        "stars": stars, "cuts": [{"radius": r, "count": sum(d <= r for d in distances)} for r in (0.5, 1, 2)],
        "withMotion": len(distances), "missingMotion": len(stars)-len(distances),
        "withColor": sum(s["color"] is not None for s in stars),
        "attribution": "ESA / Gaia / DPAC · NASA/IPAC IRSA · Gaia DR3",
        "units": {"ra": "deg", "dec": "deg", "pmra": "mas/yr", "pmdec": "mas/yr", "parallax": "mas", "g": "mag", "color": "mag"},
        "selection": "ICRS，参考历元 J2016.0，G < 18。pmra 已含 cos δ。自行圆心取自 M67 的 DR2 研究并四舍五入，圈选只表示两个自行分量接近。",
        "literature": "https://doi.org/10.3847/1538-4357/aae8dd",
        "source": "https://irsa.ipac.caltech.edu/Missions/gaia.html"
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--images", action="store_true")
    args = parser.parse_args()
    for name, dataset in [("cassini-frame.json", cassini()), ("gaia-field.json", gaia())]:
        with (HERE / name).open("w", encoding="utf-8", newline="\n") as out:
            json.dump(dataset, out, ensure_ascii=False, allow_nan=False, separators=(",", ":"))
            out.write("\n")
    if args.images:
        make_images()
