"""Independent check of public/repro/themis_pair.py with GDAL and PROJ.
Usage: python scripts/verify-themis.py DIRECTORY_WITH_FIVE_PUBLIC_IMG_FILES
Optional developer dependencies: numpy, rasterio, pyproj.
"""
import json
import sys
import warnings
from hashlib import sha256
from pathlib import Path

import numpy as np
import rasterio
from pyproj import Proj
from rasterio.errors import NotGeoreferencedWarning

root = Path(__file__).resolve().parent.parent / 'public' / 'data' / 'themis'
c = json.loads((root / 'catalog.json').read_text())
j, i = np.mgrid[0:c['height'], 0:c['width']]
# Use an independent equidistant cylindrical display grid plus a PROJ sinusoidal projection.
radius = np.rad2deg(c['res']) * 100
eqc = Proj(proj='eqc', R=radius, lat_ts=c['lat'], lat_0=c['lat'], lon_0=c['lon'])
lon, lat = eqc((i-120)*100, (90-j)*100, inverse=True)
for s in c['scenes']:
    path = Path(sys.argv[1]) / (s['id'] + '.IMG')
    # This version does not supply GDAL with a machine-readable CRS.
    with warnings.catch_warnings():
        warnings.simplefilter('ignore', NotGeoreferencedWarning)
        with rasterio.open(path) as source:
            assert source.driver == 'PDS' and source.nodata == 0
            assert source.offsets == (s['offset'],) and source.scales == (s['scale'],)
            core = source.read(1)
    subset = core[s['top']:s['top']+s['height'], s['left']:s['left']+s['width']]
    assert subset.tobytes() == (root / (s['id'] + '.bin')).read_bytes()
    sinu = Proj(proj='sinu', R=radius, lon_0=s['central'])
    x, y = sinu(lon, lat)
    cols = np.rint(x/100-s['sampleOffset']).astype(int)
    rows = np.rint(-y/100-s['lineOffset']).astype(int)
    projected = core[rows,cols]
    assert sha256(projected.tobytes()).hexdigest() == s['projectedDigest']
    print(s['id'], 'verified', projected.size, 'cells;', (projected == 0).sum(), 'nulls')
