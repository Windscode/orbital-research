"""Recompute Chang'e-3 near-UV observations from published numbers and SPICE.

Python >=3.10, numpy and spiceypy. Example:
  python change3_lut.py --cache lut-cache --output lut.json
  python change3_lut.py --cache lut-cache --offline --check lut.json

This uses tabulated measurements, not the restricted mission archive.
No attempt is made to reconstruct a CCD image from its centroid list.
For each source, see docs/CHANGE3_V28.md. All angles are in degrees
unless noted. xyz are vectors in the specified right-handed frame.
"""
import argparse
import csv
from hashlib import sha256
import json
from math import cos, degrees, radians, sin
from pathlib import Path
from urllib.request import urlopen

import numpy as np
import spiceypy as sp

# The same lunar ME frame and DE421 librations as in Yan et al. (2018).
PDS = "https://naif.jpl.nasa.gov/pub/naif/pds/data/lro-l-spice-6-v1.0/lrosp_1000/data/"
KERNELS = {
    "lsk/naif0012.tls": "89ca987f0a09a20515dca2d23043e39208f583337d69691149556ba01806a1a0",
    "pck/moon_pa_de421_1900_2050.bpc": "35157dd052a40449498d046cb246aaaa9f2205d3e8c2c4eb970add85f94dad9e",
    "fk/moon_080317.tf": "93d7de9f32b7775bae705c9820b645b1d4dc35f82a452b3f008bf997b4fd2df9",
    "spk/de421.bsp": "7b69803b2001ad4790f819f988e1df877e81ad3373b1f2d1def98b58891424fe",
}
# Optional sensitivity run with the more recent lunar rotation and barycentric velocity.
NEW_ROOT = "https://naif.jpl.nasa.gov/pub/naif/generic_kernels/"
NEW_KERNELS = {
    "fk/satellites/moon_de440_250416.tf": "a47c71e9c9f33796bdafb2c9d69a7ee447b6016ecad80f71cd6f3e479f9cf768",
    "pck/moon_pa_de440_200625.bpc": "60cd55aa401ea2ea97360636f567554bfe4e37bb829f901b4460a455dfaf783f",
    "spk/planets/de440s.bsp": "c1c7feeab882263fc493a9d5a5b2ddd71b54826cdf65d8d17a76126b260a49f2",
}
FRAME = "MOON_ME_DE421"
UTC = "2013-12-18T11:50:52"
VIZIER = ("https://vizier.cfa.harvard.edu/viz-bin/asu-tsv?-source=I/259/tyc2"
          "&-c=236.988197%20%2B56.143330&-c.rd=1&-out.max=500"
          "&-out=TYC1,TYC2,TYC3,RAmdeg,DEmdeg,pmRA,pmDE,VTmag")
TYCHO_CANONICAL = "466d4693b5294c6fcff9e0ef30e302f431e53c6ab90fe9ba55277594155a3617"

# DOI 10.13203/j.whugis20150162, tables 1 & 4. Row, column, reference
# alpha & delta, published solution alpha & delta. Entry 0 = field centre.
POINTS = [
    (512.00, 512.00, 236.988197, 56.143330, 237.007154, 55.963356),
    (105.89, 193.75, 238.068817, 55.826904, 238.081835, 55.646998),
    (116.84, 857.24, 236.644012, 55.475067, 236.664223, 55.295058),
    (31.13, 821.52, 236.803985, 55.392322, 236.822887, 55.213334),
    (855.45, 404.42, 236.876556, 56.616893, 236.895542, 56.437863),
    (496.26, 538.00, 236.948059, 56.109874, 236.967038, 55.929858),
]
# Table 2 in metres, Table 3 dimensionless, and section 2.2 in arcsec.
PLATE = np.array([[.5565762, .0010179, .0066550], [.0034034, .5636271, .0066564]])
BODY = np.array([[.70374, -.23280, .67528], [.32513, .94415, -.01433],
                 [-.64445, .23397, .73858]])
AZ, PITCH = -82098, 95404
PITCH_M = 13e-6  # CCD pitch, not a mirror angle
PIXEL_AS = 4.76
EXPOSURES = (2, 4, 6, 8, 10)
GROUPS = (2, 5, 10, 20, 30)  # minutes
# Wang et al., arXiv:1412.3870v1, tables 2 and 3. No exposure times
# or hours are specified for individual runs. Keep dates as labels.
# HD number, spectral type, RA sexagesimal, Dec sexagesimal, set A IUE, set B CK04
STARS = [
    (131873, "K4III", (14, 50, 42.3), (74, 9, 20), 6.52, 6.52),
    (153751, "G5III", (16, 45, 58.2), (82, 2, 14), 7.36, 7.35),
    (159181, "G2Ib-IIa", (17, 30, 26.0), (52, 18, 5), 6.08, 6.09),
    (164058, "K5III", (17, 56, 36.4), (51, 29, 20), 6.86, 6.87),
    (185395, "F4V", (19, 36, 26.5), (50, 13, 16), 6.41, 6.34),
    (188665, "B5V", (19, 53, 17.4), (57, 31, 25), 5.33, 5.26),
    (214470, "F3III-IV", (22, 35, 46.1), (73, 38, 35), 7.22, 7.18),
]
# Star number (index in STARS), date label, 25-mag instrumental measurement, reported error, reduced zero
RUNS = [
    (0, "2014-05-19", 14.16, .03, 7.64),
    (1, "2014-05-19", 14.75, .02, 7.40),
    (2, "2014-01-12", 13.51, .01, 7.41),
    (2, "2014-01-16", 13.52, .02, 7.43),
    (2, "2014-02-10", 13.55, .01, 7.45),
    (3, "2014-01-12", 14.40, .02, 7.53),
    (3, "2014-02-10", 14.44, .30, 7.57),
    (3, "2014-02-15", 14.37, .01, 7.50),
    (3, "2014-03-16", 14.42, .03, 7.54),
    (4, "2013-12-23", 13.79, .01, 7.45),
    (4, "2014-02-15", 13.79, .01, 7.46),
    (4, "2014-02-18", 13.82, .01, 7.48),
    (4, "2014-03-16", 13.78, .02, 7.45),
    (5, "2013-12-23", 12.71, .01, 7.45),
    (6, "2014-05-19", 14.61, .02, 7.44),
]


def packed(data):
    return json.dumps(data, separators=(",", ":"), allow_nan=False).encode()


def ensure(test, error):
    if not test:
        raise ValueError(error)


def read(cache, name, url, offline, digest=None):
    path = cache / name
    if not path.is_file():
        if offline:
            raise FileNotFoundError(path)
        print("Reading", url)
        with urlopen(url, timeout=150) as response:
            payload = response.read(50_000_000)
        if digest:
            ensure(sha256(payload).hexdigest() == digest, "Unexpected kernel: " + name)
        else:
            tycho(payload)
        path.write_bytes(payload)
    raw = path.read_bytes()
    if digest:
        ensure(sha256(raw).hexdigest() == digest, "Kernel mismatch: " + name)
        sp.furnsh(str(path))
    return raw


def tycho(payload):
    # Høg et al. (2000), Tycho-2, VizieR I/259/tyc2. Exclude records lacking
    # a J2000 mean position or proper motion. HTTP dates change between queries.
    cells = csv.reader(payload.decode().splitlines(), delimiter="\t")
    selected = [[*map(int, row[:3]), *map(float, row[3:7])] for row in cells
                if len(row) == 8 and row[0].strip().isdigit() and all(x.strip() for x in row[:7])]
    ensure(sha256(packed(sorted(selected))).hexdigest() == TYCHO_CANONICAL,
           "Tycho-2 request or catalogue changed. Inspect the seven fields before using.")
    return selected


def unit(v):
    return np.array(v) / np.linalg.norm(v)


def rounded(v, places=9):
    return np.asarray(v, dtype=float).round(places).tolist()


def vec(ra, dec):
    return sp.radrec(1., radians(ra), radians(dec))


def radec(v):
    return np.degrees(sp.recrad(v)[1:])


def arcsec(a, b):
    return degrees(sp.vsep(a, b)) * 3600


def nearest(catalogue, et, ref):
    # Propagate Tycho's mean coordinates to the exposure epoch, tangent
    # linear approximation. pmRA already contains cos(dec). No parallax.
    years = et / (365.25 * 86400)
    def separation(row):
        *_, ra, dec, pmr, pmd = row
        d = years / 3_600_000
        return arcsec(ref, vec(ra + d * pmr / cos(radians(dec)), dec + d * pmd))
    best, second = sorted(catalogue, key=separation)[:2]
    name = "-".join(map(str, best[:3]))
    return {"tyc": name, "gap": rounded(separation(best), 6),
            "runnerUp": rounded(separation(second), 3),
            "before": rounded(arcsec(ref, vec(*best[3:5])), 6)}


def reflected(row):
    # Direct affine inverse, retaining the signs of both standard coordinates.
    uv = np.linalg.solve(PLATE[:, :2], np.array(row[:2]) * PITCH_M - PLATE[:, 2])
    return unit([*uv, 1.])


def mirror(v, n):
    return 2 * np.dot(v, n) * n - v


def pointing(epoch, frame=FRAME, body=BODY, aberration=True):
    # Selenocentre velocity. No unavailable radial velocities, stellar
    # parallaxes, relativistic light bending, firmware pointing offsets,
    # or aberration caused by the site's rotation are inferred.
    rot = sp.pxform("J2000", frame, epoch)
    v = sp.spkssb(301, epoch, "J2000")[3:] if aberration else np.zeros(3)
    def to_lut(source):
        return unit(body @ rot @ sp.stelab(source, v))

    def sky(ray, n):
        apparent = rot.T @ np.linalg.solve(body, mirror(ray, n))
        apparent = unit(apparent)
        source = sp.stlabx(apparent, v)
        # sp.stlabx and sp.stelab are not exact inverses at second order.
        for _ in range(2):
            source = unit(source + apparent - sp.stelab(source, v))
        ensure(arcsec(to_lut(source), mirror(ray, n)) < 1e-6, "Inverse failed")
        return source

    return rot, v, to_lut, sky


def normal():
    return vec(AZ / 3600, 90 - PITCH / 3600)


def site_direction(et):
    # LROC 2016, coordinates of robotic spacecraft. DE421 ME is used
    # here as an approximation to the listed ME datum. No actual pointing
    # command, local slope, lander tilt or ground-station offset inferred.
    lon = radians(340.4883)
    up = vec(340.4883, 44.1214)
    east = np.array([-sin(lon), cos(lon), 0.])
    north = np.cross(up, east)
    site = up * (1737.4 - 2.630)
    state, lt = sp.spkcpo("EARTH", et, FRAME, "OBSERVER", "CN+S", site, "MOON", FRAME)
    axis = np.array([-east, up, north]) @ unit(state[:3])
    distance = np.linalg.norm(state[:3])
    print("Model Earth axis [-east, up, north]", rounded(axis, 8),
          "km", rounded(distance, 6), "one way [s]", rounded(lt, 9))
    ensure(abs(distance / sp.clight() - lt) < 1e-11, "One-way light time")
    ensure(np.max(np.abs(axis - [-.34668957, .73949505, -.57702115])) < 1e-8,
           "Lander Earth direction")


def astrometry(catalogue, et):
    rot, v, to_lut, sky = pointing(et)
    points = []
    n0 = normal()
    # Compute a second, conditional solution using only the image centre.
    # It is a two-parameter constraint, not a recovered encoder reading.
    centre = vec(*POINTS[0][2:4])
    anchor = unit(reflected(POINTS[0]) + to_lut(centre))
    shift = (radec(anchor) - radec(n0)) * [3600., -3600.]
    for i, row in enumerate(POINTS):
        ref = vec(*row[2:4])
        match = nearest(catalogue, et, ref)
        ensure((match["gap"] < .08) if i else (match["gap"] > 100), "Unexpected Tycho match")
        direct = sky(reflected(row), n0)
        local = sky(reflected(row), anchor)
        paper = vec(*row[4:6])
        ensure(480 < arcsec(ref, direct) < 490 and arcsec(ref, local) < 1, "Astrometry")
        print(i, match["tyc"], "nearest, direct, paper, anchored [arcsec]",
              rounded([match["gap"], arcsec(ref, direct), arcsec(ref, paper), arcsec(ref, local)], 6))
        points.append({"input": row, "near": match, "direct": rounded(radec(direct)),
                       "anchored": rounded(radec(local))})
    return {"utc": UTC + "Z", "frame": FRAME, "azPitchAs": [AZ, PITCH],
            "plate": PLATE.tolist(), "meToLut": BODY.tolist(),
            "j2000ToMe": rounded(rot, 14), "velocityKmS": rounded(v, 12),
            "deltaMirrorAs": rounded(shift, 7), "catalogueSize": len(catalogue), "points": points}


def sensitivities(et):
    # Change one part of the mapping at a time. These are diagnostic
    # alternatives only, never offsets applied to the stored solutions.
    centre = POINTS[0]
    x, published = reflected(centre), vec(*centre[4:])
    _, _, to_lut, sky = pointing(et)
    fitted = unit(x + to_lut(published))
    delta = (radec(fitted) - radec(normal())) * [3600., -3600.]
    print("Mirror changes to match table 4 centre only [arcsec]", rounded(delta, 5))
    print("Nine-parameter determinant", rounded(np.linalg.det(BODY), 11))
    # Qi et al. (2015), table 4, first nine terms only. No assumption
    # that the associated zero offset or plate parameters apply here.
    qi = np.array([[7037.46, -2328., 6752.88], [3251.36, 9441.59, -143.31],
                   [-6444.50, 2339.78, 7385.84]]) * 1e-4
    # Inverting inv(BODY.T) gives the deliberately substituted transpose.
    for label, solution in [
        ("nominal", sky),
        ("Qi nine terms", pointing(et, body=qi)[-1]),
        ("no aberration", pointing(et, aberration=False)[-1]),
        ("transpose instead of inverse", pointing(et, body=np.linalg.inv(BODY.T))[-1]),
    ]:
        gap = arcsec(solution(x, normal()), published)
        print(label, "centre separation from table 4 [arcsec]", rounded(gap, 5))
    # One-variable timing and axis alternatives. The timestamp is left
    # unchanged in all published solutions. No inferred exposure epoch.
    time_offset = sp.deltet(et, "ET")
    for dt in (-28800., -time_offset, time_offset, 28800.):
        solution = pointing(et + dt)[-1]
        print("Shift [s]", rounded(dt, 6), "centre to table 4 [arcsec]",
              rounded(arcsec(solution(x, normal()), published), 4))
    for swap in (False, True):
        errors = [arcsec(sky(reflected(row[1::-1] if swap else row), normal()), vec(*row[4:]))
                  for row in POINTS[1:]]
        print("Swap rows and columns", swap, "off-axis RMS to table 4 [arcsec]",
              rounded(np.sqrt(np.mean(np.square(errors))), 4))


def centre_printing_bound():
    """Perturb only the printed pixel, plate, angle and body entries.
    Hold epoch, pitch in metres, DE421 frame, velocity and optical model fixed.
    This bounds sensitivity to printed precision, not pointing uncertainty.
    """
    plate = PLATE[:, :2]
    offsets = PLATE[:, 2]
    xy = np.linalg.solve(plate, PITCH_M * np.array(POINTS[0][:2]) - offsets)
    raw = np.linalg.solve(BODY, mirror(reflected(POINTS[0]), normal()))
    length = np.linalg.norm(raw)
    b = np.linalg.norm(sp.spkssb(301, sp.str2et(UTC), "J2000")[3:]) / sp.clight()
    for h in (.5, 1.):
        # Frobenius norms upper-bound spectral perturbations. First
        # solve the plate system, then bound the change of mirror ray.
        da = 2 * h * 1e-7
        dw = np.sqrt(2) * h * (.01 * PITCH_M + 1e-7)
        du = (dw + da*np.linalg.norm(xy)) / (np.linalg.svd(plate, compute_uv=False)[-1] - da)
        dh = 2 * np.sqrt(2) * radians(h/3600)
        dm = 3 * h * 1e-5
        dr = (du + dh + dm*length) / (np.linalg.svd(BODY, compute_uv=False)[-1] - dm)
        bound = np.degrees(np.arcsin(dr/length)) * 3600 / (1-b)
        print("Last digit", h, "centre sensitivity bound [arcsec]", rounded(bound, 6))


def geometry_checks(et):
    """Does one mirror or one homogeneous 3x3 transform explain Table 4?

    Exclude the optical centre. Read just the five published pixel
    positions and five computed sky positions, without catalogue fits,
    proper-motion changes, parallax, solar deflection or radial velocity.
    """
    marks = POINTS[1:]
    pixels = np.array([[r[0], r[1], 1.] for r in marks])
    axes = np.array([vec(*r[4:]) for r in marks])
    after = np.array([reflected(r) for r in marks])
    rot, velocity, _, _ = pointing(et)
    triangles = ((1, 2, 3), (1, 4, 5), (1, 2, 5), (1, 3, 4))

    def invariant(pts, eps, detector):
        terms = []
        for triple in triangles:
            a, b, c = pts[np.array(triple) - 1]
            score = abs(np.linalg.det([a, b, c]))
            # Cross products of homogeneous pixel triples have their
            # first two coordinates equal to signed edge components.
            normal = np.cross([a, b, c], [b, c, a])
            if detector:
                normal = normal[:, :2]
            perimeter = sum(np.linalg.norm(row) for row in normal)
            error = eps * perimeter + 3 * eps**2 + (0 if detector else eps**3)
            ensure(0 <= error < score, "Unbounded triangle")
            terms.append([score, score - error, score + error])
        numerator = np.prod(terms[:2], axis=0)
        denominator = np.prod(terms[2:], axis=0)
        return numerator / denominator[[0, 2, 1]]

    for aberration in (True, False):
        incoming = np.array([sp.stelab(v, velocity) for v in axes]) if aberration else axes
        before = np.array([unit(BODY @ rot @ v) for v in incoming])
        print("Table 4, annual aberration", aberration)
        for i in range(4):
            for j in range(i+1, 5):
                u = arcsec(after[i], after[j])
                v = arcsec(before[i], before[j])
                print(f"{i+1}-{j+1} after, before, difference [arcsec]", rounded([u, v, v-u], 6))
        speed = np.linalg.norm(velocity) / sp.clight() if aberration else 0.
        for step in (.5, 1.):
            pixel_error = np.sqrt(2) * step * .01
            angular_error = np.sqrt(2) * step * radians(1e-6) * (1 + speed)**2
            left = invariant(pixels, pixel_error, True)
            right = invariant(incoming, angular_error, False)
            print("Printing tolerance", step, "last digit. Value, lower, upper")
            print("pixels", rounded(left, 11), "sky", rounded(right, 11))
            ensure(left[1] > right[2], "Cross-ratio separation")
            # Positive control: generate rays through a common optical map.
            artificial = np.array([unit(rot.T @ np.linalg.solve(BODY, mirror(u, normal())))
                                   for u in after])
            control = invariant(artificial, angular_error, False)
            ensure(abs(left[0] - control[0]) < 1e-11, "Projective closure")


def drift(source, et, elapsed):
    # Angular path divided by quoted central pixel scale, not an image coordinate.
    def sight(t):
        v = sp.spkssb(301, t, "J2000")[3:]
        return sp.pxform("J2000", FRAME, t) @ sp.stelab(source, v)
    first = sight(et)
    return arcsec(first, sight(et + elapsed)) / PIXEL_AS


def hms(x):
    return x[0] + x[1] / 60 + x[2] / 3600


def light():
    stars = [{"hd": hd, "type": st, "sky": rounded([15 * hms(ra), hms(dec)]), "expected": [a, b]}
             for hd, st, ra, dec, a, b in STARS]
    rows = []
    zeros = []
    clock = []
    for ix, date, m, error, reduced in RUNS:
        source = vec(15 * hms(STARS[ix][2]), hms(STARS[ix][3]))
        base = sp.str2et(date + "T00:00:00")
        t = sp.str2et(date + "T12:00:00")
        z = 25 - m + np.array(STARS[ix][4:])
        zeros.append(z)
        samples = [drift(source, base + x * 3600, 1800) for x in range(0, 24, 3)]
        clock.append(np.ptp(samples))
        single = [drift(source, t, n) for n in EXPOSURES]
        group = [drift(source, t, n * 60) for n in GROUPS]
        ensure(single[-1] < .5 and 49 < group[-1] < 84, "Drift")
        rows.append({"star": ix, "date": date, "m25": m, "scatter": error,
                     "reducedB": reduced, "zero": rounded(z, 2),
                     "single": rounded(single, 6), "group": rounded(group, 6),
                     "day": rounded([min(samples), max(samples)], 6)})
    mean, std = (np.mean(zeros, axis=0), np.std(zeros, axis=0, ddof=1))
    print("Per-run mean, sample scatter", rounded(mean), rounded(std))
    print("Max 30-minute drift spread across eight candidate start times", rounded(max(clock), 6))
    ensure(np.allclose(mean, [17.542, 17.52]) and np.allclose(std, [.08727624, .06611678]),
           "Photometric zero point")
    return {"stars": stars, "exposures": EXPOSURES, "minutes": GROUPS,
            "runs": rows, "mean": rounded(mean), "sampleSd": rounded(std)}


def check_new(cache, offline, et, field):
    for key, digest in NEW_KERNELS.items():
        read(cache, Path(key).name, NEW_ROOT + key, offline, digest)
    sky = pointing(et, "MOON_ME_DE440_ME421")[-1]
    sep = [arcsec(sky(reflected(row), normal()), vec(*p["direct"]))
           for row, p in zip(POINTS, field["points"])]
    print("DE440 minus DE421: separations in arcsec", rounded(sep, 6))
    ensure(max(sep) < .06, "Unexpected DE440 effect")


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--cache", type=Path, default=Path("lut-cache"))
    ap.add_argument("--offline", action="store_true")
    ap.add_argument("--compare-de440", type=Path, help="Separate cache for three optional kernels")
    out = ap.add_mutually_exclusive_group(required=True)
    out.add_argument("--output", type=Path)
    out.add_argument("--check", type=Path)
    args = ap.parse_args()
    print(sp.tkvrsn("TOOLKIT"), sp.__version__, np.__version__)
    args.cache.mkdir(parents=True, exist_ok=True)
    sp.kclear()
    try:
        for name, digest in KERNELS.items():
            read(args.cache, Path(name).name, PDS + name, args.offline, digest)
        raw = read(args.cache, "tycho2.tsv", VIZIER, args.offline)
        et = sp.str2et(UTC)
        site_direction(et)
        field = astrometry(tycho(raw), et)
        sensitivities(et)
        centre_printing_bound()
        geometry_checks(et)
        result = {"schema": "lut-1", "field": field, "calibration": light()}
        if args.compare_de440:
            args.compare_de440.mkdir(parents=True, exist_ok=True)
            check_new(args.compare_de440, args.offline, et, field)
    finally:
        sp.kclear()
    encoded = packed(result) + b"\n"
    print("Output", len(encoded), "bytes", sha256(encoded).hexdigest())
    if args.check:
        ensure(encoded == args.check.read_bytes(), "Recalculation differs")
    else:
        args.output.parent.mkdir(parents=True, exist_ok=True)
        args.output.write_bytes(encoded)


if __name__ == "__main__":
    main()
