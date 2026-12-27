"""Viking 1 stereo ranging from six PDS EDR scans, Python 3.10+.

From the repository root:
  python public/repro/viking_stereo.py --light
  python -m pip install numpy scipy requests
  python public/repro/viking_stereo.py --check --cache viking-cache
  python public/repro/viking_stereo.py --out rebuilt --cache viking-cache

--light uses only the standard library and the published files. A full
check downloads ~6.3 MB once. It independently derives camera vectors and
runs the bidirectional near-field matcher (no trained model). The 34 points
read off the two printed USGS maps are NOT used to tune the cloud or its
vertical datum. Those figures were made from the same two photographs.

Guinness, E. A. (1997), NASA PDS, VL1/VL2-M-LCS-2-EDR-V1.0
https://doi.org/10.17189/1520097
https://pds-geosciences.wustl.edu/viking/vl1_vl2-m-lcs-2-edr-v1/vl_0001/geom/geominfo.htm
Moore et al. (1987), USGS Professional Paper 1389, Figures 5, 103, 107
https://pubs.usgs.gov/pp/1389/report.pdf
"""
from argparse import ArgumentParser
from collections import Counter
import hashlib
import json
import math
from pathlib import Path
import re
import statistics
import struct
import time
import zlib

PDS = "https://pds-geosciences.wustl.edu/viking/vl1_vl2-m-lcs-2-edr-v1/vl_0001/"
OUTPUT = Path("public/data/viking")
FILES = {
    "11D185.BB2": "479936ca8f9fa0645bfc3cdeb6963899c74c64d298734ded05f1f95e7edc90fe",
    "12D186.BB2": "2557d45d5af914f65c8497ec00cda33b5e17b0f516efe83e0062e9b093548008",
    "11A018.SUR": "6e52a118ba1b78df97be23be4516961a40ab6ac2d81269dab51b584c4cf67438",
    "12A002.SUR": "e0b4e100ab75205c8f30b8787619609148f9c3d7cfa0dcec8dc46fc515d17e83",
    "11A156.BB4": "a7617f53e9696732bc83f68728f13551a9eab78ccf4981692b00c9952619a7a2",
    "12A116.BB4": "009213f4723de5722f577c21764aa0975369ad8805afb005774fd8b713859f88",
}
# Products, 1-based EDR crop origins x1,x2,y, common size, last usable
# sample within the crop. The last 45 samples in the BB2 pair are repeated
# reads of a single direction, 751..795 inclusive. Retain column 751 once.
WINDOWS = {
    "trenches": ("11D185.BB2", "12D186.BB2", 1, 1, 1, 795, 512, 751),
    "survey": ("11A018.SUR", "12A002.SUR", 1561, 66, 1, 900, 512, 900),
    "ridge": ("11A156.BB4", "12A116.BB4", 1765, 1, 120, 426, 334, 426),
}
# Feature candidates chosen visually. A patch score is for local comparison
# only. Pixel coordinates are one-based in the original file, not the crop.
PICKS = {
    "trenches": [[519, 203, 505, 294], [343, 177, 317, 240], [603, 158, 623, 253],
                 [301, 151, 306, 204], [443, 78, 501, 138]],
    "survey": [[2177, 164, 701, 164], [2165, 165, 688, 165], [2191, 166, 715, 166],
               [2217, 220, 716, 221], [1996, 346, 424, 335]],
    "ridge": [[1905, 230, 101, 231], [1867, 233, 62, 233], [1946, 234, 143, 235],
              [2024, 396, 146, 398], [2130, 293, 318, 294]],
}
# Approximate map read-offs in raster pixels u right/v down, 255 dpi. To
# inspect Figure 103 run pdftoppm -singlefile -r 255 -png -f 194 -l 194
# -x 1115 -y 688 -W 975 -H 610 report.pdf fig103. For Figure 107 use
# page 196 and crop 225,815,767,608. Tick tables: Y_L,Z_L metres then u,v.
# Points: u,v then X_L metres. Sample legible labelled dots only. Finite
# scans of dots and axis labels limit precision; no plot image is shipped.
TICKS = {
    "103": [[-.9, 2.2, 97, 331], [-.9, 2.3, 185, 287], [-.9, 2.4, 274, 242],
            [-.9, 2.5, 364, 195], [-.9, 2.6, 453, 149], [-1.1, 2.2, 186, 510],
            [-1.1, 2.3, 275, 466], [-1.2, 2.5, 498, 466], [-1.3, 2.7, 722, 465]],
    "107": [[-1.3, 2.6, 73, 296], [-1.3, 2.7, 160, 248], [-1.3, 2.8, 249, 200],
            [-1.3, 2.9, 337, 151], [-1.3, 3, 424, 104], [-1.4, 2.6, 120, 384],
            [-1.5, 2.6, 167, 473], [-1.6, 2.7, 304, 511], [-1.7, 2.8, 439, 555]],
}
MARKS = {
    "103": [[217, 324, .958], [243, 316, .938], [318, 289, .952], [360, 233, .967],
            [408, 275, .962], [338, 324, .969], [433, 354, .941], [402, 394, .948],
            [612, 324, .971], [646, 327, .983], [692, 326, .987], [708, 343, .961],
            [722, 284, .961], [824, 312, .953]],
    "107": [[184, 370, .931], [187, 307, .927], [247, 266, .950], [277, 316, .944],
            [277, 350, .936], [258, 389, .943], [314, 297, .946], [374, 238, .939],
            [387, 320, .937], [411, 356, .918], [439, 271, .925], [472, 310, .943],
            [512, 273, .929], [531, 310, .917], [550, 332, .908], [499, 353, .901],
            [522, 412, .908], [488, 443, .901], [635, 373, .904], [230, 434, .914]],
}
# LSCS used by Moore et al., Fig. 5. Deck centre as origin, +X down,
# +Y left, +Z forward. Equivalent to the nominal PDS LACS values after
# translation by 1.096 m in X. These are rounded camera-axis coordinates.
CAM = ((-.487, .411, .472), (-.487, -.411, .472))
RAD = math.pi/180


def check(ok, message):
    if not ok:
        raise ValueError(message)


def sha(b):
    return hashlib.sha256(b).hexdigest()


def header(b, name):
    return re.search(rb"(?m)^\s*"+re.escape(name.encode())+rb'\s*=\s*"?([^"<\r\n]+)',
                     b[:4200]).group(1).decode().strip()


def read(cache, file, camera, x, y, w, h, usable):
    import requests
    sub = file[2:4]+"XX"
    url = PDS+sub+"/"+file
    path = cache/file
    if not path.exists():
        for i in range(3):
            try:
                r = requests.get(url, timeout=60)
                r.raise_for_status()
                check(sha(r.content) == FILES[file], file+" download checksum")
                path.write_bytes(r.content)
                break
            except requests.RequestException:
                if i == 2:
                    raise
                time.sleep(2**i)
    data = path.read_bytes()
    check(sha(data) == FILES[file], file+" source checksum")

    def get(k):
        return header(data, k)

    lines, samples = int(get("LINES")), int(get("LINE_SAMPLES"))
    block = int(get("RECORD_BYTES"))
    start = (int(get("^IMAGE"))-1)*block
    hist = (int(get("^HISTOGRAM"))-1)*block
    check(get("PDS_VERSION_ID") == "PDS3" and get("SAMPLE_BIT_MASK") == "2#11111100#"
          and get("SAMPLE_TYPE") == "UNSIGNED_INTEGER" and get("SAMPLE_BITS") == "8"
          and get("DATA_SET_ID") == "VL1/VL2-M-LCS-2-EDR-V1.0", "EDR format")
    check(get("INSTRUMENT_NAME") == "CAMERA_"+str(camera+1) and
          get("PRODUCT_ID") == file.replace(".", "-") and get("SPACECRAFT_NAME") ==
          "VIKING_LANDER_1", file+" identification")
    check(block == samples and lines == 512 and len(data) == block*int(get("FILE_RECORDS"))
          and x+w-1 <= samples and y+h-1 <= lines, "scan size")
    image = data[start:start+lines*block]
    check(sum(image) == int(get("CHECKSUM")) and all(v % 4 == 0 for v in image), "checksum")
    counts = Counter(image)
    check(tuple(counts[i] for i in range(256)) == struct.unpack_from(">256i", data, hist), "histogram")
    missing = [j+1 for j in range(samples) if not any(image[j::samples])]
    check(len(missing) == int(get("MISSING_SAMPLES")) and
          all(j < x or j >= x+w for j in missing), "missing sample")
    repeat = int(get("START_RESCAN_NUMBER"))
    total = int(get("TOTAL_RESCAN_NUMBER"))
    if total:
        check(repeat+total-1 == samples and x+usable-1 <= repeat, "repeated reads")
    tile = b"".join(image[j*block+x-1:j*block+x-1+w] for j in range(y-1, y-1+h))
    meta = {"file": file, "url": url, "sha256": FILES[file], "start": get("START_TIME"),
            "end": get("STOP_TIME"), "sol": int(get("PLANET_DAY_NUMBER")),
            "az": float(get("START_AZIMUTH")), "el": float(get("CENTER_ELEVATION")),
            "step": float(get("SAMPLING_PARAMETER_INTERVAL")), "diode": get("FILTER_NAME"),
            "gain": int(get("GAIN_NUMBER")), "offset": int(get("OFFSET_NUMBER")),
            "samples": samples, "rescan": [repeat, total], "missing": missing,
            "checksum": sum(image), "origin": [x, y]}
    return meta, tile


def angles(k, x, y, frame, lib=math):
    # EDR line numbers start at the top. These three pairs all use the
    # nominal sampling interval for their diode, so D = 0 (PDS Eq. 2).
    step = frame["step"]
    check((frame["diode"], step) in {("SURVEY", .12), ("BB2", .04), ("BB4", .04)}, "diode")
    e = (frame["el"]+step*(256.5-y)+(-.18, -.07)[k])*RAD
    a = (frame["az"]+step*(x-1)+(-81.29, 95.30)[k])*RAD
    side = -1 if frame["diode"] == "SURVEY" else 1
    # The sign applies to the entire parenthesised difference, as confirmed
    # by Moore et al. Eq. 18. Coning vanishes at zero elevation.
    a += side*((math.atan if lib is math else lib.arctan)(math.tan(.48*RAD)/lib.cos(e))-.48*RAD)
    return a, e


def horizontal(pick, frames):
    # Guinness, Eqs. 11-16. A uses camera 2, B camera 1.
    b, e = angles(0, *pick[:2], frames[0])
    a, _ = angles(1, *pick[2:], frames[1])
    f = -.822*math.cos(a)/math.sin(b-a)
    return [-.487-f*math.tan(e), .411+f*math.sin(b), .472-f*math.cos(b)]


def rays(k, x, y, frame):
    import numpy as np
    a, e = angles(k, x, y, frame, np)
    return np.stack((-np.sin(e), np.sin(a)*np.cos(e), -np.cos(a)*np.cos(e)), axis=-1)


def tie(pick, frames):
    import numpy as np
    a, b = np.asarray(CAM)
    u, v = (rays(i, *pick[2*i:2*i+2], frames[i]) for i in [0, 1])
    s, t = np.linalg.lstsq(np.column_stack((u, -v)), b-a, rcond=None)[0]
    check(min(s, t) > 0, "behind cameras")
    p, q = a+s*u, b+t*v
    return {"pick": pick, "ranges": [round(float(w), 8) for w in (s, t)],
            "missMm": round(float(np.linalg.norm(p-q)*1000), 6),
            "midpoint": np.round(.5*(p+q), 8).tolist(),
            "pds": [round(v, 8) for v in horizontal(pick, frames)]}


def project_near(k, q, frame):
    """Project LSCS points to the one-based BB2 pair only."""
    import numpy as np
    x, y, z = np.moveaxis(q-CAM[k], -1, 0)
    e = np.arctan2(-x, np.hypot(y, z))
    a = np.arctan2(y, -z) % (2*math.pi)
    az0 = (frame["az"]+(-81.29, 95.30)[k])*RAD+np.arctan(math.tan(.48*RAD)/np.cos(e))-.48*RAD
    return ((a-az0)/(.04*RAD)+1, 256.5-(e/RAD+30-(-.18, -.07)[k])/.04)


def place(k, dirs, height):
    import numpy as np
    d = (.487+height)/dirs[..., 0]
    return np.asarray(CAM[k])+dirs*d[..., None]


def correlation(a, b, side):
    import numpy as np
    from scipy.ndimage import uniform_filter

    def mean(z):
        return uniform_filter(z, side)
    a1, b1 = mean(a), mean(b)
    aa, bb = np.maximum(0, mean(a*a)-a1*a1), np.maximum(0, mean(b*b)-b1*b1)
    ab = mean(a*b)-a1*b1
    return ab/np.sqrt((aa+.15)*(bb+.15)), np.minimum(aa, bb)


def estimate(k, frames, strips):
    """Plane sweep and normalised correlation in the original camera grid.

    Use a plane as the local warp within each correlation patch, NOT as
    one surface describing the whole sample area. Never fill a failed cell.
    """
    import numpy as np
    from scipy.ndimage import map_coordinates
    a, b = strips[::1-2*k]
    yy, xx = np.mgrid[2:513:2, 2:752:2]
    v = rays(k, xx, yy, frames[k])
    raw = a[yy-1, xx-1]
    depths = np.arange(650, 1111, 4)
    cost = np.zeros((*xx.shape, len(depths)), np.float32)
    variance = cost.copy()
    for j, d in enumerate(depths):
        u, w = project_near(1-k, place(k, v, d/1000), frames[1-k])
        estimate = map_coordinates(b, [w-1, u-1], order=1, mode="nearest")
        big, s = correlation(raw, estimate, 11)
        small, _ = correlation(raw, estimate, 7)
        valid = (u > 11) & (u < 740) & (w > 11) & (w < 502)
        cost[:, :, j] = np.where(valid, .5*(small+big), -2)
        variance[:, :, j] = s
    at = np.argmax(cost, axis=-1)
    ii, jj = np.indices(at.shape)
    best = cost[ii, jj, at]
    signal = variance[ii, jj, at]
    lo = cost[ii, jj, np.maximum(at-1, 0)]
    hi = cost[ii, jj, np.minimum(at+1, len(depths)-1)]
    offset = .5*(hi-lo)/np.maximum(1e-5, 2*best-lo-hi)
    depth = depths[at]+np.clip(offset, -.5, .5)*4
    distant = np.abs(at[:, :, None]-np.arange(len(depths))) >= 7
    second = np.max(cost, axis=-1, where=distant, initial=-2)
    keep = (at > 0) & (at < len(depths)-1) & (xx > 11) & (xx < 740) & (yy > 11) & (yy < 502)
    keep &= (best > .55) & (best-second > .08) & (signal > 2.4**2)
    return depth, keep, v


def markers(cloud):
    import numpy as np
    from scipy.spatial import cKDTree
    tree = cKDTree(cloud[:, 1:])
    result = {}
    for name, tick in TICKS.items():
        f = np.array(tick)
        t = np.column_stack((f[:, 2:], np.ones(len(f))))
        coeff = np.linalg.lstsq(t, f[:, :2], rcond=None)[0]
        rms = 1000*np.mean((t@coeff-f[:, :2])**2)**.5
        points = []
        for u, v, printed in MARKS[name]:
            yz = np.round([u, v, 1]@coeff, 6)
            distances, ids = tree.query(yz, k=5)
            check(distances.max() <= .025, "No nearby surface support")
            mm = int(round(float(np.median(cloud[ids, 0]))*1000))
            points.append([*yz.tolist(), round(printed*1000), mm, round(float(distances.max())*1000, 2)])
        residual = np.array([q[3]-q[2] for q in points])
        result[name] = {"points": points, "tickFitMm": round(float(rms), 3),
                        "medianMm": float(np.median(residual)),
                        "medianAbsMm": float(np.median(np.abs(residual))),
                        "maxAbsMm": int(np.max(np.abs(residual)))}
    return result


def recover(frames, images):
    import numpy as np
    from scipy.ndimage import gaussian_filter, median_filter
    check(all(f["rescan"] == [751, 45] and f["el"] == -30 and f["diode"] == "BB2"
              and f["step"] == .04 for f in frames), "near cameras")
    scans = [np.frombuffer(b, dtype=np.uint8).reshape(512, 795) for b in images]
    repeats = [round(float(np.mean(np.var(q[:, 750:], axis=1))**.5), 6) for q in scans]
    strips = [gaussian_filter(q[:, :751].astype(float), .69) for q in scans]
    depth, keep, v = estimate(0, frames, strips)
    reverse, valid, _ = estimate(1, frames, strips)
    u, w = project_near(1, place(0, v, depth/1000), frames[1])
    i = np.rint((w-2)/2).astype(int).clip(0, depth.shape[0]-1)
    j = np.rint((u-2)/2).astype(int).clip(0, depth.shape[1]-1)
    difference = np.abs(reverse[i, j]-depth)
    keep &= valid[i, j] & (difference < 12) & (np.abs(median_filter(depth, 3)-depth) < 13)
    grid = np.where(keep, np.rint(depth), 0).astype("<u2")
    # Cross-check printed maps on what the browser actually received.
    cloud = place(0, v, grid/1000)[keep]
    return grid.tobytes(), {"count": len(cloud), "repeatRms": repeats, "figures": markers(cloud),
                            "medianReverseMm": round(float(np.median(difference[keep])), 4)}


def build(key, cache):
    prod1, prod2, x1, x2, y, w, h, use = WINDOWS[key]
    frames, images = zip(read(cache, prod1, 0, x1, y, w, h, use),
                         read(cache, prod2, 1, x2, y, w, h, use))
    data = b"".join(images)
    meta = {"width": w, "height": h, "usable": use, "frames": list(frames),
            "ties": [tie(q, frames) for q in PICKS[key]]}
    if key == "trenches":
        heights, meta["cloud"] = recover(frames, images)
        data += heights
    meta["rawSha256"] = sha(data)
    return data, meta


def light(key, folder, meta):
    b = (folder/(key+".bin")).read_bytes()
    check(sha(b) == meta["sha256"] and len(b) == meta["bytes"], "published checksum")
    raw = zlib.decompress(b)
    n = meta["width"]*meta["height"]
    check(sha(raw) == meta["rawSha256"] and len(raw) == 2*n+(192000 if key == "trenches" else 0),
          "raw checksum or size")
    for k, f in enumerate(meta["frames"]):
        check(f["sha256"] == FILES[f["file"]], "input digest")
        tile = raw[k*n:(k+1)*n]
        check(all(v % 4 == 0 for v in tile), "stored data numbers")
        if key == "trenches":
            check(sum(tile) == f["checksum"], "full frame")
            vals = [statistics.pvariance(tile[j*795+750:(j+1)*795]) for j in range(512)]
            check(abs(statistics.mean(vals)**.5-meta["cloud"]["repeatRms"][k]) < 1e-6, "repeat RMS")
    for pick, t in zip(PICKS[key], meta["ties"], strict=True):
        check(pick == t["pick"] and math.dist(horizontal(pick, meta["frames"]), t["pds"]) < 1e-7,
              "PDS horizontal intersection")
    if key == "trenches":
        grid = struct.unpack_from("<96000H", raw, 2*n)
        check(sum(v > 0 for v in grid) == meta["cloud"]["count"], "cloud size")
        check(all(v == 0 or 650 <= v <= 1110 for v in grid), "cloud bounds")
    print(key, len(b), "bytes,", len(meta["ties"]), "ties", meta.get("cloud", {}).get("count", ""))


def main():
    parser = ArgumentParser(description=__doc__)
    group = parser.add_mutually_exclusive_group(required=True)
    group.add_argument("--light", action="store_true")
    group.add_argument("--check", action="store_true")
    group.add_argument("--out", type=Path)
    parser.add_argument("--cache", type=Path, default=Path("viking-cache"))
    a = parser.parse_args()
    folder = a.out or OUTPUT
    if not a.light:
        a.cache.mkdir(parents=True, exist_ok=True)
    if a.out:
        folder.mkdir(parents=True, exist_ok=True)
    path = folder/"stereo.json"
    cards = {} if a.out else json.loads(path.read_text(encoding="utf8"))
    for name in WINDOWS:
        if not a.light:
            raw, meta = build(name, a.cache)
            if a.out:
                payload = zlib.compress(raw, level=9)
                (folder/(name+".bin")).write_bytes(payload)
                cards[name] = {**meta, "bytes": len(payload), "sha256": sha(payload)}
            else:
                # Different zlib versions may compress to different bytes.
                saved = {k: v for k, v in cards[name].items() if k not in ("bytes", "sha256")}
                check(meta == saved, name+" rebuild differs. Check source and package versions.")
        light(name, folder, cards[name])
    if a.out:
        path.write_text(json.dumps(cards, indent=2, allow_nan=False)+"\n", encoding="utf8")


if __name__ == "__main__":
    main()
