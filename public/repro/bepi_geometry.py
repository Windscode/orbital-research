"""BepiColombo. Measure local envelopes and relative component poses.

Python 3.11+. Install spiceypy, numpy and shapely 2.1+.
  python bepi_geometry.py --cache kernels --output dimensions
  # In the site source tree: supply --assembly research/bepi-assembly-v26.json
  # to update the separate input used for the illustrated 3D configuration.
The SPICE files come from the ESA SPICE Service, BepiColombo operational
dataset v434, 2026-12-26 issue 002. Published files are measurement results
and simplified orthogonal outlines. Do not combine component-local coordinates
without also applying the frame rotations and translations at a common epoch.
"""
import argparse
import hashlib
import json
from pathlib import Path
from urllib.request import urlopen

import numpy as np
import shapely as sh
import spiceypy as sp

HOST = "https://spiftp.esac.esa.int/data/SPICE/BEPICOLOMBO/kernels/"
FILES = {
    "mk/bc_ops_v434_20261226_002.tm": "338da15774be9b2f7fb745fc513c89997adbbabbe72e59008c6fba9dd52cc248",
    "spk/bc_mpo_struct_v13.bsp": "8da621906d5c584d8bf687f44a94150b874399e3c7b9c8066f4f9fa08d646722",
    "spk/bc_mtm_struct_v06.bsp": "7f022eaf5a9c1fd5ae332cb22fbc5f6500431513170f9f586f60332f021f2770",
    "fk/bc_mpo_v41.tf": "7cbe5b75bdb2085e56b008ce98a57637fb27faad83abad322d45d168ab088459",
    "fk/bc_mtm_v12.tf": "a91531576bc92bf40c18b7720c98f3a7a959a380ca4588394369d3341a919462",
    "ck/bc_mpo_magboom_default_s20191107_v01.bc": "1562066af19bc43757da1e3894db3fdc09488137c0d3e4f71298e378a0ad6652",
    "lsk/naif0012.tls": "678e32bdb5a744117a467cd9601cd6b373f0e9bc9bbde1371d5eee39600a039b",
    "sclk/bc_mpo_step_20261223.tsc": "f4ec191d998ba47300a57f003ee56756d1ce708432761a11fb3650963d92194b",
    "sclk/bc_mpo_fict_20181127.tsc": "eac8727ee22feea437206009f953a92f0190cb66ae3ac593016e54d8409b34ac",
    "sclk/bc_mmo_step_20240103.tsc": "99f0e2c20aa05ec7f2a65cade6e03a3e37f1622e9f590ad6509d12587ae43ea1",
    "sclk/bc_mmo_fict_20231129.tsc": "52d15be4025f5100217c28d2f4beb2b924cd2ed672a1c5447389f4b766dfbec9",
    "ck/bc_mtm_sc_cruise_v02.bc": "4c9134143fabf1293cb5c617ac4e90319268088892ab537a38b41bfcff785aff",
    "ck/bc_mmo_sc_cruise_v03.bc": "e2b70aecd80fe1f29407b90dcec0101c5a20b37ce5008be33fb61cbd7239a5f3",
    "spk/bc_mmo_cruise_v03.bsp": "8e003c9631034f8019e1c1058b29c84f825fe4b110fdbfb8aaa354b33f37c699",
    "spk/bc_mtm_cruise_v02.bsp": "1aab130c22a16558cc1b71123754c51adee14edefe02c8641e501b2adb8906b7",
    "spk/bc_mmo_struct_v01.bsp": "7a81490b492738d0cae40a69fa716c8f4787587b4f186ff08e9eb4b5d9572e02",
    "ck/bc_mpo_sa_scm_20260801_20260831_s20260828_v01.bc": "64f76da40f6936e22c67872f0fcb61a6fb5fcebcc1ff914c30fdefb4f06a74fc",
    "ck/bc_mtm_sa_scm_20260801_20260831_s20260828_v01.bc": "cfcd7e91f77f94f6e7e2b23e61140e44643afba093a5cae3e290542f853f5cdf",
    "ck/bc_mpo_mga_scm_20260801_20260831_s20260828_v01.bc": "5f3072dc7c20aff2d3d3f0c9f181a08a7e404842c5a11b58aa64a3d8449dabe7",
    "ck/bc_mpo_hga_scm_20260801_20260831_s20260828_v01.bc": "ab31e0a9adb9aa8502e6afc9cbdd3c2cac3ed0fcd9937aff1f1f616ee66a67d6",
    "fk/bc_mmo_v14.tf": "b3e55617091b989a43f95a63e248c51f43fdbcfb15a87e2769403f51f3ae2673",
    "dsk/bc_mmo_sc_bus_v02.bds": "6e958530dbda4a257f62e49d2020f78cf24b2690dfed5cd80d9ccfe7b30c04d6",
    "dsk/bc_mpo_sc_bus_v03.bds": "f334c21a3e2526f8f186392b3ff90637a72f309d193f8c4e8d9f96c8810d45bb",
    "dsk/bc_mpo_sc_hga_v02.bds": "36fc253d2f3f04cff493635babc0a0c8ab3dfcab17aba4a476ed5d280e45ff67",
    "dsk/bc_mpo_sc_mag_v01.bds": "97fbcf9f6739c3164b33d0cc05e05509c215fb0177b7a5fc00dc02c16c60a4d9",
    "dsk/bc_mpo_sc_mga_v02.bds": "5b119ce241138b55c6b4c31c8940db34acb8047a1de683b9d0999e849468867a",
    "dsk/bc_mpo_sc_mosif_v02.bds": "407cb7c9a16506a1c84255d41c1729c88cfbbf132e377605399d1d3d18c2de23",
    "dsk/bc_mpo_sc_sa_v02.bds": "5441972f16966cdacee5a76888d537bd7b7d0d18a2947508242345f4e8431daf",
    "dsk/bc_mtm_sc_bus_v02.bds": "f3cc4f93ddcac58648bf2459d77bc029b465702ac6b3f7087e6b6d4e6d979569",
    "dsk/bc_mtm_sc_samx_v02.bds": "2d7a07959493ac8c5e1d5386659f2b64926ed37d75697c0cbc40ffd48552f32c",
    "dsk/bc_mtm_sc_sapx_v02.bds": "f0581f4d86f3027b515d5cdf91d1c3c1df83463202bf83a1f3eba9271ffae972"
}
# The second coordinate of each pair points up in the plot. Axes are
# positive local data coordinates, not directions on a camera image.
PARTS = {
    "mpo-sa": ("mpo_sc_sa_v02", "YX"),
    "mag": ("mpo_sc_mag_v01", "XZ"),
    "mosif": ("mpo_sc_mosif_v02", "XZ"),
    "mpo": ("mpo_sc_bus_v03", "XZ"),
    "mio": ("mmo_sc_bus_v02", "XZ"),
    "hga": ("mpo_sc_hga_v02", "XY"),
    "mga": ("mpo_sc_mga_v02", "YZ"),
    "mtm": ("mtm_sc_bus_v02", "XZ"),
    "plus": ("mtm_sc_sapx_v02", "XY"),
    "minus": ("mtm_sc_samx_v02", "XY"),
}
UTC = "2026-08-18T12:00:00"


def acquire(folder, relative):
    path = folder / Path(relative).name
    digest = FILES[relative]
    if not path.is_file():
        with urlopen(HOST + relative, timeout=90) as response:
            payload = response.read()
        if hashlib.sha256(payload).hexdigest() != digest:
            raise ValueError(f"Download differs for {relative}")
        path.write_bytes(payload)
    if hashlib.sha256(path.read_bytes()).hexdigest() != digest:
        raise ValueError(f"Unexpected bytes for {relative}")
    return str(path)


def read_shape(path):
    handle = sp.dasopr(path)
    try:
        desc = sp.dlabfs(handle)
        ds = sp.dskgd(handle, desc)
        if ds.dtype != 2:
            raise ValueError("requires a type 2 shape")
        nv, nt = sp.dskz02(handle, desc)
        # Pass the exact record count: SpiceyPy allocates the requested room.
        v = np.asarray(sp.dskv02(handle, desc, 1, nv)) * 1000
        triangles = np.asarray(sp.dskp02(handle, desc, 1, nt)) - 1
        if not (len(v) == nv and len(triangles) == nt and
                np.all(np.isfinite(v)) and triangles.max() < nv and triangles.min() >= 0):
            raise ValueError(path)
        with sp.no_found_check():
            _, more = sp.dlafns(handle, desc)
        if more:
            raise ValueError("new segment: review handling before regenerating")
        return ds, v, triangles
    finally:
        sp.dascls(handle)


def position(code, center, frame, et):
    handle, summary, _ = sp.spksfs(code, et, 128)
    _, info = sp.dafus(summary, 2, 6)
    if list(info[:3]) != [code, center, frame]:
        raise ValueError(f"unexpected coordinate system on {code}")
    ref, state, origin = sp.spkpvn(handle, summary, et)
    if ref != frame or center != origin or np.linalg.norm(state[3:]) > 1e-12:
        raise ValueError("expected fixed structural coordinates")
    return [int(code), *np.round(state[:3] * 1000, 7).tolist()]


def structure(inputs):
    """Keep native coordinates and a common-epoch transform as separate evidence."""
    try:
        for k, path in inputs.items():
            if not k.startswith(("dsk/", "mk/")):
                sp.furnsh(path)
        et = sp.str2et(UTC)
        ref = "MPO_SPACECRAFT"
        # CK orientations are component-to-bus matrices. The MAG boom uses
        # a nominal kernel. The SA and antenna kernels are telemetry products.
        frames = {}
        for key in ("MPO_SA", "MTM_SA+X", "MTM_SA-X", "MPO_MAG_BOOM", "MPO_HGA",
                    "MPO_MGA", "MTM_SPACECRAFT", "MMO_SPACECRAFT",
                    "MTM_MCAM1", "MTM_MCAM2", "MTM_MCAM3"):
            rotation = sp.pxform(key, ref, et)
            if abs(np.linalg.det(rotation) - 1.0) > 1e-10:
                raise ValueError(key)
            frames[key] = np.round(rotation, 10).tolist()

        # Origin- and axis-specific points from structural kernels. Keep the
        # positive outward distance on the -X side as given in the SPK. Do
        # not silently flip these values to make a mirrored illustration.
        panels = [position(-k, -121010, -121012, et) for k in range(121911, 121926)]
        mag = [position(-k, -121030, -121031, et) for k in [121891, 121892]]
        plus = [position(-k, -652010, -652011, et) for k in range(652111, 652115)]
        minus = [position(-k, -652012, -652013, et) for k in range(652121, 652125)]
        ids = [121010, 121030, 121040, 121043, 121090, 121111, 121120, 121230,
               121310, 121320, 121510, 121600, 652000, 652010, 652011, 652012,
               652013, 652950, 652951, 652960, 652961, 652970, 652971, 68000]
        codes = [-i for i in ids] + [p[0] for p in panels + mag + plus + minus]
        origins = {}
        for code in codes:
            v, _ = sp.spkpos(str(code), et, ref, "NONE", "-121000")
            origins[str(code)] = np.round(v * 1000, 8).tolist()
        for local, base, system in [(panels, "-121010", "MPO_SA"),
                                    (mag, "-121030", "MPO_MAG_BOOM"),
                                    (plus, "-652010", "MTM_SA+X"),
                                    (minus, "-652012", "MTM_SA-X")]:
            for code, *point in local:
                p = np.array(origins[base]) + np.array(frames[system]) @ point
                if np.linalg.norm(p-origins[str(code)]) > 2e-7:
                    raise ValueError(f"inconsistent transform for {code}")
        return dict(utc=UTC+'Z', et=et, unit="m", reference=ref, origin=-121000,
                    mpo=panels, mag=mag, plus=plus, minus=minus,
                    frames=frames, points=origins)
    finally:
        sp.kclear()


def profile(v, triangles, axes):
    p = v[:, ["XYZ".index(ax) for ax in axes]]
    faces = p[triangles]
    # Orthogonal projection of the union. Do not sum both sides of a surface.
    poly = sh.polygons(faces)
    proj = sh.union_all(poly[sh.area(poly) > 1e-13], grid_size=1e-5)
    area = proj.area
    if not (area > 0 and proj.is_valid):
        raise ValueError("Check projected faces")
    tolerance = min(0.0015, float(np.ptp(p, axis=0).max()) / 2500)
    visual = sh.simplify(proj, tolerance, preserve_topology=True)
    paths = []
    for shape in sh.get_parts(visual):
        if shape.geom_type != "Polygon" or shape.area < 1e-7:
            continue
        for ring in [shape.exterior, *shape.interiors]:
            pts = np.round(np.array(ring.coords[:-1]), 5)
            if len(pts) >= 3:
                paths.append(pts.reshape(-1).tolist())
    return dict(axes=axes, area=round(area, 8), drawingTolerance=tolerance, paths=paths)


def dump(folder, name, data):
    (folder / (name + ".json")).write_text(
        json.dumps(data, ensure_ascii=False, separators=(",", ":"), allow_nan=False) + "\n",
        encoding="utf-8", newline="\n")


def main(folder, output, assembly):
    folder.mkdir(exist_ok=True, parents=True)
    output.mkdir(exist_ok=True, parents=True)
    inputs = {k: acquire(folder, k) for k in FILES}
    mk = Path(inputs[next(iter(FILES))]).read_text("ascii")
    if any(k not in mk for k in list(FILES)[1:]):
        raise ValueError("kernel missing from cited meta-kernel")
    markers = structure(inputs)
    data = []
    for key, (shape, axes) in PARTS.items():
        filename = f"dsk/bc_{shape}.bds"
        desc, v, faces = read_shape(inputs[filename])
        z = next(ax for ax in "XYZ" if ax not in axes)
        views = [profile(v, faces, plane) for plane in (axes, axes[0]+z, axes[1]+z)]
        data.append(dict(id=key, file=filename, vertices=len(v), plates=len(faces),
                         center=int(desc.center), frame=int(desc.frmcde), surface=int(desc.surfce),
                         low=v.min(axis=0).round(6).tolist(), high=v.max(axis=0).round(6).tolist(),
                         axes=[view["axes"] for view in views]))
        dump(output, key, views)
        print(key, len(v), len(faces), [a["area"] for a in views], flush=True)
    dump(output, "catalog", dict(host=HOST, files=FILES, parts=data))
    target = assembly or (output / "assembly.json")
    target.parent.mkdir(exist_ok=True, parents=True)
    target.write_text(json.dumps(markers, indent=2, allow_nan=False) + "\n",
                      encoding="utf-8", newline="\n")


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--cache", type=Path, default=Path("kernels"))
    cli.add_argument("--output", type=Path, default=Path("dimensions"))
    cli.add_argument("--assembly", type=Path, help="Output of the relative poses")
    args = cli.parse_args()
    main(args.cache, args.output, args.assembly)
