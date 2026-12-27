#!/usr/bin/env python3
"""Rebuild the K2 C05 engineering and photometry replay from MAST.

python k2_drift.py --light --out PATH_TO_DATA_K2
python k2_drift.py --lightkurve --cache CACHE
python k2_drift.py --check --cache CACHE --out PATH_TO_DATA_K2
python k2_drift.py --write --cache CACHE --out NEW_DIRECTORY

The offline light check uses only Python's standard library. Full verification
uses numpy and astropy. It reads five science products plus the primary and
table headers and two bounded row ranges in the K2 ancillary engineering FITS.
No file from the archive is run. An unchanged cache works without a network.
The optional Lightkurve 2.6.0 check needs only the five science products.
"""
import argparse
from collections import Counter
import gzip
import hashlib
import io
import json
import math
from pathlib import Path
import struct
import time
from urllib.request import Request, urlopen
import zlib

ROOT = 'https://archive.stsci.edu/missions/k2/'
AED = ROOT + 'anc-eng/parameter-bundled/'
A, B = 211414081, 211412252
LC, END, SC = 107552, 111214, 3215020
LO, HI = 108575, 108770
SIGHT = [130.1576478, 16.8296140]  # KSCI-19116-003 Table 2, C5 RA and Dec, degrees
FIRE, MAYBE, DUMP, GAP = 1048576, 524288, 32, 65536
MASKS = {'none': 0, 'default': 1130799, 'hard': 1664431, 'hardest': 2096639}
MISSING = [108055, 108056, 108057, 110167, 110168, 110169]
TPF, LLC, SLC = 'lpd-targ.fits.gz', 'llc.fits', 'slc.fits'
PRODUCTS = {
    (A, TPF): 'b4e1c3bbb02931ee08e2be9a19e0d3b96f883e475cd89da3d1f78243a5c2ba82',
    (A, LLC): '38a75a0742751295db20e1674aa24e28f9efc42bb0c7df417a6c03a47046254a',
    (A, SLC): 'ebff6d32a627068c31987a00e6305e51e42604883ad7fa5d0b7c78fe9e29a370',
    (B, TPF): 'bf2832a1668b36acd95c742afabb6d2ead1d795ca0bfd68fd260d1e77bf38cb6',
    (B, LLC): '41088707cdfaa1c79cf12b7411cd1127cae700ded030d64fc5582357485556f8',
}
# Zero-based, including one extra record each side to check both time bounds.
ENGINEERING = {
    'ADATTERRX': (8442127, 86507, 55, 'TeCqUZAnTdAnTZAn',
                  '76013218ae6f29beac6f63f9f029f5dd711299273da7f8392545e8de9977f72e',
                  'fbfbcdc967e65cb3a3554169fd6db222ddbc99572e09b44d28d229b78d11c60a'),
    'ReactionWheelSpeeds': (182450, 26941, 79, 'jAUAl5S4jASAj3S3',
                            '5792744af6ffb60faa1d7ceb4504b5ca297498a01f613dd43a01449841bcfa88',
                            'cf2e351c4eed0170e0ad8d1d89fef546c04529bc062f7b634c95127246f19e95'),
}


def require(ok, message):
    if not ok:
        raise ValueError(message)


def digest(blob):
    return hashlib.sha256(blob).hexdigest()


def request(cache, url, expected, span=None):
    key = url.split('/')[-1]
    headers = {'Accept-Encoding': 'identity'}
    if span:
        spec = '%d-%d' % span
        key += '.' + spec
        headers['Range'] = 'bytes=' + spec
    path = cache / key
    if path.is_file():
        data = path.read_bytes()
    else:
        for attempt in range(3):
            try:
                print('Reading', key)
                with urlopen(Request(url, headers=headers), timeout=75) as response:
                    if span:
                        require(response.status == 206 and
                                response.headers.get('Content-Range', '').startswith('bytes ' + spec + '/'),
                                'Server did not honor the FITS byte range')
                    data = response.read(16 * 1024 * 1024)
                require(digest(data) == expected, 'Unexpected archive bytes in ' + key)
                path.write_bytes(data)
                break
            except OSError:
                if attempt == 2:
                    raise
                time.sleep(1 + attempt)
    require(digest(data) == expected, 'SHA-256 mismatch: ' + key)
    return data


def fits_sum(raw):
    """32-bit ones' complement FITS checksum, including padding."""
    value = int(np.frombuffer(raw, dtype='>u4').sum(dtype=np.uint64))
    while value >> 32:
        value = (value & 0xffffffff) + (value >> 32)
    return value


def science(cache, sources, epic, suffix):
    label = f'ktwo{epic}-c05_{suffix}'
    folder = 'target_pixel_files' if suffix == TPF else 'lightcurves'
    url = ROOT + f'{folder}/c5/{epic // 100000}00000/{epic // 1000 % 100:02}000/{label}'
    blob = request(cache, url, PRODUCTS[epic, suffix])
    raw = gzip.decompress(blob) if suffix == TPF else blob
    with fits.open(io.BytesIO(raw), memmap=False) as hdus:
        require(len(hdus) == 3, label)
        checksums = []
        for hdu in hdus:
            r = hdu.fileinfo()
            a, b = r['hdrLoc'], r['datLoc'] + r['datSpan']
            # These two TPFs have CHECKSUM but no DATASUM. Verify the entire
            # HDU directly even for readers assuming zero for absent DATASUM.
            require(fits_sum(raw[a:b]) == 0xffffffff, 'HDU checksum ' + label)
            checksums.append(hdu.header['CHECKSUM'])
        sources.append(dict(name=label, url=url, bytes=len(blob), sha256=digest(blob),
                            hduChecksums=checksums))
        z, h = hdus[0].header, hdus[1].header
        require(z['MISSION'] == 'K2' and z['CAMPAIGN'] == 5 and z['DATA_REL'] == 31
                and z['CHANNEL'] == 13 and z['KEPLERID'] == epic, 'Primary header ' + label)
        require(h['TIMEPIXR'] == 0.5 and h['TIMESYS'] == 'TDB' and h['BJDREFI'] == 2454833
                and h['BJDREFF'] == 0 and h['TIMEUNIT'] == 'd' and h['TIMSLICE'] == 3,
                'Time reference ' + label)
        table = {k: hdus[1].data[k].copy() for k in hdus[1].data.names}
        start, count = (SC, (END - LC + 1) * 30) if suffix == SLC else (LC, END - LC + 1)
        require(np.array_equal(table['CADENCENO'], np.arange(start, start + count)), label)
        return z, h, table, hdus[2].data.copy()


def mask_counts(quality, flags):
    kept = [int(q) for q in quality if int(q) & flags == 0]
    return [len(kept)] + [sum(bool(q & bit) for q in kept) for bit in (FIRE, MAYBE, DUMP)]


def audit_readers(cache):
    """Compare every returned cadence ID and flag with the original FITS table."""
    global np, fits
    import numpy as np
    from astropy.io import fits
    import lightkurve as lk
    from lightkurve.utils import KeplerQualityFlags
    print('Lightkurve', lk.__version__, '| rows, definite, possible, unload')
    require(lk.__version__ == '2.6.0' and KeplerQualityFlags.OPTIONS == MASKS,
            'Use lightkurve==2.6.0 for this saved comparison')
    cache.mkdir(exist_ok=True, parents=True)
    for epic, suffix in PRODUCTS:
        sources = []
        _, _, t, _ = science(cache, sources, epic, suffix)
        path = str(cache / sources[0]['name'])
        pixel = suffix == TPF
        q = t['QUALITY' if pixel else 'SAP_QUALITY']
        ids = t['CADENCENO']
        timed = np.isfinite(t['TIME'])
        missing = (np.arange(SC, SC + len(ids)).reshape(-1, 30)[np.array(MISSING) - LC].ravel()
                   if suffix == SLC else MISSING)
        require(np.array_equal(ids[~timed], missing), 'Missing TIME indices')
        print(sources[0]['name'], '| raw', len(ids), '| missing TIME', len(missing))
        for name, flags in MASKS.items():
            # Omit the keyword once to exercise the actual reader default.
            kw = {} if name == 'default' else {'quality_bitmask': name}
            data = lk.KeplerTargetPixelFile(path, **kw) if pixel else lk.read(path, **kw)
            try:
                keep = q & flags == 0
                if not pixel:
                    keep &= timed
                require(np.array_equal(data.cadenceno, ids[keep]), 'CADENCENO ' + name)
                require(np.array_equal(data.quality, q[keep]), 'QUALITY ' + name)
                expected = np.where(timed, t['TIME'], 0)[keep]
                require(data.time.format == 'bkjd' and data.time.scale == 'tdb' and
                        np.allclose(data.time.value, expected, rtol=0, atol=1e-9), 'TIME ' + name)
                if pixel:
                    require(np.array_equal(data.nan_time_mask, ~timed[keep]), 'TPF zero times')
                print(' ', name, flags, mask_counts(data.quality, 0))
            finally:
                if pixel:
                    data.hdu.close()
    print('PASS | 5 products x 4 masks | matched every CADENCENO, quality word and time')


def engineering(cache, sources, name):
    first, count, size, checksum, hsha, dsha = ENGINEERING[name]
    label = 'ktwo_anc-eng_' + name + '.fits'
    url, start = AED + label, 5760 + first * size
    span = (start, start + count * size - 1)
    head = request(cache, url, hsha, (0, 5759))
    data = request(cache, url, dsha, span)
    header = fits.Header.fromstring(head[2880:].decode('ascii'))
    names = [header[f'TTYPE{i + 1}'] for i in range(header['TFIELDS'])]
    types = {'D': '>f8', '23A': 'S23'}
    dtype = np.dtype([(k, types[header[f'TFORM{i + 1}']]) for i, k in enumerate(names)])
    require(header['CHECKSUM'] == checksum and header['NAXIS1'] == dtype.itemsize == size
            and header['NAXIS2'] >= first + count, 'AED schema ' + label)
    rows = np.frombuffer(data, dtype)
    lo, hi = (LO, HI) if name == 'ADATTERRX' else (LC, END)
    require(len(rows) == count and rows['LC'][0] < lo and rows['LC'][-1] > hi and
            rows['LC'][1] == lo and rows['LC'][-2] == hi, 'AED boundary ' + label)
    sources.append(dict(name=label, url=url, headerSha256=hsha, headerBytes=len(head),
                        range=list(span), sha256=digest(data), bytes=len(data), firstRow=first,
                        rowCount=count, rowBytes=size, columns=names))
    rows = rows[1:-1]
    # The LC and SC columns are separate assignments based on the measurement
    # MJD, not read directly from an exposure. KSCI-19150-001 equations 1–2.
    days = rows['MJD'] - 56728.01285243
    require(np.all(np.diff(days) > 0), 'Unsorted AED time')
    for field, freq, origin, offset in [('LC', 48.9390076863, 87434, .0011),
                                        ('SC', 1468.17023059, 2611480, .0333)]:
        require(np.array_equal(rows[field], np.floor(days * freq + origin + offset)),
                'AED index ' + field)
    return rows


def epoch(table):
    # Common cadence stamp, not the per-target time-slice midpoint. No
    # inference here about absolute UTC or sub-second firing times.
    return 54832.5 + (table['TIME'] - table['TIMECORR'])


def check_flags(quality, short):
    def at(mask):
        return [i for i, value in enumerate(quality) if value & mask]
    indices = at(FIRE)
    starts = [i for i in indices if not i or not quality[i - 1] & FIRE]
    gaps = set(at(GAP))
    def summary(slots):
        histogram = Counter(b - a for a, b in zip(slots, slots[1:])
                            if not any(a <= g <= b for g in gaps))
        return dict(sorted((str(k), v) for k, v in histogram.items()))
    short_hit = 0
    for i, q in enumerate(quality):
        window = short[i * 30:i * 30 + 30]
        hit = any(x & FIRE for x in window)
        short_hit += hit
        require(not hit or q & FIRE, 'SC without corresponding LC')
        require(not q & FIRE or hit or any(x & MAYBE for x in window),
                'LC firing flag without short-cadence evidence')
    require(len(indices) == 199 and len(at(DUMP)) == 37 and len(starts) == 185
            and at(MAYBE) == [0, 3662] and len(gaps) == 6 and short_hit == 187, 'Flag totals')
    require(all((LC + n) % 12 == 5 for n in starts), 'C05 grid')
    return dict(positive=len(indices), possible=len(at(MAYBE)), missing=len(gaps),
                merged=len(starts), unloads=len(at(DUMP)), shortConfirmed=short_hit,
                shortPossibleOnly=len(indices) - short_hit, raw=summary(indices),
                intervals=summary(starts), dumpIntervals=summary(at(DUMP)))


def geometric_reference(h, roll, t, valid):
    """First-order rotation on the sphere; apply the inverse local TAN matrix."""
    a, b, r, d = np.radians([*SIGHT, h['1CRVL5'], h['2CRVL5']])
    axis = np.array([np.cos(a) * np.cos(b), np.sin(a) * np.cos(b), np.sin(b)])
    star = np.array([np.cos(r) * np.cos(d), np.sin(r) * np.cos(d), np.sin(d)])
    east = np.array([-np.sin(r), np.cos(r), 0.])
    direction = np.array([east, np.cross(star, east)]) @ np.cross(axis, star)
    pc = np.array([[h['11PC5'], h['12PC5']], [h['21PC5'], h['22PC5']]])
    cd = np.diag([h['1CDLT5'], h['2CDLT5']]) * 3600 @ pc
    model = np.linalg.solve(cd, direction)
    observed = np.stack([t['POS_CORR1'][valid], t['POS_CORR2'][valid]]).astype(float)
    observed -= observed.mean(axis=1, keepdims=True)
    centered = roll - roll.mean()
    slope = observed @ centered / (centered @ centered)
    residual = observed - np.outer(model, centered)
    return dict(radiusDeg=round(float(np.degrees(np.arccos(axis @ star))), 10),
                expected=np.round(model, 10).tolist(), measured=np.round(slope, 10).tolist(),
                rms=np.round(np.mean(residual ** 2, axis=1) ** .5, 10).tolist())


def build(cache):
    global np, fits
    import numpy as np
    from astropy.io import fits
    cache.mkdir(exist_ok=True, parents=True)
    sources, arrays, payload = [], [], []
    def add(key, vals, dtype, shuffle=True):
        x = np.ascontiguousarray(vals, dtype='<' + dtype).ravel()
        if x.dtype.kind == 'f':
            x = x.copy()
            x[np.isnan(x)] = np.nan
        raw = x.view('u1').reshape(-1, x.dtype.itemsize)
        payload.append((raw.T if shuffle else raw).tobytes())
        arrays.append([key, dtype, len(x), shuffle])

    stars = []
    start = LO - LC
    stop = HI - LC + 1
    window = slice(start, stop)
    attitude = engineering(cache, sources, 'ADATTERRX')
    wheels = engineering(cache, sources, 'ReactionWheelSpeeds')
    for series, first, last, name in [(attitude, LO, HI, 'roll'), (wheels, LC, END, 'wheel')]:
        idx = np.searchsorted(series['LC'], np.arange(first, last + 2))
        counts = np.diff(idx)
        require(np.all(counts <= 65535), 'AED bucket')
        add(name + 'Count', counts, 'u2')
        add(name + 'Time', series['MJD'], 'f8')
    require(np.all(wheels['ADRW2SPD_'] == 0) and np.all(wheels['ADRW4SPD_'] == 0),
            'RW2/RW4 no longer flat')
    add('wheel1', wheels['ADRW1SPD_'], 'f8', False)
    add('wheel3', wheels['ADRW3SPD_'], 'f8', False)
    add('roll', attitude['ADATTERRX'], 'f8')
    mean = np.array([attitude['ADATTERRX'][attitude['LC'] == i].mean()
                     for i in range(LO, HI + 1)]) * (180 / np.pi * 3600)
    for code, epic in [('a', A), ('b', B)]:
        z, h, t, aperture = science(cache, sources, epic, TPF)
        _, _, curve, _ = science(cache, sources, epic, LLC)
        require(h['1CTYP5'] == 'RA---TAN' and h['2CTYP5'] == 'DEC--TAN'
                and h['BACKAPP'] and h['TUNIT5'] == 'e-/s', 'Calibration')
        for field in ['TIME', 'TIMECORR', 'CADENCENO', 'POS_CORR1', 'POS_CORR2', 'QUALITY']:
            same = curve['SAP_QUALITY' if field == 'QUALITY' else field]
            require(np.array_equal(t[field], same, equal_nan=True), field)
        if code == 'a':
            head, common = h, t
            stamps = epoch(t)
            require(np.array_equal(np.where((stamps >= 57160) & (stamps < 57164))[0],
                                   np.arange(start, stop)), 'Reference dates')
            add('time', t['TIME'], 'f8')
            add('corr', t['TIMECORR'], 'f4')
        else:
            require(np.array_equal(epoch(t), stamps, equal_nan=True), 'Two-star cadence match')
            add('timeB', t['TIME'][window], 'f8')
        add(code + 'Quality', t['QUALITY'], 'u4')
        add(code + 'Pixels', t['FLUX'][window], 'f4')
        add(code + 'SAP', curve['SAP_FLUX'][window], 'f4')
        add(code + 'PDC', curve['PDCSAP_FLUX'][window], 'f4')
        add(code + 'Col', t['POS_CORR1'][window], 'f4')
        add(code + 'Row', t['POS_CORR2'][window], 'f4')
        clean = (t['QUALITY'] == 0) & (common['QUALITY'] == 0)
        valid = clean & (t['CADENCENO'] >= LO) & (t['CADENCENO'] <= HI)
        require(valid.sum() == 188, 'Clear windows')
        model = geometric_reference(h, mean[clean[window]], t, valid)
        summed = t['FLUX'][window][:, (aperture & 2) != 0].sum(axis=1, dtype=float)
        sap = curve['SAP_FLUX'][window]
        require(np.array_equal(np.isfinite(summed), np.isfinite(sap)), 'SAP coverage')
        error = float(np.nanmax(abs(summed - sap)))
        require(error < .016, 'Cannot reproduce SAP')
        stars.append(dict(epic=epic, kp=z['KEPMAG'], width=aperture.shape[1], height=aperture.shape[0],
                          mask=aperture.ravel().tolist(), origin=[h['1CRV5P'], h['2CRV5P']],
                          sky=[h['1CRVL5'], h['2CRVL5']], center=[h['1CRPX5'] - 1, h['2CRPX5'] - 1],
                          cdelt=[h['1CDLT5'], h['2CDLT5']],
                          pc=[h['11PC5'], h['12PC5'], h['21PC5'], h['22PC5']],
                          maxDifference=error, reference=model))
    _, hs, short, _ = science(cache, sources, A, SLC)
    require(abs(head['TIMEDEL'] / hs['TIMEDEL'] - 30) < 1e-9, 'Cadence lengths')
    short_stamps = epoch(short).reshape(-1, 30)
    offsets = abs(short_stamps.mean(axis=1) - stamps) * 86400
    require(np.array_equal(np.isfinite(stamps), np.isfinite(short_stamps).all(axis=1))
            and np.nanmax(offsets) < .15 and np.max(offsets[window]) < .012, 'SC alignment')
    add('scQuality', short['SAP_QUALITY'], 'u4')
    add('scTime', short_stamps[window], 'f8')
    add('scSAP', short['SAP_FLUX'].reshape(-1, 30)[window], 'f4')
    flags = check_flags(common['QUALITY'].tolist(), short['SAP_QUALITY'].tolist())
    raw = b''.join(payload)
    info = dict(schema=1, format='zlib + packed little-endian arrays (name, type, length, byte shuffle)',
                rawSha256=digest(raw), rawBytes=len(raw), arrays=arrays, sources=sources, stars=stars,
                flags=flags, channel=13, release=31, boresight=SIGHT, timeSlice=head['TIMSLICE'],
                first=LC, last=END, shortFirst=SC, start=LO, stop=HI,
                lcSeconds=head['TIMEDEL'] * 86400, scSeconds=hs['TIMEDEL'] * 86400,
                startUTC=head['DATE-OBS'], endUTC=head['DATE-END'],
                maxAlignmentSecs=round(float(np.nanmax(offsets)), 6),
                maxReplayAlignmentSecs=round(float(np.max(offsets[window])), 6))
    return info, raw


def light(info, raw):
    require(info['schema'] == 1 and digest(raw) == info['rawSha256']
            and len(raw) == info['rawBytes'], 'Decoded packet')
    order = {'u4': 'I', 'u2': 'H', 'f8': 'd', 'f4': 'f'}
    values = {}
    seek = 0
    for key, dtype, n, shuffle in info['arrays']:
        w = int(dtype[1])
        data = raw[seek:seek+n*w]
        seek += n*w
        if shuffle:
            buf = bytearray(w*n)
            for i in range(w):
                buf[i::w] = data[i*n:(i+1)*n]
            data = buf
        values[key] = struct.unpack('<' + str(n) + order[dtype], data)
    require(seek == len(raw) and check_flags(values['aQuality'], values['scQuality']) == info['flags'],
            'Flag replication')
    require(sum(values['rollCount']) == len(values['roll']) == 86505
            and sum(values['wheelCount']) == len(values['wheel1']) == len(values['wheel3']) == 26939,
            'Telemetry counts')
    require([LC + i for i, t in enumerate(values['time']) if not math.isfinite(t)] == MISSING,
            'Missing TIME indices')
    for k, star in zip(['a', 'b'], info['stars']):
        q = values[k + 'Quality']
        counts = [mask_counts(q, flags) for flags in MASKS.values()]
        require(counts[:2] == [[3663, 199, 2, 37], [3446, 0, 2, 0]], 'Default quality mask')
        require(counts[2:] == ([[3419, 0, 0, 0], [3412, 0, 0, 0]] if k == 'a'
                                else [[3430, 0, 0, 0], [3419, 0, 0, 0]]), 'Strict masks')
        print('TPF mask counts (rows, definite, possible, unload)', dict(zip(MASKS, counts)))
        mask = [i for i, v in enumerate(star['mask']) if v & 2]
        n = len(star['mask'])
        differences = []
        for i, value in enumerate(values[k + 'SAP']):
            total = sum(values[k + 'Pixels'][n*i+j] for j in mask)
            require(math.isfinite(total) == math.isfinite(value), 'Unexpected empty pixel')
            if math.isfinite(value):
                differences.append(abs(total - value))
        require(len(differences) == 194 and abs(max(differences) - star['maxDifference']) < 1e-9, 'Flux')
        print('EPIC', star['epic'], len(differences), 'frames, max SAP difference',
              round(max(differences), 7), 'e-/s')
    print('LC', info['start'], 'through', info['stop'], 'flags', info['flags'])


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    options = parser.add_mutually_exclusive_group(required=True)
    options.add_argument('--light', action='store_true', help='check the local packet, no downloads')
    options.add_argument('--lightkurve', action='store_true', help='verify Lightkurve 2.6.0 against FITS')
    options.add_argument('--check', action='store_true', help='rebuild and compare all decoded bytes')
    options.add_argument('--write', action='store_true', help='write c05.bin and c05.json to --out')
    parser.add_argument('--cache', type=Path, default=Path('k2-cache'))
    parser.add_argument('--out', type=Path, default=Path(__file__).resolve().parent.parent / 'data' / 'k2')
    args = parser.parse_args()
    if args.lightkurve:
        audit_readers(args.cache)
        return
    catalog, data = args.out / 'c05.json', args.out / 'c05.bin'
    if args.write:
        info, raw = build(args.cache)
        light(info, raw)
        blob = zlib.compress(raw, 9)
        info.update(bytes=len(blob), sha256=digest(blob))
        args.out.mkdir(exist_ok=True, parents=True)
        data.write_bytes(blob)
        catalog.write_text(json.dumps(info, indent=2, allow_nan=False) + '\n', encoding='utf-8', newline='\n')
    else:
        info, blob = json.loads(catalog.read_text(encoding='utf-8')), data.read_bytes()
        require(len(blob) == info.pop('bytes') and digest(blob) == info.pop('sha256'), 'Packet checksum')
        raw = zlib.decompress(blob)
        light(info, raw)
        if args.check:
            expected, original = build(args.cache)
            require(info == expected and raw == original, 'Science or engineering data mismatch')
    print('PASS C05 |', len(blob), 'bytes |', digest(raw))


if __name__ == '__main__':
    main()
