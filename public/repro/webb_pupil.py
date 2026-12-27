"""Reconstruct the Webb projected pupil and check an off-axis four-mirror path.

Python 3.10+, standard library. Downloads one hash-pinned 1.2 MB wheel as
data. No package installation or code execution. Use --wheel for offline
verification. Redirect stdout to save JSON; --write updates local outputs.

Units are metres, except NIRCam angles in arcseconds. Body frame (V2, V3, V1),
origin at the primary vertex. Incoming light propagates toward negative V1.
The segment *polygons* are projected pupil outlines from STPSF. Their sum
does not measure optical throughput. Support shadows use that same plane.

The nominal conics and V-axis vertices are from McElwain et al. (2023),
Table 2. Each ray starts at a prescribed primary point. We check geometrical
access to the pupillary mirror for two detector reference directions. This
is not a wavefront/PSF model, focus determination, or ISIM prescription.
Mechanical masks, mirror tilts and alignment telemetry are not recovered.
"""
from argparse import ArgumentParser
import ast
from hashlib import sha256
import io
import json
from math import cos, sin, sqrt, radians, hypot
from pathlib import Path
from urllib.request import urlopen
from zipfile import ZipFile

VERSION = "2.3.1"
WHEEL = ("https://files.pythonhosted.org/packages/61/26/1aa2e8969771e07ade1250bd"
         "2e1d95ea9767f95c6c7151cea457eeb4d659/stpsf-2.3.1-py3-none-any.whl")
SHA256 = "473dfb6f56fcd4933f082b747fd0118331a825d93623a9f3ce07f0f286fa68c9"
OTE = "https://ntrs.nasa.gov/citations/20230010809"
APERTURES = "https://jwst-docs.stsci.edu/jwst-near-infrared-camera/nircam-operations/nircam-apertures"
# STScI NIRCam Apertures Table 1. The ALL field reference is in a gap,
# so use the individual long-wavelength detector reference positions.
FIELDS = {"A5": (85.93, -493.50), "B5": (-89.40, -491.36)}
# axial V1, transverse V3, RoC, conic. All converted from mm to m.
PRIMARY = (0, 0, 15.8797, -.9967)
SECONDARY = (7.169, 0, 1.7789, -1.6598)
TERTIARY = (-.7963, -.00019, 3.0162, -.6595)
STEERING = (1.0478, -.00236)


def read_pupil(data):
    if sha256(data).hexdigest() != SHA256:
        raise ValueError("Unexpected STPSF distribution checksum")
    with ZipFile(io.BytesIO(data)) as z:
        contents = z.read("stpsf/constants.py")
        license_text = z.read(f"stpsf-{VERSION}.dist-info/licenses/LICENSE.md")
    parsed = {}
    keys = {"JWST_PRIMARY_SEGMENTS", "JWST_PRIMARY_STRUTS", "JWST_PRIMARY_SEGMENT_CENTERS"}
    for node in ast.parse(contents).body:
        if not isinstance(node, ast.Assign):
            continue
        key = getattr(node.targets[0], "id", None)
        if key not in keys:
            continue
        rows = {}
        for pair in node.value.elts:
            name, value = pair.elts
            if isinstance(value, ast.Call):
                # Read the numerical argument to array(), never evaluate it.
                value = value.args[0]
            rows[ast.literal_eval(name)] = ast.literal_eval(value)
        parsed[key] = rows
    assert set(parsed) == keys
    return parsed, license_text.decode("utf-8")


def area(poly):
    return sum(p[0]*q[1] - p[1]*q[0] for p, q in zip(poly, poly[1:] + poly[:1])) / 2


def clipped(poly, mask):
    """Sutherland-Hodgman intersection with a convex polygon."""
    if area(mask) < 0:
        mask = mask[::-1]
    for a, b in zip(mask, mask[1:] + mask[:1]):
        if not poly:
            break

        def distance(p):
            return (b[0]-a[0]) * (p[1]-a[1]) - (b[1]-a[1]) * (p[0]-a[0])

        keep = []
        for p, q in zip(poly, poly[1:] + poly[:1]):
            d, e = distance(p), distance(q)
            if d >= 0:
                keep.append(p)
            if d*e < 0:
                keep.append(tuple(x+(y-x)*d/(d-e) for x, y in zip(p, q)))
        poly = keep
    return abs(area(poly))


def masks(struts):
    # All three arms meet inside the central opening, never on a segment.
    yield struts["strut1"][:-1]
    yield struts["strut2"][:-1]
    # Use the union of the straight upper arm with its small projections,
    # decomposed into disjoint horizontal strips.
    top = [struts["strut3"], struts["strut3_bumps"]]
    levels = sorted({y for poly in top for _, y in poly})
    for lo, hi in zip(levels, levels[1:]):
        if hi-lo < 1e-12:
            continue
        middle = (lo+hi)/2
        xs = [x for poly in top for (x,y), (_,v) in zip(poly, poly[1:])
              if min(y,v) < middle < max(y,v)]
        left, right = min(xs), max(xs)
        yield [(left,lo),(right,lo),(right,hi),(left,hi)]


def sag(x, y, surface):
    z, shift, r, k = surface
    d = x*x+(y-shift)**2
    return z+d/(r+sqrt(r*r-(1+k)*d))


def dot(a, b):
    return sum(x*y for x, y in zip(a,b))


def advance(p, d, t):
    return tuple(x+t*u for x, u in zip(p,d))


def bounce(p, d, surface):
    # n is proportional to the gradient of the implicit conic.
    z, y, r, k = surface
    n = (p[0], p[1]-y, (1+k)*(p[2]-z)-r)
    return advance(d, n, -2*dot(d,n)/dot(n,n))


def encounter(p, d, surface):
    z, y, r, k = surface
    q = (p[0],p[1]-y,p[2]-z)
    a = dot(d,d)+k*d[2]**2
    b = 2*(dot(q,d)+k*q[2]*d[2]-r*d[2])
    c = dot(q,q)+k*q[2]**2-2*r*q[2]
    root = sqrt(b*b-4*a*c)
    # A hyperboloid has two sheets. The nearer algebraic intersection
    # can be on the opposite sheet, where the physical mirror is absent.
    hits = [advance(p,d,t) for t in ((-b+root)/(2*a),(-b-root)/(2*a)) if t>0]
    hit = min(hits,key=lambda q: abs(q[2]-z))
    assert abs(hit[2]-sag(hit[0],hit[1],surface)) < 1e-11
    return hit, bounce(hit,d,surface)


def trace(x, y, direction):
    u, v = [radians(q/3600) for q in direction]
    d = (-sin(u)*cos(v), -sin(v), -cos(u)*cos(v))
    a = (x,y,sag(x,y,PRIMARY))
    b, d = encounter(a, bounce(a,d,PRIMARY), SECONDARY)
    c, d = encounter(b, d, TERTIARY)
    f = advance(c,d,(STEERING[0]-c[2])/d[2])
    # Neutral flat steering mirror in the reference V2/V3 plane.
    out = (d[0],d[1],-d[2])
    assert abs(dot(out,out)-1) < 1e-11
    return [a,b,c,f], out

def result(parsed):
    segs = parsed["JWST_PRIMARY_SEGMENTS"]
    centers = parsed["JWST_PRIMARY_SEGMENT_CENTERS"]
    arms = parsed["JWST_PRIMARY_STRUTS"]
    blocks = list(masks(arms))
    assert len(segs) == len(centers) == 18 and all(len(v)==6 for v in segs.values())
    geom = []
    for name, corners in segs.items():
        x,y = centers[name]
        geom.append({"id":name, "center":[x,y], "corners":corners})
    geom.sort(key=lambda s: int(s["id"].split("-")[1]))
    projected = sum(abs(area(poly)) for poly in segs.values())
    lost = sum(clipped(poly,mask) for poly in segs.values() for mask in blocks)
    vertices = sum(segs.values(), [])
    width = [max(axis)-min(axis) for axis in zip(*vertices)]
    swept = max(hypot(x,y) for x,y in vertices)*2

    # Choose a pair of sample points on each segment, clear of the three
    # nominal arm shadows. Instrument reference positions are not segment IDs.
    cases = {}
    for field, direction in FIELDS.items():
        paths = []
        for segment in geom:
            x,y = segment["center"]
            for dx in (-.22,.22):
                points, outgoing = trace(x+dx,y,direction)
                paths.append((points,outgoing))
        radius_secondary = max(hypot(*p[1][0:2]) for p,_ in paths)
        radius_fsm = max(hypot(p[3][0],p[3][1]-STEERING[1]) for p,_ in paths)
        assert radius_secondary < .738/2 and radius_fsm < .1725/2
        # At a common downstream plane, describe only footprint centres.
        # The real focus is curved and instruments have individual pickoffs.
        coords = [advance(p[3],d,(-1.96-p[3][2])/d[2]) for p,d in paths]
        mean = [sum(a)/len(paths) for a in zip(*coords)]
        cases[field] = {"V2_V3_arcsec":direction, "samples":len(paths),
                        "max_secondary_radius_m":round(radius_secondary,8),
                        "max_FSM_radius_m":round(radius_fsm,8),
                        "exit_centroid_at_V1_minus_1p96_m":[round(v,8) for v in mean],
                        "example_segment":geom[0]["id"], "offset_m":[-.22,0],
                        "example_path_m":[[round(v,10) for v in p] for p in paths[0][0]]}
    return {
        "software":"STPSF "+VERSION,
        "wheel_sha256":SHA256,
        "coordinates":"V2, V3, V1 (m), primary vertex at origin",
        "sources":["https://pypi.org/project/stpsf/2.3.1/", OTE, APERTURES],
        "outline":{"extent_m":[round(v,9) for v in width],
                   "circumscribed_diameter_m":round(swept,9),
                   "projected_polygons_m2":round(projected,9),
                   "support_shadow_m2":round(lost,9),
                   "projected_remainder_m2":round(projected-lost,9)},
        "mechanical_samples":cases, "segments":geom,
        "projected_struts":arms,
    }


def main():
    cmd = ArgumentParser(description=__doc__)
    cmd.add_argument("--wheel",type=Path)
    cmd.add_argument("--write",action="store_true")
    args = cmd.parse_args()
    if args.wheel:
        data = args.wheel.read_bytes()
    else:
        with urlopen(WHEEL,timeout=60) as response:
            data = response.read()
    inputs, notice = read_pupil(data)
    values = result(inputs)
    if not args.write:
        print(json.dumps(values,indent=2))
        return
    root = Path(__file__).resolve().parents[2]
    out = root/"public"/"data"/"jwst"
    out.mkdir(parents=True,exist_ok=True)
    (out/"pupil.json").write_text(json.dumps(values,indent=2)+"\n",encoding="utf-8",newline="\n")
    (out/"LICENSE-STPSF.txt").write_text(notice.replace("\r\n","\n"),encoding="utf-8",newline="\n")
    rows = [json.dumps(s,separators=(",",":")) for s in values["segments"]]
    struts = [json.dumps({"id":name,"corners":points},separators=(",",":"))
              for name,points in values["projected_struts"].items()]
    text = ("// Numerical pupil coordinates, STPSF 2.3.1 (STScI/AURA).\n"
            "// Rebuild with public/repro/webb_pupil.py --write.\n"
            "// See public/data/jwst/LICENSE-STPSF.txt for terms.\n"
            "export const webbPupil=[\n  "+",\n  ".join(rows)+"\n] as const\n"
            "export const webbPupilStruts=[\n  "+",\n  ".join(struts)+"\n] as const\n")
    (root/"src"/"webbPupil.ts").write_text(text,encoding="utf-8",newline="\n")
    print(json.dumps(values["outline"]))


if __name__ == "__main__":
    main()
