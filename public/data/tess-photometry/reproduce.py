"""Rebuild the WASP-18 Sector 2 sample with Python 3, numpy and astropy.
Use --upstream to fetch and check both complete MAST products. With no switch,
read window.fits.gz beside this script. Output arrays use FITS row/column order.
"""
import argparse
import csv
import gzip
import hashlib
import io
import json
from pathlib import Path
from urllib.request import urlopen

import numpy as np
from astropy.io import fits

HERE = Path(__file__).resolve().parent
STEM = "tess2018234235059-s0002-0000000100100827-0121-s"
BASE = "https://stpubdata.s3.amazonaws.com/tess/public/tid/s0002/0000/0001/0010/0827/"
CENTER = 1375.169883  # Shporer et al. (2019), BJD_TDB 2458375.169883
HALF_WINDOW = 0.155


def sha(data):
    return hashlib.sha256(data).hexdigest()


def collect(cache):
    inputs = {}
    files = []
    for kind in ("tp", "lc"):
        name = f"{STEM}_{kind}.fits"
        path = cache / name
        if not path.exists():
            with urlopen(BASE + name, timeout=120) as response:
                path.write_bytes(response.read())
        blob = path.read_bytes()
        inputs[kind] = {"name": name, "url": BASE + name, "bytes": len(blob), "sha256": sha(blob)}
        files.append(fits.open(io.BytesIO(blob), memmap=False))
    tp, lc = files
    manifest = HERE / "sources.json"
    if manifest.exists() and json.loads(manifest.read_text()) != inputs:
        raise ValueError("Upstream product identity differs from the published sample.")
    # Use the acquisition identifier as the join key, then verify both time tags.
    pix, curve = tp["PIXELS"].data, lc["LIGHTCURVE"].data
    selected = pix[np.abs(pix["TIME"] - CENTER) <= HALF_WINDOW]
    by_id = {int(k): i for i, k in enumerate(curve["CADENCENO"])}
    assert len(by_id) == len(curve)
    aligned = curve[[by_id[int(k)] for k in selected["CADENCENO"]]]
    np.testing.assert_array_equal(aligned["TIME"], selected["TIME"])
    np.testing.assert_array_equal(lc["APERTURE"].data, tp["APERTURE"].data)
    hdus = fits.HDUList([tp[0].copy(), fits.BinTableHDU(selected, header=tp[1].header.copy()),
                         tp["APERTURE"].copy(), fits.BinTableHDU(aligned, header=lc[1].header.copy())])
    hdus[0].header["HISTORY"] = "Local time subset, PIXELS and LIGHTCURVE joined on CADENCENO."
    out = io.BytesIO()
    # Source checksums and release-wide row summaries no longer describe this subset.
    for hdu in hdus:
        for key in ("CHECKSUM", "DATASUM"):
            hdu.header.pop(key, None)
    hdus.writeto(out)
    (HERE / "window.fits.gz").write_bytes(gzip.compress(out.getvalue(), mtime=0))
    manifest.write_text(json.dumps(inputs, indent=2) + "\n", encoding="utf8")


def export():
    with fits.open(HERE / "window.fits.gz", memmap=False) as h:
        mask = (h["APERTURE"].data & 2) != 0
        p, l = h["PIXELS"].data, h["LIGHTCURVE"].data
        flux = np.asarray(p["FLUX"], dtype=float)
        assert np.isfinite(flux).all() and np.all(p["QUALITY"] == l["QUALITY"])
        aperture_sum = flux[:, mask].sum(axis=1)
        series = {"time": p["TIME"].tolist(), "cadence": p["CADENCENO"].tolist(),
                  "quality": p["QUALITY"].tolist(), "sap": l["SAP_FLUX"].tolist(),
                  "pdc": l["PDCSAP_FLUX"].tolist(), "pixels": flux.reshape(len(p), -1).tolist(),
                  "mask": np.flatnonzero(mask).tolist(), "center": CENTER}
        (HERE / "sample.json").write_text(json.dumps(series, separators=(",", ":"), allow_nan=False), encoding="utf8")
        outside = (np.abs(p["TIME"] - CENTER) >= .08) & (p["QUALITY"] == 0)
        inside = (np.abs(p["TIME"] - CENTER) <= .025) & (p["QUALITY"] == 0)
        with open(HERE / "official.csv", "w", newline="", encoding="utf8") as f:
            writer = csv.writer(f)
            writer.writerow(["cadence", "BTJD_TDB_d", "quality", "SAP_e_per_s", "PDCSAP_e_per_s", "pixel_sum_e_per_s"])
            writer.writerows(zip(p["CADENCENO"], p["TIME"], p["QUALITY"], l["SAP_FLUX"], l["PDCSAP_FLUX"], aperture_sum))
        print("frames / mask / outside / inside:", len(p), mask.sum(), outside.sum(), inside.sum())
        print("max |pixel sum - SAP| (e-/s):", np.max(np.abs(aperture_sum - l["SAP_FLUX"])))
        print("window median contrast (%):", 100*(1-np.median(aperture_sum[inside])/np.median(aperture_sum[outside])))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--upstream", action="store_true")
    parser.add_argument("--cache", type=Path, default=Path.cwd())
    args = parser.parse_args()
    if args.upstream:
        args.cache.mkdir(exist_ok=True, parents=True)
        collect(args.cache)
    export()
