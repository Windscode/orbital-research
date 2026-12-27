"""Mars Express mechanical references. Python 3.11+ / numpy / spiceypy.

python -m pip install numpy spiceypy
python mex_structure.py --cache mex-cache --output marsExpressReference.ts

The output contains only measurement summaries and orientations. No DSK
plates or spacecraft meshes are exported. Source files are pinned by SHA-256
and listed in ESA's mk/MEX_OPS_V325_20261225_001.TM.

All bus points are in metres relative to the launch interface, in mechanical
MEX_SPACECRAFT (Xb,Yb,Zb) coordinates. The display permutes these to Yb,Zb,Xb.
With MEX_V16.TF the panel named +Y belongs on the negative mechanical Y axis,
and panel -Y is the positive one. Local +Y points away from each yoke. The
spacecraft-structure SPK is marked draft and places those same roots with
the opposite sign. Keep the magnitude and use the FK/CK side. Report both
results. Do not combine literal bus DSK and frame coordinates: the dish
bulk and star tracker shapes have the opposite X signs from the FK and SPK.
The monopole extension in the DSK also exceeds the published 7 m boom.

Solar array CK is based on housekeeping data. The chosen instant is a
geometric reference on 2005-06-19, not the time of the first MARSIS test.
The other two scenes retain identical wing angles for comparison. Array
panel bounds are in their own MEX_SA+Y and MEX_SA-Y local coordinates.
MARSIS rods use 20 m per arm. The separation between their two draft
bases is not included in those lengths. A deployed tip-to-tip extent
computed using those bases differs from the nominal 40 m dipole.

Sources
  https://www.esa.int/Newsroom/Press_Releases/Mars_Express_radar_ready_to_work
  https://www.esa.int/Science_Exploration/Space_Science/Mars_Express/The_spacecraft
  https://naif.jpl.nasa.gov/pub/naif/MEX/kernels/fk/MEX_V16.TF
  https://ntrs.nasa.gov/api/citations/20020050182/downloads/20020050182.pdf#page=199
  https://sci.esa.int/documents/33745/35957/1567253672047-NeukemWeb.pdf#page=8
"""

import argparse
from hashlib import sha256
import json
from pathlib import Path
from urllib.request import urlopen

import numpy as np
import spiceypy as sp

UTC = "2005-06-19T12:00:00"
FRAME = "MEX_SPACECRAFT"
ARCHIVES = ("https://naif.jpl.nasa.gov/pub/naif/MEX/kernels/",
            "https://spiftp.esac.esa.int/data/SPICE/MARS-EXPRESS/kernels/")
KERNELS = {
    "lsk/NAIF0012.TLS": "678e32bdb5a744117a467cd9601cd6b373f0e9bc9bbde1371d5eee39600a039b",
    "pck/PCK00010.TPC": "59468328349aa730d18bf1f8d7e86efe6e40b75dfb921908f99321b3a7a701d2",
    "sclk/MEX_261217_STEP.TSC": "d927aabec6633f5b034a4fb56e7f0767ac4248c7293ded3363844d789c9fd692",
    "fk/MEX_V16.TF": "b15f9fa650bd861a08203dc83314cb0afbf0d57a44942029edcde4e93d469f8a",
    "ik/MEX_HRSC_V09.TI": "1efd48d7c8402ecc56651563a7c34a2724f8bf37519f479eecdf91cd1445c8ec",
    "ik/MEX_MELACOM_V01.TI": "347dfc56b244cedcf790f2fac74ffeaf641c8945e7b1e5585cc78c3b4d8411ef",
    "ik/MEX_OMEGA_V03.TI": "f16ba8d5a5dff89ba956c07b4c75ab6552ed219ed92534ee628625962e3df0af",
    "ik/MEX_PFS_V06.TI": "0e9f14061b01e76fc1e28e4de0a980ecb0b72031c27f5663b8b147d162ba5e98",
    "ik/MEX_SPICAM_V03.TI": "d14f3d0a991d3155272ff5daf5d7e6fa9aa72a000d668ca59ab6316f3377ee10",
    "ik/MEX_STR_V02.TI": "4ba7cb06fe02b7b7f041f2e8f12f88da32c5fbe9d00e5feefee3efb9f8a3dfef",
    "ik/MEX_VMC_V04.TI": "fd227ce93fb206b09aa3a553abf8d35371314ce54cdbd6c39f53968d8677e163",
    "spk/MEX_STRUCT_V01.BSP": "2ea666eb626d49e63789cf73902b281895a90c5b5372780486bdc66fc88784df",
    "spk/MEX_ASPERA_STRUCT_V12.BSP": "f4e933544f4a4c12e719d7eb97085452c6a14102d3cf74a08875b5d855e7480f",
    "ck/MEX_SA_2005_V0002.BC": "a37d26ee1bd6957158c001a4341ce88b3d5199984b12d80c2e4c84280ab99b53",
    "dsk/MEX_SC_SAPY_V02.BDS": "7d0e6aeb83d7a3913d1e7db196c8b3d95b24c1cb27e8b598904759db4ec8ae52",
    "dsk/MEX_SC_SAMY_V02.BDS": "b9a425ddfac26f274e688b6edb57b0cba09e8c1a73210b9a45e5d1c77e11ca09",
    "dsk/MEX_SC_BUS_V02.BDS": "2d7108debdaeb41304bc70d44c53052e0d4ea180713c0bad20c7d9b803a2b7a6"
}
PINS = {
    "top": -41007, "base": -41009, "hga": -41020, "lga1": -41040, "lga2": -41050,
    "starA": -41051, "starB": -41052, "aspera": -41111, "ima": -41151,
    "hrsc": -41200, "boomA": -41303, "endA": -41304, "boomB": -41305, "endB": -41306,
    "omega": -41400, "pfs": -41500, "spicam": -41600, "vmc": -41701,
}
SIGHT = {
    "starA": -41051, "starB": -41052, "hrsc": -41215, "src": -41220, "omega": -41421,
    "visible": -41410, "pfs": -41513, "long": -41523, "spicam": -41613, "occultation": -41612,
    "vmc": -41701,
}


def fetch(cache, key):
    path = cache / key.split("/")[-1]
    if not path.exists():
        for base in ARCHIVES:
            try:
                with urlopen(base + key, timeout=180) as r:
                    buf = r.read()
                if sha256(buf).hexdigest() == KERNELS[key]:
                    path.write_bytes(buf)
                    break
            except OSError:
                continue
    if not path.exists() or sha256(path.read_bytes()).hexdigest() != KERNELS[key]:
        raise ValueError("Cannot verify " + key)
    return path


def vertices(path, frame):
    h = sp.dasopr(str(path))
    try:
        segment = sp.dlabfs(h)
        assert sp.frmnam(sp.dskgd(h, segment).frmcde) == frame
        n, count = sp.dskz02(h, segment)
        return (np.asarray(sp.dskv02(h, segment, 1, n)) * 1000,
                np.asarray(sp.dskp02(h, segment, 1, count)) - 1)
    finally:
        sp.dascls(h)


def panel_bounds(path, frame):
    # The four rigid panel envelopes are the only connected components
    # with 8 vertices, width above 1.7 m and length above .8 m.
    v, faces = vertices(path, frame)
    links = [set() for _ in v]
    for tri in faces:
        for i in tri:
            links[i].update(tri)
    seen, boards = set(), []
    for seed in range(len(v)):
        if seed in seen:
            continue
        comp, todo = set(), {seed}
        while todo:
            i = todo.pop()
            comp.add(i)
            todo.update(links[i] - comp)
        seen.update(comp)
        points = v[list(comp)]
        x, y, _ = np.ptp(points, 0)
        if len(points) == 8 and x > 1.7 and y > .8:
            boards.append([points.min(0), points.max(0)])
    assert len(boards) == 4
    return sorted(boards, key=lambda pair: pair[0][1])


def tidy(a):
    return np.round(a, 9).tolist()


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--cache", type=Path, default=Path("mex-cache"))
    cli.add_argument("--output", type=Path, default=Path("marsExpressReference.ts"))
    args = cli.parse_args()
    args.cache.mkdir(exist_ok=True, parents=True)
    sp.kclear()
    files = {k: fetch(args.cache, k) for k in KERNELS}
    for k, file in files.items():
        if not k.endswith(".BDS"):
            sp.furnsh(str(file))
    t = sp.str2et(UTC)

    def point(key):
        return sp.spkpos(str(key), t, FRAME, "NONE", "-41")[0] * 1000

    def attitude(frame):
        return sp.pxform(frame, FRAME, t)

    def boresight(ik):
        _, frame, ray, _, _ = sp.getfov(ik, 16)
        return sp.vhat(attitude(frame) @ ray)

    pins = {name: tidy(point(k)) for name, k in PINS.items()}
    sight = {name: tidy(boresight(k)) for name, k in SIGHT.items()}
    sight["hga"] = tidy(attitude("MEX_HGA")[:, 2])
    sight["relay"] = tidy(attitude("MEX_MELACOM_1")[:, 2])
    assert np.allclose(sight["relay"], attitude("MEX_MELACOM_2")[:, 2])
    for side in "AB":
        assert np.isclose(sp.vdist(pins["boom" + side], pins["end" + side]), 20)
    bus, _ = vertices(files["dsk/MEX_SC_BUS_V02.BDS"], FRAME)
    dish = bus[(bus[:, 2] > 2.18) & (np.abs(bus[:, 1]) > .2)]
    assert len(dish) and dish[:, 0].min() > .7 and sight["hga"][0] < -.99
    print("Bus DSK extent (metres)", tidy([bus.min(0), bus.max(0)]))
    print("HGA reference point", pins["hga"], "dish sector in DSK", tidy(dish.mean(0)))

    wings, draft_span = [], 0.
    for name, body, tag in [("MEX_SA+Y", -41011, "SAPY"), ("MEX_SA-Y", -41012, "SAMY")]:
        rot = attitude(name)
        raw = point(body)
        assert np.dot(raw, rot[:, 1]) < 0
        root = raw.copy()
        root[1] = abs(raw[1]) * np.sign(rot[1, 1])
        bounds = panel_bounds(files[f"dsk/MEX_SC_{tag}_V02.BDS"], name)
        # C1 and C2 are both outboard. Query in the wing frame to isolate
        # the auxiliary rectangle from the incompatible root signs.
        corner_id = -41033 if body == -41011 else -41043
        corners = np.array([sp.spkpos(str(corner_id - i), t, name, "NONE",
                                      str(body))[0] * 1000 for i in range(4)])
        assert np.allclose(corners[:, 1], [5.094, 5.094, 1.608, 1.608])
        draft_span += abs(root[1]) + corners[:, 1].max()
        print(name, "C1/C2 in local metres", tidy(corners[:2]))
        print(name, "draft / adopted root", tidy(raw), tidy(root), "cell normal", tidy(rot[:, 2]))
        wings.append(dict(frame=name, draft=tidy(raw), root=tidy(root),
                          localToBody=tidy(rot), boards=tidy(bounds)))
    # Individual HRSC sight lines, in the direction plane. The negative
    # sign for a focal plane behind the optics is applied by the builder.
    ccd = []
    for k in range(-41211, -41220, -1):
        _, _, q, _, _ = sp.getfov(k, 8)
        ccd.append(tidy(q[:2] * .175 / q[2]))
    length = sum(abs(w["root"][1]) + w["boards"][-1][1][1] for w in wings)
    print("Panel edge to panel edge", length, "m")
    print("SPK auxiliary corners", draft_span, "m. Difference",
          round((length - draft_span) * 1000, 4), "mm.")
    refs = dict(utc=UTC + "Z", pins=pins, sight=sight, wings=wings, ccd=ccd,
                hrsc=tidy(attitude("MEX_HRSC_HEAD")),
                srcFocalMm=float(sp.gdpool("INS-41220_FOCAL_LENGTH", 0, 1)[0]))
    text = "// Generated by public/repro/mex_structure.py. Coordinates in MEX_SPACECRAFT metres.\n"
    text += "export const mexReference = {\n"
    for key, value in refs.items():
        text += "  " + key + ": " + json.dumps(value, separators=(",", ":"), allow_nan=False) + ",\n"
    args.output.write_bytes((text + "} as const\n").encode("ascii"))
    sp.kclear()


if __name__ == "__main__":
    main()
