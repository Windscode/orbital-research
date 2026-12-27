"""Match two SPIRE 350 µm cutouts to HFI 857 GHz HEALPix pixel centres.

From the repository root, Python 3.10+:
  python public/repro/submm_beams.py --light
  python -m pip install numpy scipy astropy astropy-healpix requests
  python public/repro/submm_beams.py --cache submm-cache --check
To rebuild the binary tiles, replace --check with --out another-directory.
The light check uses only the standard library and the published cutouts.
The full check fetches ~20 MB of public SPIRE FITS and small byte ranges of
the 604 MB HFI file. Cached files are reused. No credentials are required.

SPIRE: Herschel Gould Belt Survey, André et al. 2010, A&A 518 L102
https://doi.org/10.26131/IRSA72 (NASA/IPAC IRSA).
Aquila: Könyves et al. 2015, A&A 584 A91, https://arxiv.org/abs/1507.05926
Credit: ESA, Philippe André (Herschel); ESA, Planck Collaboration (HFI).
Data terms https://www.cosmos.esa.int/web/esdc/terms-and-conditions
https://creativecommons.org/licenses/by-nc/3.0/igo/
HFI: Planck PR3, Planck 2018 results III, A&A 641 A3, HFI_RIMO_R3.00 FITS
https://irsa.ipac.caltech.edu/data/Planck/release_3/all-sky-maps/
Motivation and limitations: Bertincourt et al. 2016, A&A 588 A107,
https://arxiv.org/abs/1509.01784. These smaller windows, HFI release,
HGBS processing and simplified beam comparison do not repeat that paper's
relative gain measurement. No colour correction or zero-level fit is made.
"""

from argparse import ArgumentParser
import array
import hashlib
import io
import json
import math
from pathlib import Path
import struct
import sys
import time

DATA = Path("public/data/submm")
IRSA = "https://irsa.ipac.caltech.edu/data/"
HFI = IRSA+"Planck/release_3/all-sky-maps/maps/HFI_SkyMap_857_2048_R3.01_full.fits"
SPIRE = IRSA+"Herschel/HGBS/images/"
# Chosen zero-based source pixels near bright structure, not field centroids.
# The half-pixel midpoint of the delivered window is (xc-0.5, yc-0.5).
SOURCES = {
    "aquila": ("aquilaM2-350.fits", 780, 1104, 50, 5600,
               "b459487552ebcde559393cb7438ac013530229a628dbd6fe62a90a8fbf629f7f"),
    "polaris": ("polaris-350.fits", 980, 638, 3, 7800,
                "6731e9d9090b705e17943e0a3a35e8e997611bd22be425554204d13fcd7e0a2d"),
}
N, PAD = 360, 64
W = N+2*PAD
NATIVE, TARGET = 24.9, 4.64*60
SAMPLE = struct.Struct("<IfffIf")  # HEALPix id, projected x y, I, hits, II_COV


def require(ok, reason):
    if not ok:
        raise ValueError(reason)


def digest(blob):
    return hashlib.sha256(blob).hexdigest()


def cached(cache, url, start=None, stop=None):
    """If given, the interval [start, stop) is in file bytes, not rows."""
    import requests

    name = url.split("/")[-1]
    headers = {"Accept-Encoding": "identity"}
    if start is not None:
        name += f".{start}-{stop-1}.part"
        headers["Range"] = f"bytes={start}-{stop-1}"
    path = cache/name
    if not path.exists():
        for i in range(4):
            try:
                with requests.get(url, headers=headers, timeout=60, stream=True) as r:
                    r.raise_for_status()
                    if start is not None:
                        require(r.status_code == 206 and
                                r.headers.get("Content-Range") == f"bytes {start}-{stop-1}/603990720",
                                "Server did not honour the HFI byte interval")
                    blob = r.content
                path.write_bytes(blob)
                break
            except requests.RequestException:
                if i == 3:
                    raise
                time.sleep(2**i)
    blob = path.read_bytes()
    if start is not None:
        require(len(blob) == stop-start, "Corrupt partial FITS")
    return blob


def read_hfi(cache, ids):
    from astropy.io import fits
    import numpy as np

    # One empty primary HDU and one BINTABLE, no image data ahead of table.
    headers = cached(cache, HFI, 0, 3*2880)
    f = io.BytesIO(headers)
    head = fits.Header.fromfile(f)
    h = fits.Header.fromfile(f)
    require(head["NAXIS"] == 0 and f.tell() == len(headers), "HDU length")
    for name, value in {"XTENSION": "BINTABLE", "NAXIS1": 12, "NAXIS2": 12*2048**2,
                        "NSIDE": 2048, "ORDERING": "NESTED", "COORDSYS": "GALACTIC",
                        "TTYPE1": "I_STOKES", "TTYPE2": "HITS", "TTYPE3": "II_COV",
                        "TFORM1": "E", "TFORM2": "J", "TFORM3": "E", "TUNIT1": "MJy/sr",
                        "FREQ": "857", "FIRSTPIX": 0, "LASTPIX": 12*2048**2-1}.items():
        require(h[name] == value, name)
    dtype = np.dtype([("i", ">f4"), ("hits", ">i4"), ("cov", ">f4")])
    chunks = []
    spans = []
    for group in np.split(ids, np.flatnonzero(np.diff(ids) > 2048)+1):
        start = len(headers)+12*int(group[0])
        stop = len(headers)+12*(int(group[-1])+1)
        raw = cached(cache, HFI, start, stop)
        chunks.append(np.frombuffer(raw, dtype=dtype)[group-group[0]])
        spans.append([start, stop, digest(raw)])
    rows = np.concatenate(chunks)
    require((rows["hits"] > 0).all() and ((rows["i"] > -1e19) & np.isfinite(rows["i"])).all()
            and ((rows["cov"] > 0) & np.isfinite(rows["cov"])).all(), "Bad HEALPix sample")
    return rows, {"url": HFI, "headerSha256": digest(headers), "spans": spans}


def sigma(target):
    return math.sqrt(max(0, target**2-NATIVE**2))/(10*math.sqrt(8*math.log(2)))


def build(field, cache):
    from astropy.coordinates import FK5
    from astropy.io import fits
    import astropy.units as u
    from astropy.wcs import WCS
    from astropy.wcs.utils import wcs_to_celestial_frame
    from astropy_healpix import HEALPix
    import numpy as np
    from scipy.ndimage import gaussian_filter, map_coordinates

    name, xc, yc, scale, divisor, checksum = SOURCES[field]
    url = SPIRE+field+"/"+name
    require(digest(cached(cache, url)) == checksum, "SPIRE checksum")
    h = fits.getheader(cache/name)
    w = WCS(h)
    require(isinstance(wcs_to_celestial_frame(w), FK5) and h["EQUINOX"] == 2000
            and h["BUNIT"] == "MJy/sr" and h["CTYPE1"] == "RA---TAN" and h["CTYPE2"] == "DEC--TAN"
            and np.allclose(w.pixel_scale_matrix*3600, [[-10, 0], [0, 10]], atol=1e-5),
            "Unexpected SPIRE grid or units")
    require(h.get("POFFSET") == (94.4 if field == "aquila" else None), "SPIRE zero level")
    # Array and screen increase downwards. WCS y and FITS row increase upwards.
    x0, y0 = xc-N//2, yc+N//2-1
    sky = w.pixel_to_world(*[xc-0.5, yc-0.5])
    raw = fits.getdata(cache/name)[yc-W//2:yc+W//2, xc-W//2:xc+W//2][::-1].astype(float)
    require(raw.shape == (W, W) and np.isfinite(raw).all(), "Need unmasked SPIRE halo")
    # Sub-percent signed quantisation preserves negative intensities and peak contrast.
    q = np.rint(np.arcsinh(raw/scale)*divisor)
    require(np.max(abs(q)) < 32768, "Quantisation would overflow")
    wire = q.astype("<i2").tobytes()
    delta = np.abs(scale*np.sinh(q/divisor)-raw)
    # For painting the HFI image, assign each SPIRE grid point to its *containing*
    # sky pixel. For statistics use each HFI *centre* exactly once.
    hp = HEALPix(nside=2048, order="nested", frame="galactic")
    yy, xx = np.indices((N, N))
    owner = hp.skycoord_to_healpix(w.pixel_to_world(x0+xx, y0-yy))
    ids = np.unique(owner)
    x, y = w.world_to_pixel(hp.healpix_to_skycoord(ids))
    x, y = x-x0, y0-y
    mask = (x >= -.5) & (x < N-.5) & (y >= -.5) & (y < N-.5)
    # Independent completeness check: no wholly interior centre lost in rasterising.
    more = np.sort(hp.cone_search_skycoord(sky, 0.76*u.deg))
    u1, v1 = w.world_to_pixel(hp.healpix_to_skycoord(more))
    complete = (abs(u1-xc+.5) < N/2) & (abs(v1-yc+.5) < N/2)
    require(np.array_equal(ids[mask], more[complete]), "Incomplete centre coverage")
    require(sky.separation(w.pixel_to_world(x0+xx[::N-1, ::N-1], y0-yy[::N-1, ::N-1])).deg.max()
            < .76, "Coverage cone")
    rows, planck = read_hfi(cache, ids)
    wire += b"".join(SAMPLE.pack(i, a, b, *r) for i, a, b, r in zip(ids, x, y, rows))
    # Lossless run lengths for the per-sample HEALPix labels (no sky smoothing).
    packed = bytearray()
    for line in np.searchsorted(ids, owner):
        cuts = np.r_[0, np.flatnonzero(np.diff(line))+1, N]
        for a, b in zip(cuts, cuts[1:]):
            packed.extend(struct.pack("<BH", b-a, line[a]))
    wire += packed

    g = sigma(TARGET)
    blurred = gaussian_filter(raw, g, radius=math.ceil(4*g), mode="constant")
    sp = [map_coordinates(z, [y+PAD, x+PAD], order=1) for z in (raw, blurred)]
    obs = rows["i"].astype(float)
    metrics = []
    for z in sp:
        a, b = z[mask], obs[mask]
        r = np.corrcoef(a, b)[0, 1]
        metrics.append({"correlation": round(r, 10), "bias": round((a-b).mean(), 8),
                        "scatter": round((a-b).std(), 8), "peak": round(a.max(), 8)})
    # Check high-contrast and quiet centres plus both ends of the index range.
    pick = np.flatnonzero(mask)
    brightest = pick[np.argmax(obs[mask])]
    probes = [brightest, pick[np.argmin(obs[mask])], pick[0], pick[-1],
              pick[np.argmin((x[mask]-N/2)**2+(y[mask]-N/2)**2)]]
    refs = []
    for a in probes:
        pos = hp.healpix_to_skycoord(ids[a]).transform_to(wcs_to_celestial_frame(w))
        refs.append([int(ids[a]), round(pos.ra.deg, 8), round(pos.dec.deg, 8),
                     round(float(obs[a]), 7), *[round(t[a], 8) for t in sp]])
    tile = raw[PAD:-PAD, PAD:-PAD]
    jy, ix = np.unravel_index(np.argmax(tile), tile.shape)
    manifest = {
        "field": field, "side": N, "pad": PAD, "scale": scale, "divisor": divisor,
        "pixelArcsec": 10, "spireFwhm": NATIVE, "hfiFwhm": round(TARGET, 3),
        "bytes": len(wire), "sha256": digest(wire), "count": len(ids), "centres": int(mask.sum()),
        "spire": {"url": url, "sha256": checksum, "offset": h.get("POFFSET"),
                  "obs": [h[k] for k in h if k.startswith("OBSID")],
                  "crval": w.wcs.crval.tolist(), "crpix": w.wcs.crpix.tolist(),
                  "cdelt": w.wcs.cdelt.tolist(), "origin": [x0, y0]},
        "hfi": planck, "sourcePeak": [int(ix), int(jy), round(float(tile[jy, ix]), 6)],
        "maxError": round(delta.max(), 8), "rmsError": round(np.mean(delta**2)**.5, 9),
        "checks": refs, "metrics": metrics,
    }
    return wire, manifest

def light(data, meta):
    # Small standard-library replay, independent of NumPy, Astropy and SciPy.
    require(len(data) == meta["bytes"] and digest(data) == meta["sha256"], "Tile checksum")
    samples = array.array("h", data[:2*W*W])
    if sys.byteorder != "little":
        samples.byteswap()
    start = 2*W*W
    records = {}
    for _ in range(meta["count"]):
        i, x, y, z, visits, cov = SAMPLE.unpack_from(data, start)
        require(i not in records and visits > 0 and cov > 0, "HEALPix data")
        records[i] = [x, y, z]
        start += SAMPLE.size
    for _ in range(N):
        row = 0
        while row < N:
            n, j = struct.unpack_from("<BH", data, start)
            require(0 < n <= N-row and j < len(records), "Row coverage")
            row += n
            start += 3
    require(start == len(data), "Trailing bytes")
    g = sigma(TARGET)
    radius = math.ceil(4*g)
    weights = [math.exp(-.5*(d/g)**2) for d in range(-radius, radius+1)]
    weights = [v/sum(weights) for v in weights]

    def smoothed(x, y, w):
        r = len(w)//2
        total = 0.
        for j, t in enumerate(w):
            k = (y+PAD-r+j)*W+x+PAD-r
            total += t*sum(p*math.sinh(samples[k+u]/meta["divisor"]) for u, p in enumerate(w))
        return total*meta["scale"]

    for i, _, _, observed, native, beam in meta["checks"]:
        x, y, obs = records[i]
        require(abs(obs-observed) < 1e-5, "HFI intensity")
        a, b = math.floor(x), math.floor(y)
        for w, ref in (([1], native), (weights, beam)):
            value = 0.
            for dx in [0, 1]:
                for dy in [0, 1]:
                    value += (1-abs(a+dx-x))*(1-abs(b+dy-y))*smoothed(a+dx, b+dy, w)
            require(abs(value-ref) < .001+0.0003*max(meta["scale"], abs(ref)), "Beam replay")
    print(meta["field"], meta["centres"], "centres", meta["metrics"])


def main():
    p = ArgumentParser(description=__doc__)
    p.add_argument("--cache", type=Path, default=Path("submm-cache"))
    group = p.add_mutually_exclusive_group(required=True)
    group.add_argument("--light", action="store_true")
    group.add_argument("--check", action="store_true")
    group.add_argument("--out", type=Path)
    args = p.parse_args()
    if not args.light:
        args.cache.mkdir(parents=True, exist_ok=True)
    if args.out:
        args.out.mkdir(parents=True, exist_ok=True)
    for field in SOURCES:
        folder = args.out or DATA
        tile, info = folder/(field+".bin"), folder/(field+".json")
        if not args.light:
            blob, meta = build(field, args.cache)
            if args.out:
                tile.write_bytes(blob)
                info.write_text(json.dumps(meta, indent=2, allow_nan=False)+"\n", encoding="utf8")
            else:
                require(blob == tile.read_bytes() and meta == json.loads(info.read_text("utf8")),
                        "Rebuild differs. Compare package versions and checksums.")
        light(tile.read_bytes(), json.loads(info.read_text("utf8")))


if __name__ == "__main__":
    main()
