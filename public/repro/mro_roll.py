"""Rebuild MRO's reference geometry and the first SHARAD very-large roll.

Run with Python 3.11+, numpy, spiceypy. All inputs are public documents.
    python -m pip install numpy spiceypy
    python mro_roll.py --cache kernels --shape mro-assembly-v26.json --shape-only
    python mro_roll.py --cache kernels --shape mro-assembly-v26.json --output roll.json

Use reconstructed MRO NAV ephemeris and reconstructed attitude, HGA and
solar-array C-kernels. The kernels give reference positions and rotations,
not manufacturing tolerances, antenna gain, or measured radar brightness.
See sharad_vlr.py for independent radar processing and compare the scene
limits with Putzig et al., PSJ, 2025, DOI 10.3847/PSJ/addbe1, Fig. 4.
"""
from argparse import ArgumentParser
from datetime import datetime, timedelta
from hashlib import sha256
from pathlib import Path
from urllib.request import urlopen
import json
import shutil

import numpy as np
import spiceypy as sp

NAIF = 'https://naif.jpl.nasa.gov/pub/naif/'
MRO = NAIF + 'MRO/kernels/'
GEOM = ('https://pds-geosciences.wustl.edu/mro/mro-m-sharad-5-radargram-v2/'
        'mrosh_2101/data/geom/s_0785xx/s_07858301_geom.tab')
GEOM_SUM = '326c751da3730c855bb8407173f871396930c89dbef04724ae9d9e3e46cdcb03'
STRUCTURE = {
    MRO + 'lsk/naif0012.tls': '678e32bdb5a744117a467cd9601cd6b373f0e9bc9bbde1371d5eee39600a039b',
    MRO + 'fk/mro_v17.tf': '316dec65e809dd0e4961cfb447d563df104e290457afb06668f10d47292fb23f',
    MRO + 'sclk/MRO_SCLKSCET.00121.tsc': '3363d720b6013fa288111cc4f010f022b1edeb1e675f65669062f27d3d0f6cc7',
    MRO + 'spk/mro_struct_v11.bsp': '59f196c486d7d018e8ae872d9ddec15a4a8f4f7c3c7a5a008362c5db58d9dc32',
    MRO + 'ck/mro_hga_psp_230502_230508.bc': '5130decc61841c1b2203647c0edd13ca646d238ace6c8343141223a1a8b664c4',
}
MOTION = {
    MRO + 'ck/mro_sc_psp_230502_230508.bc': '9a21087390375d364aa4403c572ce06cff5ece7709f425cc1e907654e68c0e29',
    MRO + 'spk/mro_psp67.bsp': '91ff5edfebf0386584df39d81148d3a323a66b647d5644f111ee6e5404241098',
    MRO + 'spk/spk_mar097_050810_531009_p_v1.bsp': '61d64ef2d1ba97805b944fdacb7d6d71cea965e52b29fa685d5e63cafe059807',
    NAIF + 'generic_kernels/pck/pck00010.tpc': '59468328349aa730d18bf1f8d7e86efe6e40b75dfb921908f99321b3a7a701d2',
    MRO + 'spk/spk_de440_050810_531009_p_v1.bsp': 'fdf367f00d96b2095c43b760d7c952cb09ea96523aae55a6047a361d251c033e',
    MRO + 'ck/mro_sa_psp_230502_230508.bc': '9f847039a7dc28c63171674adbdb71178548c72f4f2b2c8f75fdca8e11e2fac3',
}
SC = 'MRO_SPACECRAFT'
REFERENCE = '2023-05-02T11:30:00'


def download(folder, source, digest):
    path = folder / source.split('/')[-1]
    if not path.exists():
        pending = path.with_suffix(path.suffix + '.part')
        with urlopen(source, timeout=180) as stream, pending.open('wb') as target:
            shutil.copyfileobj(stream, target)
        if sha256(pending.read_bytes()).hexdigest() != digest:
            raise ValueError('Changed or partial input: ' + source)
        pending.replace(path)
    elif sha256(path.read_bytes()).hexdigest() != digest:
        raise ValueError('Cache does not match this study: ' + path.name)
    return path


def load(folder, manifest):
    for url, digest in manifest.items():
        sp.furnsh(str(download(folder, url, digest)))


def clean(x, precision=10):
    return np.round(np.asarray(x), precision).tolist()


def assembly():
    """Offsets in metres. Rotation matrices operate on column vectors."""
    et = sp.str2et(REFERENCE)

    def xyz(body, parent=-74000, frame=SC):
        return clean(1000 * sp.spkpos(str(body), et, frame, 'NONE', str(parent))[0], 7)

    def wing(plus):
        frame, pivot, side = ('MRO_SAPX', -74313, 1) if plus else ('MRO_SAMX', -74323, -1)
        # FK Solar Array Gimbal Drive Frames. Zero angles do not put the
        # long edges parallel to the bus X axis. SAMX flips its Y/Z axes.
        rest = sp.pxform(frame + '_BASEPLATE', SC, et) @ np.diag([1, side, side])
        points = [xyz(pivot - n, pivot, frame) for n in range(2, 6)]
        world = np.array(xyz(pivot)) + (rest @ np.array(points).T).T
        return dict(frame=frame, pivot=xyz(pivot), pivotId=pivot, rest=clean(rest),
                    centre=xyz(pivot-1, pivot, frame), corners=points, zero=clean(world))

    px, mx = wing(True), wing(False)
    span = np.ptp(np.array(px['zero'] + mx['zero'])[:, 0])
    hga = dict(frame='MRO_HGA', pivotId=-74213, pivot=xyz(-74213),
               rest=clean(sp.pxform('MRO_HGA', SC, et)),
               centre=xyz(-74214, -74213, 'MRO_HGA'), diameter=3.0131,
               lga1=xyz(-74220, -74213, 'MRO_HGA'), lga2=xyz(-74230, -74213, 'MRO_HGA'),
               lga1Axis=clean(sp.pxform('MRO_LGA1', 'MRO_HGA', et)[:, 2]),
               lga2Axis=clean(sp.pxform('MRO_LGA2', 'MRO_HGA', et)[:, 2]))
    return dict(frame=SC, units='m', hgaUtc=REFERENCE + 'Z',
                geometry='zero SA gimbals, HGA sampled independently',
                sources=STRUCTURE, originFromCog=xyz(-74000, -74),
                px=px, mx=mx, spanM=round(float(span), 8),
                hga=hga, uhf=xyz(-74240),
                hirise=clean(sp.pxform('MRO_HIRISE_OPTICAL_AXIS', SC, et)),
                ctx=clean(sp.pxform('MRO_CTX', SC, et)))


# A right-handed orbital basis centered at the spacecraft, not a NAIF
# spacecraft frame. No atmospheric or terrain corrections to occultations.
FRAMES = ['MRO_SAPX', 'MRO_SAMX', 'MRO_HGA']


def unit(v):
    return v / np.linalg.norm(v)


def frame_state(et):
    r, v = sp.spkezr('-74', et, 'J2000', 'NONE', '499')[0].reshape(2, 3)
    z = -unit(r)
    y = unit(np.cross(z, v))
    x = np.cross(y, z)
    axes = np.array([x, y, z])
    bus = axes @ sp.pxform(SC, 'J2000', et)
    driven = [sp.pxform(part, SC, et) for part in FRAMES]
    rotations = np.array([sp.m2q(m)[[1, 2, 3, 0]] for m in [bus] + driven])
    return rotations, r


def interpolate(a, b, t):
    """Shortest-arc quaternion interpolation, including the near-zero case."""
    if (dot := a @ b) < 0:
        dot, b = -dot, -b
    if dot > 1-1e-10:
        return unit(a + t*(b-a))
    theta = np.arccos(dot)
    return (np.sin((1-t)*theta)*a + np.sin(t*theta)*b) / np.sin(theta)


def errors(exact, approx):
    # Relative rotation via the short chord of S^3. The factor 4 accounts
    # for both the half-angle identity and the quaternion double cover.
    chord = np.minimum(np.linalg.norm(exact - approx, axis=1),
                       np.linalg.norm(exact + approx, axis=1))
    return np.degrees(4*np.arcsin(chord/2))


def occultation(et0, et1, kind):
    window = sp.cell_double(2)
    sp.wninsd(et0, et1, window)
    contacts = sp.gfoclt(kind, 'MARS', 'ELLIPSOID', 'IAU_MARS',
                         'SUN', 'ELLIPSOID', 'IAU_SUN', 'CN+S', '-74', 10, window)
    if sp.wncard(contacts) != 1 or contacts[0] <= et0 or contacts[1] >= et1:
        raise ValueError('Unexpected Mars eclipse window')
    return [sp.et2utc(t, 'ISOC', 6) + 'Z' for t in contacts]


def check_coverage(begin, end):
    ids = []
    for i in range(sp.ktotal('CK')):
        path = sp.kdata(i, 'CK')[0]
        for key in sp.ckobj(path):
            cov = sp.ckcov(path, key, False, 'INTERVAL', 0, 'TDB')
            if not sp.wnincd(begin, end, cov):
                raise ValueError(f'Gap in attitude coverage for {key}')
            ids.append(int(key))
    if set(ids) != {-74000, -74312, -74313, -74322, -74323, -74212, -74213}:
        raise ValueError('Unexpected CK objects')
    return sorted(ids)


def native_times(et0, et1):
    """Type 3 CK record times, grouped by the four displayed frame chains.

    Read the encoded SCLK tag using CKGR03. Include both inner and outer
    drive records when the final frame depends on both. Do not take the
    rotational data directly from these low-level records. PXFORM still
    resolves the full, time-dependent SPICE frame chain below.
    """
    slots = {-74000: 0, -74312: 1, -74313: 1, -74322: 2, -74323: 2, -74212: 3, -74213: 3}
    times = [set() for _ in range(4)]
    start, stop = [sp.sce2c(-74, et) for et in (et0, et1)]
    for i in range(sp.ktotal('CK')):
        path = sp.kdata(i, 'CK')[0]
        handle = sp.dafopr(path)
        try:
            sp.dafbfs(handle)
            while sp.daffna():
                desc = sp.dafgs(5)
                dc, ic = sp.dafus(desc, 2, 6)
                if dc[0] > stop or dc[1] < start:
                    continue
                if ic[2] != 3:
                    raise ValueError('Review the updated CK record type')
                n = sp.cknr03(handle, desc)
                lo, hi = 1, n+1
                while lo < hi:
                    mid = (lo+hi)//2
                    if sp.ckgr03(handle, desc, mid)[0] <= start:
                        lo = mid+1
                    else:
                        hi = mid
                for j in range(lo, n+1):
                    tag = sp.ckgr03(handle, desc, j)[0]
                    if tag >= stop:
                        break
                    instant = datetime.fromisoformat(sp.et2utc(sp.sct2e(-74, tag), 'ISOC', 6))
                    times[slots[ic[0]]].add(instant)
        finally:
            sp.dafcls(handle)
    return times


def simplify(t, q, deg):
    """Keep points by measuring actual orientation differences on the input
    grid. A final check at other times is still necessary."""
    keep = {0, len(t)-1}
    stack = [(0, len(t)-1)]
    while stack:
        i, j = stack.pop()
        if j <= i+1:
            continue
        a, b = q[i], q[j]
        mu = ((t[i+1:j]-t[i]) / (t[j]-t[i]))[:, None]
        dot = a @ b
        if dot < 0:
            b = -b
        omega = np.arccos(min(abs(dot), 1.0))
        if omega < 1e-5:
            estimate = (1-mu)*a + mu*b
        else:
            estimate = (np.sin((1-mu)*omega)*a + np.sin(mu*omega)*b) / np.sin(omega)
        e = errors(q[i+1:j], estimate)
        if e.max() > deg:
            m = i + 1 + int(e.argmax())
            keep.add(m)
            stack.extend([(i, m), (m, j)])
    return sorted(keep)


def adaptive(epoch, times, frame):
    # Extra regular time points resolve the curved path of a two-axis
    # mechanism and the movement of the local orbital basis.
    dt = np.array([int(round((x-epoch).total_seconds()*1e6)) for x in sorted(times)])
    if np.min(np.diff(dt)) <= 0:
        raise ValueError('Time resolution error')
    def rotation(utc):
        et = sp.str2et(utc.isoformat())
        if frame == SC:
            return frame_state(et)[0][0]
        return sp.m2q(sp.pxform(frame, SC, et))[[1, 2, 3, 0]]
    q = np.array([rotation(t) for t in sorted(times)])
    kept = simplify(dt, q, 0.00005)
    seq = np.column_stack((dt[kept], np.rint(q[kept] * 1e8).astype(np.int64)))
    print(frame, len(dt), 'reference times;', len(kept), 'kept')
    return seq


def at(seq, us):
    i = min(max(0, np.searchsorted(seq[:, 0], us, side='right')-1), len(seq)-2)
    a, b = seq[i:i+2]
    return interpolate(unit(a[1:]), unit(b[1:]), (us-a[0])/(b[0]-a[0]))


def roll(path, layout):
    begin = '2023-05-02T11:05:00'
    end = '2023-05-02T12:00:00'
    et0, et1 = map(sp.str2et, (begin, end))
    duration = int(round(et1-et0))
    coverage = check_coverage(et0, et1)
    epoch = datetime.fromisoformat(begin)
    records = native_times(et0, et1)
    assert all(records)
    regular = {epoch+timedelta(seconds=i/2) for i in range(2*duration+1)}
    streams = [adaptive(epoch, rec | regular, frame) for rec, frame in zip(records, [SC]+FRAMES)]
    # Compare with a separate trajectory on a regular one-second UTC grid.
    step = 1
    times = np.arange(0, duration + 1, step)
    states = [frame_state(sp.str2et((epoch + timedelta(seconds=int(t))).isoformat()))
              for t in times]
    # Export quantized values, normalize each at run time like the browser.
    q = np.rint(np.array([r[0] for r in states])*1e8).astype(np.int32)
    sequence = q / np.linalg.norm(q, axis=2)[:, :, None]
    traces = path.read_text(encoding='ascii').splitlines()
    direct, sampled, uniform, residuals = [], [], [], []
    for i, row in enumerate(traces):
        col, time, lat, lon, _, radius, *_ = row.split(',')
        if int(col) != i+1:
            raise ValueError('GEOM columns out of order')
        et = sp.str2et(time)
        exact, r = frame_state(et)
        s = (datetime.fromisoformat(time) - epoch).total_seconds() / step
        est = np.array([interpolate(a, b, s-int(s))
                        for a, b in zip(sequence[int(s)], sequence[int(s)+1])])
        direct.append(exact)
        uniform.append(est)
        sampled.append(np.array([at(row, round(s * 1e6)) for row in streams]))
        state = sp.pxform('J2000', 'IAU_MARS', et) @ r
        rad, lam, phi = sp.reclat(state)
        residuals.append([np.degrees(phi)-float(lat), np.degrees(lam)%360-float(lon),
                          (rad-float(radius))*1e3])
    delta = np.array([errors(a, b) for a, b in zip(direct, sampled)])
    sparse = np.array([errors(a, b) for a, b in zip(direct, uniform)])
    print('attitude error (deg), max and RMS', np.max(delta, axis=0), np.mean(delta**2, axis=0)**.5)
    print('GEOM absolute differences in deg, deg, metres', np.max(np.abs(residuals), axis=0))
    between = []
    for i in range(duration):
        time = (epoch+timedelta(seconds=i+.25)).isoformat()
        instant, _ = frame_state(sp.str2et(time))
        between.append(errors(instant, np.array([at(row, i*1000000+250000) for row in streams])))
    between = np.asarray(between)
    print('At second + 0.25 outside regular grid', between.max(axis=0))
    controls = sorted(set([0, 1232, len(traces)-1] +
        [*range(17, len(traces), 457)] + np.argmax(delta, axis=0).tolist() + np.argmax(sparse, axis=0).tolist()))
    radar = dict(geometry=GEOM, sha256=GEOM_SUM, count=len(traces),
                 begin=traces[0].split(',')[1]+'Z', end=traces[-1].split(',')[1]+'Z',
                 frame='IAU_MARS', pck='pck00010.tpc', position='-74 relative to 499 NONE',
                 residualFields=['latitudeDeg', 'eastLongitudeDeg', 'orbiterRadiusM'],
                 maxAbs=clean(np.max(np.abs(residuals), axis=0)),
                 mean=clean(np.mean(residuals, axis=0)),
                 maxUniformDeg=clean(sparse.max(axis=0)), maxUniformColumn=(sparse.argmax(axis=0)+1).tolist(),
                 maxRotationDeg=clean(np.max(delta, axis=0)),
                 rmsRotationDeg=clean(np.mean(delta**2, axis=0)**.5),
                 check=[dict(column=i+1, utc=traces[i].split(',')[1]+'Z',
                             quaternions=clean(direct[i], 12),
                             spiceMinusGeom=clean(residuals[i])) for i in controls])
    return dict(version=1, sources=STRUCTURE | MOTION, coverage=coverage,
                fromUtc=begin+'Z', toUtc=end+'Z', order='xyzw', timeUnit='us',
                frames=[SC] + FRAMES, rotationScale=100000000,
                streams=[r.tolist() for r in streams], recordCounts=[len(r) for r in records],
                betweenCount=len(between), maxBetweenDeg=clean(between.max(axis=0)),
                orbit='X transverse velocity, Z to Mars center, Y = Z cross X (J2000, geometric)',
                shadow=dict(any=occultation(et0, et1, 'ANY'), full=occultation(et0, et1, 'FULL')),
                hiriseAxis=np.asarray(layout['hirise'])[:,2].tolist(), radar=radar)


def write(path, obj, pretty=False):
    path.parent.mkdir(parents=True, exist_ok=True)
    body = json.dumps(obj, allow_nan=False, indent=2 if pretty else None,
                      separators=None if pretty else (',', ':'))
    path.write_text(body+'\n', encoding='utf-8', newline='\n')


if __name__ == '__main__':
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('--cache', type=Path, default=Path('kernels'))
    parser.add_argument('--shape', type=Path, default=Path('mro-assembly-v26.json'))
    parser.add_argument('--shape-only', action='store_true')
    parser.add_argument('--output', type=Path, default=Path('roll.json'))
    args = parser.parse_args()
    args.cache.mkdir(parents=True, exist_ok=True)
    try:
        load(args.cache, STRUCTURE)
        layout = assembly()
        write(args.shape, layout, pretty=True)
        print('MRO zero-angle array span (m)', layout['spanM'])
        if not args.shape_only:
            load(args.cache, MOTION)
            write(args.output, roll(download(args.cache, GEOM, GEOM_SUM), layout))
    finally:
        sp.kclear()
