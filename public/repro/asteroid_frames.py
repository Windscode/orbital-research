"""Reproduce Dawn and OSIRIS-REx static frame and anchor checks.

Python >=3.10, numpy, spiceypy. Run from the project root:
python public/repro/asteroid_frames.py --cache ./nasa-cache --output research/asteroid-frames-v26.json
The two dates select calibration intervals only. The two display models do
not claim to reproduce all of their spacecraft states at these timestamps.
"""
import argparse
from hashlib import sha256
import json
from pathlib import Path
from urllib.request import urlopen

import numpy as np
import spiceypy as sp

BASE = {
    "orx": "https://naif.jpl.nasa.gov/pub/naif/pds/pds4/orex/orex_spice/spice_kernels/",
    "dawn": "https://naif.jpl.nasa.gov/pub/naif/DAWN/kernels/",
}
FILES = [
    ("orx", "lsk/naif0012.tls",
     "678e32bdb5a744117a467cd9601cd6b373f0e9bc9bbde1371d5eee39600a039b"),
    ("orx", "fk/orx_v14.tf",
     "e0f4cde692701f1062c848bcac2920b3a6acde36b7be7af78e4ada17827b05b6"),
    ("orx", "sclk/orx_sclkscet_00093.tsc",
     "28caef0ad0133ebe084c8bf5ec887fbe1012a806b5acf4ee55035b9835d2551b"),
    ("orx", "spk/orx_struct_v04.bsp",
     "513d3b5026c32f9e0a735a86d42d7b1e2f46afcb77a8c772cb8014aeda54946a"),
    ("orx", "ik/orx_ocams_v07.ti",
     "af45bcedd6632f4858d21dc4e517278afc300fef182d78895e7469997c05fe98"),
    ("orx", "ck/orx_struct_mapcam_v01.bc",
     "360fde63e861f6314a6a17d3854c54ed8c3949e0d968907fe14cfa74a71a7486"),
    ("orx", "ck/orx_struct_polycam_v01.bc",
     "848fb6a0f8e6f3ecfe1d0ea075cf15071528900d38183b7cfc8706f816fd2664"),
    ("dawn", "fk/dawn_v16.tf",
     "4a83f0228d232d055a6489c83433612185e6b33ee56d44b3e0f935e362575485"),
    ("dawn", "spk/dawn_struct_v1.bsp",
     "80237cb3b90564314702e82f64585c37eec73e9f3c9abbdb4fb581aac41474a4"),
    ("dawn", "sclk/DAWN_203_SCLKSCET.00091.tsc",
     "1098234dcc9a8712153b1e90c4764c21c32fcf09a0ec2dd681634642294114a0"),
    ("dawn", "ck/dawn_fc_v3.bc",
     "ed4293ae6f8e50cd2fe1a59b7ac580b414f28855b7e37de25b281fcbb6cd9571"),
    ("dawn", "ik/dawn_fc_v10.ti",
     "e655e5110d9b4ebaf72b59aaceeab74ace6767b9e8bbc1f278161b379885b94c"),
    ("dawn", "ik/dawn_grand_v00.ti",
     "a2b4b8d1f3b2bfff3305878475ee077ebe057c83799e8a073826baf610b4be1f"),
    ("dawn", "ik/dawn_vir_v05.ti",
     "575b49b02062e146c001d3a84fc89fa1fecb2366b78dd5e09f303ee8c060efa2"),
]


def load(cache, offline):
    sources = []
    for mission, rel, digest in FILES:
        path = cache / Path(rel).name
        url = BASE[mission] + rel
        if not path.exists():
            if offline:
                raise FileNotFoundError(path)
            with urlopen(url, timeout=60) as f:
                data = f.read(1_000_000)
            if sha256(data).hexdigest() != digest:
                raise ValueError(f"Unexpected source bytes in {url}")
            path.write_bytes(data)
        if sha256(path.read_bytes()).hexdigest() != digest:
            raise ValueError(f"Unexpected cache bytes in {path.name}")
        sp.furnsh(str(path))
        sources.append({"file": path.name, "url": url, "sha256": digest})
    return sources


def vec(a):
    return [round(float(v), 11) or 0 for v in a]


def xyz(body, observer, frame, t):
    # Structure SPKs store kilometres. Always state the parent; pivots
    # and corners use different observers and different basis vectors.
    return vec(1000 * sp.spkpos(str(body), t, frame, "NONE", str(observer))[0])


def boresights(mission, instruments, t):
    return {name: vec(sp.pxform(mission+"_"+name, mission+"_SPACECRAFT", t)[:, 2])
            for name in instruments}


def dawn():
    date = "2017-10-10T00:00:00"
    t = sp.str2et(date)
    axes = boresights("DAWN", ["FC1", "FC2", "ST1", "ST2", "HGA", "FT1", "FT2", "FT3",
                                "VIR_VIS_ZERO", "VIR_IR_ZERO", "GRAND"], t)
    vehicle = "DAWN_SPACECRAFT"
    tips = []
    arrays = {}
    for side, origin in (("+Y", -203011), ("-Y", -203021)):
        frame = "DAWN_SA" + side
        hinge = xyz(origin, -203, vehicle, t)
        corners = [xyz(origin-i, origin, frame, t) for i in range(1, 5)]
        arrays[side] = dict(gimbalBusM=hinge, cornersArrayM=corners)
        tips.append(abs(hinge[1]) + corners[1][1])
    return dict(epochUtc=date+"Z", boresightSc=axes, arrays=arrays, tipSpanM=round(sum(tips), 7),
                hgaOuterPointM=xyz(-203040, -203, vehicle, t),
                vestaFC2=boresights("DAWN", ["FC2"], sp.str2et("2012-01-01T00:00:00"))["FC2"])


def orx():
    date = "2020-10-20T21:49:48.852"
    t = sp.str2et(date)
    anchors = {"PolyCam": -64360, "MapCam": -64361, "SamCam": -64362, "hga": -64060,
               "NavCam1": -64081, "NavCam2": -64082, "OLA": -64400,
               "OTES": -64310, "OVIRS": -64321, "REXIS": -64330}
    frame = "ORX_SPACECRAFT"
    instruments = ["OCAMS_POLYCAM", "OCAMS_MAPCAM", "OCAMS_SAMCAM", "HGA", "SRC"]
    positions = {k: xyz(n, -64000, frame, t) for k, n in anchors.items()}
    arm = {}
    # FK v14 pp. "TAGSAM frames": joints rotate about local +Z. tkfram
    # returns the direction cosine matrix from the fixed child to parent.
    # These are three drawings, not a time-interpolated deployment record.
    def turn(angle):
        return sp.rotate(-np.deg2rad(angle), 3)
    for name, angles in [("stowed", [0,0,0]), ("straight", [90,180,90]), ("sample", [225,225,90])]:
        sh = sp.tkfram(-64052)[0] @ turn(angles[0])
        el = sh @ sp.tkfram(-64054)[0] @ turn(angles[1])
        tool = el @ sp.tkfram(-64056)[0] @ turn(angles[2]) @ sp.tkfram(-64050)[0]
        arm[name] = dict(anglesDeg=angles, upper=vec(-sh[:,0]), fore=vec(el[:,1]), normal=vec(tool[:,2]))
    solar = {}
    for side in ["PY", "NY"]:
        name = "ORX_SA_"+side
        base = sp.pxform(name+"_BP", frame, t)
        end = sp.pxform(name, name+"_GIM", t)
        flat = base @ sp.rotate(-np.pi/2, 2) @ end
        solar[side] = dict(baseToSc=[vec(row) for row in base],
                           spreadInboard=vec(flat[:,0]), spreadNormal=vec(flat[:,2]))
    return dict(epochUtc=date+"Z", boresightSc=boresights("ORX", instruments,t),
                smrfFromComM=xyz(-64000,-64,frame,t), pointsFromSmrfM=positions,
                wingFrames=solar, nominalArmSc=arm)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cache", type=Path, default=Path("nasa-cache"))
    parser.add_argument("--offline", action="store_true")
    parser.add_argument("--output", type=Path, default=Path("asteroid-frames-v26.json"))
    args = parser.parse_args()
    args.cache.mkdir(parents=True, exist_ok=True)
    try:
        sources = load(args.cache, args.offline)
        result = {"dawn": dawn(), "osiris-rex": orx(), "kernels": sources}
    finally:
        sp.kclear()
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(result, indent=2, allow_nan=False)+"\n", encoding="utf-8", newline="\n")
    print("Dawn SPK span", result["dawn"]["tipSpanM"], "m")
    print("Nominal TAGSAM", result["osiris-rex"]["nominalArmSc"]["sample"])


if __name__ == "__main__":
    main()
