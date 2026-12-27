#!/usr/bin/env python3
"""Reconstruct the Juno model's documented axes from NAIF SPICE kernels.

python scripts/juno-geometry.py --cache ./test-results/juno-kernels --check
Dependencies: Python 3.14, NumPy 2.5.5, SpiceyPy 8.4.0
See docs/JUNO_MODEL_V26.md. Static alignments do not replace observation CKs.
"""
import argparse
import hashlib
import json
import urllib.request
from pathlib import Path

import numpy as np
import spiceypy as sp

NAIF = "https://naif.jpl.nasa.gov/pub/naif/JUNO/kernels/"
ARTIFACT = Path(__file__).resolve().parents[1] / "research" / "juno-geometry-v26.json"
FILES = {
    "fk/juno_v12.tf": "12a30da08609c1cd1b631b93910b4b6f4114380a761aafabbef077368860ef02",
    "spk/juno_struct_v01.bsp": "c6a2f9cef6371e813ddde8a0c7477b0d7e188c84fa78ff945c857a552ba4c75a",
    "spk/juno_struct_v01.bsp.lbl": "98b273060df9f94ab1819d65a02e62ad7d6926cc6a37661e15d1633c1949868d",
    "ik/juno_struct_v02.ti": "41593a3c12780e049be168dde0e2cab266ab7547a0e0b954d419f83025a3de35",
    "ik/juno_mag_v04.ti": "ec79521470df16080770b55ab1cb9cbceaa9d8d22123631e983b2de32d0afecf",
    "ik/juno_jiram_v02.ti": "814c98849618c1f497960d2babf91152bee02de47dec06981fb90d6d8985185a",
    "ik/juno_jade_v01.ti": "1c5ede729e7cd1d97b04675652759a800a46d469688a0590458243f5336220fe",
    "ik/juno_jedi_v02.ti": "e1e14c8fb981946be33aa871c45a2a5c5ea904451141d727d2ceb00b642bffa9",
    "ik/juno_junocam_v03.ti": "5dbbcefdf640829ebbb5430f6f9bc0b36481857b473459dc735954279708c7ab",
    "ik/juno_mwr_v02.ti": "bf8395b530ab389e1d99dbaec7977d031bf5f6585fb8bddd8b1cdc9034846c5c",
    "ik/juno_uvs_v06.ti": "8056548930ff4139a8a42fe6858951e95120555e363241b780f909b6488ea338",
    "ik/juno_waves_v02.ti": "5e69b8dd7103827109c4b93f024a856e249fb0b30835d4ee5bb34e463aa4b5c1",
}
FRAME = "JUNO_SPACECRAFT"
SITE = -61000
# Static SPK landmarks use 2011-08-01 through 2017-11-01. TDB seconds past J2000.
EPOCH = 527000000.0
CAMERAS = (-61111, -61112, -61121, -61122)
KEYS = (
    -61040, -61050, -61061, -61062, -61071, -61072, -61073, -61074,
    *range(-61081,-61087,-1), *range(-61091,-61097,-1),
    *CAMERAS, -61201, -61202, -61203, -61204, -61301, -61302, -61303,
    -61410, -61411, -61412, -61420, -61500, -61501, -61502, -61503, -61504,
    *range(-61601,-61607,-1), -61700, -61810, -61820,
)


def vector(values):
    return [round(float(x), 9) if abs(x) > 5e-10 else 0 for x in values]


def load(cache, offline):
    cache.mkdir(parents=True, exist_ok=True)
    for relative, expected in FILES.items():
        path = cache / Path(relative).name
        if not path.exists() and not offline:
            with urllib.request.urlopen(NAIF+relative, timeout=45) as response:
                data = response.read(1_000_000)
            if hashlib.sha256(data).hexdigest() != expected:
                raise ValueError("source changed: " + relative)
            path.write_bytes(data)
        if hashlib.sha256(path.read_bytes()).hexdigest() != expected:
            raise ValueError("cache changed: " + relative)
        if not relative.endswith(".lbl"):
            sp.furnsh(str(path))


def build():
    result = {
        "frame": FRAME,
        "epochTdb": EPOCH,
        "metres": {},
        "direction": {},
        "cameraX": vector(sp.pxform("JUNO_JUNOCAM", FRAME, 0)[:, 0]),
        "cameraY": vector(sp.pxform("JUNO_JUNOCAM", FRAME, 0)[:, 1]),
    }
    for n in (-61114, -61124, -61040, -61011):
        # Estimated positions, not measured optical centres or panel endpoints.
        item = sp.spkgps(n, EPOCH, FRAME, SITE)[0]
        result["metres"][str(-n)] = vector(item*1000)
    for n in KEYS:
        _, frame, axis, _, _ = sp.getfov(n, 64)
        # The CHU frames are time dependent. Their fixed proxy frames are
        # explicitly restricted to the Aug 6-19, 2016 alignment snapshot.
        dest = ("JUNO_CHU"+frame[-1]+"_TO_SC") if n in CAMERAS else FRAME
        sight = sp.pxform(frame, dest, 0) @ axis
        result["direction"][str(-n)] = vector(sight/np.linalg.norm(sight))
    # v12 gives the same zero Euler angles for all three fixed hinge frames.
    # These are not the physical azimuths illustrated in the FK drawing.
    result["hingeX"] = []
    for wing in range(1,4):
        key = "JUNO_SA"+str(wing)+"_HINGE"
        result["hingeX"].append(vector(sp.pxform(key, FRAME, 0)[:,0]))
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cache", type=Path, required=True)
    parser.add_argument("--offline", action="store_true")
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("--check", action="store_true")
    mode.add_argument("--write", action="store_true")
    args = parser.parse_args()
    load(args.cache, args.offline)
    result = build()
    sp.kclear()
    if args.check:
        if result != json.loads(ARTIFACT.read_text(encoding="utf8")):
            raise ValueError("Juno axes or structure points differ")
    else:
        ARTIFACT.write_text(json.dumps(result, ensure_ascii=False, indent=2)+"\n", encoding="utf8", newline="\n")
    print(len(result["direction"]), "directions and", len(result["metres"]), "estimated positions agree")


if __name__ == "__main__":
    main()
