"""Recompute SHARAD VLR1 from PDS, following Putzig et al. (2025), Fig. 4 and Appendix.

Python 3.10+, NumPy and Pillow. Run in an empty working folder.

  python -m pip install numpy pillow
  python sharad_vlr.py --cache originals --output results
  python sharad_vlr.py --cache originals --output check --offline

The first run retrieves six sets of PDS products and the combined, left and
right simulation planes for 7858301 (about 720 MB in all). Use --stats-only
to skip the 272 MB simulation raster, previews, binary traces and profiles.
--csv exports one row per focal trace. --verify FILE checks input sizes and
SHA-256 against a previously generated sources.json. No SPICE files required.

Observation IDs and roll categories come from Fig. 4, not from interpreting
antenna gain as attitude. The published paper does not specify exact track
splices, edge treatment or delay rounding. These choices are recorded below.
"""

import argparse
import csv
import hashlib
import json
from pathlib import Path
import shutil
import struct
import urllib.request
import xml.etree.ElementTree as ET
import zlib

import numpy as np


VLR = '7858301'
ZERO = ('5725702', '7822602', '2028301')
MODERATE = ('8020401', '7787101')
OBSERVATIONS = (VLR, *ZERO, *MODERATE)
ROOT = 'https://pds-geosciences.wustl.edu/mro/'
RADAR = ROOT + 'mro-m-sharad-5-radargram-v2/mrosh_2101/'
SIM = ROOT + 'urn-nasa-pds-mro_sharad_simulations/'
LINES = 3600
FIRST, LAST = 900, 2899  # inclusive 0-based archive lines
LENGTH = LAST - FIRST + 1
STEP_US = 0.0375
NOISE_OFFSET = int(10 / STEP_US)
HALF = 100
BLOCK = 128
MARS_KM = 3389.5
INPUTS = ('rgram.xml', 'geom.xml', 'rtrn.xml', 'geom.tab', 'rtrn.csv', 'rgram.img')


def product(obs, kind):
    stem = 's_' + obs.zfill(8)
    name = stem + '_' + kind
    axes = stem[:6] + 'xx/'
    if kind.startswith(('rtrn', 'sim')):
        url = SIM + 'data/' + axes + stem + '/' + name
    else:
        url = RADAR + 'data/' + kind.split('.')[0] + '/' + axes + name
    return name, url


def sha256(path):
    digest = hashlib.sha256()
    with path.open('rb') as source:
        for part in iter(lambda: source.read(1 << 20), b''):
            digest.update(part)
    return digest.hexdigest()


def require(ok, message):
    if not ok:
        raise ValueError(message)


def write_json(path, value):
    path.write_text(json.dumps(value, indent=2, allow_nan=False, ensure_ascii=False) + '\n',
                    encoding='utf-8', newline='\n')


def acquire(options):
    """Keep original files untouched. A failed download never becomes an input."""
    options.cache.mkdir(parents=True, exist_ok=True)
    expected = {}
    if options.verify:
        meta = json.loads(options.verify.read_text(encoding='utf-8'))
        expected = {r['name']: r for r in meta['inputs']}
    sources, files = [], {}
    for obs in OBSERVATIONS:
        kinds = INPUTS
        if obs == VLR and not options.stats_only:
            kinds += ('sim.xml', 'sim.img')
        files[obs] = {}
        for kind in kinds:
            name, url = product(obs, kind)
            path = options.cache / name
            if not path.exists():
                if options.offline:
                    raise FileNotFoundError(name)
                print('Downloading', name, flush=True)
                partial = path.with_suffix(path.suffix + '.part')
                request = urllib.request.Request(url, headers={'User-Agent': 'Orbital SHARAD study'})
                with urllib.request.urlopen(request, timeout=120) as response:
                    require(response.status == 200 and 'html' not in response.headers.get_content_type(),
                            'PDS did not return ' + name)
                    length = response.headers.get('Content-Length')
                    with partial.open('wb') as out:
                        shutil.copyfileobj(response, out, 1 << 20)
                require(not length or partial.stat().st_size == int(length), 'Truncated file ' + name)
                partial.replace(path)
            record = {'name': name, 'url': url, 'bytes': path.stat().st_size, 'sha256': sha256(path)}
            if options.verify:
                require(record == expected.get(name), 'Input differs from the snapshot: ' + name)
            sources.append(record)
            files[obs][kind] = path
    return sources, files


def read_labels(files, count, start, end):
    """Validate byte order, product identity, timing, dimensions and plane order."""
    for kind in ('geom', 'rgram', 'rtrn', 'sim'):
        if kind + '.xml' not in files:
            continue
        root = ET.parse(files[kind + '.xml']).getroot()
        raw = files[kind + {'geom': '.tab', 'rtrn': '.csv'}.get(kind, '.img')]
        name = raw.name
        require(root.findtext('.//{*}file_name') == name, 'Wrong label for ' + name)
        require(root.findtext('.//{*}start_date_time') == start and
                root.findtext('.//{*}stop_date_time') == end, 'UTC endpoints differ for ' + name)
        if kind in ('geom', 'rtrn'):
            require(int(root.findtext('.//{*}records')) == count, 'Row count differs for ' + name)
            continue
        planes = root.findall('.//{*}Array_2D_Image')
        require(len(planes) == (1 if kind == 'rgram' else 3), 'Plane count differs for ' + name)
        if kind == 'sim':
            require([plane.findtext('{*}local_identifier') for plane in planes] ==
                    ['Left_Side_Clutter_Simulation', 'Right_Side_Clutter_Simulation',
                     'Combined_Clutter_Simulation'], 'Wrong simulation planes')
        plane_bytes = LINES * count * 4
        for i, plane in enumerate(planes):
            order = plane.findtext('{*}axis_index_order')
            dtype = plane.findtext('.//{*}data_type')
            shape = [(axis.findtext('{*}axis_name'), int(axis.findtext('{*}elements')))
                     for axis in plane.findall('{*}Axis_Array')]
            require(order == 'Last Index Fastest' and dtype == 'IEEE754LSBSingle'
                    and shape == [('Line', LINES), ('Sample', count)]
                    and int(plane.findtext('{*}offset')) == i * plane_bytes,
                    'Incorrect array layout for ' + name)
        require(raw.stat().st_size == len(planes) * plane_bytes, 'Incorrect size for ' + name)


def centered(values):
    """Arithmetic mean of dB, not power. Shorten the window at each scene edge."""
    index = np.arange(len(values))
    a, b = np.maximum(0, index - HALF), np.minimum(len(values), index + HALF + 1)
    total = np.r_[0., np.cumsum(values, dtype=np.float64)]
    return (total[b] - total[a]) / (b - a)


def power_db(power):
    return 10 * np.log10(power.astype(np.float64))


def measure(image, lines, cols, offset):
    # The noise row follows the chosen surface pick, not a horizontal band.
    signal = image[lines, cols]
    noise = image[lines - offset, cols]
    require(np.all(signal > 0) and np.all(noise > 0) and np.all(np.isfinite(signal + noise)),
            'Invalid power sample')
    avg = float(np.mean(noise, dtype=np.float64))
    signal_db = power_db(signal)
    noise_db = power_db(noise)
    local = signal_db - noise_db
    track = signal_db - 10 * np.log10(avg)
    histogram = {'signalDb': float(signal_db.mean()), 'noiseDb': float(noise_db.mean()),
                 'localDb': float(local.mean())}
    return dict(signal=signal, noise=noise, meanNoise=avg, localDb=local, trackDb=track,
                smoothDb=centered(track), histogram=histogram)


def arc(u, v):
    """Great-circle distance on the mean-radius sphere, in km."""
    return MARS_KM * np.arctan2(np.linalg.norm(np.cross(u, v), axis=1), np.sum(u * v, axis=1))


def read_track(obs, files):
    with files['geom.tab'].open(encoding='ascii', newline='') as source:
        rows = list(csv.reader(source))
    n = len(rows)
    cols = np.arange(n)
    utc = [r[1].strip() + 'Z' for r in rows]
    start, end = utc[0], utc[-1]
    read_labels(files, n, start, end)
    epoch = np.array([t[:-1] for t in utc], dtype='datetime64[ms]').astype(np.int64)
    require(np.all(np.diff(epoch) > 0), 'Non-monotone time in ' + obs)
    # GEOM latitude is planetocentric. RTRN latitude is geodetic and must not
    # be used interchangeably. RTRN's first field is a 1-based cross reference.
    lat, lon = np.array([[float(r[2]), float(r[3])] for r in rows]).T
    rad, azimuth = np.deg2rad(lat), np.deg2rad(lon)
    xyz = np.column_stack([np.cos(rad) * np.cos(azimuth), np.cos(rad) * np.sin(azimuth), np.sin(rad)])
    distance = np.r_[0., np.cumsum(arc(xyz[1:], xyz[:-1]))]
    with files['rtrn.csv'].open(encoding='ascii', newline='') as src:
        returns = list(csv.DictReader(src))
    require([int(r[0]) for r in rows] == list(range(1, n + 1)) and
            [int(r['Column']) for r in returns] == list(range(1, n + 1)),
            'Misaligned radargram columns for ' + obs)
    # PDS SCS guide, Python example on p. 20: comboMap[nadirSamp, i - 1].
    nadir = np.array([int(r['NadirLine']) for r in returns])
    first = np.array([int(r['FirstLine']) for r in returns])
    if obs == VLR:
        # Independent order-of-one-line check. Approximate height relative
        # to the areoid from RTRN's ellipsoid height and the two radii.
        height = np.array([float(r['NadirHgt']) + float(r['NadirEllipsoidRad']) -
                           float(r['NadirAreoidRad']) for r in returns])
        meters_per_line = 299792458 * STEP_US * 1e-6 / 2
        bias = np.mean(nadir + height / meters_per_line - 1800)
        require(abs(bias) < 0.01, 'Unexpected delay-line datum')
    gate_lines = nadir + np.arange(-3, 4)[:, None]
    require(gate_lines.min() >= NOISE_OFFSET + 1 and gate_lines.max() < LINES, 'Gate out of bounds')
    radar = np.memmap(files['rgram.img'], mode='r', dtype='<f4', shape=(LINES, n))
    gate = radar[gate_lines, cols]
    peak = nadir - 3 + gate.argmax(axis=0)
    # The Appendix gives 10 μs but does not state the integer conversion.
    # 266 (9.975 μs) matches all six displayed means in Fig. A1d–f. Also
    # evaluate nearest rounding, 267 (10.0125 μs), independently.
    picked = measure(radar, peak, cols, NOISE_OFFSET)
    rounded = measure(radar, peak, cols, NOISE_OFFSET + 1)
    roll = 120 if obs == VLR else 0 if obs in ZERO else 28
    meta = dict(id=obs, rollDeg=roll, count=n, startUtc=start, endUtc=end,
                meanNoise=picked['meanNoise'])
    result = dict(id=obs, n=n, meta=meta, utc=utc, xyz=xyz, epoch=epoch, lat=lat, lon=lon,
                  distance=distance, peakLine=peak, firstLine=first, nadirLine=nadir,
                  gate=gate, alternate=rounded, radar=radar, **picked)
    if obs == VLR:
        result['predicted'] = measure(radar, nadir, cols, NOISE_OFFSET)
        result['predicted267'] = measure(radar, nadir, cols, NOISE_OFFSET + 1)
        if 'sim.img' in files:
            # Only the third, combined simulation plane is used. Do not
            # subtract it from measured power or treat its values as dB.
            sim = np.memmap(files['sim.img'], mode='r', dtype='<f4', shape=(3, LINES, n))[2]
            require(np.array_equal((sim > 0).argmax(axis=0), first),
                    'FirstLine does not match the first populated delay in the combined plane')
            result.update(sim=sim, simGate=sim[gate_lines, cols])
    return result


def match_tracks(focal, tracks):
    """Match by horizontal footprint geometry only. No S/N enters selection.

    Among scenes covering this latitude choose the nearest actual footprint
    on a spherical Mars. Ties use Fig. 4 order. A trace can be reused. Near
    a junction, smooth each source separately before pairing; never average
    across a jump in instrument setup. Do not extrapolate to missing areas.
    """
    n = focal['n']
    distance = np.full(n, np.inf)
    chosen = np.full(n, -1)
    original = np.full(n, -1)
    for number, track in enumerate(tracks):
        lat = track['lat']
        valid = np.flatnonzero((focal['lat'] >= lat.min()) & (focal['lat'] <= lat.max()))
        # On the unit sphere, the closest point has the largest dot product.
        for start in range(0, len(valid), 64):
            idx = valid[start:start + 64]
            vectors = focal['xyz'][idx]
            nearest = np.einsum('ik,jk->ij', vectors, track['xyz']).argmax(axis=1)
            km = arc(vectors, track['xyz'][nearest])
            keep = km < distance[idx]
            distance[idx[keep]] = km[keep]
            chosen[idx[keep]] = number
            original[idx[keep]] = nearest[keep]
    mask = chosen >= 0
    has_full_window = (np.arange(n) >= HALF) & (np.arange(n) < n - HALF)
    result = {key: np.zeros(n, dtype=dtype) for key, dtype in [
        ('id', 'i4'), ('lat', 'f8'), ('lon', 'f8'), ('peakLine', 'i4'),
        ('smoothDb', 'f8'), ('localDb', 'f8'), ('roundedUpDb', 'f8')]}
    result.update(index=original, separationKm=distance)
    for number, track in enumerate(tracks):
        used = chosen == number
        refs = original[used]
        result['id'][used] = int(track['id'])
        for key in ('lat', 'lon', 'peakLine', 'smoothDb', 'localDb'):
            result[key][used] = track[key][refs]
        result['roundedUpDb'][used] = track['alternate']['smoothDb'][refs]
        has_full_window[used] &= (refs >= HALF) & (refs < track['n'] - HALF)
    delta = focal['smoothDb'] - result['smoothDb']
    segments = []
    breaks = np.r_[0, np.flatnonzero(np.diff(chosen)) + 1, n]
    for i, j in zip(breaks, breaks[1:]):
        if chosen[i] >= 0:
            segments.append(dict(id=str(result['id'][i]), startIndex=int(i), endIndex=int(j - 1),
                                 count=int(j - i), gainDb=float(delta[i:j].mean())))
    summary = dict(count=int(mask.sum()),
                   uniqueFootprints=len(set(zip(chosen[mask], original[mask]))),
                   vlrMeanDb=float(focal['smoothDb'][mask].mean()),
                   referenceMeanDb=float(result['smoothDb'][mask].mean()),
                   gainDb=float(delta[mask].mean()),
                   medianSeparationKm=float(np.median(distance[mask])),
                   maxSeparationKm=float(distance[mask].max()), segments=segments)
    sensitivity = dict(roundedUpDb=float((focal['alternate']['smoothDb'][mask] -
                                         result['roundedUpDb'][mask]).mean()),
                       fullWindowDb=float(delta[mask & has_full_window].mean()),
                       fullWindowCount=int((mask & has_full_window).sum()))
    return result, summary, sensitivity


def study_summary(tracks):
    focal = tracks[VLR]
    zero, z, sz = match_tracks(focal, [tracks[k] for k in ZERO])
    moderate, m, sm = match_tracks(focal, [tracks[k] for k in MODERATE])
    common = (zero['id'] > 0) & (moderate['id'] > 0)

    def common_gain(other):
        return float((focal['smoothDb'][common] - other['smoothDb'][common]).mean())

    summary = dict(
        version=1, id=VLR, date=focal['utc'][0][:10], count=focal['n'], lines=LINES,
        stepUs=STEP_US, noiseOffset=NOISE_OFFSET, smoothingWindow=2 * HALF + 1, datumLine=1800,
        distanceKm=float(focal['distance'][-1]), startUtc=focal['utc'][0], endUtc=focal['utc'][-1],
        meanNoise=focal['meanNoise'], peakMeanDb=float(focal['trackDb'].mean()), paperGainDb=9,
        peakOffsets=np.bincount(focal['peakLine'] - focal['nadirLine'] + 3, minlength=7).tolist(),
        histogram=dict(predicted=focal['predicted']['histogram'], optimized=focal['histogram'],
                       predicted267=focal['predicted267']['histogram'],
                       roundedUp=focal['alternate']['histogram']),
        comparisons=dict(zero=z, moderate=m),
        sensitivity=dict(commonCount=int(common.sum()), commonZeroDb=common_gain(zero),
                         commonModerateDb=common_gain(moderate),
                         zero267Db=sz['roundedUpDb'], moderate267Db=sm['roundedUpDb'],
                         zeroFullWindowDb=sz['fullWindowDb'], moderateFullWindowDb=sm['fullWindowDb'],
                         zeroFullWindowCount=sz['fullWindowCount'], moderateFullWindowCount=sm['fullWindowCount']),
        observations=[t['meta'] for t in tracks.values()],
    )
    return summary, zero, moderate


def write_traces(path, focal, matches):
    # Little endian, 12-byte header, 152 bytes per VLR trace. Each match is
    # 28 bytes: observation, zero-based index and peak, lat/lon, km and dB.
    row = struct.Struct('<Iii f 4H 4f 7f 7f')
    pair = struct.Struct('<IHHii3f')

    def coords(track, i):
        return round(track['lat'][i] * 10000), round(track['lon'][i] * 10000)

    with path.open('wb') as out:
        out.write(struct.pack('<4sHHI', b'VLR1', 1, row.size + 2 * pair.size, focal['n']))
        for i in range(focal['n']):
            peak = focal['peakLine'][i]
            out.write(row.pack(focal['epoch'][i] % 86400000, *coords(focal, i), focal['distance'][i],
                               focal['nadirLine'][i], focal['firstLine'][i], peak, peak - NOISE_OFFSET,
                               focal['noise'][i], focal['localDb'][i], focal['trackDb'][i],
                               focal['smoothDb'][i], *focal['gate'][:, i], *focal['simGate'][:, i]))
            for track in matches:
                if not track['id'][i]:
                    out.write(bytes(pair.size))
                else:
                    out.write(pair.pack(track['id'][i], track['index'][i], track['peakLine'][i],
                                        *coords(track, i), track['separationKm'][i],
                                        track['smoothDb'][i], track['localDb'][i]))


def write_csv(path, focal, matches):
    fields = ['trace_1based', 'utc', 'lat_pc_deg', 'lon_e_deg', 'distance_km',
              'nadir_line_0based', 'first_line_0based', 'peak_line_0based', 'noise_line_0based',
              'signal_power', 'noise_power', 'local_dB', 'track_dB', 'smoothed_dB']
    gates = ('gate', 'simGate') if 'simGate' in focal else ('gate',)
    for key in gates:
        fields.extend(f'{key}_{j:+d}' for j in range(-3, 4))
    for tag in ('zero', 'moderate'):
        fields.extend(tag + '_' + key for key in ('id', 'trace_1based', 'separation_km', 'smoothed_dB'))
    with path.open('w', encoding='utf-8', newline='') as out:
        writer = csv.writer(out)
        writer.writerow(fields)
        for i in range(focal['n']):
            row = [i + 1] + [focal[k][i] for k in ('utc', 'lat', 'lon', 'distance',
                                                  'nadirLine', 'firstLine', 'peakLine')]
            row.append(focal['peakLine'][i] - NOISE_OFFSET)
            row.extend(focal[k][i] for k in ('signal', 'noise', 'localDb', 'trackDb', 'smoothDb'))
            for key in gates:
                row.extend(focal[key][:, i])
            for track in matches:
                if track['id'][i]:
                    row.extend([track['id'][i], track['index'][i] + 1,
                                track['separationKm'][i], track['smoothDb'][i]])
                else:
                    row.extend([''] * 4)
            writer.writerow(row)


def intensity(ratio):
    return np.rint(np.clip((power_db(ratio) + 3) / 27, 0, 1) * 255).astype('u1')


def measured_display(focal):
    """Archive rows increase downward. The image is not used for readings."""
    power = focal['radar'][FIRST:LAST + 1]
    shape = (LENGTH // 2, 2, focal['n'] // 2, 2)
    # Average in linear power before taking dB, using separate adjacent
    # 2-line × 2-trace cells. The displayed range follows Fig. 4.
    cell = power.reshape(shape).mean(axis=(1, 3), dtype=np.float64)
    return intensity(cell / focal['meanNoise'])


def matched_display(tracks, match):
    """Resample only in the horizontal direction at paired VLR1 locations.

    Each measured source column keeps its original areoid-referenced delays.
    Normalize by its source scene's mean noise. Skip unmatched traces instead
    of averaging in zero power. Half of a two-trace cell has alpha 128.
    """
    from PIL import Image

    n = len(match['id'])
    values = np.zeros((LENGTH, n), dtype='f4')
    for scene in np.unique(match['id']):
        if scene == 0:
            continue
        track = tracks[str(scene)]
        valid = match['id'] == scene
        power = track['radar'][FIRST:LAST + 1, match['index'][valid]]
        values[:, valid] = power / track['meanNoise']
    count = (match['id'] != 0).reshape(-1, 2).sum(axis=1)
    cells = values.reshape(LENGTH // 2, 2, n // 2, 2).sum(axis=(1, 3), dtype='f8')
    ratio = np.divide(cells, 2 * count, out=np.ones_like(cells), where=count > 0)
    image = Image.fromarray(intensity(ratio))
    if not np.all(count == 2):
        alpha = np.broadcast_to(np.rint(count * 127.5), cells.shape).astype('u1')
        image.putalpha(Image.fromarray(alpha))
    return image


def clutter_display(focal):
    """Use the log scaling in the PDS SCS guide on the combined plane."""
    sim = focal['sim']
    require(np.all(np.isfinite(sim)) and sim.min() >= 0, 'Invalid simulated surface response')
    valid = sim[sim > 0]
    lo = float(np.percentile(np.log10(valid.astype('f8') + 1e-30), 10))
    hi = float(np.log10(float(valid.max()) + 1e-30))
    require(hi > lo, 'Empty clutter simulation')
    selected = sim[FIRST:LAST + 1]
    scale = np.log10(selected.astype('f8') + 1e-30)
    values = np.rint(np.clip((scale - lo) / (hi - lo), 0, 1) * 255).astype('u1')
    preview = values.reshape(LENGTH // 2, 2, focal['n'] // 2, 2).max(axis=(1, 3))
    return values, preview, lo, hi


def write_rasters(output, study, tracks, zero, moderate):
    from PIL import Image

    focal = tracks[VLR]
    display, simulated, low, high = clutter_display(focal)
    measured = measured_display(focal)
    # Coordinates in the source panorama: column x covers traces 2x,2x+1.
    # Row y covers archive lines FIRST+2y, FIRST+2y+1. Same in all four views.
    for name, pixels in [('radar', measured), ('clutter', simulated)]:
        Image.fromarray(pixels).save(output / (name + '.webp'), quality=86, method=6)
    for name, match in [('zero', zero), ('moderate', moderate)]:
        matched_display(tracks, match).save(output / (name + '.webp'), quality=86, method=6)
    study['preview'] = dict(radar='radar.webp', clutter='clutter.webp',
                            zero='zero.webp', moderate='moderate.webp',
                            width=measured.shape[1], height=measured.shape[0],
                            firstLine=FIRST, lastLine=LAST, minDb=-3, maxDb=24,
                            clutterLog10Floor=low, clutterLog10Max=high)

    # Trace-major streams. Each trace stores LENGTH measured bytes followed
    # by LENGTH simulated brightness bytes. The former use 0.25 dB increments
    # from -12 dB. Signal, gate, and noise in traces.bin keep native floats.
    (output / 'profiles').mkdir(exist_ok=True)
    names = []
    clipped = 0
    for start in range(0, focal['n'], BLOCK):
        stop = min(start + BLOCK, focal['n'])
        radar = focal['radar'][FIRST:LAST + 1, start:stop]
        level = (power_db(radar) - 10 * np.log10(focal['meanNoise']) + 12) * 4
        clipped += int(np.count_nonzero((level < 0) | (level > 255)))
        encoded = np.rint(np.clip(level, 0, 255)).astype('u1')
        block = np.concatenate([encoded, display[:, start:stop]], axis=0).T
        name = f'profiles/{start // BLOCK:03d}.bin'
        (output / name).write_bytes(zlib.compress(block.tobytes(), level=9))
        names.append(name)
    study['profiles'] = dict(tracesPerFile=BLOCK, firstLine=FIRST, lastLine=LAST, files=names,
                             clipped=clipped, totalSamples=LENGTH * focal['n'])


def annotate(study):
    def link(title, url):
        return dict(title=title, url=url)

    study['sources'] = [
        link('Putzig 等（2025）· 图 4 与附录', 'https://doi.org/10.3847/PSJ/addbe1'),
        link('公开稿 · 图 4、图 A1 与辐射测量方法', 'https://arxiv.org/abs/2505.21810'),
        link('Campbell 等（2024）· PDS4 美国版雷达图', 'https://doi.org/10.17189/7v1b-4b31'),
        link('Campbell 与 Phillips（2021）· 雷达图 V2', 'https://doi.org/10.17189/yb1w-f075'),
        link('Christoffersen 等（2021）· 地表杂波模拟', 'https://doi.org/10.17189/nbdh-2k53'),
        link('PDS · 美国版聚焦雷达图处理说明', RADAR + 'document/rgram_processing.htm'),
        link('PDS · 地表杂波模拟用户指南', SIM + 'document/userguide.pdf'),
        link('PDS · 7858301 雷达图标签', product(VLR, 'rgram.xml')[1]),
        link('PDS · 足迹与时刻原表', product(VLR, 'geom.tab')[1]),
        link('PDS · 天底回波与首返位置表', product(VLR, 'rtrn.csv')[1]),
        link('PDS · 左、右及合成杂波模拟标签', product(VLR, 'sim.xml')[1]),
    ]
    study['method'] = [
        '沿迹按 GEOM 的火心纬度和东经定位。用半径 3,389.5 km 的球面逐段累加足迹间距。时刻取自原表，不能按首末时刻均分。',
        '原表 Column 从 1 开始，延迟行从 0 开始。NadirLine 给出天底预测，FirstLine 给出首返预测。以天底预测为中心，上下各查 3 行，在实测功率的 7 个样点中取最大值。',
        '相邻延迟行相隔 0.0375 μs。附录指定在峰前约 10 μs 取噪声，未给出取整方式。本次上移 266 行，即 9.975 μs，可按原精度复现图 A1 的六个均值。另算 267 行，即 10.0125 μs，检验敏感性。',
        '直方图用每迹的噪声功率，计算 10 log₁₀(Ps/Pn)。沿迹曲线先求该景所有 Pn 的线性均值，再转为分贝。两种均值的含义不同。',
        '各景分别在 dB 序列上作居中 201 迹移动平均，两端仅取实际覆盖的样点。对照景须覆盖当前火心纬度，再在候选景中找球面距离最近的足迹。逐对相减后在共同范围求平均。',
        '预览中每个像素对应相邻 2 迹和 2 行。实测取线性功率均值后相对全景平均噪声转成 dB，显示 −3 至 24 dB。模拟取合成平面，在对数尺度上按正值的第 10 百分位至最大值映射灰度，再取每格内最高亮度。',
        '两幅对照雷达图按 VLR1 足迹重排各景实测列，逐景除以该景平均噪声，再对线性比值分格取平均。纵向保留各列原始水准面基准，未对齐地表峰。图 4 展示近轨片段，未公开逐列取样表，本站拼接边界由配对规则确定。',
        '约 28° 组到第 4,257 迹为止。之后逐迹记录为空。预览最右侧的有效格只含 1 迹，透明度通道为 128，后续空格为 0，不作功率读数。',
    ]
    study['limits'] = [
        '各轨采集于不同时间，足迹也有间距。差值还受地形、散射特性和观测条件影响，不能单独归因于滚转角。约 28° 组只覆盖部分轨段。相邻移动窗重叠，部分对照足迹复用，配对数不能当成独立样本数。',
        '论文给出的观测南端为 36.04°S。本次读取的 PDS 美国版雷达图共 6,292 迹，末迹为 35.5194°S。页面按原表定位，未向南延长。',
        '论文未列逐迹配对表和端点处理细节。本文对照的是论文取整后的 9 dB，并保留本站的配对、噪声取整和端点规则。',
        '模拟用于检查地表散射的可能到时，亮度不能作为标定功率，不能直接从实测图里减去模拟图。模拟横轨宽 90 km，论文指出 VLR1 还能接收来自单侧 45 km 以外的杂波。缺少对应亮纹不能单独证明地下反射。',
        '延迟第 1800 行对齐 MOLA 火星水准面。行差表示双程时延，换算层厚还需要介质传播速度和几何条件。7 格局部峰可能触及搜索边界。',
        '网页剖面保留原始延迟行 900–2899。逐迹测量曲线按 0.25 dB 量化，超出 −12 至 51.75 dB 的值在两端截断。噪声、7 格实测和相同行的模拟指标另存原始单精度值。',
    ]


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('--cache', type=Path, default=Path('originals'))
    parser.add_argument('--output', type=Path, default=Path('results'))
    parser.add_argument('--verify', type=Path, metavar='SOURCES_JSON')
    parser.add_argument('--offline', action='store_true')
    parser.add_argument('--stats-only', action='store_true')
    parser.add_argument('--csv', action='store_true')
    options = parser.parse_args()
    sources, files = acquire(options)
    tracks = {obs: read_track(obs, raw) for obs, raw in files.items()}
    focal = tracks[VLR]
    study, zero, moderate = study_summary(tracks)
    output = options.output
    output.mkdir(parents=True, exist_ok=True)
    print('Per-trace noise, Fig. A1 (dB):', study['histogram'])
    for key, item in study['comparisons'].items():
        print(f"{key}: {item['count']} paired traces, {item['gainDb']:.6f} dB")
    print('Alternative rounding and edge rules:', study['sensitivity'])
    if options.csv:
        write_csv(output / 'measurements.csv', focal, (zero, moderate))
    if options.stats_only:
        write_json(output / 'statistics.json', study)
        return
    import PIL

    write_traces(output / 'traces.bin', focal, (zero, moderate))
    write_rasters(output, study, tracks, zero, moderate)
    annotate(study)
    write_json(output / 'study.json', study)
    outputs = ['study.json', 'traces.bin', 'radar.webp', 'clutter.webp',
               'zero.webp', 'moderate.webp', *study['profiles']['files']]
    inventory = [dict(name=name, bytes=(output / name).stat().st_size, sha256=sha256(output / name))
                 for name in outputs]
    write_json(output / 'sources.json', dict(
        doi='10.3847/PSJ/addbe1', inputs=sources, outputs=inventory,
        credit='NASA PDS Geosciences Node / MRO SHARAD / Campbell et al. (2024) / Christoffersen et al. (2021)',
        versions=dict(numpy=np.__version__, pillow=PIL.__version__, zlib=zlib.ZLIB_RUNTIME_VERSION),
    ))


if __name__ == '__main__':
    main()
