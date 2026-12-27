"""Rebuild the OSIRIS-REx local surface, SamCam ray controls and IMU sample.

Place this file beside osiris_tag.py. Requires Python 3.10+, NumPy and
SpiceyPy. The same cache can be used for both programs.
    python osiris_site.py --cache ./cache --out ./site
    python osiris_site.py --cache ./cache --check ./site --offline

Source DSK: OSIRIS-REx SPICE archive, local Nightingale v021, plate surface
300050021. The origin, column and row vectors are expressed in IAU_BENNU
metres. The 0.2 mm storage step is not a statement of terrain accuracy.
IMU: K. J. Walsh et al., Sci. Adv. 8 (2022) eabm6229, data file S1, CC BY 4.0.
The text file is copied exactly. Integration is a separate illustrative model.
"""
import argparse
import hashlib
from io import BytesIO
import json
from pathlib import Path
from zipfile import ZipFile
import numpy as np
import spiceypy as sp
import osiris_tag as nav

SOURCE = 'https://pmc-oa-opendata.s3.amazonaws.com/PMC9262326.1/sciadv.abm6229_data_s1.zip'
ZIP_SHA = '4e48259892ca7f5721e3b07ce980f041549bc0bab86ae8de3b292712d729767b'
FILE_SHA = 'd92387cfa1839e68867bec583d664130d768ee3d479ac6ea6005cfcdc2d22d46'
MEMBER = 'sciadv.abm6229_data_s1.txt'
COL, ROW, SIDE, STEP = 315, 320, 401, .0002
CAM = 'ORX_OCAMS_SAMCAM'
CHECKS = [(0, 0), (1023, 0), (0, 1023), (1023, 1023),
          (511.5, 511.5), (512, 512), (238, 274), (743, 455), (181, 893)]


def vec(a, n=10):
    return np.round(np.asarray(a, dtype=float), n).tolist()


def surface(shape):
    handle, segment, surface_id = shape
    assert surface_id == 300050021
    assert sp.dskz02(handle, segment) == (1_002_001, 2_000_000)
    points = sp.dskv02(handle, segment, 1, 1_002_001).reshape(1001, 1001, 3)
    v = 1000 * points[ROW:ROW+SIDE, COL:COL+SIDE].reshape(-1, 3)
    triangles = sp.dskp02(handle, segment, 1, 2_000_000).reshape(1000, 1000, 2, 3)
    idx = np.arange(SIDE-1)
    base = 1 + (idx[None, :] + COL) + (idx[:, None] + ROW) * 1001
    assert np.array_equal(triangles[ROW:ROW+SIDE-1, COL:COL+SIDE-1],
                          base[..., None, None] + np.array([[0,1001,1],[1,1001,1002]]))
    # The original DTM uses a regular planar grid displaced in one common
    # direction. Recover it rather than inferring a slope from lat/lon.
    j, i = np.indices((SIDE, SIDE))
    design = np.array([np.ones(v.shape[0]), i.ravel(), j.ravel()]).T
    basis = np.array(vec(np.linalg.lstsq(design, v, rcond=None)[0], 12))
    residual = v - design @ basis
    normal = np.linalg.eigh(residual.T @ residual)[1][:, -1]
    normal *= np.sign(np.dot(basis[0], normal))
    normal = np.array(vec(normal, 11))
    height = np.rint(residual @ normal / STEP)
    assert np.max(np.abs(height)) < 32767
    packed = height.astype('<i2').tobytes()
    recovered = design @ basis + np.outer(height * STEP, normal)
    errors = np.linalg.norm(recovered - v, axis=1)
    assert np.max(errors) < .000102
    return dict(id=surface_id, column=COL, row=ROW, size=SIDE, stepM=STEP,
                basisM=basis.tolist(), axis=normal.tolist(), sha256=hashlib.sha256(packed).hexdigest(),
                peakErrorM=round(float(errors.max()), 10),
                rmsErrorM=round(float(np.sqrt(np.mean(errors**2))), 10)), packed


def calibration(shape, frames):
    key = 'INS-64362_'
    def pool(name, n=1):
        return sp.gdpool(key+name, 0, n)
    focal, pitch = pool('FOCAL_LENGTH')[0], pool('PIXEL_SIZE')[0]
    ref = pool('FOV_REF_ANGLE')[0]
    x, y = pool('SPOC_FITS_NAXIS1', 3), pool('SPOC_FITS_NAXIS2', 3)
    centre = pool('CCD_CENTER', 2)
    assert list(centre) == [511.5, 511.5]
    assert list(x) == [-1,0,0] and list(y) == [0,1,0]
    assert sp.getfov(-64362,4)[1] == CAM
    controls = []
    for frame in frames:
        t = sp.str2et(frame['geometryUtc'])
        cam = sp.spkpos('-64362', t, nav.FIXED, 'NONE', '2101955')[0]
        from_sc = sp.spkpos('-64362', t, nav.SC, 'NONE', '-64')[0]*1000
        axes = sp.pxform(CAM, nav.SC, t)
        rotation = sp.pxform(CAM, nav.FIXED, t)
        for scale_key,scale in [('pitch', pitch/(1000*focal)), ('field', np.tan(np.deg2rad(ref))/512)]:
            for u, v in CHECKS:
                # Web previews flip the rows, but not columns, of the source.
                ray = np.array([0., 0., 1.])+scale*((u-centre[0])*x+(1023-v-centre[1])*y)
                unit = rotation @ ray / np.linalg.norm(ray)
                plate, hit, ok = sp.dskx02(*shape[:2], cam, unit)
                assert ok
                j, i = divmod((plate-1)//2, 1000)
                assert ROW <= j < ROW+SIDE-1 and COL <= i < COL+SIDE-1
                controls.append([frame['sourceIndex'], scale_key, u,v,plate,
                                 *vec(cam*1000,8),*vec(unit,11),*vec(hit*1000,8)])
    return dict(offsetM=vec(from_sc), axes=vec(axes,13), camera=CAM,
                focalMm=float(focal), pixelUm=float(pitch), halfAngleDeg=float(ref),
                convention='0-based display centres, u right, v down, FITS i=u, j=1023-v'), controls


def imu(cache, offline):
    path = cache / SOURCE.split('/')[-1]
    if not path.is_file():
        raw = nav.download(SOURCE, 50_000, offline)
        nav.verify(raw, ZIP_SHA, path.name)
        path.write_bytes(raw)
    nav.verify(path.read_bytes(), ZIP_SHA, path.name)
    with ZipFile(path) as archive:
        raw = archive.read(MEMBER)
    nav.verify(raw, FILE_SHA, MEMBER)
    t, z = np.loadtxt(BytesIO(raw), skiprows=1).T
    assert len(t) == 300 and np.max(abs(t - (49.004+np.arange(300)/200))) < 1e-12
    def integrate(start, stop, speed=.100):
        # Integrate a continuous piecewise linear acceleration with independent
        # 2-point Gauss quadrature over every full interval and two edge spans.
        breaks = np.r_[start, t[(t>start) & (t<stop)], stop]
        half = np.diff(breaks)/2
        q = (breaks[:-1]+breaks[1:])/2
        a, b = q-half/np.sqrt(3), q+half/np.sqrt(3)
        za, zb = np.interp(a,t,z), np.interp(b,t,z)
        return [start,stop,speed,round(float(speed + half @ (za+zb)),12),
                round(float(speed*(stop-start)+half @ ((stop-a)*za+(stop-b)*zb)),12)]
    tests = [integrate(x,y,v) for x in [49.795,49.845,49.895]
             for y in [50.071,50.077,50.101,50.499] for v in [.09,.10,.11]]
    return dict(citation='K. J. Walsh et al., Science Advances 8 (2022), eabm6229, Data file S1',
                paper='https://doi.org/10.1126/sciadv.abm6229', sourceUrl=SOURCE,
                license='https://creativecommons.org/licenses/by/4.0/',
                archiveSha256=ZIP_SHA, filename=MEMBER, sha256=FILE_SHA), raw, tests


def build(cache, offline):
    shapes, files, _ = nav.kernels(cache, offline)
    frames = [nav.frame_data(cache, seed, offline) for seed in nav.SAMCAM]
    mesh, packed = surface(shapes[1])
    optics, controls = calibration(shapes[1], frames)
    source, raw, tests = imu(cache, offline)
    dsk = next(e for e in files if e['file'].startswith('bennu_l_'))
    meta = dict(version=1, frame='IAU_BENNU', shape=dsk, mesh=mesh, camera=optics, accelerometer=source)
    checks = dict(rays=controls, integrals=tests)
    print('Vertices',len(packed)//2,'max residual (m)',mesh['peakErrorM'],'rays',len(controls),
          'IMU',len(raw.splitlines())-1,'integrals',len(tests))
    return {'nightingale.i16':packed,'imu.txt':raw,'site.json':meta,'checks.json':checks}


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--cache',type=Path,default=Path('osiris-cache'))
    parser.add_argument('--offline',action='store_true')
    target=parser.add_mutually_exclusive_group(required=True)
    target.add_argument('--check',type=Path)
    target.add_argument('--out',type=Path)
    args=parser.parse_args()
    args.cache.mkdir(exist_ok=True,parents=True)
    if args.out:
        args.out.mkdir(exist_ok=True,parents=True)
    for name,value in build(args.cache,args.offline).items():
        if args.check:
            dest=args.check/name
            if isinstance(value,bytes):
                nav.require(dest.read_bytes()==value, 'Data drift: '+name)
            else:
                nav.require(json.loads(dest.read_text(encoding='utf8'))==value, 'Control drift: '+name)
        else:
            path=args.out/name
            path.write_bytes(value if isinstance(value,bytes) else
                             (json.dumps(value,separators=(',',':'))+'\n').encode())
