"""Two-way LAGEOS-1 prediction check, 2026-12-01. Python 3.10+.

Compact offline run from the published input (standard library):
    python slr_forecast.py --light --data forecast.json --out rebuilt

Repository verification from downloaded ILRS / EDC originals:
    python -m pip install pyerfa
    python public/repro/slr_forecast.py --cache slr-cache --check
    python slr_forecast.py --cache slr-cache --out rebuilt

The full run verifies every source digest, reads SINEX, CPF and CRD fields and
computes Sun/Moon vectors with ERFA. No live EOP or orbit service is consulted.
The light run uses the recorded positions and source rows in forecast.json.
It runs the same interpolation, time-of-flight iteration and corrections.
This is an educational forecast check, not an ILRS precise orbit solution.
"""
from argparse import ArgumentParser
from bisect import bisect_right
import csv
from datetime import datetime, timedelta
from hashlib import sha256
from html import unescape
from io import BytesIO, StringIO
import json
from math import asin, atan2, cos, degrees, exp, fsum, hypot, log, prod, sin, sqrt
from pathlib import Path
import re
from statistics import mean, pstdev
import tarfile
from urllib.request import urlopen

MJD, C, OMEGA, GM = 61375, 299792458.0, 7.292115e-5, 3.986004418e14
DAY = datetime(2026, 12, 1)
HERE = Path(__file__).resolve().parent
OUTPUT = HERE.parent / "data" / "slr-forecast"
CRD = HERE.parent / "data" / "lageos-slr"
EDC = "https://edc.dgfi.tum.de"
ILRS = "https://ilrs.gsfc.nasa.gov/docs/2026/"
CPF = EDC + "/pub/slr/cpf_predicts_v2/2026/lageos1/lageos1_cpf_"
IGN = "https://datos-geodesia.ign.es/SLR/centre_of_mass_models/models/"
SOURCES = {
    "hts.http": (CPF + "261129_33301.hts", "ed7fdcbecdac1b6dc72ad97bb022751bd2eb16f4d236e9b68b6952ebe035b331"),
    "dgf.http": (CPF + "261130_33402.dgf", "a4fec7ad2a7bce962847e5ea76f48ec71821d3bac1bf70f4a6514575a2b1eb5d"),
    "sgf2.http": (CPF + "261129_33401.sgf", "b61c06bcd7a84ca63046dbb0ff9fc60ff55dcb1fa051494b0832a0fd0f5dbf8b"),
    "sgf3.http": (CPF + "261130_33501.sgf", "b3759d3cf247e94a9870251f608ef8a0d21ff8fda12facc0a86d4a41d44da86f"),
    "slrf.snx": (ILRS + "SLRF2020_POS+VEL_2026.02.05.snx", "eabb7e3161ade8e8ae64698baa7617f020b9b9a3e507a5ef16abf7d02ed4a695"),
    "dhf.snx": (ILRS + "ILRS_Data_Handling_File_20260527.snx", "6f950e2c8d45378e4a83a5ed26a06dd1462ab7736f09d104ece7a1314dd7104f"),
    "eccxyz.snx": (EDC + "/media/docs/slrecc.260527.ILRS.xyz.snx", "b51b9496d4cc23129450b9e2593854fb8b7c2f56d59980b6cf144415f98686a7"),
    "com6.260112.tar.gz": (IGN + "com6.260112.tar.gz", "5cff31e1e6d4953973e64d8c49cd435193e1fda69017fa0c92513c4bd29b7e8e"),
    "com.231128.tar.gz": (IGN + "com.231128.tar.gz", "2f4490568126ce076217a54fd82f723d4effaf41f96cf38ab885a49850f7e2d7"),
    "simosato-20261201.crd": (EDC + "/en/data/npt2/1186419/", "a522f9bd12bc17d49fd951ed6c33780bec1dff2d4db575bebe6da985101d2154"),
    "simosato-full-20261201.crd": (EDC + "/en/data/frd2/1169452/", "34caf303609c8c2e672231192e7670706d9ed0fd4c7d3d9c857c3974458d94b9"),
    "tsukuba-20261201.crd": (EDC + "/en/data/npt2/1186399/", "e0a2bcceffb3055a1be621b4f7a8aac054de41d6e925b34a729d8e857d90764b"),
    "greenbelt-20261201.crd": (EDC + "/en/data/npt2/1186330/", "b04ae1354208083381279c07deb557069c4a5fc655f12098d1b45d56a1c934b8"),
}
# file key, EDC landing-page ID. Only H5 comparisons can establish a match.
PREDICTIONS = {"hts": ("hts.http", 466061), "dgf": ("dgf.http", 466282),
               "sgf": ("sgf2.http", 466105), "alternate": ("sgf3.http", 466319)}
STATIONS = {"simosato": "hts", "tsukuba": "dgf", "greenbelt": "sgf"}


def require(test, message):
    if not test:
        raise ValueError(message)


def source(filename, cache):
    path = cache / filename
    url, digest = SOURCES[filename]
    if path.exists():
        data = path.read_bytes()
    elif filename.endswith(".crd") and (CRD / filename).exists():
        data = (CRD / filename).read_bytes()
    else:
        with urlopen(url, timeout=60) as response:
            data = response.read()
        if filename.endswith(".crd"):
            # EDC's public record shows the CRD inside a monospace paragraph.
            paragraph = re.search(r"""<p class=['"]code['"]>(.*?)</p>""", data.decode(), re.S)
            require(paragraph is not None, "Missing CRD on " + url)
            lines = re.sub(r"<br\s*/?>", "\n", paragraph[1], flags=re.I)
            data = (unescape(lines).replace("\xa0", " ").strip("\r\n") + "\n").encode()
    if filename.endswith(".crd"):
        data = data.replace(b"\r\n", b"\n")
    require(sha256(data).hexdigest() == digest, "Source changed: " + filename)
    if not path.exists():
        path.write_bytes(data)
    return data


def section(data, block):
    raw = data.decode("ascii", errors="replace")
    start = raw.index("+" + block)
    stop = raw.index("-" + block, start)
    return [line.split() for line in raw[start:stop].splitlines()[1:]
            if line.startswith(" ") and line.strip()]


def snx_date(value, end=False):
    year, day, sec = map(int, value.split(":"))
    if not (year or day or sec):
        return datetime.max if end else datetime.min
    return datetime(year + (1900 if year > 50 else 2000), 1, 1) + timedelta(days=day-1, seconds=sec)


def active(row):
    return snx_date(row[4]) <= DAY < snx_date(row[5], True)


def signature(binary, site, wavelength):
    # IGN TS model, Rodriguez, Otsubo and Appleby, J Geod (2019),
    # https://doi.org/10.1007/s00190-019-01315-0 . Never execute archive code.
    with tarfile.open(fileobj=BytesIO(binary), mode="r:gz") as bundle:
        rows = bundle.extractfile("com/com_lg1.dat").read().decode("ascii").splitlines()
    for line in rows:
        row = line.split()
        if row and row[0] == site and float(row[7]) == wavelength:
            if datetime(*map(int, row[3:0:-1])) <= DAY < datetime(*map(int, row[6:3:-1])):
                return line.rstrip()
    return None


def coordinates(data, crd):
    name, code, system, occupation = crd["h2"].split()[1:5]
    ident = f"{code}{int(system):02}{int(occupation):02}"
    segment, = [r for r in section(data["slrf.snx"], "SOLUTION/EPOCHS") if r[0] == code and active(r)]
    values = {r[1]: r for r in section(data["slrf.snx"], "SOLUTION/ESTIMATE")
              if r[2:5] == segment[:3]}
    order = ["STAX", "STAY", "STAZ", "VELX", "VELY", "VELZ"]
    require(all(values[p][5] == "15:001:00000" for p in order), "Unexpected epoch")
    ecc, = [r for r in section(data["eccxyz.snx"], "SITE/ECCENTRICITY")
            if r[-1] == ident and r[6] == "XYZ" and active(r)]
    bias, = [r for r in section(data["dhf.snx"], "MODEL/RANGE_BIAS")
             if r[:2] == [code, "51"] and active(r)]
    require(bias[6] == "R" and bias[-1] == "mm", "Check DHF bias units/type")
    sig = [signature(data[f], code, crd["wavelengthNm"]) for f in ("com6.260112.tar.gz", "com.231128.tar.gz")]
    require(sig[0] and sig[1] in (sig[0], None), "Review target signature revision")
    return dict(site=name, id=ident, solution=f"{segment[1]}{int(segment[2]):02}",
                validFrom=segment[4], reference=values["STAX"][5],
                xyz=[float(values[p][8]) for p in order[:3]],
                velocity=[float(values[p][8]) for p in order[3:]],
                sigmas=[float(values[p][9]) for p in order],
                eccentricity=list(map(float, ecc[7:10])), eccFrom=ecc[4],
                biasMm=float(bias[7]), biasFrom=bias[4], biasSigmaMm=float(bias[8]),
                comMm=float(sig[0].split()[8]), signature=sig[0], in2023=bool(sig[1]))


def parse_crd(name, raw):
    lines = [(i, l, l.split()) for i, l in enumerate(raw.decode().splitlines(), 1) if l.strip()]
    headers = {r[0].lower(): line.strip() for _, line, r in lines}
    h4 = headers["h4"].split()
    event = "11" if h4[1] == "1" else "10"
    require(headers["h3"].split()[2] == "7603901" and h4[2:5] == ["2026", "12", "1"]
            and h4[15:21] == ["0", "0", "0", "1", "0", "2"], "CRD flags changed")
    obs = []
    for i, _, row in lines:
        if row[0] == event:
            require(row[4] == "2", "Ground transmit epoch required")
            e = dict(line=i, utcS=row[1], tofS=row[2])
            if event == "11":
                require(float(row[5]) == 120.0, "Different UTC bin width")
                e.update(count=int(row[6]), rmsPs=float(row[7]))
            obs.append(e)
    return dict(file=name, event=event, h2=headers["h2"], h4=headers["h4"], h5=headers["h5"],
                wavelengthNm=float(headers["c0"].split()[2]), events=obs,
                met=[list(map(float, row[1:5])) for _, _, row in lines if row[0] == "20"])


def prediction(source_name, record_id, raw, start, stop):
    lines = raw.decode("ascii").splitlines()
    header = {l[:2]: l.strip() for l in lines if l[0].upper() == "H"}
    h1, h2 = header["H1"].split(), header["H2"].split()
    require(h1[1:3] == ["CPF", "2"] and h2[1] == "7603901" and
            h2[18:23] == ["1", "0", "0", "0", "1"], "CPF needs a passive Earth-fixed CoM target")
    interval = int(h2[16])
    require(datetime(*map(int, h1[4:8])) < DAY + timedelta(seconds=start), "Late prediction")
    require(datetime(*map(int, h2[4:10])) <= DAY + timedelta(seconds=start) and
            DAY + timedelta(seconds=stop) <= datetime(*map(int, h2[10:16])), "Outside validity")
    xyz = []
    for i, line in enumerate(lines, 1):
        if not line.startswith("10 "):
            continue
        r = line.split()
        sec = (int(r[2]) - MJD) * 86400 + float(r[3])
        if start - 6 * interval <= sec <= stop + 6 * interval:
            require(r[1] == r[4] == "0" and (not xyz or sec - xyz[-1][0] == interval),
                    "Unsupported CPF data row")
            xyz.append([int(sec), *map(float, r[5:8]), i])
    return dict(file=source_name, record=record_id, h1=header["H1"], h2=header["H2"],
                h5=header.get("H5"), interval=interval, xyz=xyz)


def h5(cpf):
    h1, h2 = cpf["h1"].split(), cpf["h2"].split()
    return ["1", h2[4][-2:], "".join(f"{int(s):02}" for s in h2[5:8]),
            h1[3], f"{100*int(h1[8])+int(h1[9]):05}"]


def bodies(t):
    # ERFA, GCRS -> ITRS. TT as TDB for epv00, UT1 = UTC, xp = yp = 0.
    # 37 s leap seconds after 2017-01-01, no leap second on this day.
    import erfa
    jd0, fraction = 2400000.5 + MJD, t / 86400
    tt = fraction + 69.184 / 86400
    ecef = erfa.c2t06a(jd0, tt, jd0, fraction, 0, 0)
    sun = -erfa.epv00(jd0, tt)[0]["p"]
    moon = erfa.moon98(jd0, tt)["p"]
    return [[round(float(m)) for m in (ecef @ vector * 149597870700)] for vector in (sun, moon)]


def extract(cache):
    cache.mkdir(parents=True, exist_ok=True)
    data = {key: source(key, cache) for key in SOURCES}
    stations, predictions, times = {}, {}, {k: [] for k in PREDICTIONS}
    for sid, key in STATIONS.items():
        filename = sid + "-20261201.crd"
        np = parse_crd(filename, data[filename])
        site = coordinates(data, np)
        site.update(primary=key, np=np)
        stations[sid] = site
        if sid == "simosato":
            name = "simosato-full-20261201.crd"
            fr = parse_crd(name, data[name])
            require(all(np[k] == fr[k] for k in ["h2", "h5", "wavelengthNm"]), "Sessions differ")
            site["fr"] = fr
        for key2 in ["np", "fr"]:
            for e in site.get(key2, {}).get("events", []):
                t = float(e["utcS"])
                e["bodies"] = bodies(t)
                times[key].append(t)
                times["alternate"].append(t)
    for key, (name, record) in PREDICTIONS.items():
        predictions[key] = prediction(name, record, data[name], min(times[key]), max(times[key]))
    return dict(mjd=MJD, stations=stations, predictions=predictions,
                sources={k: dict(url=url, sha256=digest) for k, (url, digest) in SOURCES.items()})


def add(a, b):
    return [x+y for x, y in zip(a, b)]


def mul(v, a):
    return [a*x for x in v]


def dot(a, b):
    return fsum(x*y for x, y in zip(a, b))


def unit(v):
    return mul(v, 1/hypot(*v))


def rotate(p, angle):
    x, y, z = p
    return [x*cos(angle)-y*sin(angle), x*sin(angle)+y*cos(angle), z]


def tide(site, vectors):
    # Elastic in-phase degree 2 and 3 only. IERS Conventions (2010), Ch 7,
    # step 1. The mean (permanent) term is retained for tide-free ITRF.
    u = unit(site)
    p2 = (3*u[2]**2 - 1) / 2
    shift = [0., 0., 0.]
    for body, ratio in zip(vectors, (332946.0482, 0.0123000371)):
        b = unit(body)
        q = dot(b, u)
        x = 6378136.6 / hypot(*body)
        tangent = add(b, mul(u, -q))
        radial = (.6078-.0006*p2)*(3*q*q-1)/2 + x*.292*q*(5*q*q-3)/2
        lateral = (.0847+.0002*p2)*3*q + x*.015*(15*q*q-3)/2
        shift = add(shift, mul(add(mul(u, radial), mul(tangent, lateral)), 6378136.6 * ratio * x**3))
    return shift


def ellipsoid(p):
    # GRS80
    x, y, z = p
    f, r, lon = 1/298.257222101, hypot(x, y), atan2(y, x)
    e2 = f*(2-f)
    phi = atan2(z, r*(1-e2))
    for _ in range(6):
        n = 6378137/sqrt(1-e2*sin(phi)**2)
        phi = atan2(z+e2*n*sin(phi), r)
    return phi, r/cos(phi)-n, [cos(phi)*cos(lon), cos(phi)*sin(lon), sin(phi)]


def weather(met, t):
    i = bisect_right([row[0] for row in met], t)
    if i == 0 or i == len(met):
        return met[0 if i == 0 else -1][1:]
    lo, hi = met[i-1:i+1]
    weight = (t-lo[0]) / (hi[0]-lo[0])
    return add(mul(lo[1:], 1-weight), mul(hi[1:], weight))


def atmosphere(phi, h, met, wavelength_nm):
    # P and e in hPa, T in kelvins. CIPM-2007 A1.1-A1.3 liquid water.
    p, T, rh = met
    temp = T-273.15
    vapor = exp(1.2378847e-5*T*T-.019121316*T+33.93711047-6343.1645/T)
    e = rh * .0001 * vapor * (1.00062+3.14e-6*p+5.6e-7*temp**2)
    # Mendes-Pavlis (2004), optical group delays, sigma in 1/um.
    z = (1000 / wavelength_nm)**2
    fh = .01*.99995995*sum(b*(a+z)/(a-z)**2 for a, b in ((238.0185, 19990.975), (57.362, 579.55174)))
    fw = .003101*(295.235+3*2.6422*z-5*.032380*z**2+7*.004028*z**3)
    site = 1-.00266*cos(2*phi)-.00000028*h
    dry, wet = .002416579*p*fh/site, .0001*(5.316*fw-3.759*fh)*e/site
    # Mendes et al. (2002), FCULa, temperature in degrees Celsius.
    a = .00121008+1.7295e-6*temp+3.191e-5*cos(phi)-1.8478e-8*h
    b = .00304965+2.344e-6*temp-1.035e-4*cos(phi)-1.856e-8*h
    c = .068777+1.972e-5*temp-3.458e-3*cos(phi)+1.060e-7*h

    def slant(sin_elevation):
        require(sin_elevation > 0, "Below horizon")
        s = sin_elevation
        return (dry+wet)*(1+a/(1+b/(1+c)))/(s+a/(s+b/(s+c)))
    return slant, dry, wet


def interpolate(cpf, t, order=10):
    # order is the number of samples. A 10-point stencil has degree 9.
    points = cpf["xyz"]
    i = bisect_right([row[0] for row in points], t) - order//2
    require(i >= 0 and i+order <= len(points), "No centered CPF bracket")
    block = points[i:i+order]
    weights = [prod((t-b[0])/(a[0]-b[0]) for b in block if b is not a) for a in block]
    return [fsum(w*row[j] for w, row in zip(weights, block)) for j in (1, 2, 3)]


def solve(site, crd, event, cpf, points=10, skip=""):
    t, obs = float(event["utcS"]), float(event["tofS"])*C/2
    years = ((DAY-snx_date(site["reference"])).days + t/86400) / 365.25
    mark = add(site["xyz"], mul(site["velocity"], 0 if skip == "velocity" else years))
    origin = mark if skip == "ecc" else add(mark, site["eccentricity"])
    phi, height, up = ellipsoid(origin)
    ground = origin if skip == "tide" else add(origin, tide(origin, event["bodies"]))
    atm, _, _ = atmosphere(phi, height, weather(crd["met"], t), crd["wavelengthNm"])
    com, bias = site["comMm"]*.001, site["biasMm"]*.001
    instant = hypot(*add(interpolate(cpf, t, points), mul(ground, -1)))

    def leg(satellite, angle):
        # ECEF axes fixed at reflection. Up: Rz(-omega * tau_up).
        # Return: Rz(+omega * tau_down). Do not add Sagnac again.
        delta = add(satellite, mul(rotate(ground, angle), -1))
        distance = hypot(*delta)
        elevation_sin = dot(rotate(up, angle), delta) / distance
        air = atm(elevation_sin)
        r = hypot(*satellite) + hypot(*ground)
        shapiro = 2*GM/C**2 * log((r+distance)/(r-distance))
        return distance, air, shapiro, (distance + air + shapiro - com)/C, degrees(asin(elevation_sin))

    u = v = instant / C
    for _ in range(5):
        s = interpolate(cpf, t + u, points)
        tx, rx = leg(s, -OMEGA*u), leg(s, OMEGA*v)
        u, v = tx[3], rx[3]
    geometric, air, grav = [(tx[i]+rx[i])/2 for i in range(3)]
    residual = obs - geometric - air - grav + com - bias
    return dict(observed_m=obs, instantaneous_m=instant, geometry_m=geometric,
                optical_m=air, gravity_m=grav, com_m=com, site_bias_m=bias,
                transmit_elevation_deg=tx[4], up_s=u, down_s=v, oc_m=residual)


def calculate(dataset):
    require(dataset["mjd"] == MJD == (DAY-datetime(1858, 11, 17)).days, "Unexpected date")
    result = []
    predictions = dataset["predictions"]
    for uid, station in dataset["stations"].items():
        key = station["primary"]
        primary = predictions[key]
        for kind in ("np", "fr"):
            if kind not in station:
                continue
            crd = station[kind]
            claim = crd["h5"].upper().split()[1:]
            matched = claim == h5(primary)
            for number, observation in enumerate(crd["events"], 1):
                args = [station, crd, observation]
                point = solve(*args, primary)
                second = solve(*args, predictions["alternate"])
                residual = point["oc_m"]
                checks = {f"without_{term}_shift_m": solve(*args, primary, skip=term)["oc_m"]-residual
                          for term in ("ecc", "velocity", "tide")}
                checks["lagrange8_shift_m"] = solve(*args, primary, 8)["oc_m"]-residual
                checks["linear_shift_m"] = solve(*args, primary, 2)["oc_m"]-residual
                result.append(dict(station=uid, crd_type=crd["event"], point=number, line=observation["line"],
                                   transmit_utc_s=observation["utcS"], round_trip_s=observation["tofS"],
                                   cpf=h5(primary)[3] + "-" + h5(primary)[4], h5_all_fields=matched, **point,
                                   alternative_sgf33501_oc_m=second["oc_m"], **checks))
    # A second, deliberately local check. Fit one slope per 120 s UTC bin
    # to the full-rate O-C series only. Two observations would fit exactly.
    for row in result:
        row.update(bin_slope_mm_s=None, detrended_mm=None)
    shots = [row for row in result if row["crd_type"] == "10"]
    for normal in [r for r in result if r["station"] == "simosato" and r["crd_type"] == "11"]:
        t = float(normal["transmit_utc_s"])
        group = [r for r in shots if float(r["transmit_utc_s"])//120 == t//120]
        record = dataset["stations"]["simosato"]["np"]["events"][normal["point"]-1]
        require(record["count"] == len(group) and any(float(r["transmit_utc_s"]) == t for r in group),
                "Check full-rate association")
        if len(group) <= 2:
            continue
        epoch = mean(float(r["transmit_utc_s"]) for r in group)
        center = mean(r["oc_m"] for r in group)
        x = [float(r["transmit_utc_s"])-epoch for r in group]
        slope = fsum(u*(r["oc_m"]-center) for u, r in zip(x, group)) / fsum(u*u for u in x)
        for u, r in zip(x, group):
            r.update(bin_slope_mm_s=slope*1000, detrended_mm=(r["oc_m"]-center-u*slope)*1000)
    return result


def csv_bytes(records):
    buffer = StringIO()
    writer = csv.DictWriter(buffer, records[0].keys(), lineterminator="\n")
    writer.writeheader()
    for row in records:
        writer.writerow({k: f"{v:.12f}" if isinstance(v, float) else v for k, v in row.items()})
    return buffer.getvalue().encode()


def report(records):
    for key in STATIONS:
        pts = [r for r in records if r["station"] == key and r["crd_type"] == "11"]
        print(f"{key} {len(pts)} NP  {pts[0]['cpf']}  H5 match={pts[0]['h5_all_fields']}")
        for tag in ("oc_m", "alternative_sgf33501_oc_m"):
            values = [s[tag] for s in pts]
            print(f"  {tag}  mean={mean(values):+.5f}  population SD={pstdev(values):.5f} m")
        if key == "simosato":
            for row in pts:
                bin_no = int(float(row["transmit_utc_s"])//120)
                raw = [s["oc_m"] for s in records if s["crd_type"] == "10"
                       and int(float(s["transmit_utc_s"])//120) == bin_no]
                print(f"  bin {bin_no}  n={len(raw):2d}  NP - mean(raw O-C)={1000*(row['oc_m']-mean(raw)):+.3f} mm")


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("--cache", type=Path, default=Path("slr-cache"))
    parser.add_argument("--data", type=Path, default=OUTPUT / "forecast.json")
    parser.add_argument("--light", action="store_true", help="Read compact input, no downloads or dependencies")
    action = parser.add_mutually_exclusive_group()
    action.add_argument("--out", type=Path, help="Write compact inputs and an event CSV")
    action.add_argument("--check", action="store_true", help="Compare with compact inputs and published CSV")
    args = parser.parse_args()
    payload = json.loads(args.data.read_text(encoding="utf-8")) if args.light else extract(args.cache)
    records = calculate(payload)
    report(records)
    if args.out:
        args.out.mkdir(parents=True, exist_ok=True)
        (args.out/"forecast.json").write_bytes((json.dumps(payload, separators=(",", ":"))+"\n").encode())
        (args.out/"events.csv").write_bytes(csv_bytes(records))
    elif args.check:
        require(payload == json.loads(args.data.read_text(encoding="utf-8")), "Input snapshot differs")
        previous = list(csv.DictReader(args.data.with_name("events.csv").read_text().splitlines()))
        require(len(previous) == len(records), "Event count changed")
        for row, saved in zip(records, previous):
            require(row.keys() == saved.keys(), "Unexpected columns")
            for k, v in row.items():
                if isinstance(v, float):
                    # Numerical reproducibility tolerance only, not physical accuracy.
                    epsilon = 2e-12 if k in ("up_s", "down_s") else 2e-4 if k == "detrended_mm" else 2e-7
                    require(abs(float(saved[k])-v) < epsilon, "Changed " + k)
                else:
                    require(saved[k] == ("" if v is None else str(v)), "Changed " + k)
        print("Source inputs and event-by-event values checked.")


if __name__ == "__main__":
    main()
