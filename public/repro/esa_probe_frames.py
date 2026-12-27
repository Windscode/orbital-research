"""Rebuild the two educational spacecraft geometry references from ESA SPICE.

python -m pip install spiceypy==8.4.0 numpy==2.5.5
python esa_probe_frames.py --cache kernels --download --output checked.json
Omit --download when the products are already present. No kernels are bundled.
References and limits are in docs/ESA_PROBES_V26.md.
"""
import argparse
import hashlib
import json
import math
from pathlib import Path
from urllib.request import urlopen

import numpy as np
import spiceypy as spice

HOST = "https://spiftp.esac.esa.int/data/SPICE/"
FILES = {
    "ROSETTA/kernels/lsk/NAIF0011.TLS": (5086, "cdbb9adc1addca89b8d14347c2ad13e1e4ade1798aa731ad015c1ffa9bc40463"),
    "ROSETTA/kernels/sclk/ROS_160929_STEP.TSC": (16487, "65cfe18deb2bd61fd248294151389f6bc07230262cdd2e91be6ddfb3bbda280c"),
    "ROSETTA/kernels/fk/ROS_V38.TF": (244584, "0ae0efe386e897e280c5947ca1d8a2f0248c6d70529d2a01d6d3f04fe426eaed"),
    "ROSETTA/kernels/spk/ROS_STRUCT_V8.BSP": (51200, "21b233bf6a879d8b435364ee59800b1430a93e40a9df8b483ad2ff26305d28d1"),
    "ROSETTA/kernels/ck/ROS_SA_2014_V0048.BC": (48652288, "b2e3f77a29adaf4ab01c8900e0afcf11d1291684e5915f87219b3da67382d51b"),
    "ROSETTA/kernels/ck/ROS_HGA_2014_V0045.BC": (34269184, "48b9394f78fce80e2bf0f63379bafdcc659b5d9010490b2a0240410128b52530"),
    "ROSETTA/kernels/ck/ROS_LBOOM_V0.BC": (9216, "c5425f68e87e047669196c5320e8837919dfa91d2b61d6aa90d49c66040b014a"),
    "ROSETTA/kernels/sclk/LANDER_170904_STEP.TSC": (15228, "94c6c3c648a78a31feb507bc02aa5ca156f0c84a54109b672e6a7c55017b80f4"),
    "ROSETTA/kernels/ck/LATT_ROS2LDR_PRESEP_V1_0.BC": (12288, "5cf9fe6f7022a79a98b05c787711519ba52fd90bc0b56ab2ff8ef03d42421eff"),
    "ROSETTA/kernels/spk/LORB_ROS_SC_PRESEP_V1_0.BSP": (9216, "8a2931133a8c409b91fb9359ddd353c17a6d41c22d0ba9039fb7d649e60ab4bf"),
    "VENUS-EXPRESS/kernels/fk/VEX_V11.TF": (131986, "24b66a95ad646f2524becf6f3c38127e8a9de59612a6cb1354f6260913776a0e"),
    "VENUS-EXPRESS/kernels/spk/VEX_STRUCT_V01.BSP": (26624, "b968bdea00e6fde513c5273aafd38b32db2675c84752dfba807c7e41676703b5"),
    "VENUS-EXPRESS/kernels/sclk/VEX_141112_STEP.TSC": (26295, "d88bedd05317de3dbb08994ee4b00d73e19d84527e6f8ad125be31eb6d658c25"),
    "VENUS-EXPRESS/kernels/ck/VEX_BOOM_V01.BC": (9216, "89230b40dfd37cfc2d1e7ef6dc765e3318b160612a2c9fb531415930508deb9d"),
}


def fetch(cache, download):
    paths = []
    for key, (size, digest) in FILES.items():
        path = cache / Path(key).name.lower()
        new = not path.exists() and download
        if new:
            with urlopen(HOST + key, timeout=180) as response:
                source = response.read(size + 1)
        else:
            source = path.read_bytes()
        if len(source) != size or hashlib.sha256(source).hexdigest() != digest:
            raise ValueError(f"Changed or incomplete kernel: {key}")
        if new:
            cache.mkdir(parents=True, exist_ok=True)
            with path.open("xb") as out:
                out.write(source)
        paths.append(str(path))
    return paths


def vector(values):
    return [round(float(v), 10) or 0 for v in values]


def near(a, b, tol=1e-8):
    if not np.allclose(a, b, rtol=0, atol=tol):
        raise ValueError(f"Frame check failed: {a} vs {b}")


def axis(source, frame, et, col=2):
    return spice.pxform(source, frame, et)[:, col]


def ros():
    utc = "2014-11-12T08:30:00"
    et = spice.str2et(utc)
    frame = "ROS_SPACECRAFT"

    def p(code, observer=-226000):
        return spice.spkpos(str(code), et, frame, "NONE", str(observer))[0] * 1000

    plus = [p(-226011 - i) for i in range(4)]
    minus = [p(-226021 - i) for i in range(4)]
    near(plus[1] - minus[2], [0, 32.574, 0])
    near(plus[2] - minus[1], [0, 32.574, 0])
    near(np.linalg.norm(plus[1] - plus[2]), 2.25)
    near(np.linalg.norm(plus[0] - plus[1]), 14.36)
    normal = axis("ROS_SA+Y", frame, et)
    near(normal, axis("ROS_SA-Y", frame, et))
    for side, sign in [("+", 1), ("-", -1)]:
        wing = "ROS_SA" + side + "Y"
        near(axis(wing + "_ZERO", frame, et), [1, 0, 0])
        near(axis(wing + "_ZERO", frame, et, 1), [0, -sign, 0])
        local = axis(wing, wing + "_ZERO", et)
        near(math.degrees(math.atan2(local[0], local[2])), sign * 46.824)
    near(axis("ROS_LANDER", frame, et, 1), [0, -1, 0])
    near(np.dot(plus[1] - plus[2], normal), 0)

    # SC structural coordinates refer to -226000 at the launcher interface.
    # The lander trajectory uses a different observer (-226). Do not mix origins.
    return dict(
        utc=utc + "Z", frame=frame, observer=-226000,
        cornersPlus=list(map(vector, plus)), cornersMinus=list(map(vector, minus)),
        span=round(float(np.linalg.norm(plus[1] - minus[2])), 9),
        arrayNormal=vector(normal),
        arrayElevation=round(math.degrees(math.atan2(normal[2], normal[0])), 9),
        gimbal=vector(p(-226010)),
        hgaCenter=vector(p(-226075)), hgaPivot=vector(p(-226070)),
        hgaAxis=vector(axis("ROS_HGA", frame, et)),
        hgaCross=vector(axis("ROS_HGA", frame, et, 0)),
        landerTop=vector(axis("ROS_LANDER", frame, et)),
        landerReferenceRelativeTo226=vector(p(-226800, -226)),
        civa=[dict(
            center=vector(spice.spkpos(f"ROS_LANDER_CIVA_P_{i}", et, "ROS_LANDER", "NONE",
                                       "ROS_LANDER")[0] * 1000),
            normal=vector(axis(f"ROS_LANDER_CIVA_P_{i}", "ROS_LANDER", et))
        ) for i in range(1, 8)],
        boom1=vector(p(-226560)), boom2=vector(p(-226570)),
        lap1=vector(p(-226511)), lap2=vector(p(-226512)),
        magOut=vector(p(-226541)), magIn=vector(p(-226542)),
        mip=[vector(p(code)) for code in range(-226551, -226555, -1)],
        bus=[vector(p(code)) for code in [-226001, -226007]],
        opticalPupils=[vector(p(code)) for code in [-226111, -226112]],
    )


def vex():
    utc = "2008-06-21T00:00:00"
    et = spice.str2et(utc)
    frame = "VEX_SPACECRAFT"
    nominal = [np.array([side * math.cos(math.radians(5)), 0, math.sin(math.radians(5))])
               for side in [1, -1]]
    corrected = [axis("VEX_HGA" + i, frame, et) for i in ["1", "2"]]
    for side, sign in [("+", 1), ("-", -1)]:
        zero = "VEX_SA" + side + "Y_ZERO"
        near(axis(zero, frame, et), [1, 0, 0])
        near(axis(zero, frame, et, 1), [0, sign, 0])
    near(nominal[0] @ nominal[1], math.cos(math.radians(170)))
    near(corrected[0] @ corrected[1], -0.9844377536124781)

    # Version 01 calls these positions draft. Inspect in native SPICE km.
    # The apparent units of hull, antenna and array points conflict.
    # Never use this spread as a physical dimension of Venus Express.
    def p(code):
        return spice.spkpos(str(code), et, frame, "NONE", "-248000")[0]

    draft_width_km = float(np.linalg.norm(p(-248002) - p(-248003)))
    near(draft_width_km, 1.86)
    return dict(
        utc=utc + "Z", frame=frame, observer=-248000,
        nominal=list(map(vector, nominal)), corrected=list(map(vector, corrected)),
        nominalDot=round(float(nominal[0] @ nominal[1]), 12),
        correctedDot=round(float(corrected[0] @ corrected[1]), 12),
        correctedAngle=round(math.degrees(math.acos(corrected[0] @ corrected[1])), 9),
        magAxis=vector(axis("VEX_MAG_MAGB", frame, et)),
        rejectedDraftKm=dict(cornerSpacing=round(draft_width_km, 9),
                             plusYoke=vector(p(-248010)), minusYoke=vector(p(-248020))),
    )


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cache", type=Path, required=True)
    parser.add_argument("--download", action="store_true", help="Fetch missing ESA kernels (~83 MB)")
    parser.add_argument("--output", type=Path)
    parser.add_argument("--check", type=Path)
    args = parser.parse_args()
    try:
        spice.furnsh(fetch(args.cache, args.download))
        data = {"rosetta": ros(), "venusExpress": vex()}
    finally:
        spice.kclear()
    if args.check and json.loads(args.check.read_text(encoding="utf-8")) != data:
        raise ValueError("Derived file and ESA kernels disagree")
    if args.output:
        args.output.parent.mkdir(parents=True, exist_ok=True)
        args.output.write_bytes((json.dumps(data, indent=2) + "\n").encode("utf-8"))
    print("Rosetta outer edges:", data["rosetta"]["span"], "m")
    print("VEX nominal and corrected dot products:", data["venusExpress"]["nominalDot"],
          data["venusExpress"]["correctedDot"])


if __name__ == "__main__":
    main()
