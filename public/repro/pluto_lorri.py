#!/usr/bin/env python3
"""Reproduce two New Horizons LORRI measurements and the small numeric archive.

  python pluto_lorri.py --cache ./pluto-input --output ./pluto
  python pluto_lorri.py --cache ./pluto-input --offline --check ./pluto

Reference environment: Python 3.14, numpy 2.5.5, astropy 8.0.3, spiceypy 8.4.0.
Cache the originals separately. No FITS file, spacecraft kernel or full star
catalogue is copied to the web archive. PDS4 DOI 10.26007/gs9b-yd88, SPICE
10.17189/1520109, ESA Gaia DR3 / DPAC via NASA/IPAC IRSA. See the accompanying
PLUTO_LORRI_V26.md for the scope of each observation and reference measurement.
"""
import argparse
import csv
import hashlib
import json
import math
import struct
import urllib.parse
import urllib.request
import warnings
import xml.etree.ElementTree as ET
from pathlib import Path

import numpy as np
import spiceypy as sp
from astropy.io import fits
from astropy.wcs import WCS, FITSFixedWarning

NAIF = "https://naif.jpl.nasa.gov/pub/naif/pds/data/nh-j_p_ss-spice-6-v1.0/nhsp_1000/data/"
PDS = "https://pds-smallbodies.astro.umd.edu/holdings/pds4-nh_lorri:pluto_cal-v1.0/data/"
SOURCES = {
    "nh_recon_pluto_od122_v01.bsp": (
        1724416, "9c4186d6e444a55ebad769569ebe3640fc8bf5e1eb3f1766c249ae0379ecc434",
        NAIF + "spk/nh_recon_pluto_od122_v01.bsp"),
    "nh_pcnh_010.tpc": (
        13614, "cf79342b3cc13d8dab485ce87ebfb2d74d12e3f79039de260e730aaaefffce01",
        NAIF + "pck/nh_pcnh_010.tpc"),
    "naif0012.tls": (
        6625, "3dbf5979ab6465488e9b1fd838f77ffff0497682098d8467b238bc76f036e746",
        NAIF + "lsk/naif0012.tls"),
    "new_horizons_3381.tsc": (
        276281, "2d6c43adf1ecf46b2ccea82954f372cdddb44c88811c84cf3b18d2d711699766",
        NAIF + "sclk/new_horizons_3381.tsc"),
    "merged_nhpc_2015_v039.bc": (
        105793536, "91c4a08ce75ed12510731c51b4a9410f6c1f30462bad09aad428b498c951627c",
        NAIF + "ck/merged_nhpc_2015_v039.bc"),
    "nh_v220.tf": (
        129592, "9163b857e3ab86f465c7b8da4a85a48a734f11c308352f1de3609b358a123d3f",
        NAIF + "fk/nh_v220.tf"),
    "nh_lorri_v201.ti": (
        55699, "3212cc522d9bf18b208ffe5859237ca2ae88817a4a34fd80a32030594457afc9",
        NAIF + "ik/nh_lorri_v201.ti"),
    "nh_lorri_wcs_v003.bc": (
        3224576, "21d590db7f111a72a6038a99d74e7ed5a522526d7ecd4f3540f090b0e41c4977",
        NAIF + "ck/nh_lorri_wcs_v003.bc"),
    "lor_0299127017_0x630_sci.fit": (
        10529280, "61b1b731670ff7ff0436186516afcf74c0ae1f684c69e5414ec16f7c0155fcfa",
        PDS + "20150713_029912/lor_0299127017_0x630_sci.fit"),
    "lor_0299127017_0x630_sci.lblx": (
        40905, "f65ddd23c5531a5d38dc1083c84fb0abe54114151dda8a09ca9cbb2bff88271d",
        PDS + "20150713_029912/lor_0299127017_0x630_sci.lblx"),
    "lor_0298996664_0x630_sci.fit": (
        10529280, "fc93e87b0699175476b54caa80fbbc2e572691e79845e502b8e75fb9d375523d",
        PDS + "20150712_029899/lor_0298996664_0x630_sci.fit"),
    "lor_0298996664_0x630_sci.lblx": (
        40902, "c46b8874f6c5316064573dfab2592d21d072da2c4a70935abd88e6250d837d40",
        PDS + "20150712_029899/lor_0298996664_0x630_sci.lblx"),
}
FRAMES = {"75p": "lor_0299127017_0x630_sci", "72p": "lor_0298996664_0x630_sci"}
GAIA_TAP = "https://irsa.ipac.caltech.edu/TAP/sync"
GAIA_QUERY = (
    "SELECT source_id,ra,dec,parallax,pmra,pmdec,phot_g_mean_mag,ruwe "
    "FROM gaia_dr3_source WHERE 1=CONTAINS(POINT('ICRS',ra,dec),"
    "CIRCLE('ICRS',270.3820598,-14.4035409,0.222)) "
    "AND phot_g_mean_mag<14.0 ORDER BY phot_g_mean_mag")
GAIA_SELECTED = "34f7b120af48ba8ecd5f7dd4e330606d9f80ef45950047287abc4e74e43a90a5"
GAIA_ARCHIVE = "37de6b95cdcb00491cbe2cc8d8ccd403d0039f30deed070e0ccd4485072ed50c"
GAIA_FILE = "1irsa.ipac.caltech.edu.csv"
STARS = "nh_lorri_wcs_v003.bc"
GRID = 1024
DN_SCALE = 16
FRACTIONS = (30, 40, 50, 60, 70)
TERMS = ((2, 0), (1, 1), (0, 2), (3, 0), (2, 1), (1, 2), (0, 3))


def require(condition, message):
    if not condition:
        raise ValueError(message)


def sha(data):
    return hashlib.sha256(data).hexdigest()


def download(url, maximum):
    error = None
    for _ in range(3):
        try:
            with urllib.request.urlopen(url, timeout=150) as response:
                data = response.read(maximum + 1)
                require(len(data) <= maximum, "unexpected response size")
                return data
        except (OSError, TimeoutError) as exc:
            error = exc
    raise RuntimeError(f"Could not obtain {url}") from error


def fetch(cache, offline):
    cache.mkdir(exist_ok=True, parents=True)
    for name, (size, digest, url) in SOURCES.items():
        path = cache / name
        if not path.exists() and not offline:
            print("Reading", name, flush=True)
            b = download(url, size)
            require(len(b) == size and sha(b) == digest, f"source changed: {name}")
            path.write_bytes(b)
        require(path.exists() and path.stat().st_size == size and sha(path.read_bytes()) == digest,
                f"missing or changed input: {name}")
    # The archive's display formatting may change. The ordered data rows used
    # for the blind star selection must be identical, including source IDs.
    name = cache / GAIA_FILE
    url = GAIA_TAP + "?" + urllib.parse.urlencode(
        dict(REQUEST="doQuery", LANG="ADQL", FORMAT="csv", QUERY=GAIA_QUERY))
    b = name.read_bytes() if name.exists() or offline else download(url, 1_000_000)
    lines = b.decode("utf8").splitlines()
    fields = "source_id,ra,dec,parallax,pmra,pmdec,phot_g_mean_mag,ruwe"
    require(lines and lines[0] == fields, "IRSA Gaia DR3 column mismatch")
    selected = []
    for line in lines[1:]:
        vals = line.split(",")
        if len(vals) == 8 and all(vals) and float(vals[6]) < 12 and float(vals[7]) < 1.4:
            selected.append(line)
    selected.sort()
    require(sha(("\n".join(selected) + "\n").encode()) == GAIA_SELECTED,
            "IRSA Gaia DR3 candidate set changed")
    if sha(b) != GAIA_ARCHIVE:
        print("Catalogue response changed, selected fields match exactly")
    if not name.exists():
        name.write_bytes(b)
    return list(csv.DictReader([fields, *selected])), url


def pack(array):
    """Row-local first differences. Each 16-sample block has one bit width."""
    quant = np.rint(array * DN_SCALE).astype(np.int32)
    diff = np.diff(quant, axis=1, prepend=np.zeros((GRID, 1), np.int32))
    code = ((diff << 1) ^ (diff >> 31)).reshape((-1, 16))
    require(code.min() >= 0 and code.max() < 65536, "16-bit signed delta overflow")
    widths = np.ceil(np.log2(code.max(1) + 1)).astype(np.uint8)
    chunks = [struct.pack("<8sHHI", b"PLUTODN1", GRID, DN_SCALE, len(widths)), widths.tobytes()]
    # Storing all equally wide blocks together keeps the packing unambiguous.
    for width in range(1, 17):
        group = code[widths == width].astype(np.uint16)
        bits = ((group[:, :, None] >> np.arange(width, dtype=np.uint16)) & 1).astype(np.uint8)
        chunks.append(np.packbits(bits, bitorder="little").tobytes())
    decoded = quant.astype(float) / DN_SCALE
    require(np.max(abs(decoded - array)) <= 0.5 / DN_SCALE, "quantization error")
    return b"".join(chunks), decoded


def validate_product(hdus, label, stem):
    name = label.findtext(".//{*}File/{*}file_name")
    require(name == stem + ".fit", "wrong PDS4 product")
    require(label.findtext(".//{*}processing_level") == "Partially Processed", "processing level")
    headers = hdus[0].header
    require(len(hdus) == 3 and headers["SPCCBTID"] == 999 and headers["APID"] == "0x630",
            "expected a 1x1 Pluto science product")
    for obj in hdus:
        require(obj.data.shape == (GRID, GRID) and np.all(np.isfinite(obj.data)), "HDU dimensions")
    offsets = [int(item.findtext("{*}offset")) for item in label.findall(".//{*}Array_2D_Image")]
    require(offsets == [obj.fileinfo()["datLoc"] for obj in hdus], "FITS data locations")
    require(set(np.unique(hdus[2].data)) == {0, 32}, "quality bits")
    require(np.count_nonzero(hdus[2].data) == 34, "missing data count")
    require(hdus[1].data.min() >= 0, "negative error extension")
    t = headers["SPCSCET"]
    require(abs(sp.scs2e(-98, headers["SPCSCLK"]) - t) < 1e-5, "spacecraft clock")
    dt = float(label.findtext(".//{*}exposure_duration"))
    require(abs(dt - headers["EXPTIME"]) < 1e-8, "exposure duration")
    for tag, sign in [("start_date_time", -1), ("stop_date_time", 1)]:
        utc = label.findtext(".//{*}" + tag)
        require(abs(sp.str2et(utc) - t - sign * dt/2) < .0011, "PDS4 timing")
    return t


def kernel_vector(name, count):
    values = sp.gdpool(name, 0, count)
    require(len(values) == count, f"kernel pool {name}")
    return values


def lens(head):
    """Instrument origin is zero-based. The PDS header uses the same number."""
    key = "INS-98301_"
    ref = kernel_vector(key + "CCD_CENTER", 2)
    focal = kernel_vector(key + "OOC_FOCAL_LENGTH", 1)[0]
    mat = kernel_vector(key + "OOC_KMAT", 4)
    f = focal * mat[0]
    require(np.max(np.abs(mat - [mat[0], 0, 0, mat[0]])) < 1e-10, "square pixels")
    require(head["CTYPE1"] == "RA---TAN-SIP" and head["CTYPE2"] == "DEC--TAN-SIP", "projection")
    for n, axis in enumerate(("A", "B")):
        require(head[axis + "_ORDER"] == 3 and head["CRPIX" + str(n+1)] == ref[n], "SIP origin")
    co = []
    for axis in ("A", "B"):
        parts = [f"{axis}_{a}_{b}" for a, b in TERMS]
        values = np.array([head[k] for k in parts])
        ik = np.array([kernel_vector(key + "SIP_" + k, 1)[0] for k in parts])
        require(np.max(abs(values - ik)) < 1e-18, f"SIP coefficients: {axis}")
        co.append(values)
    return dict(ref=ref, focalPx=f, focalMm=focal, a=co[0], b=co[1])


def detector(camera, x, y):
    """Inverse distortion by iteration. x and y include the optical-centre offset."""
    a, b = x - camera["ref"][0], y - camera["ref"][1]
    i, j = a, b
    for _ in range(6):
        powers = (i*i, i*j, j*j, i*i*i, i*i*j, i*j*j, j*j*j)
        i = a - sum(s*t for s, t in zip(camera["a"], powers))
        j = b - sum(s*t for s, t in zip(camera["b"], powers))
    return i + camera["ref"][0], j + camera["ref"][1]


def ideal(camera, vector):
    require(vector[2] < 0, "LORRI looks towards -Z")
    return camera["ref"] - vector[:2] * (camera["focalPx"] / vector[2])


def projection(camera, vector):
    return np.array(detector(camera, *ideal(camera, vector)))


def verify_mapping(camera, head, rotation, target):
    q = [head["SPCQ" + k] for k in "AXYZ"]
    require(np.max(abs(sp.q2m(q) - rotation.T)) < 2e-10, "CK vs FITS quaternion")
    with warnings.catch_warnings():
        warnings.simplefilter("ignore", FITSFixedWarning)
        wcs = WCS(head, naxis=2)
    # origin=1 intentionally retains the file's CRPIX numeric value of 511.5.
    # IK uses zero-based centre 511.5. We compare numbers, not FITS indexing.
    for v in [target, rotation.T @ [.0017, .0021, -1], rotation.T @ [-.002, .0006, -1]]:
        ra, dec = np.degrees(sp.recrad(np.asarray(v, float))[1:])
        measured = wcs.all_world2pix(ra, dec, 1, tolerance=1e-10)
        expect = projection(camera, rotation @ v)
        require(np.linalg.norm(np.array(measured) - expect) < 2e-6, "TAN-SIP closure")
    s = np.array([head["SPCTSC" + axis] for axis in "XYZ"])
    require(np.linalg.norm(s + target) < .001, "Pluto range vector vs FITS")


def geometry(head, t, camera, starpath):
    _, frame, ray, _, _ = sp.getfov(-98301, 8)
    require(np.array_equal(ray, [0, 0, -1]), "NAIF boresight")
    mat = sp.pxform("J2000", frame, t)
    apparent, delay = sp.spkpos("PLUTO", t, "J2000", "CN+S", "-98")
    inertial, tlt = sp.spkpos("PLUTO", t, "J2000", "CN", "-98")
    require(abs(delay - tlt) < 1e-9, "light time")
    verify_mapping(camera, head, mat, apparent)
    distance = np.linalg.norm(apparent)
    # PDS4 collection overview, pp. 11-12. Both products still report the
    # commanded duration. Compare the earlier mid-exposure without changing
    # the timestamp used by the archived WCS or sparse pointing intervals.
    require(abs(head["EXPTIME"]*1000-head["EXPOSURE"]) < .0001,
            "check whether the released files now include +0.6 ms")
    earlier = t - .0003
    other, _ = sp.spkpos("PLUTO", earlier, "J2000", "CN+S", "-98")
    vec = sp.pxform("J2000", frame, earlier) @ other
    delta = projection(camera, vec) - projection(camera, mat @ apparent)
    metres = (np.linalg.norm(other) - distance)*1000
    require(4.1 < metres < 4.2 and .001 < np.linalg.norm(delta) < .002,
            "unexpected exposure-time sensitivity")
    print(f"{head['SPCUTCAL']} -0.3 ms: range change {metres:+.5f} m, "
          f"normal-CK centre shift ({delta[0]:+.7f}, {delta[1]:+.7f}) px")
    sun, _ = sp.spkpos("SUN", t - delay, "J2000", "CN+S", "PLUTO")
    phase = math.degrees(sp.vsep(-apparent, sun))
    solar = mat @ sun
    angle = math.atan2(solar[1], solar[0])
    # Query actual intervals before loading the higher-priority sparse CK.
    # Never silently attribute a fallback observation to the WCS product.
    coverage = sp.ckcov(str(starpath), -98000, False, "INTERVAL", 0, "TDB", sp.cell_double(200000))
    intervals = np.array(list(coverage)).reshape((-1, 2))
    matched = [row for row in intervals if row[0] <= t <= row[1]]
    corrected = None
    pointing = {"state": mat @ apparent}
    if matched:
        require(len(matched) == 1, "ambiguous attitude interval")
        sp.furnsh(str(starpath))
        try:
            corrected = sp.pxform("J2000", frame, t)
            pointing.update(sky=corrected @ inertial, extra=corrected @ apparent)
        finally:
            sp.unload(str(starpath))
    return dict(distanceKm=distance, lightTime=delay, solarAngle=angle, phaseDeg=phase,
                vectors=pointing, interval=matched[0].tolist() if matched else None), mat, corrected


def samples(array, camera, x, y):
    x, y = detector(camera, x, y)
    i, j = x.astype(int), y.astype(int)
    require(i.min() >= 0 and i.max() < GRID-1 and j.min() >= 0 and j.max() < GRID-1, "edge")
    dx, dy = x-i, y-j
    return ((array[j, i]*(1-dx) + array[j, i+1]*dx)*(1-dy) +
            (array[j+1, i]*(1-dx) + array[j+1, i+1]*dx)*dy)


def circle(points):
    """Centred algebraic initialisation, orthogonal residuals, MAD trimming."""
    keep = np.arange(len(points))
    for repeat in range(4):
        taken = points[keep]
        require(len(taken) > 100, "insufficient illuminated arc")
        mean = taken.mean(axis=0)
        q = taken - mean
        ones = np.ones(len(q))
        v = np.linalg.lstsq(np.c_[q*2, ones], (q*q).sum(1), rcond=None)[0]
        c = mean + v[:2]
        r = math.sqrt(v[2] + v[:2] @ v[:2])
        for _ in range(4):
            d = taken - c
            rho = np.linalg.norm(d, axis=1)
            change = np.linalg.lstsq(np.c_[d/rho[:, None], ones], rho-r, rcond=None)[0]
            c += change[:2]
            r += change[2]
        err = np.linalg.norm(points-c, axis=1) - r
        med = np.median(err)
        if repeat < 3:
            scale = np.median(abs(err-med))*1.4826
            keep = np.where(abs(err-med) < max(.65, 3.5*scale))[0]
    return c, r, len(keep), np.sqrt(np.mean(err[keep]**2))


def bright_limb(camera, obs, array, radius_km, fraction):
    """An independent radial estimator, not a reimplementation of Nimmo B."""
    f, d = camera["focalPx"], obs["distanceKm"]
    centre = ideal(camera, obs["vectors"]["state"])
    expected = f * math.tan(math.asin(radius_km / d))
    theta = np.radians(np.arange(-80, 81)) + obs["solarAngle"]
    unit = np.array([np.cos(theta), np.sin(theta)])
    radius = expected
    for k in (104, max(16, int(.16*expected)), max(16, int(.16*expected))):
        dr = np.arange(-k, k+1) / 4 + radius
        x, y = centre[:, None, None] + unit[:, :, None] * dr
        vals = samples(array, camera, x, y)
        base, high = vals.min(1), vals.max(1)
        threshold = base + fraction/100*(high-base)
        crossings = (vals[:, :-1] >= threshold[:, None]) & (vals[:, 1:] < threshold[:, None])
        i = np.where(crossings.any(1) & (high-base > 50))[0]
        j = crossings.shape[1] - 1 - np.argmax(crossings[i, ::-1], axis=1)
        r = dr[j] + .25 * (vals[i, j]-threshold[i]) / (vals[i, j]-vals[i, j+1])
        centre, radius, n, rms = circle((centre[:, None] + unit[:, i]*r).T)
    return dict(centre=centre, radius=radius, keep=n, rms=rms, km=d*math.sin(math.atan(radius/f)))


def stars(array, quality, camera, obs, t, ordinary, corrected, candidates):
    """Match on the normal CK only. Do not fit a shift or rotation."""
    # Use one rule for both frames. The closer frame has no surviving peaks.
    y, x = np.indices(array.shape)
    p = ideal(camera, obs["vectors"]["state"])
    expected = camera["focalPx"] * math.tan(math.asin(1188.3 / obs["distanceKm"]))
    sky = (((x-p[0])**2 + (y-p[1])**2 > (expected+45)**2) &
           (x>6) & (y>6) & (x<GRID-7) & (y<GRID-7) & (quality==0))
    median = np.median(array[sky])
    sigma = np.median(abs(array[sky] - median)) * 1.4826
    mask = sky & (array > median + 8*sigma)
    for dx in (-1, 0, 1):
        for dy in (-1, 0, 1):
            if dx or dy:
                mask &= array > np.roll(array, (dy, dx), axis=(0, 1))
    peaks = []
    dy, dx = np.indices((13, 13)) - 6
    radial = np.hypot(dx, dy)
    for j, i in zip(*np.where(mask)):
        stamp = array[j-6:j+7, i-6:i+7]
        if np.any(quality[j-6:j+7, i-6:i+7]):
            continue
        signal = stamp - np.median(stamp[radial>=4])
        weights = np.maximum(0, signal-sigma) * (radial < 3.4)
        total = weights.sum()
        if total <= 0 or signal[6, 6] >= .40 * total:
            continue
        pos = np.array([i+(weights*dx).sum()/total, j+(weights*dy).sum()/total])
        peaks.append((pos, signal[6, 6], [int(i), int(j)]))
    if corrected is None:
        require(not peaks, "unexpected isolated peaks in 75p")
        return [], sigma
    # Gaia DR3 ICRS J2016.0. Linear propagation suffices over half a year.
    obsstate = sp.spkgeo(-98, t, "J2000", 0)[0]
    position = obsstate[:3] / sp.convrt(1, "AU", "KM")
    years = t / (365.25 * 86400) - 16
    mas = math.radians(1 / 3600000)
    stars_at_obs = []
    for row in candidates:
        ra, dec = np.radians([float(row[k]) for k in ("ra", "dec")])
        s = sp.radrec(1, ra, dec)
        e = np.array([-math.sin(ra), math.cos(ra), 0])
        n = np.cross(s, e)
        offset = (years * (float(row["pmra"])*e + float(row["pmdec"])*n)
                  - position*float(row["parallax"]))
        s += offset * mas
        s /= np.linalg.norm(s)
        app = sp.stelab(s, obsstate[3:])
        point = dict(state=projection(camera, ordinary @ app),
                     sky=projection(camera, corrected @ s),
                     extra=projection(camera, corrected @ app))
        stars_at_obs.append((point, row))
    results = []
    for xy, peak, seed in peaks:
        pairs = [(point, row) for point, row in stars_at_obs
                 if np.linalg.norm(point["state"] - xy) < 23]
        if len(pairs) == 1:
            point, row = pairs[0]
            results.append(dict(id=row["source_id"], mag=float(row["phot_g_mean_mag"]),
                                ruwe=float(row["ruwe"]), observed=xy, peak=peak,
                                seed=seed, predicted=point))
    results.sort(key=lambda x: x["mag"])
    require(len(results) == len({s["id"] for s in results}) == 9, "star cross-match")
    return results, sigma


def tidy(obj):
    # Ignore library-dependent last-place arithmetic and preserve small SIP terms.
    if isinstance(obj, dict):
        return {k: tidy(v) for k, v in obj.items()}
    if isinstance(obj, np.ndarray):
        return tidy(obj.tolist())
    if isinstance(obj, (tuple, list)):
        return [tidy(v) for v in obj]
    if isinstance(obj, (float, np.floating)):
        return float(f"{obj:.13g}")
    if isinstance(obj, np.integer):
        return int(obj)
    return obj


def reproduce(cache, offline):
    cat, tap_url = fetch(cache, offline)
    for name in SOURCES:
        if not name.startswith("lor_") and name != STARS:
            sp.furnsh(str(cache / name))
    radii = kernel_vector("BODY999_RADII", 3)
    require(np.array_equal(radii, np.full(3, 1188.3)), "Pluto reference ellipsoid")
    products, output, calibration = {}, {}, None
    for index, stem in FRAMES.items():
        filename = stem + ".fit"
        with fits.open(cache / filename) as hdus:
            label = ET.parse(cache / (stem + ".lblx"))
            t = validate_product(hdus, label, stem)
            head = hdus[0].header
            current = lens(head)
            if calibration:
                for key in calibration:
                    require(np.array_equal(calibration[key], current[key]), "common lens")
            calibration = current
            obs, rotation, corrected = geometry(head, t, calibration, cache / STARS)
            require((index == "72p") == (corrected is not None), "WCS coverage")
            full = hdus[0].data.astype(float)
            mask = hdus[2].data
            stars_out, sigma = stars(full, mask, calibration, obs, t, rotation, corrected, cat)
            blob, web_values = pack(full)
            output[index + ".bin"] = blob
            full[mask != 0] = np.nan
            web_values[mask != 0] = np.nan
            references = []
            for fraction in FRACTIONS:
                a = bright_limb(calibration, obs, full, radii[0], fraction)
                b = bright_limb(calibration, obs, web_values, radii[0], fraction)
                require(abs(a["km"] - b["km"]) < .002, "unstable numerical packing")
                references.append(dict(fraction=fraction, fullKm=a["km"], **b))
            products[index] = dict(
                frame=index, stem=stem, product=label.findtext(".//{*}logical_identifier"),
                reqId=head["REQID"], exposureMs=head["EXPTIME"]*1000,
                et=t, utc=head["SPCUTCAL"]+"Z", clock=head["SPCSCLK"],
                file=filename, bytes=len(blob), sha256=sha(blob), quality32=np.flatnonzero(mask),
                min=float(np.nanmin(full)), max=float(np.nanmax(full)),
                stars=stars_out, sigma=sigma, checks=references, **obs)
            print(f"{index}: {len(blob)} bytes, {references[2]['fullKm']:.5f} km (full), "
                  f"{references[2]['km']:.5f} km (web), {len(stars_out)} stars")
    sp.kclear()
    manifest = dict(
        version=1, radiusKm=float(radii[0]), lens=calibration, frames=products,
        gaia=dict(tap=tap_url, query=GAIA_QUERY, sourceSha256=GAIA_ARCHIVE,
                  rows=len(cat), selectedSha256=GAIA_SELECTED),
        sources={n: dict(bytes=size, sha256=digest, url=url)
                 for n, (size, digest, url) in SOURCES.items()})
    output["index.json"] = (json.dumps(tidy(manifest), separators=(",", ":"),
                                       sort_keys=True, allow_nan=False) + "\n").encode()
    return output


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cache", type=Path, required=True, help="source cache outside the website")
    parser.add_argument("--offline", action="store_true")
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("--output", type=Path, help="write the three derivative products")
    mode.add_argument("--check", type=Path, help="compare the published archive without writing it")
    args = parser.parse_args()
    destination = args.output or args.check
    require(not args.cache.resolve().is_relative_to(destination.resolve()),
            "keep source files out of the published data directory")
    products = reproduce(args.cache, args.offline)
    for name, data in products.items():
        path = destination / name
        if args.check:
            require(path.read_bytes() == data, f"archive differs: {path}")
        else:
            destination.mkdir(exist_ok=True, parents=True)
            path.write_bytes(data)
        print(name, len(data), sha(data))


if __name__ == "__main__":
    main()
