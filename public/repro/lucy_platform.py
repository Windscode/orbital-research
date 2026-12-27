"""Recover Lucy's platform orientation for PDS L'LORRI observation 3607.

Python 3.11+, numpy, spiceypy. No FITS pixels are needed for the frame test.
    python lucy_platform.py --cache kernels --output lucy
For the website's TypeScript snapshot, add --model src/lucyGeometry.ts.

The selected PDS4 label lists the historical frame, instrument and clock
kernels. Keep those versions together. The camera and spacecraft attitudes
are supplied separately in that label. Their relative rotation can be
checked from the IPP and instrument chain without a spacecraft attitude CK.
The two paths share the archived calibration; agreement checks interpretation
and transcription, not absolute pointing accuracy. This is not an orbit fit.
"""
import argparse
from hashlib import sha256
import json
from pathlib import Path
from urllib.request import Request, urlopen
import xml.etree.ElementTree as ET

import numpy as np
import spiceypy as sp

FILES = {
    "lcy_struct_v00.ti": (
        "https://naif.jpl.nasa.gov/pub/naif/LUCY/kernels/ik/lcy_struct_v00.ti",
        "e5036f194e05f38b765074c69f23d5247ab4c9a45176d69b8098eafa2feee0f8", 7710),
    "naif0012.tls": (
        "https://naif.jpl.nasa.gov/pub/naif/generic_kernels/lsk/naif0012.tls",
        "678e32bdb5a744117a467cd9601cd6b373f0e9bc9bbde1371d5eee39600a039b", 5257),
    "lcy_lorri_v03.ti": (
        "https://naif.jpl.nasa.gov/pub/naif/LUCY/kernels/ik/lcy_lorri_v03.ti",
        "e9f72897419fac8647a1c2a28ecfd2eb974382433aeceb133d6631438ccaf6a0", 26501),
    "lcy_ralph_v04.ti": (
        "https://naif.jpl.nasa.gov/pub/naif/LUCY/kernels/ik/lcy_ralph_v04.ti",
        "1d8268c0507750adc8fa8da768fc81d841d19004cd30c8ea832c82bcbe8baf04", 51648),
    "lcy_tes_v01.ti": (
        "https://naif.jpl.nasa.gov/pub/naif/LUCY/kernels/ik/lcy_tes_v01.ti",
        "310aace5c2caa71e35e7820d53091e48a836fcf074b9545f02f7cf14a9fd98d0", 8219),
    "lcy_ralph_r_231026_231103_v01.bc": (
        "https://naif.jpl.nasa.gov/pub/naif/LUCY/kernels/ck/lcy_ralph_r_231026_231103_v01.bc",
        "c26b0b242e9b22164585e046569b56a753ff1b6f619b712dc20d11d9c3d9e708", 138240),
    "lucy_v11.tf": (
        "https://naif.jpl.nasa.gov/pub/naif/LUCY/kernels/fk/lucy_v11.tf",
        "d041c6fd015d8059ba91901a1a554c2193b9a5c00e699feaa202a0e1703c346b", 142786),
    "LUCY_SCLKSCET.00034.tsc": (
        "https://naif.jpl.nasa.gov/pub/naif/LUCY/kernels/sclk/LUCY_SCLKSCET.00034.tsc",
        "98191cbfbc983297a1221f4240b51f47795eb1dd3b9d8113ea34b1dc1261b81b", 12790),
    "lcy_ipp_rel_231030_231106_v02.bc": (
        "https://naif.jpl.nasa.gov/pub/naif/LUCY/kernels/ck/lcy_ipp_rel_231030_231106_v02.bc",
        "6f6db1e6d87ab344aec6b0d1a93eaa567eda00eabd2258195f604f6d2a92dcc0", 7411712),
    "lcy_ttcam_v03.ti": (
        "https://naif.jpl.nasa.gov/pub/naif/LUCY/kernels/ik/lcy_ttcam_v03.ti",
        "a51fa61eaed308ae9ca59f9327a574ca0b5d45a189bf7847e4ccd442c7495af5", 9030),
    "lor_0752129587_03607_00001_1x1_eng_04.xml": (
        "https://pdssbn.astro.umd.edu/holdings/pds4-lucy.llorri-v3.0/data_dinkinesh_raw/lor_0752129587_03607_00001_1x1_eng_04.xml",
        "3819e246bcc56260e8e4e17897550d7594e7087d9f314dc2cffd8afdfe074552", 66748),
}
LABEL = "lor_0752129587_03607_00001_1x1_eng_04.xml"
SC = "LUCY_SPACECRAFT"
# The drawing convention is (Y_sc, X_sc, -Z_sc). Nominal solar panel
# outlines come from a diagram, not a SPICE shape or deployment solution.
TO_MODEL = np.array([[0, 1, 0], [1, 0, 0], [0, 0, -1]], dtype=float)

def load_files(cache):
    """Read only hash-verified products. Preserve the exact PDS label bytes."""
    cache.mkdir(parents=True, exist_ok=True)
    paths = {}
    for filename, (url, digest, length) in FILES.items():
        path = cache / filename
        data = path.read_bytes() if path.exists() else None
        if data is None:
            with urlopen(Request(url, headers={"User-Agent": "Orbital-geometry/1.0"}), timeout=120) as response:
                data = response.read()
        if len(data) != length or sha256(data).hexdigest() != digest:
            raise ValueError(f"Content changed for {filename}. Compare with the original archive.")
        if not path.exists():
            path.write_bytes(data)
        if not filename.endswith(".xml"):
            sp.furnsh(str(path))
        paths[filename] = path
    return paths


def provenance():
    return [{"filename": k, "url": u, "sha256": h, "bytes": n}
            for k, (u, h, n) in FILES.items()]


def checked_rotation(m):
    if np.linalg.norm(m.T @ m - np.eye(3)) > 1e-11 or abs(np.linalg.det(m) - 1) > 1e-11:
        raise ValueError("Expected a right-handed orthonormal frame")
    return m


def calculate(files):
    tree = ET.parse(files[LABEL])
    for element in tree.iter():
        element.tag = element.tag.split("}")[-1]

    def value(name):
        return tree.find(".//" + name).text.strip()

    # The manifest includes daily CKs for other weeks and orbit kernels.
    # For a platform-relative calculation only these particular CKs are used.
    listed = [s.text.strip() for s in tree.findall(".//spice_kernel_file_name")]
    if set(files) - {LABEL} - set(listed):
        raise ValueError("The PDS kernel provenance changed")
    if value("observation_id") != "3607" or int(value("observation_missing_packets")):
        raise ValueError("Unexpected product")
    if value("target_fov_name") != "DINKINESH":
        raise ValueError("Unexpected target")
    t = float(value("mid_ephemeris_time"))
    utc = value("mid_utc")
    clock = value("mid_sclk_string")
    if sp.et2utc(t, "ISOC", 3) + "Z" != utc or sp.sce2s(-49, t) != clock:
        raise ValueError("UTC, ET and spacecraft clock do not agree at label precision")
    if abs(t - float(value("geometry_reference_time_tdb"))) > 1e-6:
        raise ValueError("Geometry timestamp differs from observation midpoint")
    # The original boresight of L'LORRI is -Z in its instrument frame.
    rotations = {}
    for item in tree.findall(".//Quaternion_Plus_To_From"):
        key = item.findtext("Rotate_From/name")
        if item.findtext("Rotate_To/name") != "J2000":
            raise ValueError("Label uses a different destination frame")
        q = np.array([float(item.findtext(k)) for k in ("qcos", "qsin1", "qsin2", "qsin3")])
        rotations[key] = {"quaternionScalarFirst": q.tolist(),
                          "toJ2000": checked_rotation(sp.q2m(q)).tolist()}
    sc = np.array(rotations["Spacecraft"]["toJ2000"])
    inst = np.array(rotations["Instrument"]["toJ2000"])
    from_label = checked_rotation(sc.T @ inst)
    lorri = checked_rotation(sp.pxform("LUCY_LORRI", SC, t))
    discrepancy = float(np.max(abs(lorri - from_label)))
    bore = inst @ np.array([0., 0., -1.])
    ra, dec = np.degrees(sp.recrad(bore)[1:])
    if discrepancy > 1e-10 or max(abs(ra - float(value("right_ascension_angle"))),
                                   abs(dec - float(value("declination_angle")))) > 1e-9:
        raise ValueError("L'LORRI attitude inconsistent with the archived label")

    def rot(name):
        return checked_rotation(sp.pxform("LUCY_" + name, SC, t))

    # L'Ralph's two detector fields include a scanning mirror. They are not
    # the body's mounting axis. The mirror CK is needed only for these fields.
    directions = {}
    for name, code in [("lorri", -49300), ("tes", -49400), ("ttcam1", -49510),
                       ("ttcam2", -49520), ("leisa", -49210), ("mvic", -49230),
                       ("hga", -49020), ("arrayPY", -49071), ("arrayMY", -49072)]:
        _, frame, vector, _, _ = sp.getfov(code, 200)
        transform = checked_rotation(sp.pxform(frame, SC, t))
        directions[name] = {"naifId": code, "frame": frame, "boresight": vector.tolist(),
                            "toSpacecraft": transform.tolist(), "axisSC": (transform @ vector).tolist()}
    # The FK defines this optical housing axis; active MVIC and LEISA
    # fields are separately above. No exposure of those sensors is implied.
    ralph = rot("RALPH")
    ralph_axis = -ralph[:, 0]
    ipp = rot("IPP")
    for key in ("arrayPY", "arrayMY", "hga"):
        if np.linalg.norm(np.array(directions[key]["axisSC"]) - [1, 0, 0]) > 1e-12:
            raise ValueError("Front-face normal changed")
    if np.linalg.norm(lorri @ np.array([0., 0., -1.]) - sc.T @ bore) > 1e-10:
        raise ValueError("Frame direction mismatch")

    # Nominal circumscribed radius and an approximate wing clock angle
    # trace Fig. 3. No structure SPK fixes the deployed wing corners. Scale
    # horizontally to NASA's spacecraft width, independently of any estimate
    # of deployment progress. The model's seam is only an annotation.
    span, radius, angle = 15.82, 7.3 / 2, 10.
    centre = span / 2 - radius * np.cos(np.radians(angle))
    rim = [[float(centre + radius * np.cos(np.radians(36*i-angle))),
            float(radius * np.sin(np.radians(36*i-angle)))] for i in range(10)]
    model = {
        "utc": utc, "ippToModel": (TO_MODEL @ ipp).tolist(),
        "ralphAxis": (TO_MODEL @ ralph_axis).tolist(),
        "axes": {k: (TO_MODEL @ np.array(directions[k]["axisSC"])).tolist()
                 for k in ("lorri", "tes", "ttcam1", "ttcam2", "leisa", "mvic")},
        "wing": {"span": span, "radius": radius, "clockDeg": angle, "centreX": float(centre)}
    }
    result = {
        "label": LABEL, "lidvid": value("logical_identifier") + "::" + value("version_id"),
        "observation": int(value("observation_id")), "target": value("target_fov_name"),
        "utc": utc, "et": t, "sclk": clock,
        "start": value("start_date_time"), "stop": value("stop_date_time"),
        "sclkRoundTripErrorSeconds": float(sp.scs2e(-49, clock) - t),
        "rangeToTargetCenterKm": float(value("spacecraft_target_center_distance")),
        "phaseDeg": float(value("phase_angle")),
        "raDeg": float(ra), "decDeg": float(dec),
        "matrixConvention": "Row-major arrays. Multiply column vectors on the left by the named rotation.",
        "labelAttitudes": rotations, "lorriAxisJ2000": bore.tolist(),
        "lorriToSpacecraftFromLabel": from_label.tolist(),
        "lorriToSpacecraftFromKernels": lorri.tolist(),
        "maxRotationElementResidual": discrepancy,
        "ippToSpacecraft": ipp.tolist(), "baseToSpacecraft": rot("IPP_BP").tolist(),
        "innerGimbalToSpacecraft": rot("IPP_IG").tolist(),
        "outerGimbalToSpacecraft": rot("IPP_OG").tolist(),
        "ralphBodyToSpacecraft": ralph.tolist(), "ralphMechanicalAxisSC": ralph_axis.tolist(),
        "directions": directions,
        "labelKernelList": listed, "usedProducts": provenance(),
        "spacecraftToDisplay": TO_MODEL.tolist(),
        "diagram": {
            "nominalWidthSource": "https://science.nasa.gov/mission/lucy/spacecraft/",
            "shapeSource": "https://doi.org/10.1007/s11214-025-01190-6",
            "unlatchedWingSource": "https://ntrs.nasa.gov/citations/20240000707",
            "positiveWingXZ_m": rim,
            "coordinates": "Illustrative regular decagon. X relative to bus centre, Z relative to hub. Reflect X for opposite wing.",
            "boundary": "NASA nominal 15.82 m span. The 10 degree clocking and all vertices are diagram assumptions. Neither FK nor CK determines seam width or structural flexure."
        },
        "model": model,
        "boundary": "Label and CK reuse historical calibration. The residual tests consistency only. No inertial orbit, body shape, rolling exposure or target-centre pointing is solved."
    }
    return result, model

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cache", type=Path, default=Path("kernels"))
    parser.add_argument("--output", type=Path, default=Path("lucy"))
    parser.add_argument("--model", type=Path, help="Optional TypeScript constants used by the viewer")
    args = parser.parse_args()
    args.output.mkdir(parents=True, exist_ok=True)
    try:
        files = load_files(args.cache)
        result, model = calculate(files)
        label = files[LABEL]
        if label.resolve() != (args.output / LABEL).resolve():
            (args.output / LABEL).write_bytes(label.read_bytes())
        path = args.output / "platform.json"
        path.write_text(json.dumps(result, ensure_ascii=False, indent=2, allow_nan=False) + "\n", encoding="utf-8", newline="\n")
        if args.model:
            text = "// Generated by public/repro/lucy_platform.py --model. Do not edit individual poses.\n"
            text += "export const lucyGeometry = " + json.dumps(model, ensure_ascii=False, indent=2, allow_nan=False)
            args.model.write_text(text + " as const\n", encoding="utf-8", newline="\n")
        print(path)
    finally:
        sp.kclear()


if __name__ == "__main__":
    main()
