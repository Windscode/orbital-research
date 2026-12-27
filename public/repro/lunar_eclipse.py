#!/usr/bin/env python3
"""Rebuild the lunar eclipse benchmark from NAIF, independently of the browser.

Python >= 3.10. Install numpy, scipy, spiceypy, pyerfa and h5py. Examples:
  python lunar_eclipse.py --cache inputs --out rebuilt
  python lunar_eclipse.py --cache inputs --out rebuilt --horizons
  python lunar_eclipse.py --cache inputs --out rebuilt --contact-checks
Place the four named kernels and the binned reference spectrum in --cache for an offline run. Missing inputs
are fetched from the primary HTTPS archives. --horizons adds two API queries.
--landing adds the earlier NAC pointing and reads both published grayscale
plates for numerical comparison only. Install Pillow for this optional step.
--contact-checks requires an existing kernel and spectrum cache, works offline,
and writes only contact-exposure.json. It does not change the four original files.
No kernels or Horizons response files are written to the publication folder.
"""
import argparse
from datetime import datetime, timedelta, timezone
from hashlib import sha256
import json
from math import asin, atan, atan2, cos, degrees, pi, radians, sin, sqrt
from pathlib import Path
import subprocess
from urllib.parse import urlencode
from urllib.request import urlopen

import erfa
import numpy as np
from scipy.integrate import quad
from scipy.optimize import brentq, minimize_scalar
import spiceypy as sp

ROOT = 'https://naif.jpl.nasa.gov/pub/naif/generic_kernels/'
KERNELS = {
    'lsk/naif0012.tls': '89ca987f0a09a20515dca2d23043e39208f583337d69691149556ba01806a1a0',
    'spk/planets/de440s.bsp': 'c1c7feeab882263fc493a9d5a5b2ddd71b54826cdf65d8d17a76126b260a49f2',
    'fk/satellites/moon_de440_250416.tf': 'a47c71e9c9f33796bdafb2c9d69a7ee447b6016ecad80f71cd6f3e479f9cf768',
    'pck/moon_pa_de440_200625.bpc': '60cd55aa401ea2ea97360636f567554bfe4e37bb829f901b4460a455dfaf783f',
}
FRAME = 'MOON_ME_DE440_ME421'
SITES = ('lander', 'center')
CORRECTIONS = ('CN+S', 'NONE')
T0 = datetime(2025, 3, 14, tzinfo=timezone.utc)
START, STEP, COUNT = 12600, 300, 91  # 03:30 .. 11:00 UTC
RSUN = 695700.0
A = 6378.137
B = A * (1 - 1 / 298.257223563)
AU = 149597870.7
PHYS = {'sphere': (A, A), 'polar': (B, B), 'wgs84': (A, B)}
EXPONENTS = [0.0, 0.648, 0.396]
LON, LAT, RAD = 61.8103, 18.5623, 1737.4-3.650
SITE = sp.latrec(RAD, radians(LON), radians(LAT))
UP = SITE / RAD
EAST = np.array([-sin(radians(LON)), cos(radians(LON)), 0])
NORTH = np.cross(UP, EAST)
LOCAL = np.stack([EAST, NORTH, UP])


def fetch(url, file, digest=None):
    if not file.is_file():
        print('Read', url)
        try:
            with urlopen(url, timeout=100) as response:
                data = response.read()
        except OSError:
            data = subprocess.check_output(
                ['curl', '-fsSL', '--max-time', '150', '--retry', '2', url])
        if digest and sha256(data).hexdigest() != digest:
            raise ValueError('Download differs from the audited input: ' + url)
        file.write_bytes(data)
    if digest and sha256(file.read_bytes()).hexdigest() != digest:
        raise ValueError('Wrong kernel digest: ' + str(file))
    return file


def et(t):
    return sp.str2et((T0 + timedelta(seconds=float(t))).strftime('%Y-%m-%dT%H:%M:%S.%f'))


def line(t, target, station, correction):
    place = SITE if station == 'lander' else np.zeros(3)
    state, delay = sp.spkcpo(target, t, 'J2000', 'OBSERVER', correction,
                              place, 'MOON', FRAME)
    return state[:3], delay


def sample(utc_s, station, correction):
    t = et(utc_s)
    rot = LOCAL @ sp.pxform('J2000', FRAME, t)
    sun, _ = line(t, 'SUN', station, correction)
    earth, dt = line(t, 'EARTH', station, correction)
    # Conventional pole at the time the terrestrial center is observed.
    # Axial symmetry makes the spin around that pole immaterial.
    tt = sp.unitim(t - (dt if correction != 'NONE' else 0), 'ET', 'TDT')
    pole = erfa.c2i06a(2451545., tt / 86400.)[2]
    return rot @ sun, rot @ earth, rot @ pole


def unit(x):
    return x / np.linalg.norm(x)


def basis(s):
    right = unit(np.cross(s, [0., 0., 1.]))
    return np.stack((right, np.cross(right, unit(s)), unit(s)))


def edge(t, station, correction, shape):
    """Shortest *angular* distance to a physical tangent on the ellipsoid.

    Transform the observer to a unit sphere. All tangent points lie on a
    plane whose normal is the scaled observer. Map this circle to the
    physical ellipsoid, and minimize separation along its limb. This is
    deliberately different from the browser's gnomonic discriminant.
    """
    s, e, pole = sample(t, station, correction)
    a, b = PHYS[shape]
    alpha = asin(RSUN / np.linalg.norm(s))
    if a == b:
        return sp.vsep(s, e) - asin(a / np.linalg.norm(e)), alpha
    mat = np.eye(3) * a + (b-a)*np.outer(pole, pole)
    obs = np.linalg.solve(mat, -e)
    ray = np.linalg.solve(mat, s)
    side = 1 if np.linalg.norm(np.cross(obs, unit(ray))) > 1 else -1
    foot = obs / np.dot(obs, obs)
    r = sqrt(1 - np.dot(foot, foot))
    across = unit(np.cross(obs, ray))
    near = np.cross(across, unit(obs))
    def distance(x):
        tangent = foot + r * (near*cos(x) + across*sin(x))
        return sp.vsep(s, e + mat @ tangent)
    closest = minimize_scalar(distance, bounds=(-1.5, 1.5), method='bounded',
                              options={'xatol': 2e-12})
    return side * closest.fun, alpha


def contacts(station, correction, shape):
    def offset(t, sign):
        delta, alpha = edge(t, station, correction, shape)
        return delta - sign*alpha
    return [round(brentq(offset, lo, hi, args=(k,), xtol=3e-6), 6)
            for k, lo, hi in [(1, 14400, 26000), (-1, 14400, 26000),
                              (-1, 26000, 37200), (1, 26000, 37200)]]

def aperture(distance, a=1.2, b=2.2):
    """Intersection fraction of an entrance circle and a displaced field stop."""
    x = np.clip(distance, b-a, b+a)
    one = np.arccos(np.clip((x*x+a*a-b*b)/(2*x*a), -1, 1))
    two = np.arccos(np.clip((x*x+b*b-a*a)/(2*x*b), -1, 1))
    lens = a**2*one + b**2*two - .5*np.sqrt(np.maximum(0,
        (a+b+x)*(a+b-x)*(x+b-a)*(x+a-b)))
    return np.where(distance >= b+a, 0, np.where(distance <= b-a, 1, lens/(pi*a*a)))


def point(utc_s, x, y, station='lander', correction='CN+S'):
    frame = basis(sample(utc_s, station, correction)[0])
    return unit(np.array([np.tan(radians(x/60)), np.tan(radians(y/60)), 1]) @ frame)


def bench(utc_s, length, axis, station='lander', correction='CN+S', shape='wgs84', n=144):
    """Independent integration in projected Cartesian strips, not solar rings.

    X is transverse to the Earth direction. For each X keep the visible interval
    along Y. The Earth is larger than this disk and its projected center is well
    outside it during *partial* eclipse, so at most one limb crosses a strip.
    """
    sun, earth, pole = sample(utc_s, station, correction)
    a, b = PHYS[shape]
    k = (a/b)**2 - 1
    z = unit(sun)
    x = unit(np.cross(earth, sun))
    y = np.cross(z, x)
    s = RSUN / np.linalg.norm(sun)
    n0 = unit(earth)
    def visible(i, j):
        v = (s*i)*x + (s*j)*y + sqrt(1-s*s*(i*i+j*j))*z
        d = np.dot(v, n0) + k*np.dot(v, pole)*np.dot(n0, pole)
        return ((1 + k*np.dot(v, pole)**2) *
                (1 + k*np.dot(n0, pole)**2 - (a/np.linalg.norm(earth))**2) - d*d)

    # Break strips where one of the two endpoints crosses the terrestrial limb.
    breaks = [-pi/2, pi/2]
    u = np.linspace(-pi/2, pi/2, 101)
    for sign in [-1, 1]:
        def bound(w):
            return visible(sin(w), sign*cos(w))
        last = bound(u[0])
        for lo, hi in zip(u, u[1:]):
            value = bound(hi)
            if value*last < 0:
                breaks.append(brentq(bound, lo, hi))
            last = value
    breaks = sorted(set(breaks))
    nodes, weights = np.polynomial.legendre.leggauss(n)
    pows = np.array(EXPONENTS)
    flux = np.zeros((2, len(pows)))
    for start, end in zip(breaks, breaks[1:]):
        for q, weight in zip(nodes, weights):
            u0 = (start+end)/2 + (end-start)/2*q
            i, height = sin(u0), cos(u0)
            if visible(i, -height) <= 0:
                continue
            top = height if visible(i, height) >= 0 else brentq(
                lambda j: visible(i, j), -height, height)
            stop = asin(np.clip(top/height, -1, 1))
            half = (stop+pi/2)/2
            angles = -pi/2 + half*(nodes+1)
            j = height*np.sin(angles)
            mu = height*np.cos(angles)
            zz = np.sqrt(1-s*s*(i*i+j*j))
            rays = (s*i)*x + np.outer(s*j, y) + np.outer(zz, z)
            ca = np.clip(rays @ axis, -1, 1)
            trans = np.where(ca > 0, ca/zz*aperture(
                length*np.sqrt(1-ca*ca)/np.maximum(ca, 1e-30)), 0.)
            jac = height*(end-start)/2*weight*mu*half*weights
            surface = mu[:, None]**pows
            flux += np.stack([jac, jac*trans]) @ surface
    frac = flux * (1+pows/2)/pi
    return frac.ravel()


def samples():
    out = []
    for t, length, x, y in [
        (16100, 200, 0, 0), (18000, 400, -8, 18), (19310, 325, 11, 16),
        (21160, 225, -22, -8), (22570, 275, 1, -4), (25200, 150, 8, 25),
        (30900, 275, 7, -16), (31620, 275, -15, 4), (32100, 200, 0, 0),
        (32700, 300, 18, -12), (34430, 200, 15, -4), (36000, 350, -12, 25),
        (36200, 350, -2, -3), (36300, 325, 65, 30)]:
        flux = bench(t, length, point(t, x, y))
        out.append([t, length, x, y, *flux.round(11)])
    return out


HSRS = 'https://lasp.colorado.edu/lisird/resources/lasp/hsrs/v2/binned_fs_hybrid_reference_spectrum_c2022-11-30_with_unc.nc'
HSRS_HASH = '3035427cc3113a7b30e399345e219e55869373ef832143f606301e83d281b99a'


def spectrum(cache):
    import h5py
    with h5py.File(fetch(HSRS, cache / 'hsrs.nc', HSRS_HASH), 'r') as grid:
        assert grid['SSI'].attrs['units'] == b'W m-2 nm-1'
        values = []
        for wl, reference, power in [(445.5, 445.125, 0.648), (669.5, 669.400, 0.396)]:
            i, = np.flatnonzero(grid['Vacuum Wavelength'][:] == wl)
            values.append(dict(centerNm=wl, widthNm=1, sourceIndex=int(i),
                               referenceNm=reference, alpha=power,
                               ssi=float(grid['SSI'][i]), uncertainty=float(grid['SSI_UNC'][i])))
        return values

def shutter_checks(bands, cases=None, order=24, spatial=96, digits=9):
    """Independent shutter integration via Gaussian time nodes, split at contacts."""
    tests = []
    nodes, weights = np.polynomial.legendre.leggauss(order)
    epochs = contacts('lander', 'CN+S', 'wgs84')
    if cases is None:
        cases = [
            (32100, 600, 0, 0, 200, False),
            (30864, 1200, 0, 0, 200, False),
            (30864, 1200, 0, 0, 200, True),
            (32100, 1200, 22, -16, 300, False),
            (22667, 1200, -16, 0, 325, False)]
    for middle, seconds, x, y, length, track in cases:
        fixed = point(middle, x, y)
        def power(t):
            sun = sample(t, 'lander', 'CN+S')[0]
            gain = pi*1.2**2*(AU/np.linalg.norm(sun))**2
            axis = point(t, x, y) if track else fixed
            fraction = bench(t, length, axis, n=spatial)[-2:]
            return gain * fraction * np.array([b['ssi']*b['widthNm'] for b in bands])
        lo, hi = middle-seconds/2, middle+seconds/2
        steps = [lo]+[t for t in epochs if lo<t<hi]+[hi]
        energy = np.zeros(2)
        for first, last in zip(steps, steps[1:]):
            if first >= epochs[1] and last <= epochs[2]:
                continue
            for node, weight in zip(nodes, weights):
                t = (first+last+node*(last-first))/2
                energy += power(t) * (last-first)/2 * weight
        three = (power(lo) + 4*power(middle) + power(hi))*seconds/6
        tests.append(dict(t=middle, x=x, y=y, length=length, shutter=seconds,
                          mount='follow' if track else 'fixed', utcBreaks=steps,
                          energy=energy.round(digits).tolist(), three=three.round(digits).tolist()))
    return tests


def contact_checks(bands):
    # Narrow intervals at C2/C3. Keep enough significant digits for a 1 s
    # exposure whose end falls only 0.214 s after the recovery of direct light.
    cases = [(t, width, 0, 0, 200, False) for t, width in [
        (22667, 1), (23260, 1200), (30264, 1200), (30265, 1200),
        (30280, 1200), (30864, 1), (30865, 1)]]
    cases += [(30280, 1200, 0, 0, 200, True)]
    return dict(utc=T0.date().isoformat(), site=[LON, LAT, RAD],
                correction='CN+S', shape='wgs84', wavelengthsNm=[b['centerNm'] for b in bands],
                units='microjoules', timeOrder=32, stripOrder=128,
                checks=shutter_checks(bands, cases, order=32, spatial=128, digits=16))

def make_grid():
    data = {'utc': T0.date().isoformat(), 'start': START, 'step': STEP, 'count': COUNT,
            'frame': FRAME, 'site': [LON, LAT, RAD],
            'columns': 'Sun[3] km, Earth[3] km, terrestrial pole[3] unit vector, ENU'}
    series = {}
    for station in SITES:
        for correction in CORRECTIONS:
            key = station + ':' + correction
            series[key] = []
            for t in range(START, START+COUNT*STEP, STEP):
                s, e, p = sample(t, station, correction)
                series[key].append([*s.round(6), *e.round(8), *p.round(13)])
    return {**data, 'series': series}


def get_horizons(cache):
    """Separate API and ephemeris solution for an independent implementation check."""
    url = 'https://ssd.jpl.nasa.gov/api/horizons.api?format=text&'
    common = {'EPHEM_TYPE': 'VECTORS',
              'CENTER': 'coord@301',
              'COORD_TYPE': 'CYLINDRICAL',
              'SITE_COORD': '61.8103,1643.556990278,551.914379418',
              'REF_SYSTEM': 'ICRF',
              'REF_PLANE': 'FRAME',
              'VEC_TABLE': '1',
              'VEC_LABELS': 'NO',
              'VEC_CORR': 'LT+S',
              'OUT_UNITS': 'KM-S',
              'TIME_TYPE': 'UT',
              'START_TIME': '2025-03-14 04:30',
              'STOP_TIME': '2025-03-14 10:00',
              'STEP_SIZE': '15 m',
              'CSV_FORMAT': 'YES',
              'OBJ_DATA': 'NO',
              'MAKE_EPHEM': 'YES'}
    times = list(range(16200, 36001, 900))
    records = {'utc': times}
    for target in ['10', '399']:
        fields = {'COMMAND': target, **common}
        query = urlencode({k: "'" + v + "'" for k, v in fields.items()})
        f = fetch(url+query, cache / ('horizons-' + target + '.txt'))
        result = f.read_text(encoding='utf-8')
        if not all(k in result for k in ('LT+S CORRECTED', 'MEAN_ME', '61.8103', 'ICRF', '$$SOE')):
            raise ValueError('Unexpected Horizons frame or response')
        segment = result.split('$$SOE')[1].split('$$EOE')[0].strip().splitlines()
        assert len(segment) == len(times)
        vectors = []
        for t, row in zip(times, segment):
            fields = row.split(',')
            assert abs(float(fields[0])-2460748.5-t/86400) < 1e-8
            v = LOCAL @ sp.pxform('J2000', FRAME, et(t)) @ np.asarray(fields[2:5], dtype=float)
            vectors.append(v)
        records[target] = vectors
    out = []
    for t, s, e in zip(times, records['10'], records['399']):
        a, b, _ = sample(t, 'lander', 'CN+S')
        err = [np.linalg.norm(s-a), np.linalg.norm(e-b),
               degrees(sp.vsep(a,s))*3600, degrees(sp.vsep(b,e))*3600,
               degrees(sp.vsep(s,e)-sp.vsep(a,b))*3600]
        out.append([t, round(degrees(sp.vsep(s,e)), 12), *np.round(err, 12)])
    print('Horizons maxima (km, km, arcsec, arcsec, arcsec)',
          np.abs(np.array(out)[:, 2:]).max(axis=0))
    return out


def verify_grid():
    out = {'contactsUtcSeconds': {}, 'checkpoints': {}, 'radiometry': samples()}
    for station in SITES:
        for correction in CORRECTIONS:
            key = station+':'+correction
            for shape in PHYS:
                tt = contacts(station, correction, shape)
                out['contactsUtcSeconds'][key+':'+shape] = tt
            out['checkpoints'][key] = [[t, *np.concatenate(sample(t, station, correction)).round(12)]
                for t in range(14737, 37440, 613)]
    return out


# The mission's shaded landing map is a separate, earlier observation.
# Keep publication pixels distinct from calibrated NAC sample coordinates.
NAC = 'https://pds.lroc.im-ldi.com/data/LRO-L-LROC-3-CDR-V1.0/LROLRC_1062C/DATA/ESM5/2025062/NAC/M1495619099'
LABELS = {
    'L': 'f93b3d7ce25d951b572b7225e9bce47813f93388a70040b34d161f7f5df71844',
    'R': '18d550ee1a42e673e40251acdc15ca3bb45abebc1cd448fa1c43a142ae9d828e',
}
PLATES = [
    ('https://www.lroc.im-ldi.com/ckeditor_assets/pictures/1491/content_M1495619099LR_mos.str01.320cm.1300p.png',
     '446e4a534f13573914268916caa924273c290e6eef1f0700f2852553a55d05b0', '320'),
    ('https://www.lroc.im-ldi.com/ckeditor_assets/pictures/1492/content_M1495619099LR_mos.str01.1300p_full_80cm.png',
     '723fee8f3281601fb24c5c4bc9ede7e44e3854a77d0cd09a7b15a8164a290449', '80'),
]


def landing(cache):
    import xml.etree.ElementTree as ET
    from PIL import Image
    from scipy.signal import correlate
    frames = []
    for side, digest in LABELS.items():
        url = NAC + side + 'C.xml'
        meta = ET.parse(fetch(url, cache / ('nac-'+side+'.xml'), digest))
        def field(key):
            return meta.find('.//{*}'+key).text
        ident = field('logical_identifier')
        assert ident.endswith('nac.m1495619099'+side.lower()+'c')
        times = [field(key+'_date_time') for key in ['start', 'stop']]
        frames.append(dict(id=ident, url=url, times=times))
    assert frames[0]['times'] == frames[1]['times']
    first, last = [datetime.fromisoformat(x.replace('Z','+00:00')) for x in times]
    solar = []
    for date in [first, first+(last-first)/2, last]:
        v = unit(sample((date-T0).total_seconds(), 'lander', 'CN+S')[0])
        solar.append(dict(utc=date.isoformat(timespec='microseconds').replace('+00:00','Z'),
                          enu=v.round(12).tolist()))
    big, detail = [np.asarray(Image.open(fetch(url, cache / ('lroc-'+code+'.png'), h)),
                              dtype=np.float64) for url, h, code in PLATES]
    assert big.shape == detail.shape == (1100,1100)
    # Fix the scale from the published widths. Match independent portions of
    # the lower field to avoid the white landing-site annotation. Avoid
    # padding the top edge, which continues outside the overview.
    small = detail.reshape(275,4,275,4).mean(axis=(1,3))
    targets = []
    for x, y, n in [(0,155,110), (175,175,100), (155,55,100), (62,50,157)]:
        template = small[y:y+n, x:x+n]
        ref = template - template.mean()
        ones = np.ones_like(ref)
        def corr(image, patch):
            return correlate(image, patch, mode='valid', method='fft')
        power = np.maximum(1., corr(big**2,ones) - corr(big,ones)**2 / n**2)
        score = corr(big,ref)/np.sqrt(power * (ref**2).sum())
        i, j = np.unravel_index(score.argmax(),score.shape)
        targets.append([x,y,n,int(j-x),int(i-y),round(float(score[i,j]),7)])
    assert all(t[3:5] == [128,-3] for t in targets)
    # A 64 x 64 array of byte-valued readings, copied as-is from the
    # published PNG. Keep only this small window in the interactive tool.
    return dict(frames=frames, solar=solar, fits=targets, widths=[4160,1040],
                start=518, pixels=detail[518:582,518:582].astype(int).tolist())


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--cache', type=Path, default=Path('eclipse-cache'))
    parser.add_argument('--out', type=Path, default=Path('eclipse-rebuilt'))
    parser.add_argument('--horizons', action='store_true')
    parser.add_argument('--landing', action='store_true')
    parser.add_argument('--contact-checks', action='store_true',
                        help='Only recompute the short illuminated intervals, offline')
    args = parser.parse_args()
    cache, out = args.cache, args.out
    if args.contact_checks:
        if args.landing or args.horizons:
            parser.error('Run --contact-checks separately from --landing and --horizons.')
        for name in [Path(path).name for path in KERNELS] + ['hsrs.nc']:
            if not (cache/name).is_file():
                parser.error('Missing offline input: ' + name)
    cache.mkdir(parents=True, exist_ok=True)
    out.mkdir(parents=True, exist_ok=True)
    for path, digest in KERNELS.items():
        sp.furnsh(str(fetch(ROOT+path, cache/Path(path).name, digest)))
    def write(name, record):
        raw = json.dumps(record, separators=(',', ':'), allow_nan=False).encode('ascii') + b'\n'
        (out/name).write_bytes(raw)
        print(sha256(raw).hexdigest(), name, len(raw))
    try:
        if args.contact_checks:
            write('contact-exposure.json', contact_checks(spectrum(cache)))
            return
        write('skies.json', {**make_grid(), 'bands': spectrum(cache)})
        write('checks.json', {**verify_grid(), 'shutters': shutter_checks(spectrum(cache))})
        if args.landing:
            write('landing.json', landing(cache))
        if args.horizons:
            write('horizons.json', get_horizons(cache))
    finally:
        sp.kclear()


if __name__ == '__main__':
    main()
