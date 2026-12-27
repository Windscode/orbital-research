"""Compare local SamCam patches across the OSIRIS-REx TAG sequence.

Use the cache from osiris_tag.py (place both scripts in one directory).
    python osiris_pairs.py --cache cache --out ./site
    python osiris_pairs.py --cache cache --offline --check ./site
Requires NumPy and SpiceyPy. Input SHA-256s are checked in osiris_tag.py.

The two epoch pairs use the same 8 x 4 grid in the first exposure. All tested
centres are retained, including out-of-bounds projections. Every stored sample
is an original calibrated FITS I/F value in display order (right, down).
Search offsets refer to integer pixels around the rounded geometric prediction.
Correlations in the browser are evaluated by direct sums; here by FFT.
"""
import argparse
from hashlib import sha256
import json
from pathlib import Path
import numpy as np
import spiceypy as sp
import osiris_tag as nav

HALF, SEARCH, MARGIN = 16, 32, 24
CAM = 'ORX_OCAMS_SAMCAM'


def load(cache, seed, offline):
    frame = nav.frame_data(cache, seed, offline)
    raw = (cache / frame['filename'].lower()).read_bytes()
    hdr = {raw[i:i+8].strip(): raw[i+10:i+80].split(b'/')[0].strip()
           for i in range(0, 11520, 80) if raw[i+8:i+10] == b'= '}
    assert all(int(hdr[k]) == v for k, v in [(b'BITPIX', -32), (b'NAXIS', 2),
               (b'NAXIS1', 1024), (b'NAXIS2', 1024)])
    assert float(hdr.get(b'BSCALE', 1)) == 1 and float(hdr.get(b'BZERO', 0)) == 0
    assert any(raw[p:p+8].strip() == b'END' for p in range(8640, 11520, 80))
    img = np.frombuffer(raw, '>f4', count=1024**2, offset=11520).reshape(1024,1024)[::-1]
    assert np.isfinite(img).all()
    t = sp.str2et(frame['geometryUtc'])
    return (img, sp.spkpos('-64362', t, nav.FIXED, 'NONE', '2101955')[0],
            sp.pxform(CAM, nav.FIXED, t), frame['sourceSha256'])


def project(shape, first, second, u, v, tangent):
    ray = first[2] @ np.array([(511.5-u)*tangent, (511.5-v)*tangent, 1])
    _, point, found = sp.dskx02(*shape[:2], first[1], ray)
    assert found
    x, y, z = second[2].T @ (point-second[1])
    assert z > 0
    return 511.5 - np.array([x, y])/(z*tangent)


def sample_template(source, jac):
    y, x = np.mgrid[-HALF:HALF+1,-HALF:HALF+1]
    a, b = np.linalg.solve(jac, np.vstack((x.ravel(),y.ravel()))) + MARGIN
    i, j = a.astype(int), b.astype(int)
    assert min(i.min(),j.min()) >= 0 and max(i.max(),j.max()) < 2*MARGIN
    dx, dy = a-i, b-j
    t = ((1-dx) * ((1-dy)*source[j,i] + dy*source[j+1,i])
         + dx * ((1-dy)*source[j,i+1] + dy*source[j+1,i+1]))
    return t.reshape(x.shape)


def maxima(t, a):
    k = 2*HALF+1
    t -= t.mean()
    t /= np.linalg.norm(t)
    def sums(values):
        p = np.pad(values, ((1,0),(1,0))).cumsum(0).cumsum(1)
        return p[k:,k:]+p[:-k,:-k]-p[:-k,k:]-p[k:,:-k]
    var = sums(a*a)-sums(a)**2/k**2
    assert (var > 0).all()
    size = (128,128)
    freq = np.fft.rfft2(a, size) * np.conj(np.fft.rfft2(t, size))
    raw = np.fft.irfft2(freq, size)[:var.shape[0],:var.shape[1]]
    corr = raw / np.sqrt(var)
    assert corr.shape == (65,65) and abs(corr).max() <= 1 + 1e-8
    result = []
    for r in [0,4,8,16,32]:
        z = corr[SEARCH-r:SEARCH+r+1,SEARCH-r:SEARCH+r+1]
        j, i = np.unravel_index(np.argmax(z),z.shape)
        result.append([int(i)-r,int(j)-r,round(float(z[j,i]),9)])
    return result


def build(cache, offline):
    shapes, _, _ = nav.kernels(cache, offline)
    frames = {s[0]: load(cache,s,offline) for s in nav.SAMCAM if s[0] in [65,69,70]}
    step = sp.gdpool('INS-64362_PIXEL_SIZE',0,1)[0]/(1000*sp.gdpool('INS-64362_FOCAL_LENGTH',0,1)[0])
    blob = bytearray()
    grid = []
    for start, stop in [(65,69),(69,70)]:
        a,b = frames[start], frames[stop]
        def xy(u,v):
            return project(shapes[1], a, b, u, v, step)
        for v in range(88,299,70):
            for u in range(116,915,114):
                pred = xy(u,v)
                i,j = np.rint(pred).astype(int)
                item = dict(start=start, stop=stop, u=u, v=v, predicted=np.round(pred,8).tolist(),
                            offset=-1, jacobian=[], peaks=[])
                grid.append(item)
                h = SEARCH+HALF
                if min(i,j,1023-i,1023-j) < h:
                    assert start == 69 and i < 0
                    continue
                jac = np.column_stack((xy(u+HALF,v)-xy(u-HALF,v),
                                       xy(u,v+HALF)-xy(u,v-HALF)))/(2*HALF)
                jac = np.round(jac,11)
                source = a[0][v-MARGIN:v+MARGIN+1,u-MARGIN:u+MARGIN+1]
                target = b[0][j-h:j+h+1,i-h:i+h+1]
                item.update(jacobian=jac.ravel().tolist(), offset=len(blob)//4,
                            peaks=maxima(sample_template(source.astype(float),jac), target.astype(float)))
                for arr in [source,target]:
                    blob.extend(arr.astype('<f4').tobytes())
        valid = [item for item in grid if item['start']==start and item['peaks']]
        z = [c['peaks'][-1][-1] for c in valid]
        shift = [np.linalg.norm(np.rint(c['predicted'])+c['peaks'][-1][:2]-c['predicted']) for c in valid]
        print(start,stop,len(z),'median peak',np.median(z),'median offset px',np.median(shift),
              'peaks >= 0.90',sum(v>=.9 for v in z))
    assert len(blob) == 56 * (49**2+97**2)*4
    manifest = dict(version=1, grid=grid, sha256=sha256(blob).hexdigest(),
                    source={str(k):v[-1] for k,v in frames.items()})
    return manifest, blob


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--cache',type=Path,default=Path('osiris-cache'))
    parser.add_argument('--offline',action='store_true')
    target = parser.add_mutually_exclusive_group(required=True)
    target.add_argument('--check',type=Path)
    target.add_argument('--out',type=Path)
    args = parser.parse_args()
    args.cache.mkdir(exist_ok=True, parents=True)
    meta, raw = build(args.cache, args.offline)
    if args.check:
        nav.require(json.loads((args.check/'pairs.json').read_text())==meta,'Correlations changed')
        nav.require((args.check/'pairs.f32').read_bytes()==raw,'Raw window differs')
    else:
        args.out.mkdir(exist_ok=True, parents=True)
        (args.out/'pairs.json').write_bytes((json.dumps(meta,separators=(',',':'))+'\n').encode())
        (args.out/'pairs.f32').write_bytes(raw)
