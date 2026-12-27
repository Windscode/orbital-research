"""Rebuild the four-hour OSIRIS-REx / Bennu encounter profile.

Python >= 3.10, numpy and spiceypy (tested with CSPICE N0067).
    python osiris_tag.py --cache ./osiris-cache --output tag.json
    python osiris_tag.py --cache ./osiris-cache --check tag.json --offline

Downloads about 330 MB from NASA/JPL NAIF and PSI on first use. Every kernel,
FITS member and PDS4 label has an independent, pinned SHA-256. No website
source files are needed. The archive is read as bytes, never extracted by path.
The spacecraft and surface frames use the PDS 2020 v06 no-OLA metakernel.
Only the kernels needed for this calculation are loaded. In particular OD294
post-backaway has priority over OD294 descent where they overlap and over
the operations solution OD297. No propagation across the solution boundary.
"""

import argparse
from datetime import datetime, timezone
import hashlib
import io
import json
import math
from pathlib import Path
import tarfile
from urllib.request import Request, urlopen
from xml.etree import ElementTree as ET

import numpy as np
import spiceypy as sp

ROOT = "https://naif.jpl.nasa.gov/pub/naif/pds/pds4/orex/orex_spice/spice_kernels/"
IMAGES = "https://sbib.psi.edu/data/PDS-Bennu/TAG/Sample_Acquisition-SamCam/frame/fits-iof/"
REGISTRY = "https://pds.nasa.gov/api/search/1/products/"
SC, FIXED = "ORX_SPACECRAFT", "IAU_BENNU"
KERNELS = {
    "lsk/naif0012.tls": "678e32bdb5a744117a467cd9601cd6b373f0e9bc9bbde1371d5eee39600a039b",
    "pck/pck00010.tpc": "59468328349aa730d18bf1f8d7e86efe6e40b75dfb921908f99321b3a7a701d2",
    "pck/bennu_v17.tpc": "cdb4bc04f2869d32503db87bddd5a9ab8ea59b6ae91a39cd144e5d9e93339a0a",
    "fk/orx_shape_v03.tf": "b6fe9e039af799d05ba450f2a3e73039dc803a8e0b6e5e390ebf44cdbb2579dd",
    "fk/orx_v14.tf": "e0f4cde692701f1062c848bcac2920b3a6acde36b7be7af78e4ada17827b05b6",
    "ik/orx_ocams_v07.ti": "af45bcedd6632f4858d21dc4e517278afc300fef182d78895e7469997c05fe98",
    "sclk/orx_sclkscet_00093.tsc": "28caef0ad0133ebe084c8bf5ec887fbe1012a806b5acf4ee55035b9835d2551b",
    "ck/orx_sa_rel_201019_201025_v01.bc": "8e005dced47564765479eb1ae7065a247cbbd30078ed30199cc36fccb12679ca",
    "ck/orx_sc_rel_201019_201025_v01.bc": "57bacb4e34fa416805167e064d047729d3ababad68974d004898424eeddf8c51",
    "ck/orx_struct_mapcam_v01.bc": "360fde63e861f6314a6a17d3854c54ed8c3949e0d968907fe14cfa74a71a7486",
    "ck/orx_struct_polycam_v01.bc": "848fb6a0f8e6f3ecfe1d0ea075cf15071528900d38183b7cfc8706f816fd2664",
    "spk/orx_200827_201020_201020_od294_v1.bsp": "30814e9a24b641fd1d1f560b3e6f9d1c72f33ec437950e598c7dba6be023e21b",
    "spk/orx_201020_201109_201020_od294_v1.bsp": "5549419a9b9cd594e320652938a0dca9b0d6bcaba5c92a7bf79ae1afc12635c2",
    "spk/orx_struct_v04.bsp": "513d3b5026c32f9e0a735a86d42d7b1e2f46afcb77a8c772cb8014aeda54946a",
    "dsk/bennu_g_00880mm_alt_obj_0000n00000_v021a.bds": "da7f6dab511eafaee096b593a56b5aa5d10ee18011fa2a20e985e2d364e65d30",
    "dsk/bennu_l_00050mm_alt_dtm_5595n04217_v021.bds": "6f2208c223c8c36c8eeeafe31ef9bdf9ddb6c67e0d56a86e5a49afb7248c1d83",
    "mk/orx_noola_2020_v06.tm": "3b30004ebf100a9c58a7740029ad1c782bf9bd46ba887191c4e20c0513e786e7",
}
# The ordinal in the 117-image sequence is not a time or an exposure index.
SAMCAM = [
    (1, "20201020T214541S667",
     "09f052071ab5030a6a1ad79d0e95a9e7d6067b18aa0ae93a639e99bd2ed9ab35",
     "34fa19ffc4c2b8aba5d1cd531805eb634557100d4f9d708fefb2549098bf37b9"),
    (17, "20201020T214717S606",
     "f64950dc16b0bc72b34bc09459e1254f3adf765aed3c6c821036807bb667940d",
     "1c9be5c59568eb76fb9c70c7d907a62954f8cef4e5ca3cef5b8f214622140605"),
    (35, "20201020T214905S659",
     "7bf108f231a7657e541e9bbb74f8b0b81744d2744f71a61a5576096b607df66c",
     "6d48ad57d30ec2192732b5afba81d73c979515dc7c64176e676feb2021557325"),
    (54, "20201020T214930S622",
     "620bf474902cd1e2b1ab283c581fc2e25b457cc8c90616ac038bca1e7d4b5c0c",
     "d6716e19e18850313631ffcbcefa99f104d4248d29c74abbc930203e1ec3844f"),
    (65, "20201020T214944S013",
     "a187bacd313e51f3a739122e88048f2dd1b8ccd30817b9d75ec223e8507ff2c2",
     "4bb3669b6ed1d46cfe324fff12c761e4ae863749294b000ea0a66fe4e5f6fb93"),
    (69, "20201020T214948S882",
     "39b9a77982eec142b7a988ecba80b4058117e7a2dc0cbbaaf8155b4844c69d3e",
     "9bb2a202a4097c6f2fde2761ae231178e9a41f229db63f3bb7a0e029e0ca075b"),
    (70, "20201020T214950S101",
     "68393c44aa34f440b5c4bfeeb9c23f5bc4843e5fd2b512f773cde0be33a82ca1",
     "01510a83f79c357e285e0aa145175d0cc384a50a71997e81134bb731ced8f46f"),
    (71, "20201020T214951S319",
     "92f4b58cb1f9a2764a481500f36d62963ffaf8eab46bc15541749a972fb9bb74",
     "f07c097c70586fbcc922b34c9782b91291613bdfec5cd3406822db9807a8b2ca"),
    (72, "20201020T214952S536",
     "50c64fe97ff574869fe479ae92155f2c9dd6aa7096e82eea8af7577744e469a7",
     "2553fc844a93b37b466180435f31603da75c893169c7a0ce6d729ff650e406db"),
    (76, "20201020T214957S406",
     "8334aaed9aa8c0279e368d1da0de55cc3feb462a0fa5a831b26db0655939d635",
     "989391241d8f9ebd52c0d4e22fc2393ae9ad89c6bfd6a7e4076b1f2d4aac93cb"),
    (85, "20201020T215008S361",
     "4c11310ff95ba61deee517e8ad980f7f25be0c158eab1f20ca5fea7e1dae5f88",
     "47fc3c2cfa4ae6d31b34f4e6f7011bafa6c3e157b1cc5719a75947ac42953487"),
    (91, "20201020T215015S667",
     "faaa125b5b1464325be9a2d33d07367b0e41ec55f5ec7f1a926a49f6d05876c7",
     "a37beafcd03316136fdb380753908d2840dc9a7c38decb118dbd647565c68aac"),
    (103, "20201020T215030S279",
     "bd1614b2d2ccea8bdb22a7ca1ea0cefb3b0bb1a7d98243200742af7fd813f018",
     "4b4c7d5134cd6e3e313b8cf0eaed097922bf93d9024baabdcf18adfeb71e4e1b"),
    (117, "20201020T215047S323",
     "ffabda6d845499dd5e1f41202647d419a4c72449d2c1340de6061620a9bd01c2",
     "9251201ecd634015953a727a6884b0712dc7fb13e7db734b25f21ef37d5ae533"),
]


def utc_ms(utc):
    return round(datetime.fromisoformat(utc.replace("Z", "+00:00")).timestamp() * 1000)


def et(ms):
    # The interval contains no leap seconds. Convert each UTC separately so
    # fractional ET-UTC drift cannot bias the precision at a millisecond join.
    stamp = datetime.fromtimestamp(ms / 1000, timezone.utc).replace(tzinfo=None)
    return sp.str2et(stamp.isoformat(timespec="milliseconds"))


def require(ok, message):
    if not ok:
        raise ValueError(message)


def download(url, limit, offline):
    if offline:
        raise FileNotFoundError(f"Missing cache entry for {url}")
    with urlopen(Request(url, headers={"User-Agent": "OSIRIS-TAG-reproduction/1"}), timeout=150) as handle:
        data = handle.read(limit + 1)
    require(len(data) <= limit, f"Unexpected size for {url}")
    return data


def verify(content, expected, name):
    require(hashlib.sha256(content).hexdigest() == expected, f"SHA-256 mismatch in {name}")


def kernels(cache, offline):
    shapes, report, spks = [], [], []
    for key, digest in KERNELS.items():
        path = cache / Path(key).name
        if not path.exists():
            raw = download(ROOT + key, 125_000_000, offline)
            verify(raw, digest, key)
            path.write_bytes(raw)
        else:
            verify(path.read_bytes(), digest, key)
        report.append({"file": path.name, "url": ROOT + key, "sha256": digest})
        if key.startswith("mk/"):
            continue  # provenance, not a second load order
        if key.startswith("dsk/"):
            handle = sp.dasopr(str(path))
            segment = sp.dlabfs(handle)
            desc = sp.dskgd(handle, segment)
            require(desc.center == 2101955 and sp.frmnam(desc.frmcde) == FIXED, key)
            shapes.append((handle, segment, desc.surfce))
        else:
            sp.furnsh(str(path))
            if "od294" in key:
                spks.append(str(path))
    require([s[2] for s in shapes] == [300880021, 300050021], "Global and local DSK surface IDs")
    return shapes, report, spks


def frame_data(cache, seed, offline):
    number, stamp, fits_digest, label_digest = seed
    base = stamp + "_sam_iofL2pan5"
    filename, labelname = base + ".fits", base + ".xml"
    url = IMAGES + base + ".tar.gz"
    paths = [cache / name.lower() for name in (filename, labelname)]
    if not all(p.exists() for p in paths):
        data = download(url, 8_000_000, offline)
        with tarfile.open(fileobj=io.BytesIO(data), mode="r:gz") as archive:
            for member in archive:
                name = Path(member.name).name.lower()
                if member.isfile() and name in {p.name for p in paths}:
                    require(member.size <= 5_000_000, "Image member unexpectedly large")
                    raw = archive.extractfile(member).read()
                    verify(raw, fits_digest if name.endswith(".fits") else label_digest, name)
                    (cache / name).write_bytes(raw)
    image, xml = (path.read_bytes() for path in paths)
    verify(image, fits_digest, filename)
    verify(xml, label_digest, labelname)
    tree = ET.fromstring(xml)
    def field(name):
        return tree.findtext(".//{*}" + name)
    product = field("logical_identifier") + "::" + field("version_id")
    require(product == "urn:nasa:pds:orex.ocams:data_calibrated:" + filename.lower() + "::1.0", filename)
    start, mid = field("start_date_time"), field("geometry_reference_time_utc")
    require(start == field("date_of_observation") and mid == field("mid_obs"), "PDS image times")
    hdr = {}
    for i in range(0, 28800, 80):
        card = image[i:i+80].decode("ascii")
        key = card[:8].strip()
        if key == "END":
            break
        if key in ("DATE_OBS", "EXPTIME"):
            hdr[key] = card[10:].split("/")[0].strip().strip("'")
    require(hdr["DATE_OBS"] + "Z" == start, f"FITS and PDS start times disagree in {filename}")
    require(float(hdr["EXPTIME"]) == float(field("exposure")), "FITS exposure")
    # PDS Quaternion_Plus_To_From is passive here. Its scalar-first tuple put
    # into SPICE q2m must be transposed to map J2000 components to the target.
    # Independently check both the bus and camera against reconstructed CK.
    tm = et(utc_ms(mid))
    rotations = tree.findall(".//{*}Quaternion_Plus_To_From")
    require(len(rotations) == 2, "Two camera geometry cross-checks required")
    for block, dest in zip(rotations, (SC, "ORX_OCAMS_SAMCAM")):
        q = [float(block.findtext("{*}" + k)) for k in ("qcos", "qsin1", "qsin2", "qsin3")]
        require(np.max(np.abs(sp.q2m(q).T - sp.pxform("J2000", dest, tm))) < 1e-7, "CK vs label")
    return dict(sourceIndex=number, utc=start, utcMs=utc_ms(start), geometryUtc=mid,
                productId=product, sourceUrl=url, registryUrl=REGISTRY + product, filename=filename,
                label=labelname, sourceSha256=fits_digest, labelSha256=label_digest,
                exposureMs=float(field("exposure")), effectiveExposureMs=float(field("effective_exposure")))

def state(t):
    # The SPK target is the spacecraft -64, not structure point -64000.
    return sp.spkezr("-64", t, FIXED, "NONE", "2101955")[0] * 1000.0


def wing(side, t, check=False):
    name = "ORX_SA_" + side + "Y"
    inner = sp.pxform(name + "_IG", name + "_BP", t)
    outer = sp.pxform(name + "_GIM", name + "_IG", t)
    ig = math.atan2(inner[0, 2], inner[0, 0])
    og = math.atan2(outer[2, 1], outer[1, 1])
    if check:
        # Active rotations: fixed baseplate, inner about local +Y, outer
        # about local +X, then a 180-degree cell-frame offset on +Y only.
        base = sp.pxform(name + "_BP", SC, t)
        offset = np.diag([-1, 1, -1]) if side == "P" else np.eye(3)
        act = base @ sp.rotate(-ig, 2) @ sp.rotate(-og, 1) @ offset
        require(np.max(np.abs(act - sp.pxform(name, SC, t))) < 1e-12, "Gimbal frame chain")
    return [math.degrees(ig), math.degrees(og)]


def radius(shape, point):
    # From above the surface along the centre ray, never a nearest facet or
    # a spacecraft instrument footprint. Separate handles avoid DSK priority
    # ambiguity where the two plate meshes cross.
    handle, segment, _ = shape
    plate, intercept, ok = sp.dskx02(handle, segment, point / 1000.0, -point)
    return float(np.linalg.norm(intercept) * 1000) if ok else math.nan


def sample(ms, start, shapes, check=False):
    t = et(ms)
    vec = state(t)
    attitude = sp.m2q(sp.pxform(SC, FIXED, t))
    radii = [radius(shape, vec[:3]) for shape in shapes]
    require(0 < radii[0] < np.linalg.norm(vec[:3]), "Missing radial intersection")
    return [ms - start, *wing("P", t, check), *wing("N", t, check), *vec,
            *attitude[1:], attitude[0], *radii]


def compress(table, anchors):
    """Simplify a dense reference grid without dropping any boundary or image.

    Keep knots <=20 s apart and enforce error bounds at all reference times.
    This is a numerical display approximation, not navigation uncertainty.
    """
    # Time, 4 joint angles, position, velocity, quaternion, two surface radii.
    tolerance = np.array([0.09, 0.02, 0.0003, 0.02, 0.06, 0.015])
    keep = set(anchors)
    for i in np.flatnonzero(np.isnan(table[1:, 16]) != np.isnan(table[:-1, 16])):
        keep.update((i, i+1))
    knots = sorted(keep)
    stack = list(zip(knots[:-1], knots[1:]))
    peak = np.zeros(len(tolerance))
    while stack:
        i, j = stack.pop()
        if j <= i+1:
            continue
        a, b = table[i], table[j]
        mid = table[i+1:j]
        frac = ((mid[:, 0] - a[0]) / (b[0] - a[0]))[:, None]
        estimate = a + frac * (b - a)
        diff = np.abs(estimate - mid)
        # Same shortest-arc SLERP as the browser. Quaternions use x,y,z,w.
        qa, qb = a[11:15], b[11:15]
        theta = math.acos(min(1.0, abs(float(qa @ qb))))
        if theta > 1e-10:
            if qa @ qb < 0:
                qb = -qb
            q = (np.sin((1-frac)*theta)*qa + np.sin(frac*theta)*qb) / math.sin(theta)
        else:
            q = np.broadcast_to(qa, (len(frac), 4))
        q_err = np.degrees(2*np.arccos(np.clip(np.abs(np.sum(mid[:, 11:15]*q, axis=1)), 0, 1)))
        err = np.column_stack((np.max(diff[:, 1:5], axis=1), np.linalg.norm(diff[:, 5:8], axis=1),
                               np.linalg.norm(diff[:, 8:11], axis=1), q_err, diff[:, 15],
                               np.nan_to_num(diff[:, 16])))
        score = np.max(err/tolerance, axis=1)
        if np.max(score) <= 1:
            peak = np.maximum(peak, np.max(err, axis=0))
        else:
            k = i + 1 + int(np.argmax(score))
            keep.add(k)
            stack.extend(((i,k), (k,j)))
    digits = [0] + [6]*4 + [6]*3 + [9]*3 + [12]*4 + [6,6]
    rows = [[int(row[0])] + [round(float(v), n) if math.isfinite(v) else None
                             for v, n in zip(row[1:], digits[1:])] for row in table[sorted(keep)]]
    return rows, [round(float(v), 9) for v in peak]


def reconstruct(cache, offline):
    shapes, sources, trajectories = kernels(cache, offline)
    frames = [frame_data(cache, seed, offline) for seed in SAMCAM]
    start = utc_ms("2020-10-20T20:00:00Z")
    end = utc_ms("2020-10-21T00:00:00Z")
    boundary_et = sp.spkcov(trajectories[1], -64)[0]
    boundary_utc = sp.et2utc(boundary_et, "ISOC", 6) + "Z"
    join = utc_ms(boundary_utc)
    require(et(join-1) < boundary_et <= et(join), "First post-contact integer millisecond")
    post = state(boundary_et)
    sp.unload(trajectories[1])
    pre = state(boundary_et)
    sp.furnsh(trajectories[1])
    jump = np.linalg.norm(post[:3] - pre[:3])
    radial_jump = np.linalg.norm(post[:3]) - np.linalg.norm(pre[:3])
    fixed = set(range(start, end+1, 20_000)) | {join-1, join}
    fixed.update(f["utcMs"] for f in frames)
    fixed.update(utc_ms(f["geometryUtc"]) for f in frames)
    # 1 s for the full interval; 0.25 s from 21:49 to 21:51.
    contact = utc_ms("2020-10-20T21:49:00Z")
    grid = sorted(set(range(start, end+1, 1000)) | set(range(contact, contact+120_000, 250)) | fixed)
    dense = np.array([sample(ms, start, shapes, ms in fixed) for ms in grid], dtype=float)
    rows, peak = compress(dense, [i for i, ms in enumerate(grid) if ms in fixed])
    for handle, _, _ in shapes:
        sp.dascls(handle)
    return dict(version=1, startMs=start, endMs=end, joinMs=join,
                joinUtc=boundary_utc, joinOffsetM=round(float(jump), 8),
                joinRadialOffsetM=round(float(radial_jump), 8),
                origin="2101955", target="-64", frame=FIXED, aberration="NONE",
                frames=frames, kernels=sources, validationCount=len(grid),
                peakInterpolationError=dict(zip(("wingDeg", "positionM", "velocityMps",
                                                 "attitudeDeg", "globalM", "localM"), peak)),
                columns=["msFromStart", "pyInnerDeg", "pyOuterDeg", "nyInnerDeg", "nyOuterDeg",
                         "xM", "yM", "zM", "vxMps", "vyMps", "vzMps", "qx", "qy", "qz", "qw",
                         "globalRadiusM", "localRadiusM"], samples=rows)


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--cache", type=Path, default=Path("osiris-cache"))
    p.add_argument("--offline", action="store_true")
    mode = p.add_mutually_exclusive_group()
    mode.add_argument("--output", type=Path, default=Path("tag.json"))
    mode.add_argument("--check", type=Path)
    args = p.parse_args()
    args.cache.mkdir(parents=True, exist_ok=True)
    try:
        data = reconstruct(args.cache, args.offline)
    finally:
        sp.kclear()
    if args.check:
        other = json.loads(args.check.read_text("utf-8"))
        # Allow only sub-micrometre platform-dependent rounding in data rows.
        for key in data.keys() - {"samples", "peakInterpolationError"}:
            require(data[key] == other[key], f"Changed metadata: {key}")
        np.testing.assert_allclose(np.asarray(data["samples"], dtype=float),
                                   np.asarray(other["samples"], dtype=float), rtol=0, atol=1.1e-6,
                                   equal_nan=True)
        for k, v in data["peakInterpolationError"].items():
            require(abs(v - other["peakInterpolationError"][k]) < 1e-6, f"Error envelope: {k}")
    else:
        args.output.parent.mkdir(parents=True, exist_ok=True)
        args.output.write_text(json.dumps(data, allow_nan=False, separators=(",", ":"))+"\n",
                               encoding="utf-8", newline="\n")
    print(f'{len(data["frames"])} images, {len(data["samples"])} retained knots; '
          f'{data["validationCount"]} checked states; OD294 join offset {data["joinOffsetM"]} m')
    print(data["peakInterpolationError"])


if __name__ == "__main__":
    main()
