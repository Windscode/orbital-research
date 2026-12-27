"""JWST WSS two-epoch exercise. Requires NumPy and Astropy.

python webb_wavefront.py --cache store --download --out derived

Download two public WSS products from MAST. Extract the original 256 x 256
RESULT_PHASE and shared PUPIL_MASK without resampling. Do not remove
instrument WFE, fit pointing, extrapolate across gaps, or interpret a
wavefront height as the displacement of an actuator. This is a discrete
diffraction calculation. It does not reproduce a calibrated NIRCam PSF.
"""
from argparse import ArgumentParser
from datetime import datetime
from hashlib import sha256
from pathlib import Path
from urllib.request import Request, urlopen
import json

from astropy.io import fits
import numpy as np

D = 6.603464  # m across 256 samples, STPSF v2.3.1 import convention
M = 256
N = 1024
SOURCE = "https://mast.stsci.edu/api/v0.1/Download/file?uri=mast:JWST/product/"
HASHES = (
    "83a2f1a83a6409d62632a10e10f2038deda45f65781f07dc0d415ea646ed41ed",
    "8a8de83b4d9b75dc48a0876f7d7e7164382eb7feb5b027593afc2064b4122e64",
)
REFERENCE = "https://stpsf.readthedocs.io/en/stable/jwst_measured_opds.html"


def rms(x):
    return float(np.sqrt(np.mean(np.square(x))))


def load(folder, i, download):
    name = f"R2022080601-NRCA3_FP1-{i}.fits"
    path = folder / name
    url = SOURCE + name
    if not path.exists() and download:
        req = Request(url, headers={"User-Agent": "ORBITAL-research/1.0"})
        with urlopen(req, timeout=90) as r:
            raw = r.read(6419521)
        if len(raw) != 6419520 or sha256(raw).hexdigest() != HASHES[i]:
            raise ValueError("Unexpected MAST product " + name)
        path.write_bytes(raw)
    if sha256(path.read_bytes()).hexdigest() != HASHES[i]:
        raise ValueError(name + " has changed")
    with fits.open(path) as f:
        h = f[0].header
        phase, mask = f["RESULT_PHASE"], f["PUPIL_MASK"]
        if (h["CORR_ID"], h["GROUP_ID"], h["GRP_CNT"], h["OP_TYPE"], h["APERNAME"]) != (
            "R2022080601", i, 2, "FINE_PHASING", "NRCA3_FP1"
        ):
            raise ValueError("Unexpected sequence")
        if "micrometers" not in phase.header["XCONTENT"] or phase.data.shape != (M, M):
            raise ValueError("Unexpected unit or grid")
        if not np.array_equal(np.unique(mask.data), np.arange(19)):
            raise ValueError("Unexpected pupil labels")
        opd = phase.data.astype("<f4")
        labels = mask.data.astype("u1")
        ok = labels > 0
        if not np.isfinite(opd).all() or opd[~ok].any():
            raise ValueError("Unexpected blank pixels")
        value = rms(opd[ok].astype(float) * 1e3)
        header = float(phase.header["RMS_WFE"]) * 1e3
        if abs(value - header) > 0.001:
            raise ValueError("Unexpected RMS")
        meta = {
            "file": name, "url": url, "bytes": path.stat().st_size, "sha256": HASHES[i],
            "obs": h["OBS_ID"], "utc": h["DATE-OBS"] + "T" + h["TIME-OBS"] + "Z",
            "headerNm": header, "rmsNm": value,
            "offsets": [phase.fileinfo()["datLoc"], mask.fileinfo()["datLoc"]],
        }
        meta["hex"] = {
            k: [float(phase.header["HEX" + k + "Z" + str(n)]) for n in range(3)]
            for k in (c + str(j) for c in "ABC" for j in range(1, 7))
        }
    return labels, opd, meta


def planes(pupil, before, after):
    change = after - before
    rows = []
    for i in range(1, 19):
        k = pupil == i
        y, x = np.where(k)
        # x/y increase with column/row. Display the first row at the bottom.
        matrix = np.stack((x - x.mean(), y - y.mean(), np.ones(x.shape)), axis=1)
        a, _, rank, _ = np.linalg.lstsq(matrix, change[k], rcond=None)
        if rank != 3:
            raise ValueError("Degenerate segment")
        residual = change[k] - matrix @ a
        rows.append({
            "id": i, "n": len(x), "center": [float(x.mean()), float(y.mean())],
            "beforeNm": rms(before[k]), "afterNm": rms(after[k]), "changeNm": rms(change[k]),
            "energy": float(np.square(change[k]).sum() / np.square(change).sum()),
            "plane": a.tolist(), "residualNm": rms(residual),
        })
    return rows


def psf(opd, mask, wave, label):
    """Unit amplitude on the WSS support. Use a positive phase and negative DFT."""
    p = np.where(mask, np.exp((2j * np.pi / wave) * opd), 0j)
    amp = np.fft.fft2(p, s=(N, N))
    intensity = np.fft.fftshift(np.abs(amp) ** 2)
    total = float(intensity.sum())
    count = int(mask.sum())
    if abs(total / (count * N**2) - 1) > 1e-12:
        raise ValueError("Parseval")
    angular = float(wave * 1e-9 * 206264.80624709636 * M / (D * N))
    x = np.arange(-N // 2, N // 2)
    r2 = x[:, None] ** 2 + x[None, :] ** 2
    fractions = {
        str(r): float(intensity[r2 <= (r / angular) ** 2].sum() / total)
        for r in (0.04, 0.08, 0.16, 0.32)
    }
    # Compare asymmetrical samples to detect conjugation or transposition.
    samples = [
        (0, 0), (1, 0), (-1, 0), (0, 3), (0, -3), (-25, 16),
        (35, -17), (4, 4), (-113, -125), (128, 131), (-1, -15),
    ]
    values = [[i, j, float(intensity[512 + j, 512 + i] / count**2)] for i, j in samples]
    return {
        "label": label, "wave": wave, "step": angular, "samples": values,
        "fractions": fractions, "peak": float(intensity.max() / count**2),
        "peakXY": (np.array(np.unravel_index(intensity.argmax(), intensity.shape))[::-1] - N // 2).tolist(),
    }


def run(cache, out, download):
    cache.mkdir(exist_ok=True, parents=True)
    out.mkdir(exist_ok=True, parents=True)
    labels, raw_a, row_a = load(cache, 0, download)
    same, raw_b, row_b = load(cache, 1, download)
    if not np.array_equal(same, labels):
        raise ValueError("Different masks require a new comparison")
    ok = labels > 0
    a, b = raw_a.astype(float) * 1e3, raw_b.astype(float) * 1e3
    t0, t1 = [datetime.fromisoformat(r["utc"][:-1]) for r in (row_a, row_b)]
    packed = labels.tobytes() + raw_a.tobytes() + raw_b.tobytes()
    meta = {
        "sources": [row_a, row_b], "reference": REFERENCE,
        "seconds": (t1 - t0).total_seconds(), "pupil": M, "fft": N, "pupilM": D,
        "count": int(ok.sum()), "sha256": sha256(packed).hexdigest(),
        "deltaRms": rms((b - a)[ok]), "segments": planes(labels, a, b),
    }
    (out / "wss.bin").write_bytes(packed)
    checks = []
    for label, x in (
        ("before", a), ("after", b), ("ideal", np.zeros_like(a)),
        ("swap15", np.where(labels == 15, b, a)),
        ("restore15", np.where(labels == 15, a, b)),
    ):
        for wave in (700, 1000, 2000, 4400):
            checks.append(psf(x, ok, wave, label))
    for name, obj in (("wss", meta), ("webb-psf-checks", checks)):
        (out / (name + ".json")).write_text(
            json.dumps(obj, indent=2, allow_nan=False) + "\n", encoding="utf8", newline="\n"
        )
    print("WSS pupil", meta["count"], "pre/post", row_a["rmsNm"], row_b["rmsNm"], "nm")
    print("Delta", meta["deltaRms"], "nm, largest contribution", max(meta["segments"], key=lambda r: r["energy"]))
    print(len(checks), "PSF references, including both directions of the B5 substitution")


if __name__ == "__main__":
    p = ArgumentParser(description=__doc__)
    p.add_argument("--cache", type=Path, required=True)
    p.add_argument("--out", type=Path, required=True)
    p.add_argument("--download", action="store_true")
    args = p.parse_args()
    run(args.cache, args.out, args.download)
