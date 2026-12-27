"""Rebuild the Mir cooperative array readings from two public NASA reports.

Python 3.10+. No credentials. The offline mode uses only the standard library:
    python public/repro/mcsa.py --light
    python mcsa.py --light --data flight.json

For a fresh extraction from the NASA scans (~1.6 MB in total):
    python -m pip install pymupdf
    python public/repro/mcsa.py --cache mcsa-cache --check
    python mcsa.py --cache mcsa-cache --out rebuilt

The cache, if supplied, contains the two unmodified NTRS PDFs, named by
citation number. --out writes flight.json, power.csv, gs6.csv and rtd.csv.
The public tables and plot symbols support this reconstruction. Complete
telemetry and NASA's thermal and electrical code lie outside its scope.
"""

from argparse import ArgumentParser
import csv
from hashlib import sha256
import json
from pathlib import Path
import re
from statistics import mean
from urllib.request import urlopen

SOURCES = {
    "hardware": {
        "ntrs": "19970025215",
        "report": "NASA TM-107502",
        "sha256": "a2d734756890d51116fe86e5ae862613d9bac93ec771c01f63b25236b640d3ef",
    },
    "flight": {
        "ntrs": "19990062670",
        "report": "NASA/TM-1999-209287",
        "sha256": "9d4b14f905beb514f0dc6e331cce7f937f6dcf7bfa447b6223343625aa6271be",
    },
}
for source in SOURCES.values():
    code = source["ntrs"]
    source["url"] = f"https://ntrs.nasa.gov/api/citations/{code}/downloads/{code}.pdf"

# Visual transcription of TM-107502 fig. 4, bottom to top. Each row of
# the drawing is a panel carrying two parallel photovoltaic panel modules.
PANELS = [3,4,4,4,4,4,4,3,3,3,3,3]
FIRST = [1,2,9,10,11,12]
DATES = ["1996-06-20", "1996-12-19", "1997-11-20", "1998-12-01"]
BUS_V = 28.5

AXES = {
    # Three (column, row) reference ticks, followed by time and value ranges.
    "fig4": ((235,652.5), (1180,643.5), (229.5,211), (30,100), (10,22)),
    "fig6": ((244,2270.5), (1191.5,2261), (241,1833), (0,100), (0,25)),
    "fig8": ((1438,1442), (2388,1432), (1434.5,1002), (0,100), (-80,80)),
}


def calibrate(name, col, row):
    # Affine paper coordinates, allowing different axis scales and page skew.
    (a,b), (x,y), (u,v), (t0,t1), (s0,s1) = AXES[name]
    x -= a
    y -= b
    u -= a
    v -= b
    det = x*v - y*u
    time = t0 + (t1-t0)*((col-a)*v - (row-b)*u)/det
    value = s0 + (s1-s0)*((row-b)*x - (col-a)*y)/det
    return time, value


# Native (x,y) centres of visible triangles merged with the prediction
# trace or neighboring symbols in fig.8. Selected manually on the original
# 2544 x 3300 scan. All other temperature markers are isolated components.
THERMAL_MANUAL = [(1749,1407), (1768,1351), (1787,1206), (1796,1167), (1805,1112),
                  (1832,1087), (1851,1072), (1879,1054), (1899,1063), (2068,1017)]


def require(condition, message):
    if not condition:
        raise ValueError(message)


def fetch(record, cache):
    path = cache / (record["ntrs"] + ".pdf") if cache else None
    if path and path.exists():
        data = path.read_bytes()
    else:
        with urlopen(record["url"], timeout=60) as response:
            data = response.read()
    require(sha256(data).hexdigest() == record["sha256"],
            "Unexpected PDF bytes. Verify the report version before using any pixel coordinates.")
    if path and not path.exists():
        path.parent.mkdir(exist_ok=True, parents=True)
        path.write_bytes(data)
    return data


def observations(page):
    # The NASA PDF includes a searchable text layer. The four columns
    # and printed baselines are checked against the scan on PDF page 6.
    words = page.get_text("words")
    def row(y):
        words_here = sorted((x, word) for x,top,_,_,word,*_ in words
                            if 116 <= x < 290 and abs(top-y) < 2.5)
        require(len(words_here) == 4 and
                all(abs(x-(129+44*k)) < 9 for k,(x,_) in enumerate(words_here)),
                f"OCR row at y={y} changed, inspect NASA/TM-1999-209287 p.4.")
        values = []
        for _,word in words_here:
            if word.lower() == "nd":
                values.append(None)
            else:
                # Drop the two footnote symbols and the printed ±3°
                # pointing tolerance. Preserve signed solar beta angles.
                values.append(float(re.match(r"^[-+]?\d+(?:\.\d+)?",word)[0]))
        return values

    orbital = dict(zip(
        ["altitudeKm","periodMin","sunMin","eclipseMin","betaDeg","insolation","pointingDeg"],
        map(row,[69,81,92,103,115,137,149])))
    power = dict(zip(["ppmKW","baseKW","busKW","reportedKW"], map(row,[269,281,304,336])))
    # Table 3 stops at GS10. GS11 and GS12 were not separable
    # on the companion Kvant array's power feeds.
    errors = list(map(row,[487,499,511,522,534,546,558,569,581,593]))
    averages = row(605)
    out = []
    for i,date in enumerate(DATES):
        fields = {k: values[i] for k,values in {**orbital,**power}.items()}
        out.append({"date":date, **fields, "rmsPct":[r[i] for r in errors]+[None, None],
                    "reportedMeanPct":averages[i]})
    return out


def components(pix, bounds):
    """Eight-neighbour labelling on native 1-bit scan pixels.

    Avoid resampling, OCR of dots, model-based curve fitting, or replacing
    skipped points. Centres are midpoints of a symbol's black bounding box.
    """
    l,t,r,b = bounds
    stride = pix.stride
    ink = pix.samples
    pixels = {j*stride+i for j in range(t,b) for i in range(l,r) if ink[j*stride+i] == 0}
    steps = [1,-1,stride,-stride,stride-1,stride+1,-stride-1,-stride+1]
    while pixels:
        todo = [pixels.pop()]
        n,left,right,top,bottom = 0,r,l,b,t
        while todo:
            index = todo.pop()
            y,x = divmod(index,stride)
            n += 1
            left,right = min(left,x),max(right,x)
            top,bottom = min(top,y),max(bottom,y)
            for step in steps:
                target = index + step
                if target in pixels:
                    pixels.remove(target)
                    todo.append(target)
        yield (left+right)/2, (top+bottom)/2, right-left+1, bottom-top+1, n


def symbols(pix):
    require((pix.width,pix.height,pix.n)==(2544,3300,1), "Expected native page 7 scan.")
    # GS6 in Dec 1998 is the lower sequence of solid squares in Fig.4.
    # Legend excluded. The occupancy test rejects triangles and open circles.
    squares = sorted([x,y] for x,y,w,h,n in components(pix,(308,396,1043,611))
                     if 8<=w<=12 and 8<=h<=12 and n>=57 and n>=.75*w*h)
    # Independently isolate the visibly lower row of hollow circles in
    # Fig.6. The stair-shaped crop excludes triangles from Nov 1997.
    circles = sorted([x,y] for x,y,w,h,n in components(pix,(596,1988,1093,2083))
                     if 8<=w<=11 and 8<=h<=11 and 28<=n<58
                     and y > (2030 if x>=680 else 2020 if x>=660 else 1988))
    # Open triangles in Fig.8, June 1996, panel 10, GS3. Exclude the
    # legend and merged marks; a few merged symbols are read manually.
    thermal = sorted([x,y] for x,y,w,h,n in components(pix,(1451,999,2323,1420))
                     if 8<=w<=9 and 8<=h<=10 and 29<=n<=55 and not(x<1570 and y<1140))
    require((len(squares),len(circles),len(thermal))==(38,37,26), "Symbol count changed.")
    raw = pix.samples
    for x,y in THERMAL_MANUAL:
        ink = sum(raw[j*pix.stride+i]==0 for i in range(x-4,x+5) for j in range(y-4,y+5))
        require(28 <= ink <= 70, f"Reinspect the selected triangle at ({x},{y})")
    return {"fig4": squares, "fig6": circles, "fig8": thermal,
            "fig8Manual": [list(p) for p in THERMAL_MANUAL]}


def rebuild(cache):
    try:
        import pymupdf as pm
    except ImportError:
        import fitz as pm
    a = pm.open(stream=fetch(SOURCES["hardware"],cache),filetype="pdf")
    b = pm.open(stream=fetch(SOURCES["flight"],cache),filetype="pdf")
    statement = re.sub(r"\s+","",a[3].get_text()).lower()
    require("1,2,9,10,11and12" in statement and "38ppmsoutofthetotal84ppms" in statement,
            "Check the June wiring record.")
    groups = re.sub(r"\s+","",a[8].get_text()).lower()
    require("panel" in groups and "ppm" in groups, "Check printed Figure 4.")
    image = b[6].get_images()[0]
    samples = symbols(pm.Pixmap(b,image[0]))
    return {
        "schema": 1, "sources": SOURCES, "busV": BUS_V,
        "panelCounts": PANELS, "firstConnected": FIRST, "tests": observations(b[5]),
        "axes": json.loads(json.dumps(AXES)), "pixels": samples,
    }

def analyze(data):
    """Re-evaluate the rounded tables and native scan coordinates."""
    require(data["sources"] == SOURCES and data["schema"] == 1, "Unexpected source edition")
    require(json.dumps(data["axes"]) == json.dumps(AXES), "Calibration mismatch")
    require(data["firstConnected"] == FIRST and data["panelCounts"] == PANELS, "Check fig. 4")
    tests = data["tests"]
    require([r["date"] for r in tests] == DATES and data["busV"] == BUS_V, "Wrong dates/bus")
    require(sum(PANELS)==42 and sum(PANELS[i-1] for i in FIRST)==19, "Connection count")
    power = []
    for i,test in enumerate(tests):
        require(abs(test["periodMin"]-test["eclipseMin"]-test["sunMin"])<.001, "Orbit time")
        ppm = 2 * sum(n for k,n in enumerate(PANELS,1) if i or k in FIRST)
        bus = test["busKW"]
        normalized = bus * 84 / ppm / test["insolation"]
        require(abs(normalized-test["reportedKW"])<.005, "Recheck Table 2")
        valid = [v for v in test["rmsPct"] if v is not None]
        require(len(valid)==[4,9,9,9][i], "Do not replace nd with zero")
        require(abs(mean(valid)-test["reportedMeanPct"])<.1, "Recheck rounded Table 3")
        power.append([test["date"], ppm, test["insolation"], test["sunMin"],
                      test["ppmKW"],test["baseKW"],bus,test["reportedKW"],
                      round(normalized,6),round(bus*test["sunMin"]/60,6),
                      round(bus*1000/BUS_V,5),round(mean(valid),4),
                      test["reportedMeanPct"], *test["rmsPct"]])

    pix = data["pixels"]
    require([len(pix[k]) for k in ("fig4","fig6","fig8","fig8Manual")]==[38,37,26,10],
            "Unexpected number of plotted symbols")
    gs6 = [calibrate("fig4",*p) for p in pix["fig4"]]
    checks = [calibrate("fig6",*p) for p in pix["fig6"]]
    # 37 independently visible open circles correspond to square 2 onward.
    # The start of the Fig.6 sequence is obscured by other plotted lines.
    delta_t = max(abs(a[0]-b[0]) for a,b in zip(gs6[1:],checks))
    delta_i = max(abs(a[1]-b[1]) for a,b in zip(gs6[1:],checks))
    require(delta_t<.16 and delta_i<.08, "Independent scans of Figs.4 and 6 disagree")
    currents = []
    wh = 0
    for i,(t,current) in enumerate(gs6):
        if i:
            last,prev = gs6[i-1]
            require(1.2<t-last<1.6, "Check marker order or an omitted point")
            wh += (t-last)*(prev+current)/2 * BUS_V/60
        check = [*pix["fig6"][i-1],*map(lambda a: round(a,5),checks[i-1])] if i else [None]*4
        currents.append([*pix["fig4"][i],round(t,5),round(current,5),round(wh,5),*check])
    thermal = []
    for key,method in [("fig8","component"), ("fig8Manual","manual")]:
        for point in pix[key]:
            t,temp = calibrate("fig8",*point)
            thermal.append([*point,round(t,5),round(temp,4),method])
    thermal.sort(key=lambda p:p[2])
    require(abs(wh-311.835)<.01, "Partial-window energy check")
    annual = 100*(1-tests[-1]["reportedKW"]/tests[0]["reportedKW"])/2.5
    print("Date          PPM   Normalized kW    Sunlit kWh    Table RMS mean (%)")
    for row in power:
        print(f"{row[0]}    {row[1]}    {row[8]:12.6f}    {row[9]:11.6f}    {row[11]:10.4f}")
    print(f"Endpoint loss / nominal 2.5 years: {annual:.2f} %/year")
    duration = gs6[-1][0]-gs6[0][0]
    print(f"GS6: {len(gs6)} points over {duration:.2f} min, approx. {wh:.2f} Wh at {BUS_V} V")
    print(f"Fig.6 cross-check: max {delta_t:.3f} min and {delta_i:.3f} A over 37 pairs")
    print(f"Fig.8 panel 10: {len(thermal)} selected plotted temperatures (not full telemetry)")
    return power, currents, thermal


def save(directory, data, results):
    directory.mkdir(parents=True,exist_ok=True)
    with (directory/"flight.json").open("w",encoding="utf-8",newline="\n") as stream:
        # Keep coordinate pairs together. No derived value replaces a source reading.
        text = json.dumps(data,indent=2,ensure_ascii=False,allow_nan=False)
        text = re.sub(r"\[\s*([.\d-]+),\s*([.\d-]+)\s*\]",r"[\1, \2]",text)
        stream.write(text+"\n")
    tables = [
        ("power",["date","connected_ppm","relative_insolation","sun_min","model_ppm_kw",
                  "model_base_kw","bus_kw","source_normalized_kw","normalized_kw","sun_kwh",
                  "equivalent_A","computed_mean_rms_pct","source_mean_rms_pct",
                  *[f"gs{k}_rms_pct" for k in range(1,13)]]),
        ("gs6",["fig4_x_px","fig4_y_px","t_min","I_A","cumulative_Wh","fig6_x_px",
                "fig6_y_px","fig6_t_min","fig6_I_A"]),
        ("rtd",["fig8_x_px","fig8_y_px","t_min","panel10_C","extraction"]),
    ]
    for (name,fields),rows in zip(tables,results):
        with (directory/(name+".csv")).open("w",encoding="utf-8",newline="") as stream:
            writer = csv.writer(stream,lineterminator="\n")
            writer.writerow(fields)
            writer.writerows(rows)


def main():
    parser = ArgumentParser(description="Check Mir MCSA power, group-level RMS and two scan plots.")
    parser.add_argument("--cache",type=Path,help="Directory for the two original NASA PDFs")
    parser.add_argument("--data",type=Path,
                        default=Path(__file__).resolve().parents[1]/"data/mcsa/flight.json")
    parser.add_argument("--out",type=Path,help="Write a fresh JSON and three derived CSVs")
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--light",action="store_true",help="Read only local flight.json")
    mode.add_argument("--check",action="store_true",help="Verify flight.json against both PDF files")
    args = parser.parse_args()
    if args.light or args.check:
        published = json.loads(args.data.read_text(encoding="utf-8"))
    data = published if args.light else rebuild(args.cache)
    if args.check:
        require(published==data, "Extracted data differ from flight.json")
    results = analyze(data)
    if args.out:
        save(args.out,data,results)


if __name__=="__main__":
    main()
