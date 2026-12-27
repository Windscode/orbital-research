"""Planck RIMO beam sightlines for an educational reconstruction.

Python 3.10+, with astropy and requests. From the repository root:
  python public/repro/planck_rimo.py --check --cache submm-cache
Standalone replay: use --out rimo.json in place of --check.
The three files from the NASA/IPAC IRSA public archive total under 2 MB
using the HFI R2 detector-table HTTP range. Full digests are pinned below.

* LFI_RIMO_R3.31 CHANNEL_PARAMETERS, 22 polarisation detectors / 11 horns
* HFI_RIMO_R2.00 DET_PARAMS, 52 bolometers / 36 horns, including two whose
  FWHM=0 (143-8 and 545-3). These are retained as hardware only.
* HFI_RIMO_R3.00 MAP_PARAMS, effective 857 GHz width and Gaussian fit

The two releases are deliberately identified. PR3 HFI has no DET_PARAMS
extension. Angles are beam centroids, not positions of horn apertures.
Source https://irsa.ipac.caltech.edu/data/Planck/release_3/ancillary-data/
Credit: ESA, Planck Collaboration. Archive: NASA/IPAC IRSA.
Data terms https://www.cosmos.esa.int/web/esdc/terms-and-conditions
https://creativecommons.org/licenses/by-nc/3.0/igo/
"""

from argparse import ArgumentParser
import hashlib
import json
from pathlib import Path

from astropy.io import fits
import requests

BASE = "https://irsa.ipac.caltech.edu/data/Planck/release_{}/ancillary-data/"
SOURCE = [
    ("LFI_RIMO_R3.31.fits", "a4794d80b378e00aef1b5e324e2759c3fa791873f2a3edcb53c93678a48dd94b"),
    ("HFI_RIMO_R2.00.fits", "7ea8e947c6593afb3afc832a5abafaa1195e86026008fd6247cd74e957cb5412"),
    ("HFI_RIMO_R3.00.fits", "deb55a5c6f76a8578e86c122f56c3f61998b803818b09c4f3e709897881fe222"),
]


def table(cache, j):
    name, checksum = SOURCE[j]
    version = 2 if j == 1 else 3
    path = cache/(name+(".part" if j == 1 else ""))
    if not path.exists():
        opts = {"Range": "bytes=0-43199"} if j == 1 else {}
        with requests.get(BASE.format(version)+name, headers=opts, timeout=60, stream=True) as r:
            r.raise_for_status()
            if j == 1 and r.headers.get("Content-Range") != "bytes 0-43199/17199360":
                raise ValueError("Unexpected R2 FITS range response")
            path.write_bytes(r.content)
    if hashlib.sha256(path.read_bytes()).hexdigest() != checksum:
        raise ValueError(name+" checksum mismatch")
    with fits.open(path) as f:
        if f[1].name != ["CHANNEL_PARAMETERS", "DET_PARAMS", "MAP_PARAMS"][j]:
            raise ValueError(name+" extension mismatch")
        return f[1].data.copy()


def extract(cache):
    detectors = []
    for j in [0, 1]:
        for rec in table(cache, j):
            name = str(rec["DETECTOR"] if j else rec["DETECTOR"][0])
            detectors.append([name, round(float(rec["PHI_UV"]), 7),
                              round(float(rec["THETA_UV"]), 7), round(float(rec["FWHM"]), 6)])
    bad = {r[0] for r in detectors if not r[3]}
    if len(detectors) != 74 or bad != {"143-8", "545-3"}:
        raise ValueError("Detector inventory")
    row = next(r for r in table(cache, 2) if str(r["FREQUENCY"][0]) == "857")
    return {"columns": ["detector", "phi_uv_deg", "theta_uv_deg", "fwhm_arcmin"],
            "detectors": detectors, "hfi857": {k: float(row[k]) for k in
            ["OMEGA_F", "FWHM", "FWHMGAUS"]}}


if __name__ == "__main__":
    parser = ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("--out", type=Path)
    mode.add_argument("--check", action="store_true")
    parser.add_argument("--cache", type=Path, default=Path("submm-cache"))
    args = parser.parse_args()
    args.cache.mkdir(parents=True, exist_ok=True)
    data = extract(args.cache)
    if args.out:
        args.out.write_text(json.dumps(data, indent=2)+"\n", encoding="utf8")
    elif data != json.loads(Path("src/submm/rimo.json").read_text("utf8")):
        raise ValueError("RIMO snapshot differs")
    print(len(data["detectors"]), "detectors, HFI 857", data["hfi857"])
