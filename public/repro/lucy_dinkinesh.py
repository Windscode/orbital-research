"""Reproduce the Lucy L'LORRI encounter viewer, CCD tests and sight-line fit.

Keep lucy-inputs.json next to this script. Python 3.11+, numpy, astropy,
pillow and spiceypy. Initial download of 80 public files: 455,486,138 bytes.
    python lucy_dinkinesh.py --cache store --download --out derived
See docs/LUCY_V26.md for scientific scope, provenance and test conventions.
"""

from argparse import ArgumentParser
from concurrent.futures import ThreadPoolExecutor
from hashlib import sha256
import json
from pathlib import Path
from urllib.request import Request, urlopen
import warnings
from xml.etree import ElementTree as ET
import zlib

from astropy.io import fits
from astropy.wcs import WCS, FITSFixedWarning
import numpy as np
from PIL import Image
import spiceypy as sp

N = 1024
TRANSFER = 11.7762  # ms, frame transfer and frame scrub have the same duration
CHECK = (3589, 3607, 3608, 3609, 3613, 3625, 3679)
# Only the 2 ms exposures appear on the flyby strip.
SERIES = (
    3571,
    3580,
    3589,
    3598,
    3601,
    3604,
    3607,
    3610,
    3613,
    3616,
    3619,
    3622,
    3625,
    3628,
    3631,
    3634,
    3640,
    3649,
    3661,
    3676,
    3679,
    3682,
    3685,
    3694,
)
# x, y, width, height, zero-based FITS storage order. Independent windows
# on the primary and satellite. Reject frames with clipping or overlapping
# silhouettes before selecting a threshold. Windows are not body outlines.
WINDOWS = {
    3571: ((538, 689, 166, 130), (652, 159, 91, 100)),
    3580: ((514, 663, 215, 169), (663, 82, 91, 105)),
    3598: ((467, 562, 306, 297), (698, 2, 132, 130)),
    3601: ((451, 572, 331, 319), (698, 61, 145, 151)),
    3604: ((447, 503, 344, 344), (703, 110, 145, 142)),
    3607: ((420, 513, 373, 383), (695, 287, 146, 146)),
    3682: ((509, 503, 141, 154), (591, 919, 65, 102)),
    3685: ((508, 510, 145, 144), (587, 905, 73, 107)),
    3694: ((522, 522, 120, 123), (586, 875, 67, 94)),
}
KERNELS = (
    "naif0012.tls",
    "LUCY_SCLKSCET.00034.tsc",
    "lucy_v11.tf",
    "lcy_lorri_v03.ti",
    "lcy_ipp_rel_231030_231106_v02.bc",
    "lcy_sc_rel_231030_231106_v02.bc",
    "de440s.bsp",
    "lcy_230815_240201_240101_dinkinesh_reconstruction_final_v2.bsp",
)
SIP_TERMS = [(2, 0), (1, 1), (0, 2), (3, 0), (2, 1), (1, 2), (0, 3)]


def verify(cache, download):
    inputs = json.loads(Path(__file__).with_name("lucy-inputs.json").read_text(encoding="utf8"))
    cache.mkdir(parents=True, exist_ok=True)

    def fetch(entry):
        name = entry["file"]
        if Path(name).name != name or not entry["url"].startswith(
            ("https://pdssbn.astro.umd.edu/holdings/", "https://naif.jpl.nasa.gov/pub/naif/")
        ):
            raise ValueError("Unexpected input " + name)
        file = cache / name
        if file.is_file():
            data = file.read_bytes()
        elif download:
            req = Request(entry["url"], headers={"User-Agent": "Orbital-archive/1.0"})
            with urlopen(req, timeout=150) as r:
                data = r.read(entry["bytes"] + 1)
        else:
            raise FileNotFoundError(file)
        if len(data) != entry["bytes"] or sha256(data).hexdigest() != entry["sha256"]:
            raise ValueError("Archive mismatch: " + name)
        if not file.exists():
            file.write_bytes(data)

    with ThreadPoolExecutor(3) as pool:
        list(pool.map(fetch, inputs))
    names = {}
    for entry in inputs:
        f = entry["file"]
        if f.endswith((".fit", ".fits", ".txt")):
            label = ET.parse(cache / (f.rsplit(".", 1)[0] + ".xml"))
            if label.findtext(".//{*}File/{*}file_name") != f:
                raise ValueError("Label mismatch: " + f)
            if f.startswith("lor_"):
                names[int(f[15:20]), f[31:34]] = cache / f
    return names


def encode(out, filename, raw):
    data = zlib.compress(raw, 6)
    (out / filename).write_bytes(data)
    # Hash inflated data to let encoders vary across operating systems.
    return {"name": filename, "length": len(raw), "sha256": sha256(raw).hexdigest()}


def lanes(a, kind):
    """Store successive byte lanes of unsigned or float values, without rounding."""
    return a.astype(kind).view(np.uint8).reshape(-1, np.dtype(kind).itemsize).T.tobytes()


def robust_level(values, offset):
    # This estimator reproduces the seven BIASLEVL keywords. Their decimal
    # strings retain less precision than the sum over the surviving samples.
    a = values.ravel()
    trace = []
    while True:
        center = np.median(a)
        std = a.std()
        trace.append([len(a), float(center), float(std), float(a.mean())])
        b = a[np.abs(a - center) <= 3 * std]
        if len(b) == len(a):
            return float(a.mean() + offset), trace
        a = b


def process(raw, bias, flat, quality, hdr, signal, errors):
    """One explicit reconstruction. Match only samples with flag zero."""
    if raw.shape != (N, N + 4) or signal.shape != (N, N):
        raise ValueError("Expected unbinned detector products")
    good = quality == 0
    if good[:2].any() or np.any(flat[good] <= 0):
        raise ValueError("Changed quality or calibration product")
    level, trace = robust_level(raw[:, :4], hdr["BIASOFF"])
    if abs(level - hdr["BIASLEVL"]) > 1e-11:
        raise ValueError("Could not reproduce BIASLEVL")
    p = raw[:, 4:].astype(np.float64) - level - bias
    # Rows 0 and 1 have the missing-data bit. Use row 2 only to complete
    # the column sum. Do not put those samples into the validation mask.
    p[:2] = p[2]
    dt = TRANSFER / N
    t = hdr["EXPTIME"] * 1000
    smear = (dt * p.sum(axis=0)) / (t + (N - 1) * dt)
    ff = np.where(flat > 0, flat, 1.0).astype(np.float64)
    estimated = (p - smear) * (t / (t - dt)) / ff

    def noise(v):
        return np.sqrt(v / hdr["CCDGAIN"] + hdr["RDNOISE"] ** 2 + (0.005 * v) ** 2) / ff

    # Empirical input inferred from public data, not the SIS definition.
    sigma = noise(np.where(estimated > 0, estimated, 1.0))
    sis_ok = good & (p >= 0)
    sis = noise(np.maximum(0, p))

    def compare(x, y, keep):
        d = (x[keep] - y[keep]).astype(np.float64)
        bits = np.float32(x[keep]) != y[keep]
        return {
            "n": len(d),
            "mismatches": int(bits.sum()),
            "peak": float(np.max(abs(d))),
            "rms": float(np.sqrt(np.mean(d * d))),
        }

    result = {
        "id": int(hdr["FILENAME"][15:20]),
        "sci": hdr["FILENAME"],
        "raw": hdr["UDPFILE"],
        "commandMs": int(hdr["EXPOSURE"]),
        "exposureMs": t,
        "level": level,
        "darkCount": trace[-1][0],
        "version": hdr["CDPVER"],
        "saturated": int(np.count_nonzero((quality[2:] & 16) != 0)),
        "negative": int(np.count_nonzero(good & (signal < 0))),
        "signal": compare(estimated, signal, good),
        "error": compare(sigma, errors, good),
        "sis": compare(sis, errors, sis_ok),
    }
    return result, trace


def detector(cache, names, out):
    flat = fits.getdata(cache / "dinky_flat_1x1.fits")
    bias = fits.getdata(cache / "llorri_superbias_1x1.fits")
    timing = np.loadtxt(cache / "llorri_toffsets_1x1.txt", skiprows=1)
    result = {"tests": []}
    for i in CHECK:
        raw = fits.getdata(names[i, "eng"])
        with fits.open(names[i, "sci"]) as s:
            h = s[0].header
            a, err, flags = (k.data for k in s)
            if h["UDPFILE"] != names[i, "eng"].name:
                raise ValueError("Unmatched exposure")
            if (h["REFDEBIA"], h["REFFLAT"]) != ("llorri_superbias_1x1.fits", "dinky_flat_1x1.fits"):
                raise ValueError("Reference images have changed")
            if abs(h["EXPOSURE"] - timing[h["EXPOSURE"], 1] - h["EXPTIME"] * 1000) > 1e-10:
                raise ValueError("Exposure timing discrepancy")
            check, trace = process(raw, bias, flat, flags, h, a, err)
            result["tests"].append(check)
            print(
                i,
                check["signal"]["n"],
                "CDP and uncertainty mismatches",
                check["signal"]["mismatches"],
                check["error"]["mismatches"],
            )
            if i != 3607:
                continue
            # Only the 3607 exposure is interactive. Raw values are
            # preserved even in the non-imaging columns and flagged rows.
            unique, index = np.unique(bias, return_inverse=True)
            if len(unique) >= 65536 or flags.max() > 255:
                raise ValueError("Column format no longer lossless")
            pack = (
                lanes(raw, "<u2")
                + lanes(unique, "<f4")
                + lanes(index, "<u2")
                + lanes(flat, "<f4")
                + flags.astype("u1").tobytes()
            )
            result.update(
                {
                    "dictionary": len(unique),
                    "clip": trace,
                    "offset": h["BIASOFF"],
                    "gain": h["CCDGAIN"],
                    "readNoise": h["RDNOISE"],
                    "frameMs": TRANSFER,
                    "inputs": encode(out, "detector.bin", pack),
                }
            )
            # Independent, unmodified HDUs. Request only the selected block.
            chunks = []
            for x in range(0, N, 64):
                stream = lanes(a[:, x : x + 64], "<f4") + lanes(err[:, x : x + 64], "<f4")
                chunks.append(encode(out, "pds-%02d.bin" % (x // 64), stream))
            result["references"] = chunks
    return result


def state(t, abc="NONE"):
    return sp.spkezr("920152830", t, "J2000", abc, "-49")[0]


def closest_approach(et):
    # Bracket the geometric distance minimum near encounter.
    low, high = et - 60, et + 120
    for _ in range(45):
        mid = (low + high) / 2
        r = state(mid)
        if r[:3] @ r[3:] < 0:
            low = mid
        else:
            high = mid
    r = state(mid)
    return {
        "et": mid,
        "utc": sp.et2utc(mid, "ISOC", 6) + "Z",
        "km": float(np.linalg.norm(r[:3])),
        "speed": float(np.linalg.norm(r[3:])),
    }


def pointing(h, wcs, ca):
    """Cross-check state, midtime, rotation, WCS and observer convention."""
    t = h["MIDET"]
    sc = np.array([h["SPCTSC" + k] for k in "XYZ"])
    target = state(t)
    pose = sp.pxform("LUCY_LORRI_1X1", "J2000", t)
    q = sp.q2m([h["SPCINSQ" + k] for k in "AXYZ"])
    ephemeris = float(np.linalg.norm(sc + target[:3]))
    rotation = float(np.max(np.abs(q - pose)))
    if ephemeris > 2e-5 or rotation > 1e-9:
        raise ValueError("Reconstructed SPICE geometry disagrees with FITS")
    r = float(np.linalg.norm(sc))
    if abs(r - h["SPCTRANG"]) > 1e-7 or h["EXPTIME"] != 0.002:
        raise ValueError("Incorrect exposure, frame or unit")
    if tuple(wcs.wcs.crpix) != (512.5, 512.5):
        raise ValueError("Unexpected WCS centre")

    def image(z):
        p = sp.recrad(z)
        return wcs.all_world2pix([np.degrees(p[1:])], 0, tolerance=1e-10)[0].tolist()

    # Zero-based samples. Keep round-trip anchors for an independent JS WCS.
    xy = [
        [0, 0],
        [1023, 0],
        [1023, 1023],
        [0, 1023],
        [511.5, 511.5],
        [637, 613],
        [737, 386],
        [899, 341],
        [55, 956],
    ]
    sky = wcs.all_pix2world(xy, 0)
    tests = [[*uv, float(p[0]), float(p[1])] for uv, p in zip(xy, sky)]
    forward = sp.radrec(1, *np.radians(sky[4]))
    if sp.vsep(forward, -pose[:, 2]) > 1e-11:
        raise ValueError("Frame direction")
    return {
        "id": int(h["FILENAME"][15:20]),
        "file": h["FILENAME"],
        "et": t,
        "utc": h["MIDUTC"] + "Z",
        "time": t - ca["et"],
        "rangeKm": r,
        "phase": h["SPCTPHAS"],
        "sc": sc.tolist(),
        "angles": wcs.wcs.crval.tolist(),
        "cd": wcs.wcs.cd.tolist(),
        "nominal": image(-sc),
        "apparent": image(state(t, "LT+S")[:3]),
        "anchors": tests,
        "spkKm": ephemeris,
        "ck": rotation,
        "utcRoundKm": float(np.linalg.norm(state(sp.utc2et(h["MIDUTC"]))[:3] + sc)),
    }


def centroid(window, threshold, flux):
    (x, y, _, _), a = window
    iy, ix = np.nonzero(a >= threshold)
    if not len(iy):
        raise ValueError("Empty window")
    point = np.average(np.array([ix, iy]), axis=1, weights=a[iy, ix] if flux else None)
    return (point + [x, y]).tolist()


def baseline(records, threshold, flux, subset, displacement=0, dy=0):
    # Two illuminated-area centroids define two rays, not two absolute
    # coordinates. Use FITS range on the primary ray as the local origin.
    mat, rhs, rows = [], [], []
    for i, (range_km, wcs, pair) in records.items():
        a, b = (centroid(window, threshold, flux) for window in pair)
        if i == subset[-1]:
            b[0] += displacement
            b[1] += dy
        vectors = [sp.radrec(1.0, *np.radians(p)) for p in wcs.all_pix2world([a, b], 0)]
        u, v = vectors
        projector = np.eye(3) - np.outer(v, v)
        if i in subset:
            mat.extend(projector)
            rhs.extend(projector @ (-range_km * u))
        rows.append((i, a, b, u, v, projector, range_km, wcs))
    z, residuals, rank, singular = np.linalg.lstsq(mat, rhs, rcond=None)
    if rank != 3:
        raise ValueError("Insufficient directions")
    detail = []
    for i, a, b, u, v, proj, r, wcs in rows:
        _, ra, dec = sp.recrad(r * u + z)
        spot = wcs.all_world2pix([np.degrees([ra, dec])], 0, tolerance=1e-10)[0]
        detail.append(
            {
                "id": i,
                "primary": a,
                "satellite": b,
                "predicted": spot.tolist(),
                "residualM": float(1000 * np.linalg.norm(proj @ (r * u + z))),
                "transverseKm": float(r * sp.vsep(u, v)),
            }
        )
    return {
        "threshold": threshold,
        "flux": flux,
        "ids": list(subset),
        "dx": displacement,
        "dy": dy,
        "coordinates": z.tolist(),
        "length": float(np.linalg.norm(z)),
        "rmsM": float(1000 * np.sqrt(residuals[0] / len(subset))),
        "condition": float(singular[0] / singular[-1]),
        "checks": detail,
    }


def to_picture(image, flags, out, name, high, low=10):
    # No spatial resampling. Each source cell maps to one display cell in
    # FITS storage order. Quantisation and the display stretch are explicit.
    values = np.sqrt(np.clip((image.astype(np.float64) - low) / (high - low), 0, 1))
    gray = np.rint(255 * values).astype(np.uint8)
    rgb = np.repeat(gray[:, :, None], 3, axis=2)
    rgb[(flags & 16) != 0] = [252, 135, 68]
    rgb[(flags & 32) != 0] = 0
    Image.fromarray(rgb).save(out / name, lossless=True, method=5)
    with Image.open(out / name) as f:
        if not np.array_equal(rgb, np.asarray(f)):
            raise ValueError("Preview is no longer lossless")


def cktime(path, start, end):
    times = set()
    handle = sp.dafopr(str(path))
    try:
        sp.dafbfs(handle)
        while sp.daffna():
            desc = sp.dafgs(5)
            bounds, info = sp.dafus(desc, 2, 6)
            if sp.sct2e(-49, bounds[0]) >= end or sp.sct2e(-49, bounds[1]) <= start:
                continue
            if info[2] != 3:
                raise ValueError("Only CK type 3 is supported")
            count = sp.cknr03(handle, desc)

            def epoch(index):
                return sp.sct2e(-49, float(sp.ckgr03(handle, desc, index)[0]))

            lo, hi = 1, count + 1
            while lo < hi:
                mid = (lo + hi) // 2
                if epoch(mid) < start:
                    lo = mid + 1
                else:
                    hi = mid
            for i in range(lo, count + 1):
                t = epoch(i)
                if t > end:
                    break
                times.add(t)
    finally:
        sp.dafcls(handle)
    return times


def track(cache, meta, ca, out):
    """Use actual CK record times; a fixed cadence smooths small gimbal changes."""
    start, stop = meta[0]["et"], meta[-1]["et"]
    epochs = {r["et"] for r in meta}
    epochs.add(ca["et"])
    counts = []
    for name in KERNELS[4:6]:
        t = cktime(cache / name, start, stop)
        counts.append(len(t))
        epochs |= t
    dates = sorted(epochs)
    ref = next(row["et"] for row in meta if row["id"] == 3607)
    fix = sp.pxform("LUCY_LORRI_1X1", "LUCY_IPP", ref)

    def rotation(t):
        return sp.pxform("LUCY_SPACECRAFT", "J2000", t), sp.pxform("LUCY_IPP", "LUCY_SPACECRAFT", t)

    def sample(t):
        body, ipp = rotation(t)
        return [t - ca["et"], *state(t), *sp.m2q(body), *sp.m2q(ipp)]

    samples = np.array([sample(t) for t in dates])
    body0, ipp0 = rotation(ref)

    def displacement(t, hint):
        body, ipp = rotation(t)
        target = state(t)[:3]
        out = []
        for b, p in [(body, ipp), (body, ipp0), (body0, ipp)]:
            a = b @ p @ fix
            out.append(float(np.degrees(sp.vsep(-a[:, 2], target))))
        return {
            "id": hint,
            "time": t - ca["et"],
            "offset": out,
            "swing": [
                float(np.degrees(sp.raxisa(q @ r.T)[1])) for q, r in [(body, body0), (ipp, ipp0)]
            ],
        }

    def lerp_quaternion(a, b, v):
        c = a @ b
        if c < 0:
            b = -b
        ang = np.arccos(min(1, abs(c)))
        q = (
            (np.sin((1 - v) * ang) * a + np.sin(v * ang) * b) / np.sin(ang)
            if ang > 1.0e-8
            else (1 - v) * a + v * b
        )
        return sp.q2m(q / np.linalg.norm(q))

    errors = []
    for a, b, x, y in zip(dates, dates[1:], samples, samples[1:]):
        t = (a + b) * 0.5
        dt = b - a
        v = (t - a) / dt
        r0 = x[1:4]
        r1 = y[1:4]
        v0 = x[4:7]
        v1 = y[4:7]
        r = r0 + (r1 - r0) * v * v * (3 - 2 * v) + dt * v * ((1 - v) ** 2 * v0 - v * (1 - v) * v1)
        body = lerp_quaternion(x[7:11], y[7:11], v)
        ipp = lerp_quaternion(x[11:15], y[11:15], v)
        bore = -(body @ ipp @ fix)[:, 2]
        actual = -sp.pxform("LUCY_LORRI_1X1", "J2000", t)[:, 2]
        errors.append([np.linalg.norm(r - state(t)[:3]) * 1e6, sp.vsep(bore, actual) / 4.9335e-6])
    peak = np.max(errors, 0)
    print("CK nodes", counts, len(dates), "midpoint differences, mm & nominal pixels", peak)
    return {
        "file": encode(out, "track.bin", lanes(samples, "<f8")),
        "cameraToIpp": fix.tolist(),
        "sampleCount": len(dates),
        "ckRecords": counts,
        "maxStep": float(np.diff(dates).max()),
        "maxMm": float(peak[0]),
        "maxPixels": float(peak[1]),
        "tests": [displacement(row["et"], row["id"]) for row in meta] + [displacement(ca["et"], 0)],
    }


def flyby(cache, names, out):
    for kernel in KERNELS:
        sp.furnsh(str(cache / kernel))
    ca = closest_approach(fits.getheader(names[3607, "sci"])["MIDET"])
    meta, patches, matrices, sip = [], [], {}, None
    for i in SERIES:
        with fits.open(names[i, "sci"]) as f:
            a, q = f[0].data, f[2].data
            h = f[0].header
            with warnings.catch_warnings():
                warnings.simplefilter("ignore", FITSFixedWarning)
                wcs = WCS(h, naxis=2)
            row = pointing(h, wcs, ca)
            terms = [[float(m[p, k]) for p, k in SIP_TERMS] for m in [wcs.sip.a, wcs.sip.b]]
            if sip is not None and terms != sip:
                raise ValueError("SIP model changed")
            sip = terms
            # Saturation on an active cell only. Rows 0 and 1 are not scene data.
            row["saturated"] = int(np.count_nonzero((q[2:] & 16) != 0))
            # Use a declared scale per frame, not a brightness comparison.
            ceiling = max(100, 50 * int(np.ceil(np.percentile(a[q == 0], 99.95) / 50)))
            row["high"] = ceiling
            to_picture(a, q, out, str(i) + ".webp", ceiling)
            if i == 3607:
                raw = fits.getdata(names[i, "eng"])
                to_picture(raw[:, 4:], q, out, "raw.webp", 1580, 120)
            if i in WINDOWS:
                regions = WINDOWS[i]
                pair = []
                for x, y, w, height in regions:
                    p = np.s_[y : y + height, x : x + w]
                    # Retain full precision inside the analysis rectangles.
                    # NaN is solely a validity mask, never counted as zero DN.
                    crop = np.where(q[p] == 0, a[p].astype(np.float64), np.nan)
                    pair.append(((x, y, w, height), crop))
                    patches.append(lanes(crop, "<f4"))
                matrices[i] = (row["rangeKm"], wcs, pair)
                row["windows"] = regions
            meta.append(row)
    path = track(cache, meta, ca, out)
    sp.kclear()
    ids = list(WINDOWS)
    checks = [baseline(matrices, t, rule, ids) for t in (30, 50, 100, 160) for rule in (False, True)]
    for subset in (ids[:6], ids[6:], [3604, 3607], [3607, 3694], ids):
        for dx in (-1, 0, 1):
            checks.append(baseline(matrices, 50, False, subset, dx))
            if dx:
                checks.append(baseline(matrices, 50, False, subset, 0, dx))
    print("Geometry", ca, "9-view fit", checks[2]["length"], "km")
    return {
        "frames": meta,
        "closest": ca,
        "sip": sip,
        "track": path,
        "areas": encode(out, "windows.bin", b"".join(patches)),
        "fits": checks,
    }


def main():
    p = ArgumentParser(description=__doc__)
    p.add_argument("--cache", type=Path, required=True)
    p.add_argument("--out", type=Path, required=True)
    p.add_argument("--download", action="store_true")
    args = p.parse_args()
    names = verify(args.cache, args.download)
    args.out.mkdir(parents=True, exist_ok=True)
    ccd = detector(args.cache, names, args.out)
    trajectory = flyby(args.cache, names, args.out)
    checks = trajectory.pop("fits")
    for name, obj in [("geometry", trajectory), ("calibration", ccd), ("checks", checks)]:
        (args.out / (name + ".json")).write_text(
            json.dumps(obj, indent=2, allow_nan=False) + "\n", encoding="utf8", newline="\n"
        )


if __name__ == "__main__":
    main()
