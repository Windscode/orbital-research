"""Rebuild the small MOLA reference grid and Mars-fixed Sun vectors.

Python 3.11+, numpy and spiceypy. Run in any clean directory.
    python -m pip install numpy spiceypy
    python themis_terrain.py --cache kernels --output themis [--check-ode]
All checks run on public inputs. Six Range requests select whole original
rows before cropping. SHA-256 for a row band covers exactly the inclusive
byte interval in the output manifest. Crop hashes cover the packed grid
subsets. The label, projection and SPICE hashes cover complete files.

Sources
    MGS MOLA Science Team / NASA PDS, MGS-M-MOLA-5-MEGDR-L3-V1.0
    https://pds-geosciences.wustl.edu/missions/mgs/megdr.html
    https://pds-geosciences.wustl.edu/mgs/mgs-m-mola-5-megdr-l3-v1/mgsl_300x/
    https://naif.jpl.nasa.gov/pub/naif/toolkit_docs/C/cspice/spkpos_c.html
    https://naif.jpl.nasa.gov/pub/naif/toolkit_docs/C/cspice/spkcpo_c.html
    https://nssdc.gsfc.nasa.gov/planetary/factsheet/sunfact.html
See themis_pair.py for the corresponding THEMIS PDS IRPBT1 products.

The map has planetocentric latitudes and east longitudes. MEGT is median
height above the GMM3 (mgm1025, degree/order 50) areoid. MEGR is mean
radius, used for geometry. Both include interpolated cells where MEGC = 0.
Neither the laser footprints nor individual THEMIS line times are resolved.
Computed illumination is geometric and ignores atmosphere and roughness.
The sampled horizon is a local centre-line diagnostic only. Its difference
from solar altitude does not measure an illuminated fraction of the disc.
"""

import argparse
from base64 import b64encode
from dataclasses import dataclass
from hashlib import sha256
import json
from math import asin, atan, atan2, cos, degrees, floor, radians
from pathlib import Path
from urllib.request import Request, urlopen

import numpy as np
import spiceypy as sp

PDS = "https://pds-geosciences.wustl.edu/mgs/mgs-m-mola-5-megdr-l3-v1/mgsl_300x/"
NAIF = "https://naif.jpl.nasa.gov/pub/naif/pds/data/lro-l-spice-6-v1.0/lrosp_1000/data/"
ODE = ("https://oderest.rsl.wustl.edu/live2/?query=product&target=mars"
       "&ihid=ODY&iid=THEMIS&pt=IRPBT1&output=json&results=mf"
       "&minlat=40.748&maxlat=40.752&westernlon=350.538&easternlon=350.542&limit=200")
FILES = {
    PDS + "catalog/dsmap.cat": "26ef7facd75a7a4523b2fb6a1c92c075f3a9b4cc30888f01d1e6fe0be4816531",
    NAIF + "lsk/naif0012.tls": "89ca987f0a09a20515dca2d23043e39208f583337d69691149556ba01806a1a0",
    NAIF + "pck/pck00010.tpc": "cfe705897e4230c5aeb157e0eb81bddab2a039b8f9106aa3ff02219bf95ca38b",
    NAIF + "spk/de421.bsp": "7b69803b2001ad4790f819f988e1df877e81ad3373b1f2d1def98b58891424fe",
}
# Original storage type, complete label digest, full-width row band digest
RASTERS = {
    "megt44n270hb": (">i2", "8b07e27293aae7249763441469123dbac3142ba856481f0c3501f2cba0f1d999",
                     "759db8e171cb7df01f01b6dcf1df896f4f28dcbd00e0e2d5bba9fed0281f124e"),
    "megr44n270hb": (">i2", "f43ffd985af1cc45289bf29e6c76b4f9a2df2d81094c6eb4a59f3896f547337e",
                     "c337845368b44ce5e47f5659929914b078046a81ee8cf940172132f6ba871f5e"),
    "megc44n270hb": ("u1", "d0796cd5bc4642d43c194db09b23a492f75e1e23fd93c76a60e5359e9f5235ab",
                     "9e30f67baa32b5935a5223654d6282643e6997ae1fa0b12620ebd1c57806402f"),
    "megr90n000fb": (">i2", "c07d5d618b310f37ba955171777c2f98650fe6485834eb38edf5a8d5fdc4eda8",
                     "c13c07a824237b56ddbb6a22a0a19ec8ed348aa5ca61382d07cd1e380f454360"),
    "megc90n000fb": (">i2", "9f1cf93513bcc3862068d514e870845119e3f667fdfedcb8b4f39f3ec498fd8c",
                     "2a5d615f9bcdbfcf5980fe91420c33a927222815dcabbfab4508a019822261ea"),
}
# ODE product, UTC start / observation / stop, scene centre (N, E), LTST, incidence
SCENES = [
    ("I35393009PBT", "2009-12-06T14:31:53.138", "2009-12-06T14:32:53.137",
     "2009-12-06T14:33:53.137", 39.231, 350.65, 15.247, 53.329),
    ("I35462033PBT", "2009-12-12T06:19:43.922", "2009-12-12T06:20:35.387",
     "2009-12-12T06:21:26.852", 40.416, 350.318, 3.421, 111.345),
    ("I05081018PBT", "2003-02-05T20:53:27.428", "2003-02-05T20:55:27.164",
     "2003-02-05T20:57:26.900", 42.337, 351.108, 17.183, 69.065),
    ("I04975002PBT", "2003-01-28T02:54:09.433", "2003-01-28T02:57:08.901",
     "2003-01-28T03:00:08.370", 37.237, 351.028, 4.803, 91.848),
    ("I03814002PBT", "2002-10-24T13:24:18.849", "2002-10-24T13:25:18.848",
     "2002-10-24T13:26:18.848", 40.44, 350.659, 4.395, 90.333),
]
BASE_M, FRAME = 3396000, "IAU_MARS"


@dataclass(frozen=True)
class Grid:
    # Crops begin at a zero-based sample and line, retaining raw storage order.
    left: int
    top: int
    width: int
    height: int
    res: int
    west: int
    north: int
    sample_offset: float
    line_offset: float
    step: int
    limit: int

    def info(self):
        return dict(left=self.left, top=self.top, width=self.width, height=self.height,
                    res=self.res, west=self.west, north=self.north, stepM=self.step, limitM=self.limit)


NEAR = Grid(10232, 362, 154, 108, 128, 270, 44, -11519.5, 5632.5, 200, 12000)
FAR = Grid(11129, 1512, 176, 128, 32, 0, 90, 5760.5, 2880.5, 500, 100000)


def download(cache, url, digest, band=None, suffix=".rows"):
    file = cache / (url.split("/")[-1] + (suffix if band else ""))
    if not file.exists():
        req = Request(url, headers={"Accept-Encoding": "identity"})
        if band:
            first, last, size = band
            req.add_header("Range", f"bytes={first}-{last}")
        with urlopen(req, timeout=180) as response:
            if not band:
                data = response.read()
            else:
                if response.status == 200:  # Server ignored the Range header.
                    response.read(first)
                elif (response.status != 206 or
                      response.headers.get("Content-Range") != f"bytes {first}-{last}/{size}"):
                    raise ValueError("Unexpected row range in " + url)
                data = response.read(last - first + 1)
        if sha256(data).hexdigest() != digest:
            raise ValueError("Unexpected archive content in " + url)
        file.write_bytes(data)
    if sha256(file.read_bytes()).hexdigest() != digest:
        raise ValueError("Cache digest mismatch in " + str(file))
    return file


def extended_grid(cache):
    """Only for controls. Keep the full-resolution 100 km grid out of the app."""
    url = PDS + "meg128/megr44n270hb.img"
    digest = "d7b9ff24d3d5121617e1852d56fb391f058f4a9541450a27ec42ef9aa9b8f772"
    first, last = 168 * 23040, 668 * 23040 - 1
    file = download(cache, url, digest, (first, last, 5632 * 23040), ".extended")
    rows = np.frombuffer(file.read_bytes(), dtype=">i2").reshape(500, 11520)
    return rows, dict(image=url, firstByte=first, lastByte=last, rowsSha256=digest,
                      resolution=128, startM=200, limitM=100000, stepM=1)


def raster(cache, name, dtype, label_sha, rows_sha):
    grid = NEAR if name.endswith("44n270hb") else FAR
    url = PDS + f"meg{grid.res:03}/" + name
    label = download(cache, url + ".lbl", label_sha).read_text("ascii")
    fields = (s.split("=", 1) for s in label.splitlines() if "=" in s)
    t = {key.strip(): value.strip().strip('"') for key, value in fields}
    assert t["DATA_SET_ID"] == "MGS-M-MOLA-5-MEGDR-L3-V1.0" and t["PRODUCT_VERSION_ID"] == "2.0"
    assert t["PRODUCT_ID"] == t["^IMAGE"] == name.upper() + ".IMG"
    assert t["MAP_PROJECTION_TYPE"] == "SIMPLE CYLINDRICAL"
    assert t["COORDINATE_SYSTEM_NAME"] == "PLANETOCENTRIC"
    assert t["POSITIVE_LONGITUDE_DIRECTION"] == "EAST"
    assert float(t["MAP_RESOLUTION"].split()[0]) == grid.res
    assert float(t["SAMPLE_PROJECTION_OFFSET"]) == grid.sample_offset
    assert float(t["LINE_PROJECTION_OFFSET"]) == grid.line_offset
    assert (t["SAMPLE_TYPE"], int(t["SAMPLE_BITS"])) == (
        ("MSB_INTEGER", 16) if dtype == ">i2" else ("UNSIGNED_INTEGER", 8))
    if name.startswith("megr"):
        assert (int(t["OFFSET"]), int(t["SCALING_FACTOR"])) == (BASE_M, 1)
    nx, ny, stride = int(t["LINE_SAMPLES"]), int(t["LINES"]), int(t["RECORD_BYTES"])
    assert nx == 11520 and ny == (5632 if grid is NEAR else 5760) and stride == nx * np.dtype(dtype).itemsize
    first, last = grid.top * stride, (grid.top + grid.height) * stride - 1
    file = download(cache, url + ".img", rows_sha, (first, last, ny * stride))
    full_rows = np.frombuffer(file.read_bytes(), dtype=dtype).reshape(grid.height, nx)
    cells = full_rows[:, grid.left:grid.left + grid.width]
    source = dict(label=url + ".lbl", labelSha256=label_sha, image=url + ".img",
                  firstByte=first, lastByte=last, rowsSha256=rows_sha,
                  cropSha256=sha256(cells.tobytes()).hexdigest())
    return cells, source


def check_ode():
    with urlopen(ODE, timeout=90) as response:
        rows = json.load(response)["ODEResults"]["Products"]["Product"]
    for name, start, mid, stop, *geometry in SCENES:
        row, = [q for q in rows if name in q["FilesURL"]]
        assert [row[k] for k in ("UTC_start_time", "Observation_time", "UTC_stop_time")] == [start, mid, stop]
        fields = "Center_latitude", "Center_longitude", "Solar_time", "Incidence_angle"
        assert [float(row[k]) for k in fields] == geometry


def sky(name, start, mid, stop, lat, lon, solar, incidence):
    # Converged light-time and stellar aberration in the reception case.
    times = [sp.str2et(t) for t in (start, mid, stop)]
    assert abs(times[1] - (times[0] + times[2]) / 2) < 0.00051
    vectors = [sp.spkpos("SUN", et, FRAME, "CN+S", "MARS")[0] for et in times]
    # Compare the catalogue at its own scene centre, not at a selected thermal cell.
    sub_lon = degrees(sp.reclat(vectors[1])[1]) % 360
    unit = sp.latrec(1, radians(lon), radians(lat))
    check_hour = (12 + (lon - sub_lon) / 15) % 24
    check_angle = degrees(sp.vsep(unit, vectors[1]))
    assert abs(check_hour - solar) < 0.001 and abs(check_angle - incidence) < 0.006
    return dict(id=name, start=start + "Z", observed=mid + "Z", stop=stop + "Z",
                centre=dict(lat=lat, lon=lon, solar=solar, incidence=incidence,
                            spiceSolar=round(check_hour, 8), spiceIncidence=round(check_angle, 8)),
                sunKm=[np.round(v, 5).tolist() for v in vectors])


def native(lat, lon, grid=NEAR):
    """DSMAP.CAT 1-based pixel centres, then zero-based crop coordinates."""
    sample = grid.sample_offset + grid.res * (lon - 180)
    line = grid.line_offset - grid.res * lat
    return sample - grid.left - 1, line - grid.top - 1


def sample_at(arr, lat, lon, grid=NEAR):
    x, y = native(lat, lon, grid)
    i, j = floor(x), floor(y)
    assert 0 <= i < grid.width - 1 and 0 <= j < grid.height - 1
    a, b = x - i, y - j
    return float(np.array([1 - b, b]) @ arr[j:j+2, i:i+2] @ np.array([1 - a, a]))


def overlap(grids):
    """Compare the same MOLA shots in the two independently binned products.

    This tests pixel alignment, row order and scaling, not absolute accuracy.
    A coarse bin directly observed by MOLA should be the count-weighted mean
    radius of the measured fine bins, apart from two integer rounding steps.
    """
    _, radii, counts, far_radii, far_counts = grids
    k = NEAR.res // FAR.res
    u0 = NEAR.west * NEAR.res + NEAR.left
    v0 = (FAR.north - NEAR.north) * NEAR.res + NEAR.top
    left, top = (-u0) % k, (-v0) % k
    width, height = (NEAR.width - left) // k, (NEAR.height - top) // k
    fx, fy = (u0 + left) // k - FAR.left, (v0 + top) // k - FAR.top
    region = np.s_[fy:fy + height, fx:fx + width]

    def total(arr):
        sub = arr[top:top + height*k, left:left + width*k]
        return sub.reshape(height, k, width, k).sum(axis=(1, 3))

    n = total(counts)
    assert np.array_equal(n, far_counts[region])
    means = total(radii.astype(np.int64) * counts)[n > 0] / n[n > 0]
    delta = np.abs(means - far_radii[region][n > 0])
    assert delta.max() <= 1
    return dict(bins=n.size, shots=int(n.sum()), measured=len(delta),
                maxRadiusDeltaM=round(float(delta.max()), 8))


def high_horizon(rows, up, direction, radius):
    """Sensitivity test at 128 cells/degree for the entire ray.

    This uses the same laser data. The 1 m integration step only samples the
    interpolated surface more finely. It adds no terrain detail. Differences
    with the web result are sample comparisons, not error bounds.
    """
    distance = np.arange(200, 100001, 1)
    arc = distance / radius
    x, y, z = np.outer(up, np.cos(arc)) + np.outer(direction, np.sin(arc))
    u = (np.degrees(np.arctan2(y, x)) % 360 - 270) * 128 - .5
    v = (44 - np.degrees(np.arctan2(z, np.hypot(x, y)))) * 128 - 168.5
    i, j = np.floor(u).astype(int), np.floor(v).astype(int)
    assert 0 <= i.min() <= i.max() < rows.shape[1] - 1 and 0 <= j.min() <= j.max() < rows.shape[0] - 1
    a, b = u - i, v - j
    rd = BASE_M + ((1-b)*((1-a)*rows[j, i] + a*rows[j, i+1]) +
                   b*((1-a)*rows[j+1, i] + a*rows[j+1, i+1]))
    angles = np.degrees(np.arctan2(rd * np.cos(arc) - radius, rd * np.sin(arc)))
    idx = np.argmax(angles)
    return dict(horizon128=round(float(angles[idx]), 8), blocker128Km=float(distance[idx]) / 1000,
                stepDelta=round(float(angles[idx] - np.max(angles[::2])), 8))


def reference(grids, extended, scenes, x, y):
    """Independent Cartesian controls. Fit a radial gradient using NumPy SVD."""
    heights, radii, counts, far_radii, far_counts = grids
    near_support, far_support = counts > 0, far_counts > 0
    lat = 40.75 + (90 - y) / 592.747
    lon = 350.54 + (x - 120) / (592.747 * cos(radians(40.75)))
    i, j = [floor(n + .5) for n in native(lat, lon)]
    radius = BASE_M + sample_at(radii, lat, lon)
    up = sp.latrec(1, radians(lon), radians(lat))
    east = sp.ucrss(np.array([0., 0., 1.]), up)
    north = sp.ucrss(up, east)
    vectors = np.stack((east, north, up))

    def fit(width):
        rows, values = [], []
        for jj in range(j - width, j + width + 1):
            for ii in range(i - width, i + width + 1):
                # Invert the label equation. Project directions on the tangent
                # plane at the selected point, avoiding a fictitious gradient
                # from the curvature of a constant-radius body.
                lam = 180 + (NEAR.left + ii + 1 - NEAR.sample_offset) / NEAR.res
                phi = (NEAR.line_offset - NEAR.top - jj - 1) / NEAR.res
                pos = sp.latrec(radius, radians(lam), radians(phi))
                rows.append([east @ pos, north @ pos, 1.])
                values.append(float(radii[jj, ii]))
        (a, b, _), err, rank, _ = np.linalg.lstsq(rows, values, rcond=None)
        assert rank == 3
        region = counts[j-width:j+width+1, i-width:i+width+1]
        norm = sp.vhat(np.array([-a, -b, 1.]))
        aspect = degrees(atan2(-a, -b)) % 360 if np.hypot(a, b) > 1e-10 else None
        return norm, dict(side=2*width+1, measured=int(np.count_nonzero(region)),
                          slope=round(degrees(atan(np.hypot(a, b))), 8),
                          aspect=None if aspect is None else round(aspect, 8),
                          rmsM=round(float(np.sqrt(err[0] / region.size)), 8))

    fn, fine = fit(1)
    wn, wide = fit(2)
    lights, deviations = [], []
    for scene in scenes:
        # Check the approximation used on the web against three direct
        # topocentric CSPICE states, which include the observer's velocity.
        alts = []
        for key, sun in zip(("start", "observed", "stop"), scene["sunKm"]):
            pos = radius / 1000 * up
            time = sp.str2et(scene[key][:-1])
            exact = sp.spkcpo("SUN", time, FRAME, "OBSERVER", "CN+S", pos, "MARS", FRAME)[0][:3]
            ray = sun - pos
            deviations.append(degrees(sp.vsep(ray, exact)))
            alts.append(90 - degrees(sp.vsep(ray, up)))
        ray = scene["sunKm"][1] - pos
        local = vectors @ ray
        tangent = sp.vhat(sp.vperp(ray, up))

        def horizon(s, bearing, grid, layer, measured):
            direction = up * np.cos(s / radius) + bearing * np.sin(s / radius)
            _, lam, phi = sp.reclat(direction)
            loc = degrees(phi), degrees(lam) % 360, grid
            rd = BASE_M + sample_at(layer, *loc)
            angle = 90 - degrees(sp.vsep(rd * direction - radius * up, up))
            return angle, s, sample_at(measured, *loc)

        # Great-circle range on the local sphere, not chord length.
        def peaks(bearing):
            near = max(horizon(s, bearing, NEAR, radii, near_support)
                       for s in range(NEAR.step, NEAR.limit + 1, NEAR.step))
            far = max(horizon(s, bearing, FAR, far_radii, far_support)
                      for s in range(NEAR.limit + FAR.step, FAR.limit + 1, FAR.step))
            return near, max(near, far)

        local_peak, (angle, dist, weight) = peaks(tangent)
        start, stop = [peaks(sp.vhat(sp.vperp(scene["sunKm"][k] - pos, up)))[1][0] for k in (0, 2)]
        subsolar = degrees(sp.reclat(np.array(scene["sunKm"][1]))[1])
        check = high_horizon(extended, up, tangent, radius)
        lights.append(dict(id=scene["id"], **check, startAltitude=round(alts[0], 8),
                           solarHour=round((12 + (lon - subsolar)/15) % 24, 8),
                           semiDiameter=round(degrees(asin(695700 / sp.vnorm(ray))), 8),
                           startMargin=round(alts[0] - start, 8), stopMargin=round(alts[2] - stop, 8),
                           altitude=round(alts[1], 8), stopAltitude=round(alts[2], 8),
                           azimuth=round(degrees(atan2(local[0], local[1])) % 360, 8),
                           incidence=round(degrees(sp.vsep(local, fn)), 8),
                           wideIncidence=round(degrees(sp.vsep(local, wn)), 8),
                           localHorizon=round(local_peak[0], 8), localBlockerKm=local_peak[1] / 1000,
                           horizon=round(angle, 8), blockerKm=dist / 1000, blockerWeight=round(weight, 8)))
    return dict(x=x, y=y, sample=NEAR.left+i+1, line=NEAR.top+j+1, shots=int(counts[j, i]),
                elevationM=round(sample_at(heights, lat, lon), 6), radiusM=round(radius, 6),
                measuredWeight=round(sample_at(near_support, lat, lon), 8),
                fine=fine, wide=wide, lights=lights, maxObserverDelta=round(max(deviations), 10))


def build(cache, output):
    for url, digest in FILES.items():
        path = download(cache, url, digest)
        if url.startswith(NAIF):
            sp.furnsh(str(path))
    rasters, sources = zip(*(raster(cache, name, *spec) for name, spec in RASTERS.items()))
    scenes = [sky(*scene) for scene in SCENES]
    extended, control = extended_grid(cache)
    y, x = NEAR.top - 168, NEAR.left
    assert np.array_equal(extended[y:y+NEAR.height, x:x+NEAR.width], rasters[1])
    checks = [reference(rasters, extended, scenes, *cell) for cell in
              ((115, 93), (125, 85), (120, 90), (91, 81), (185, 157))]
    assert max(site["maxObserverDelta"] for site in checks) < 0.0001
    rays = [light for row in checks for light in row["lights"]]
    control.update(rays=len(rays), maxStepDelta=round(max(q["stepDelta"] for q in rays), 8),
                   maxAbsDelta=round(max(abs(q["horizon"] - q["horizon128"]) for q in rays), 8),
                   centreSignChanges=sum((q["altitude"] - q["horizon"]) *
                                         (q["altitude"] - q["horizon128"]) < 0 for q in rays))
    raw = b"".join(layer.tobytes() for layer in rasters)
    out = dict(archive="MGS-M-MOLA-5-MEGDR-L3-V1.0", version="2.0",
               sources=sources, files=FILES, query=ODE, frame=FRAME, aberration="CN+S",
               near=NEAR.info(), far=FAR.info(), overlap=overlap(rasters), control=control,
               radiusOffsetM=BASE_M, sunRadiusKm=695700, scenes=scenes, checks=checks,
               layout="MEGT128:i16be/MEGR128:i16be/MEGC128:u8/MEGR32:i16be/MEGC32:i16be",
               sha256=sha256(raw).hexdigest(), cells=b64encode(raw).decode("ascii"))
    (output / "terrain.json").write_text(json.dumps(out, separators=(",", ":"), allow_nan=False) + "\n",
                                         encoding="utf-8", newline="\n")
    print("MOLA cells with observations:", np.count_nonzero(rasters[2]), "of", NEAR.width * NEAR.height)
    for row in checks:
        print(row["x"], row["y"], row["elevationM"], "m", row["fine"], row["wide"])
    print("Horizon control:", control)
    print("Maximum observer correction at the five controls (deg):",
          max(site["maxObserverDelta"] for site in checks))


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--cache", type=Path, default=Path("kernels"))
    cli.add_argument("--output", type=Path, default=Path("themis"))
    cli.add_argument("--check-ode", action="store_true")
    args = cli.parse_args()
    if args.check_ode:
        check_ode()
    for folder in (args.cache, args.output):
        folder.mkdir(exist_ok=True, parents=True)
    try:
        build(args.cache, args.output)
    finally:
        sp.kclear()
