"""Reconstruct the InSight robotic arm and check fixed instrument locations.

Python 3.11+, numpy, spiceypy. Run:
    python insight_arm.py --cache kernels --output insight
    python insight_arm.py --cache kernels --event ../data/mars-seis/s0173a.quakeml.xml
For the website's TypeScript snapshot, add --model src/insightGeometry.ts.

The reference epoch is the P pick of the preferred S0173a origin, not the
event origin or a directly measured joint record. The encoder CK brackets
the pick with samples over seven days apart. This script checks interpolation
against the surrounding raw records. It cannot measure arm jitter during the
quake. Static survey coordinates and CK rotations are independent inputs.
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
    "insight_hp3_rad_v04.ti": (
        "https://naif.jpl.nasa.gov/pub/naif/INSIGHT/kernels/ik/insight_hp3_rad_v04.ti",
        "1038716deda1ff5b6b48b3dd5e389bfe949d51bfee7089afe009eea29fd5402b", 8717),
    "insight_v05.tf": (
        "https://naif.jpl.nasa.gov/pub/naif/INSIGHT/kernels/fk/insight_v05.tf",
        "141a0668fbd0708f7dce3ef4ee326e0161b62e3ef9cfaceccdada5ac4ed5cd2f", 111740),
    "insight_struct_v01.bsp": (
        "https://naif.jpl.nasa.gov/pub/naif/INSIGHT/kernels/spk/insight_struct_v01.bsp",
        "0d7b8c26ae3d5afec9fbd89e0bf2cbd96d5a2b849b74630d4431f1e0343a48d2", 18432),
    "naif0012.tls": (
        "https://naif.jpl.nasa.gov/pub/naif/generic_kernels/lsk/naif0012.tls",
        "678e32bdb5a744117a467cd9601cd6b373f0e9bc9bbde1371d5eee39600a039b", 5257),
    "NSY_SCLKSCET.00025.tsc": (
        "https://naif.jpl.nasa.gov/pub/naif/INSIGHT/kernels/sclk/NSY_SCLKSCET.00025.tsc",
        "971fd9950d3247404e6ec9589451b5ac358d3057de35c0c4094778b09f663a4b", 15041),
    "insight_ida_enc_190331_190629_v2.bc": (
        "https://naif.jpl.nasa.gov/pub/naif/INSIGHT/kernels/ck/insight_ida_enc_190331_190629_v2.bc",
        "bc1b72c0f57e8074f3738bd11bd57ecccc33b889333c99a4839f932c023cd6bb", 36000768),
}
EVENT_URL = "https://service.earthscope.org/irisws/mars-event/1/query?eventid=mqs2019jzqa&includearrivals=true"
EVENT_SHA = "b4597a8fbd57653cf5ec294474dfb3717fd3cc5485f6f218084ad347d5225121"
P_PICK = "2019-05-23T02:22:59.069095Z"
SM = "INSIGHT_LANDER"
CK = "insight_ida_enc_190331_190629_v2.bc"
TO_MODEL = np.array([[0, 1, 0], [0, 0, -1], [-1, 0, 0]], dtype=float)
# Golombek et al. (2020), Earth and Space Science, Table 2.
# Entries are [SM xyz, IDA xyz, local Site north/east/down], in metres.
# Keep the original HP3 support site, not the later sol 407 mole cap.
SURVEY = {
    "deckGround": [-0.0463, 0.0506, 1.9432, -0.7287, -0.3339, 0.9871, 0.7724, 0.2897, 0.9677],
    "origin": [0.0000, 0.0000, 0.0000, -0.7751, -0.2834, -0.9561, 0.7273, 0.3382, -0.9756],
    "deck": [0.0000, 0.0000, 0.9561, -0.7751, -0.2834, 0.0000, 0.7724, 0.2897, -0.0218],
    "shoulder": [-0.7751, -0.2834, 0.9561, 0.0000, 0.0000, 0.0000, 0.0000, 0.0000, 0.0000],
    "seisHook": [-2.3757, -0.5334, 1.5812, 1.6006, 0.2500, 0.6251, -1.5677, -0.2952, 0.6858],
    "seisGround": [-2.3958, -0.5178, 1.8901, 1.6207, 0.2344, 0.9340, -1.5733, -0.2955, 0.9957],
    "wtsHook": [-2.3158, -0.5338, 1.4713, 1.5407, 0.2504, 0.5152, -1.5131, -0.2895, 0.5733],
    "wtsGround": [-2.3290, -0.5224, 1.8509, 1.5539, 0.2391, 0.8948, -1.5084, -0.2976, 0.9532],
    "hp3Hook": [-1.8881, 0.5541, 1.3900, 1.1130, -0.8374, 0.4339, -1.0965, 0.8047, 0.5278],
    "hp3Ground": [-1.8960, 0.5800, 1.8392, 1.1209, -0.8634, 0.8831, -1.0833, 0.8078, 0.9776],
    "riseEast": [-0.1636, 0.6057, 0.8730, -0.6114, -0.8891, -0.0830, 0.6013, 0.8974, -0.0660],
    "riseWest": [-0.0137, -0.6028, 0.8730, -0.7614, 0.3195, -0.0830, 0.7586, -0.3083, -0.1348],
    "magnetometer": [-0.5861, 0.6745, 0.9955, -0.1890, -0.9578, 0.0394, 0.1846, 0.9562, 0.0794],
    "pressure": [0.1541, 0.3626, 1.1090, -0.9292, -0.6460, 0.1530, 0.9313, 0.6454, 0.1421],
    "inlet": [0.2190, 0.1763, 0.9536, -0.9941, -0.4597, -0.0024, 0.9900, 0.4678, -0.0255],
    "twinsEast": [-0.0697, 0.5574, 0.9564, -0.7054, -0.8407, 0.0003, 0.6993, 0.8457, 0.0103],
    "tempEast": [-0.0330, 0.6334, 0.7627, -0.7421, -0.9167, -0.1934, 0.7264, 0.9317, -0.1808],
    "windEast": [-0.0329, 0.6901, 0.7021, -0.7422, -0.9734, -0.2540, 0.7233, 0.9914, -0.2384],
    "twinsWest": [-0.1401, -0.5386, 0.9560, -0.6350, 0.2553, -0.0001, 0.6358, -0.2495, -0.0429],
    "tempWest": [-0.1769, -0.6147, 0.7623, -0.5982, 0.3313, -0.1938, 0.5905, -0.3159, -0.2383],
    "windWest": [-0.1769, -0.6713, 0.7017, -0.5982, 0.3880, -0.2544, 0.5879, -0.3694, -0.3016],
}
JOINTS = {"shoulder": -189121, "elevation": -189122, "elbow": -189123,
          "wrist": -189124, "idc": -189125, "grapple": -189127,
          "scoop": -189128, "blade": -189129, "icc": -189111,
          **{f"target{i}": -189100-i for i in range(1, 7)}}
ROTATIONS = {"azimuth": "IDA_SHOULDER_AZ", "elevation": "IDA_SHOULDER_EL",
             "elbow": "IDA_ELBOW", "wrist": "IDA_WRIST", "hand": "IDA_EFFECTOR",
             "scoop": "IDA_SCOOP", "blade": "IDA_BLADE", "grapple": "IDA_GRAPPLE_BASE",
             "idc": "IDA_IDC", "icc": "ICC", "east": "LMGA_EAST", "west": "LMGA_WEST",
             "rad": "HP3_RAD"}

def load_files(cache):
    """Read only hash-verified products."""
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


def validate_pick(source):
    if sha256(source.read_bytes()).hexdigest() != EVENT_SHA:
        raise ValueError("Use the archived S0173a QuakeML from the eight-minute study")
    tree = ET.parse(source)
    for element in tree.iter():
        element.tag = element.tag.split("}")[-1]
    event = tree.find(".//event")
    origin = next(o for o in event.findall("origin") if o.get("publicID") == event.findtext("preferredOriginID"))
    ref = next(a.findtext("pickID") for a in origin.findall("arrival") if a.findtext("phase") == "P")
    pick = next(p for p in event.findall("pick") if p.get("publicID") == ref)
    if event.get("publicID") != "smi:insight.mqs/mqs2019jzqa" or pick.findtext("time/value") != P_PICK:
        raise ValueError("Unexpected event or P arrival")


def raw_bracket(path, et):
    # The file contains more than one type-3 segment for each joint. CK
    # coverage alone says little about the local sampling interval.
    sclk = sp.sce2c(-189, et)
    out = {}
    f = sp.dafopr(str(path))
    try:
        sp.dafbfs(f)
        while sp.daffna():
            ds = sp.dafgs(5)
            span, ids = sp.dafus(ds, 2, 6)
            if not span[0] <= sclk <= span[1]:
                continue
            if ids[2] != 3:
                raise ValueError("Expected encoder CK type 3")
            first, last = 1, sp.cknr03(f, ds)
            while last - first > 1:
                mid = (first + last) // 2
                if sp.ckgr03(f, ds, mid)[0] <= sclk:
                    first = mid
                else:
                    last = mid
            pair = [sp.ckgr03(f, ds, j) for j in (first, last)]
            times = [float(record[0]) for record in pair]
            if not times[0] <= sclk <= times[1]:
                raise ValueError("No bracketing records")
            frame = sp.frmnam(int(ids[0]))
            a, b = [record[1:5] for record in pair]
            if a @ b < 0:
                b = -b
            # Independent quaternion interpolation, compared with PXFORM.
            alpha = (sclk - times[0]) / (times[1] - times[0])
            angle = np.arccos(np.clip(a @ b, -1, 1))
            if angle < 1e-8:
                q = (1 - alpha) * a + alpha * b
            else:
                q = (np.sin((1-alpha)*angle)*a + np.sin(alpha*angle)*b) / np.sin(angle)
            mat = sp.pxform(sp.frmnam(int(ids[1])), frame, et)
            error = float(np.max(abs(sp.q2m(q) - mat)))
            if error > 1e-10:
                raise ValueError("Independent quaternion check failed")
            out[frame] = {"reference": sp.frmnam(int(ids[1])), "timesSclk": times,
                          "recordIndicesOneBasedInSegment": [first, last],
                          "quaternionsScalarFirst": [record[1:5].tolist() for record in pair],
                          "interpolationFraction": float(alpha), "rotationMaxAbsDiff": error}
    finally:
        sp.dafcls(f)
    if len(out) != 5 or len({tuple(r["timesSclk"]) for r in out.values()}) != 1:
        raise ValueError("Unexpected joint coverage or input cadence")
    times = [sp.sct2e(-189, tick) for tick in next(iter(out.values()))["timesSclk"]]
    return out, times


def survey():
    # Active right-handed rotations. Site X north, Y east and Z down.
    yaw, pitch, roll = np.radians([180.495, -2.684, -2.934])
    ida_site = checked_rotation(sp.rotate(-yaw, 3) @ sp.rotate(-pitch, 2) @ sp.rotate(-roll, 1))
    sm_ida = np.diag([-1., -1., 1.])
    base = np.array([-.775084, -.283362, .956056])
    residuals = []
    for point in SURVEY.values():
        ida = sm_ida @ (np.array(point[:3]) - base)
        residuals += list(ida - point[3:6]) + list(ida_site @ ida - point[6:9])
    # Column precision is 0.1 mm. This check is for transcription and
    # frame conventions only. The estimated survey accuracy is ~1 cm.
    error = float(max(abs(x) for x in residuals))
    if error > .00025:
        raise ValueError("Survey transcription or coordinate convention mismatch")
    def horizontal(a, b):
        return float(np.linalg.norm(np.array(SURVEY[a][6:8]) - SURVEY[b][6:8]))
    return {"source": "https://doi.org/10.1029/2020EA001248", "table": 2,
            "columns": ["SM XYZ", "IDA XYZ", "Site north east down"], "unit": "m",
            "coordinates": SURVEY, "idaToSite": ida_site.tolist(),
            "largestCoordinateResidualM": error, "estimatedAccuracyM": .01,
            "seisFromShoulderSiteHorizontalM": horizontal("seisGround", "shoulder"),
            "wtsFromSeisSiteHorizontalM": horizontal("seisGround", "wtsGround"),
            "hp3OriginalFromSeisSiteHorizontalM": horizontal("seisGround", "hp3Ground")}


def kinematic_chain(records, et):
    """Read the local offsets in SPK segment frames, including camera support.

    The CK supplies orientations, not joint positions. The IDC reference
    rotation is relative to the elbow, while its origin is *offset from
    the wrist* in the end-effector frame. Preserve both relationships.
    """
    names = {point: key for key, point in JOINTS.items()}
    names.update({-189000: "lander", -189100: "payload", -189131: "idcRef"})
    links = {}
    order = ("payload", "shoulder", "elevation", "elbow", "wrist",
             "grapple", "scoop", "blade", "idcRef", "idc")
    points = {key: point for point, key in names.items()}
    t0, t1 = next(iter(records.values()))["timesSclk"]
    trials = []
    for f in (0., .1, .25, .5, .75, .9, 1.):
        epoch = sp.sct2e(-189, (1-f)*t0 + f*t1)
        trials.append({"fraction": f, "utc": sp.et2utc(epoch, "ISOC", 6) + "Z",
                       "sm": {key: (sp.spkpos(str(points[key]), epoch, SM, "NONE", "-189000")[0] * 1000).tolist()
                              for key in order}})
    for key in order:
        number = points[key]
        _, descriptor, _ = sp.spksfs(number, et, 100)
        _, ids = sp.dafus(descriptor, 2, 6)
        _, centre, frame_id = (int(x) for x in ids[:3])
        frame = sp.frmnam(frame_id)
        vector = sp.spkpos(str(number), et, frame, "NONE", str(centre))[0] * 1000
        links[key] = {"point": number, "parent": names[centre],
                      "frame": frame, "offset": vector.tolist()}
    return {
        "convention": "Origins and offsets from the SPK in metres. Fixed rotations map child axes into parent axes. CK quaternions map reference axes into joint axes. Checkpoints use SCLK fractions.",
        "links": links,
        "fixed": {a: {"parent": b, "matrix": checked_rotation(sp.pxform(a, b, et)).tolist()}
                  for a, b in [("INSIGHT_PAYLOAD", SM), ("INSIGHT_IDA_EFFECTOR", "INSIGHT_IDA_WRIST")]},
        "checkpoints": trials
    }


def calculate(files):
    et = sp.str2et(P_PICK)
    records, times = raw_bracket(files[CK], et)
    def pos(code, epoch):
        # Geometric, no light-time or stellar aberration for points rigidly
        # attached to the lander and arm. Time-dependent frames are required.
        return sp.spkpos(str(code), epoch, SM, "NONE", "-189000")[0] * 1000
    xyz = {key: pos(code, et) for key, code in JOINTS.items()}
    arms = {k: checked_rotation(sp.pxform("INSIGHT_" + name, SM, et))
            for k, name in ROTATIONS.items()}
    deltas = {key: float(np.linalg.norm(pos(code, times[1]) - pos(code, times[0])))
              for key, code in JOINTS.items() if key in {"elbow", "wrist", "scoop", "idc"}}
    if np.linalg.norm(xyz["shoulder"] - SURVEY["shoulder"][:3]) > .0001:
        raise ValueError("Shoulder and survey reference differ")
    detail = survey()
    centre = np.array(SURVEY["deck"][:3])
    def as_display(x):
        return (TO_MODEL @ (np.array(x[:3]) - centre)).tolist()
    # Table 2 has deck coordinates in the tilted SM frame. Gravity for
    # a freely hanging tool follows local Site +Z. The relevant SPK point
    # (-189127) is the cable attachment, not the tips of the five fingers.
    down = TO_MODEL @ np.diag([-1., -1., 1.]) @ np.array(detail["idaToSite"]).T[:, 2]
    # IK -189801/-189802 provide clipped polygons in RAD coordinates.
    # No RAD lever arm is available from the structure SPK used here.
    radiometer = {}
    for name, code in [("near", -189801), ("far", -189802)]:
        shape, frame, axis, n, outline = sp.getfov(code, 32)
        if shape != "POLYGON" or n != 18 or frame != "INSIGHT_HP3_RAD":
            raise ValueError("Unexpected detector description")
        d = TO_MODEL @ arms["rad"] @ (axis / np.linalg.norm(axis))
        radiometer[name] = {"naif": code, "frame": frame, "axis": axis.tolist(),
                            "boundaries": outline.tolist(), "displayDirection": d.tolist(),
                            "depressionDegFromDeck": float(np.degrees(np.arcsin(-d[1])))}
    model = {
        "utc": P_PICK, "siteDown": down.tolist(),
        "joints": {k: as_display(p) for k, p in xyz.items()},
        "survey": {k: as_display(p) for k, p in SURVEY.items() if k not in ("origin", "shoulder", "deck")},
        "rotation": {k: (TO_MODEL @ r).tolist() for k, r in arms.items()},
        "radAxes": {k: v["displayDirection"] for k, v in radiometer.items()},
    }
    result = {
        "event": "S0173a", "eventUrl": EVENT_URL, "catalogSha256": EVENT_SHA,
        "reference": "Preferred origin P arrival at ELYSE, manual pick on BHZ",
        "utc": P_PICK, "et": et, "sclk": sp.sce2s(-189, et),
        "bracketUtc": [sp.et2utc(t, "ISOC", 6) + "Z" for t in times],
        "sampleSeparationSeconds": float(times[1] - times[0]),
        "rawCk": records, "endpointDifferenceM": deltas,
        "kinematics": kinematic_chain(records, et),
        "frame": SM, "origin": -189000, "units": "m",
        "naifPoints": JOINTS, "mechanicalCoordinates": {k: p.tolist() for k, p in xyz.items()},
        "rotationFrames": {"INSIGHT_" + ROTATIONS[k]: m.tolist() for k, m in arms.items()},
        "matrixConvention": "Each matrix maps a column vector from the named frame to SM.",
        "survey": detail, "displayOriginSM": centre.tolist(),
        "mechanicalToDisplay": TO_MODEL.tolist(), "model": model, "usedProducts": provenance(),
        "radiometer": radiometer,
        "radiometerReference": "Nominal directions and partly obscured fields in the IK. No calibrated response map, optical-centre survey or surface intercept is implied.",
        "grappleReference": "SPK -189127 locates the attachment. No reconstruction of free grapple frame -189130 is used. Site down is only a resting direction.",
        "boundary": "Interpolated across a long telemetry interval. Endpoint differences are not positioning accuracy, a jitter bound, or an observation of motion during S0173a. Static instrument positions are from the landing-site survey. Their reference points differ."
    }
    return result, model

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cache", type=Path, default=Path("kernels"))
    parser.add_argument("--output", type=Path, default=Path("insight"))
    parser.add_argument("--model", type=Path, help="Optional TypeScript constants used by the viewer")
    parser.add_argument("--event", type=Path, help="Validate the pick with archived s0173a.quakeml.xml")
    args = parser.parse_args()
    if args.event:
        validate_pick(args.event)
    args.output.mkdir(parents=True, exist_ok=True)
    try:
        files = load_files(args.cache)
        result, model = calculate(files)
        path = args.output / "arm.json"
        path.write_text(json.dumps(result, ensure_ascii=False, indent=2, allow_nan=False) + "\n", encoding="utf-8", newline="\n")
        if args.model:
            text = "// Generated by public/repro/insight_arm.py --model. Do not edit individual poses.\n"
            text += "export const insightGeometry = " + json.dumps(model, ensure_ascii=False, indent=2, allow_nan=False)
            args.model.write_text(text + " as const\n", encoding="utf-8", newline="\n")
        print(path)
    finally:
        sp.kclear()


if __name__ == "__main__":
    main()
