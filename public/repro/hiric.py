#!/usr/bin/env python3
"""Tianwen-1 / HiRIC geometry, 3I/ATLAS. Python 3.10+, standard library.

    python hiric.py --check geometry.json
    python hiric.py --cache observations --fetch --check geometry.json
    python hiric.py --cache observations --output my-geometry.json
    python hiric.py --cache observations --urls

The first command is an offline calculation with the compact product. The
second retrieves missing source files and checks all numerical fields. Set
HIRIC_CONTACT to your contact URL/email for new requests to JPL's service.
The third uses locally cached original files. The fourth prints source URLs.
Horizons updates solutions. A new orbit is not silently used as the old one.

Thanks to the Tianwen-1 MOMAG team, University of Science and Technology of
China. For calibration and use, cite Wang et al. 2023 (10.26464/epp2023028),
Zou et al. 2023 (10.1007/s11431-023-2401-2), and Wang et al. 2024
(10.1029/2023JA031757). The input day files are not redistributed.
Observer dates and camera scale: Ren et al., ApJL 1003, L10 (2026),
10.3847/2041-8213/ae61b3, author manuscript arXiv:2603.10350v3 Table 1.
Ephemerides: NASA/JPL Solar System Dynamics, Horizons. Fair use policy:
https://ssd-api.jpl.nasa.gov/doc/index.php . The website uses local data only.
"""
from __future__ import annotations

import argparse
import bisect
import csv
import datetime as dt
import hashlib
import json
import math
import os
import re
import sys
import urllib.parse
import urllib.request
from pathlib import Path

DATES = ('2025-09-30T16:00', '2025-10-01T16:00', '2025-10-03T05:47')
# Ren et al., Table 1, in order: r_h [au], Delta [au], alpha, plane angle [deg].
PAPER = [[1.716, .231, 39., -35.6], [1.694, .208, 40.6, -40.4], [1.660, .194, 48.9, -44.3]]
PIXEL = 1.94  # arcsec, quoted scale, not an astrometric fit for a given image
C = 299792.458  # km/s
AU = 149597870.7
ARC = 180 / math.pi * 3600
TEAM = 'https://space.ustc.edu.cn/dreams/tw1_momag/'
API = 'https://ssd.jpl.nasa.gov/api/horizons.api'
CAL = ['10.26464/epp2023028', '10.1007/s11431-023-2401-2', '10.1029/2023JA031757']
FILES = {
    'TW1_MOMAG_MSO_01Hz_20250930_2C_v03r02.dat':
        'bf594a6ae99a262def3a86de8c0bece2ccfcee3b4d0e025d45da300f1e71e698',
    'TW1_MOMAG_MSO_01Hz_20251001_2C_v03.dat':
        '5e5aa7fa7e6c60e963555fe949ac9b70043fe934165a81b8fd443a144d61edfe',
    'TW1_MOMAG_MSO_01Hz_20251003_2C_v03.dat':
        '94f2fee6c222cb5821931d4a352f60e95e17d7203358f13b309b91eecfc2a9f4',
}
START = -180
HSTEP = 30
OFFSETS = list(range(START, 91, HSTEP))
KNOTS = list(range(-30, 61, 10))
NAMES = {'sun': '10', 'mars': '499', 'comet': 'DES=2025 N1;'}
SOLUTION = dict(orbit='JPL#55', record=90004939, solved='2026-Oct-21_09:51:09',
                arc=['2025-10-03', '2026-10-16'], observations=117, note='Temporary solution to support JWST Program 13145',
                mars='mar099', sun='DE441', api='1.2')


def require(ok, msg):
    if not ok:
        raise ValueError(msg)


def second(iso):
    return dt.datetime.fromisoformat(iso).replace(tzinfo=dt.timezone.utc).timestamp()


def query(name):
    obs = name == 'observer'
    times = [second(t) + s for t in DATES for s in ([0] if obs else OFFSETS)]
    days = [t / 86400 + 2440587.5 for t in times]
    req = dict(COMMAND=NAMES.get(name, NAMES['comet']), MAKE_EPHEM='YES',
               EPHEM_TYPE='OBSERVER' if obs else 'VECTORS',
               CENTER='500@499' if obs else '500@0',
               TLIST=' '.join(str(d) if obs else f'{d:.9f}' for d in days),
               TLIST_TYPE='JD', TIME_TYPE='UT')
    if obs:
        req.update(ANG_FORMAT='DEG', CSV_FORMAT='YES', EXTRA_PREC='YES', QUANTITIES='1,3,19,20,23,24,27,28,47')
    else:
        req.update(REF_SYSTEM='ICRF', REF_PLANE='FRAME', OUT_UNITS='KM-S', VEC_TABLE='2',
                   VEC_CORR='NONE', CSV_FORMAT='YES', OBJ_DATA='YES')
    return API + '?' + urllib.parse.urlencode({'format': 'json', **{k: "'" + v + "'" for k, v in req.items()}})


def urls():
    table = {'hiric-horizons.json': query('observer')}
    table.update({f'vec-{k}.json': query(k) for k in NAMES})
    table.update({name: TEAM + 'fetch.php?datafile=' + name for name in FILES})
    return table


def read(cache, name, fetch):
    path = cache / name
    if path.is_file():
        data = path.read_bytes()
    else:
        require(fetch, f'Missing {name}. Use --fetch or add the named file to --cache.')
        url = urls()[name]
        contact = os.environ.get('HIRIC_CONTACT', '').strip()
        if url.startswith(API):
            require(re.fullmatch(r'[\x21-\x7e]{4,192}', contact) and
                    (contact.startswith('https://') or '@' in contact),
                    'For the JPL API set HIRIC_CONTACT to your contact URL or email.')
        ua = 'Orbital-HiRIC/1.0' + (f' ({contact})' if url.startswith(API) else '')
        # One sequential request per missing file. No retry on errors.
        with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': ua}), timeout=90) as h:
            data = h.read(16_000_001)
        require(len(data) <= 16_000_000, f'{name} unexpectedly large')
    if name in FILES:
        require(hashlib.sha256(data).hexdigest() == FILES[name], f'{name}: checksum or version changed')
    else:
        obj = json.loads(data)
        require('$$SOE' in obj.get('result', '') and not obj.get('error'), obj.get('error', 'No ephemeris'))
    if not path.exists():
        cache.mkdir(exist_ok=True, parents=True)
        with path.open('xb') as h:
            h.write(data)
    return data


def table(data, name):
    obj = json.loads(data)
    require(obj['signature'] == dict(source='NASA/JPL Horizons API', version=SOLUTION['api']),
            f'{name}: Horizons API signature changed')
    text = obj['result']
    src = {'observer': 'JPL#55', 'comet': 'JPL#55', 'mars': 'mar099', 'sun': 'DE441'}[name]
    require(re.search(r'Target body name: .+\{source: ' + src + r'\}', text), f'{name}: orbit source changed')
    if name in ('comet', 'observer'):
        for s in ('ATLAS (C/2025 N1)', SOLUTION['solved'], 'Rec #:90004939', '# obs: 117 ',
                  '2025-10-03 to 2026-10-16', SOLUTION['note']):
            require(s in text, 'Different JPL solution. Keep the original cache. See --check for the saved case.')
    if name == 'observer':
        require('Center body name: Mars (499)' in text and 'Center-site name: BODYCENTRIC' in text
                and 'Date__(UT)' in text and 'R.A.___(ICRF)' in text
                and 'DEC____(ICRF)' in text and 'Sky_motion' in text, 'Observer definitions')
    else:
        for s in ('Center body name: Solar System Barycenter (0)', 'Reference frame : ICRF',
                  'Output units    : KM-S', 'Output type     : GEOMETRIC cartesian states',
                  'JDUT ,', 'Calendar Date (UT )'):
            require(s in text, f'{name}: {s}')
    rows = list(csv.reader(text.split('$$SOE')[1].split('$$EOE')[0].strip().splitlines()))
    shape = len(DATES) if name == 'observer' else len(DATES) * len(OFFSETS)
    require(len(rows) == shape, f'{name}: row count')
    if name == 'observer':
        out = []
        for t, r in zip(DATES, rows):
            stamp = t.replace('-09-', '-Sep-').replace('-10-', '-Oct-').replace('T', ' ')
            require(r[0].strip() == stamp + ':00.000', 'Observer epoch')
            a, b, c, d, e, f, g = (float(r[i]) for i in [3, 4, 7, 9, 13, 16, 17])
            out.append(dict(ra=a, dec=b, sunAU=c, marsAU=d, phase=e, plane=f, apparentRate=g))
        return out
    out = []
    for j, r in enumerate(rows):
        t = DATES[j // len(OFFSETS)]
        stamp = second(t) + OFFSETS[j % len(OFFSETS)]
        require(abs((float(r[0]) - 2440587.5) * 86400 - stamp) < .00012, 'Vector epoch')
        v = list(map(float, r[2:8]))
        require(len(v) == 6 and all(map(math.isfinite, v)), f'{name}: finite state')
        out.append(v)
    return [out[i:i + len(OFFSETS)] for i in range(0, shape, len(OFFSETS))]


def add(a, b):
    return [x + y for x, y in zip(a, b)]


def sub(a, b):
    return [x - y for x, y in zip(a, b)]


def scale(a, f):
    return [x * f for x in a]


def unit(a):
    return scale(a, 1 / math.hypot(*a))


def cross(a, b):
    x, y, z = a
    i, j, k = b
    return [y*k-z*j, z*i-x*k, x*j-y*i]


def angle(a, b):
    return ARC * math.atan2(math.hypot(*cross(a, b)), sum(i * j for i, j in zip(a, b)))


def lerp(x, y, u):
    return add(x, scale(sub(y, x), u))


def positions(data, epoch):
    """Only retain interpolated positions, bracket offsets and aggregate diagnostics."""
    rows = []
    all_count = 0
    header = []
    base = second(epoch)
    for raw in data.splitlines():
        if raw.startswith(b'##'):
            header.append(raw.decode('utf-8'))
            continue
        if not raw.strip():
            continue
        all_count += 1
        ms = round((second(raw[:26].decode('ascii')) - base) * 1000)
        if not -40_000 < ms < 70_000:
            continue
        r = raw.split()
        require(len(r) == 12 and r[1] == b'01', '1 Hz record format')
        flag = r[-1].decode()
        rows.append((ms, flag, [float(x) for x in r[5:8]] if flag == '00' else None))
    text = '\n'.join(header)
    for key in ('##CoordinateSystem = MSO', '##DataLevel = 2C', '##DataRate = 1Hz',
                'Position_MSO (x,y,z) (km)', 'OBT (UTC)', f'##DataLines = {all_count}'):
        require(key in text, key)
    require(all(998 <= y[0] - x[0] <= 1002 for x, y in zip(rows, rows[1:])), 'MOMAG time grid')
    good = [(t, x) for t, flag, x in rows if flag == '00']
    window = [(t, f) for t, f, x in rows if -30000 <= t < 60000]
    require(len(window) == 90 and all(f in ['00', '05'] for t, f in window), 'MOMAG flags')
    grid = []
    for k in KNOTS:
        ms = 1000 * k
        i = bisect.bisect_left([t for t, x in good], ms)
        (a, x), (b, y) = good[i-1:i+1]
        require(a <= ms <= b and b - a <= 2002, 'No close pair of valid positions')
        q = lerp(x, y, (ms - a) / (b - a))
        require(12000 < math.hypot(*q) < 16000, 'MSO km range')
        grid.append([a - ms, b - ms] + [round(v, 3) for v in q])
    error = [math.dist(interpolate(grid, ms / 1000), pos) * 1000 for ms, pos in good if -30000 <= ms < 60000]
    return dict(positions=grid, bad05ms=[t for t, flag in window if flag == '05'],
                maxGridErrorM=round(max(error), 3), rows=all_count)


def interpolate(grid, t):
    require(-30 <= t <= 60, 'Position outside interval')
    u = (t + 30) / 10
    i = min(int(u), len(grid) - 2)
    return lerp(grid[i][2:], grid[i+1][2:], u - i)


def ephemeris(series, t, first):
    """Hermite interpolation of barycentric positions and velocities [km, km/s]."""
    u = (t - first) / HSTEP
    require(0 <= u <= len(series) - 1, 'No extrapolation')
    i = min(int(u), len(series) - 2)
    u -= i
    a, b = series[i], series[i+1]
    v = []
    w = []
    for x, y, dx, dy in zip(a[:3], b[:3], a[3:], b[3:]):
        m = (y-x)/HSTEP
        c2 = 3*m-2*dx-dy
        c3 = dx+dy-2*m
        v.append(x+HSTEP*u*(dx+u*(c2+u*c3)))
        w.append(dx+u*(2*c2+3*u*c3))
    return v, w


def direction(e, t, orbiter):
    m, mv = ephemeris(e['mars'], t, -30)
    s, sv = ephemeris(e['sun'], t, -30)
    observer = m
    if orbiter:
        x = unit(sub(s, m))
        z = unit(cross(x, sub(sv, mv)))
        y = cross(z, x)
        for axis, offset in zip((x, y, z), interpolate(e['positions'], t)):
            observer = add(observer, scale(axis, offset))
    return retarded(e['comet'], -150, t, observer)


def retarded(comet, first, t, observer):
    # Mars-only observer table is NOT used to supply light time.
    tau = 100.
    for _ in range(8):
        c, _ = ephemeris(comet, t - tau, first)
        rel = sub(c, observer)
        new = math.hypot(*rel) / C
        if abs(new - tau) < 1e-10:
            return rel
        tau = new
    raise ValueError('Light time did not converge')


def settings(e, nodes):
    """Three independent mistakes, all for Mars center on 2025-10-03.

    Same clock digits read on TDB instead of UTC. Use the NAIF naif0012.tls
    DELTET approximation at the earlier (TDB) epoch, including 37 s TAI-UTC.
    ECLIPJ2000 uses the J2000 obliquity 84381.448 arcsec. No new API calls.
    """
    require(e['utcMinute'] == DATES[2], 'Settings epoch')
    tdb = second(DATES[2]) - second('2000-01-01T12:00')
    mean = 6.239996 + 1.99096871e-7 * tdb
    shift = 37 + 32.184 + 1.657e-3 * math.sin(mean + .01671 * math.sin(mean))
    early, _ = ephemeris(nodes['marsPrior'] + e['mars'], -shift, -90)
    moved = retarded([nodes['cometPrior']] + e['comet'], -180, -shift, early)
    correct = direction(e, 0, False)
    geometric = sub(nodes['cometNow'][:3], e['mars'][1][:3])
    eps = 84381.448 / ARC
    x, y, z = geometric
    tilted = [x, math.cos(eps)*y + math.sin(eps)*z, math.cos(eps)*z - math.sin(eps)*y]
    result = dict(earlierSeconds=shift, timeArcsec=angle(correct, moved),
                  geometricArcsec=angle(correct, geometric), planeDeg=angle(geometric, tilted)/3600)
    return {k: round(v, 8) for k, v in result.items()}


def calculate(e):
    ref = e['horizons']
    ra, dec = map(math.radians, (ref['ra'], ref['dec']))
    u = [math.cos(dec)*math.cos(ra), math.cos(dec)*math.sin(ra), math.sin(dec)]
    m, sc = (direction(e, 0, f) for f in (False, True))
    err = angle(m, u)
    km = math.hypot(*m) - ref['marsAU'] * AU
    require(err < .00004 and abs(km) < .005, 'Mars observer cross-check')
    p = e['paper']
    for key, x, tol in zip(['sunAU', 'marsAU', 'phase', 'plane'], p, [.0005, .0005, .05, .05]):
        require(abs(ref[key]-x) <= tol, 'Outside rounding of published geometry: ' + key)
    obj = dict(parallaxArcsec=angle(m, sc), marsCheckArcsec=err, marsCheckKm=km)
    for tag, flag, ray in [('mars', False, m), ('spacecraft', True, sc)]:
        d = math.hypot(*ray)
        obj[tag] = dict(distanceKm=round(d, 5), lightSeconds=round(d/C, 9),
                        raDeg=round(math.degrees(math.atan2(ray[1], ray[0])) % 360, 9),
                        decDeg=round(math.degrees(math.asin(ray[2]/d)), 9),
                        sweep30=round(angle(ray, direction(e, 30, flag)) / PIXEL, 9),
                        smear134=round(angle(ray, direction(e, 1.34, flag)) / PIXEL, 9),
                        time30=round(angle(ray, direction(e, -30, flag)) / PIXEL, 9))
    return {k: (round(v, 9) if isinstance(v, float) else v) for k, v in obj.items()}


def build(cache, fetch):
    data = {name: read(cache, name, fetch) for name in urls()}
    ref = table(data['hiric-horizons.json'], 'observer')
    states = {k: table(data['vec-' + k + '.json'], k) for k in NAMES}
    def rounded(q):
        return [round(x, 6 if j < 3 else 11) for j, x in enumerate(q)]
    epochs = []
    for i, file in enumerate(FILES):
        e = dict(utcMinute=DATES[i], paper=PAPER[i], horizons=ref[i],
                 file=file, sha256=FILES[file], **positions(data[file], DATES[i]))
        for key in NAMES:
            # Retain 5 comet nodes at emission, 4 observer nodes at reception.
            raw = states[key][i][1:6] if key == 'comet' else states[key][i][5:9]
            e[key] = [rounded(q) for q in raw]
        e['control'] = calculate(e)
        epochs.append(e)
    nodes = dict(marsPrior=[rounded(q) for q in states['mars'][2][3:5]],
                 cometPrior=rounded(states['comet'][2][0]), cometNow=rounded(states['comet'][2][6]))
    nodes['control'] = settings(epochs[2], nodes)
    return dict(version=1, checkedOn='2026-12-27', solution=SOLUTION, pixelArcsec=PIXEL,
                paper='10.3847/2041-8213/ae61b3', article='2603.10350v3', calibration=CAL,
                momag=TEAM, epochs=epochs, settings=nodes)


def compare(a, b, field='root'):
    if isinstance(a, dict):
        require(a.keys() == b.keys(), field + ' keys')
        for k, value in a.items():
            compare(value, b[k], field + '.' + k)
    elif isinstance(a, list):
        require(len(a) == len(b), field + ' length')
        for i, (x, y) in enumerate(zip(a, b)):
            compare(x, y, field + f'[{i}]')
    elif isinstance(a, float):
        require(abs(a-b) <= 1e-8, field + ' mismatch')
    else:
        require(a == b, field + ' mismatch')


def check(product):
    require(product['solution'] == SOLUTION and product['pixelArcsec'] == PIXEL and
            product['version'] == 1 and len(product['epochs']) == 3, 'Edition mismatch')
    for i, e in enumerate(product['epochs']):
        require(e['utcMinute'] == DATES[i] and e['paper'] == PAPER[i], 'Table 1 mismatch')
        require(e['sha256'] == FILES[e['file']] and e['maxGridErrorM'] < 8, 'Track provenance')
        result = calculate(e)
        compare(result, e['control'])
        for t in range(-30, 61):
            for flag in (False, True):
                direction(e, t, flag)
        print(e['utcMinute'], json.dumps(result, ensure_ascii=False))
    options = settings(product['epochs'][2], product['settings'])
    compare(options, product['settings']['control'])
    print('Mars center | 2025-10-03 | isolated changes', json.dumps(options))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--cache', type=Path, help='Directory containing the seven input files')
    parser.add_argument('--fetch', action='store_true', help='Download only missing originals')
    parser.add_argument('--output', type=Path, help='Write rebuilt product to a new file')
    parser.add_argument('--check', type=Path, help='Verify stored geometry, optionally against sources')
    parser.add_argument('--urls', action='store_true', help='Show required filenames and URLs')
    args = parser.parse_args()
    if args.urls:
        for name, url in urls().items():
            print(name, url)
        return
    if not args.check and not args.output:
        parser.error('Specify --check, --output or --urls.')
    if not args.cache and (args.fetch or args.output):
        parser.error('Set --cache to a directory for rebuilding the product.')
    stored = json.loads(args.check.read_bytes()) if args.check else None
    product = build(args.cache, args.fetch) if args.cache else stored
    check(product)
    if stored and args.cache:
        compare(product, stored)
    if args.output:
        with args.output.open('xb') as out:
            out.write((json.dumps(product, separators=(',', ':'), allow_nan=False) + '\n').encode())


if __name__ == '__main__':
    try:
        main()
    except (ValueError, OSError) as exc:
        sys.exit(str(exc))
