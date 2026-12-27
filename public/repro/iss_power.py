"""Verify ISS solar array string counts from two public NASA GRC presentations.

Python 3.10+. Read the compact published record using only the standard library:
    python public/repro/iss_power.py --light
    python iss_power.py --light --data strings.json

To extract again from NASA's PPTX and PDF (~16.4 MB), install PyMuPDF:
    python -m pip install pymupdf
    python public/repro/iss_power.py --cache iss-cache --check
    python iss_power.py --cache iss-cache --out rebuilt

The original presentation is read as a ZIP file. Only embedded images are
decoded. No presentation software, templates, macros or office suite required.
"""

from argparse import ArgumentParser
from collections import Counter
import csv
from hashlib import sha256
from io import BytesIO
import json
from pathlib import Path
from statistics import mean
from urllib.request import urlopen
from zipfile import ZipFile

FILES = {
    "spw24": {
        "id": "20240004278",
        "filename": "SPW-2024-IROSA_story-Final.pptx",
        "sha256": "4af480cb4c5d501b354a51d435627cfb7d7f9487e43e5635d5ebc5e4660dd5c8",
    },
    "spw25": {
        "id": "20250003637",
        "filename": "SPW-2025-Revisiting_String_Failures.pdf",
        "sha256": "3e829088c4bd78ffbd8605b2f4e43d5c1c9e64eb46f9443b3bbe7e06bdff4844",
    },
}
for spec in FILES.values():
    spec["url"] = "https://ntrs.nasa.gov/api/citations/{id}/downloads/{filename}".format(**spec)

# Image coordinates in NASA Glenn SPW 2025 p.14, with the channel layout
# in NASA NTRS 20170001359 p.5. No orbital attitude is inferred here.
ORDER = ["4B", "2A", "3A", "1B", "2B", "4A", "1A", "3B"]
BATCHES = [["2B", "4B"], ["3A", "4A"], ["1A", "1B"]]
# (top, bottom, minimum, maximum). Native image coordinates; first
# pixel centre is (0,0). Grid centres rounded to the nearest 0.5 px.
AXES = {
    "after": [85.5,451,50,120],
    "unplug": [85.5,451.5,50,120],
    "damage": [86,451,80,112],
}


def check(ok, message):
    if not ok:
        raise ValueError(message)


def source(key, cache):
    rec = FILES[key]
    path = cache / rec["filename"] if cache else None
    if path and path.exists():
        buf = path.read_bytes()
    else:
        with urlopen(rec["url"],timeout=90) as res:
            buf = res.read()
    check(sha256(buf).hexdigest()==rec["sha256"], "Original file changed. Inspect "+rec["url"])
    if path and not path.exists():
        path.parent.mkdir(exist_ok=True,parents=True)
        path.write_bytes(buf)
    return buf


def marks(page, color):
    """Read red failure rectangles or indigo IROSA silhouettes as drawn.
    Preserve all four corners, including the tilt of the port-side wings.
    """
    out = []
    for shape in page.get_drawings():
        fill = shape["fill"]
        if not fill or tuple(round(c,2) for c in fill)!=color:
            continue
        items = shape["items"]
        if len(items)==1 and items[0][0]=="re":
            r = items[0][1]
            pts = [r.tl,r.tr,r.br,r.bl]
        else:
            check(len(items)==4 and all(t[0]=="l" for t in items),"Inspect non-rectangular mark")
            pts = [line[1] for line in items]
        out.append([[round(p.x,2),round(p.y,2)] for p in pts])
    return out


def channel(poly):
    x,y = map(mean,zip(*poly))
    check(170<x<767 and 100<y<487,"Marker outside the two wing rows")
    # Dividing lines run in the whitespace between the four columns.
    return ORDER[sum(x>k for k in (246,470,687)) + (4 if y>307 else 0)]


def overlap(a,b):
    """Separating axis test with positive-area overlap, in page points."""
    for shape in (a,b):
        for i,(x,y) in enumerate(shape):
            u,v = shape[i-1]
            def project(poly):
                return [(x-u)*py-(y-v)*px for px,py in poly]
            first,second = project(a),project(b)
            if min(max(first),max(second))<=max(min(first),min(second)):
                return False
    return True


def year_rows(pix):
    """SPW 2025 p.13. Digitize the curves at integer year-end ticks.
    The large green triangles obscure the departing red line, so read
    their vertical centres. Use outer edges at the sharp blue corners.
    """
    check((pix.width,pix.height)==(1104,512),"Year plot changed")
    annual = []
    for i in range(25):
        x = round(43+1040*i/24)
        def column(rgb):
            return [j for j in range(20,458) if pix.pixel(x,j)==rgb]
        green = column((56,87,35))
        blue = column((51,51,255))
        line = green or column((204,0,204)) or column((204,0,0)) or blue
        y = (min(line)+max(line))/2
        if i==22:
            z = min(blue)+3
        elif i in (21,23):
            z = max(blue)-3
        elif i==24:
            z = (min(blue)+max(blue))/2
        else:
            z = y
        annual.append([2000+i,x,y,z])
    return annual


def raster_rows(after,damage,unplug):
    # Each 20-pixel interval is one string on one blanket. Row 1 is
    # nearest the root, row 41 nearest the tip. These are spatial rows,
    # distinct from the alternating shunt order shown in SPW 2025 p.2.
    check((after.width,after.height)==(299,845),"Check SPW 2024 slide 13")
    check(all((p.width,p.height)==(174,843) for p in (damage,unplug)),"Blanket grid changed")
    def rows(pix,x,color=(255,0,0)):
        return [k for k in range(1,42) if pix.pixel(x,31+(41-k)*20)==color]
    prior = rows(damage,36)
    impacted = rows(damage,132)
    isolated = rows(unplug,132,(204,51,0))
    carried = rows(after,183,(193,76,88))
    check(rows(after,89)==prior==rows(unplug,36),"Right blanket differs across reports")
    check(rows(after,218)==sorted(impacted+isolated) and rows(unplug,132)==impacted,
          "Left blanket differs across reports")
    return {"right":prior,"damage":impacted,"isolated":isolated,"rerouted":carried}


def marker(pix,x,y,red):
    """Match solid cores of a red disk or blue square, in native pixels.
    Opposite-color occlusion is ignored for the mostly-hidden blue square.
    """
    extent=16
    field=[]
    for i in range(x-extent,x+extent+1):
        for j in range(y-extent,y+extent+1):
            c=pix.pixel(i,j)
            if not red and c[0]>c[2]:
                continue
            field.append((i,j,(c[0]-c[2] if red else c[2]-c[0])>135))
    scores=[]
    for h in range(2*x-5,2*x+6):
        for k in range(2*y-6,2*y+7):
            score=0
            for i,j,ink in field:
                dx,dy=2*i-h,2*j-k
                inside=dx*dx+dy*dy<=225 if red else max(abs(dx),abs(dy))<=15
                if inside:
                    score+=1 if ink else -1
            scores.append((score,h/2,k/2))
    top=max(score for score,*_ in scores)
    best=[(a,b) for score,a,b in scores if score==top]
    if top<32:
        raise ValueError(f"Inspect marker at {x}, {y}, {top}")
    return [round(mean(v),3) for v in zip(*best)]


def shunt(pix,points):
    # Marker search starts near the last visible pairs in each scan.
    # x, y(left), y(right) are approximate seeds. Read both axes after
    # fitting the markers. No interpolation in time between the samples.
    return [[*marker(pix,x,l,True),*marker(pix,x,r,False)] for x,l,r in points]


def extract(cache):
    try:
        import pymupdf as pm
    except ImportError:
        import fitz as pm

    with ZipFile(BytesIO(source("spw24",cache))) as slides:
        link = slides.read("ppt/slides/_rels/slide13.xml.rels")
        def image(n):
            name = f"media/image{n}.png"
            check(name.encode() in link,"Slide 13 bitmap is missing")
            return pm.Pixmap(slides.read("ppt/"+name))
        array,chart = image(18),image(19)
    doc = pm.open(stream=source("spw25",cache),filetype="pdf")
    def pic(page,w,h):
        items = [ref for ref,_,x,y,*_ in doc[page-1].get_images() if (x,y)==(w,h)]
        check(len(items)==1,"Unexpected chart on page "+str(page))
        return pm.Pixmap(doc,items[0])

    return {
        "schema":1,"sources":FILES,"axes":AXES,
        "early": marks(doc[4],(1,0,0)),
        "legacy": marks(doc[13],(1,0,0)),
        "masks": marks(doc[13],(.2,.2,.6)),
        "years": year_rows(pic(13,1104,512)),
        "rows": raster_rows(array,pic(11,174,843),pic(12,174,843)),
        "current": {
            "after": shunt(chart,[(730,151,166),(752,275,170),(775,280,176),
                                   (798,409,182),(820,255,175)]),
            "unplug": shunt(pic(12,912,663),[(771,152,166),(795,275,170),
                                              (820,281,176),(843,409,182)]),
            "damage": shunt(pic(11,910,662),[(813,138,169),(838,408,178)]),
        }
    }


def analyze(data):
    check(data["sources"]==FILES and data["schema"]==1 and data["axes"]==AXES,"Wrong edition")
    early,old,masks = data["early"],data["legacy"],data["masks"]
    check([len(early),len(old),len(masks)]==[22,45,6],"SPW 2025 pages 5 and 14")
    check(sorted(map(channel,masks))==sorted(sum(BATCHES,[])),"Roll-out wing locations")
    check(all(len(q)==4 for q in early+old+masks),"Expected quadrilaterals")
    failures,replaced = Counter(map(channel,old)),Counter()
    marker_log = []
    for i,rect in enumerate(old,1):
        location = channel(rect)
        hits = [p for p in masks if overlap(rect,p)]
        check(not hits or (len(hits)==1 and channel(hits[0])==location),"Pairing ambiguity")
        replaced[location] += len(hits)
        marker_log.append([i,location,len(hits),*sum(rect,[])])
    check(sum(replaced.values())==23,"Check roll-out silhouettes")
    annual = []
    def count(y):
        n=(445-y)*50/432
        check(abs(n-round(n))<.2,"Year reading too far from an integer")
        return round(n)
    check(len(data["years"])==25,"Expected 25 year-end marks")
    for i,(yr,x,y,z) in enumerate(data["years"]):
        check(yr==i+2000,"Year out of order")
        a,b = count(y),count(z)
        total = sum(replaced[k] for batch in BATCHES[:max(0,yr-2020)] for k in batch)
        check(total==a-b,"Map/annual disagreement for year "+str(yr))
        annual.append([yr,x,y,z,a,b,total])
    check(annual[-1][-3:]==[45,22,23],"Endpoint mismatch")
    wiring = data["rows"]
    check([len(wiring[k]) for k in ("right","damage","isolated","rerouted")]==[2,12,8,12],
          "Recheck the 1B blanket diagrams")
    rows = []
    for row in range(1,42):
        right,damage,isolated,rerouted = [int(row in wiring[k])
            for k in ("right","damage","isolated","rerouted")]
        check(damage+isolated<=1 and rerouted<=damage+isolated,"Overlapping rows")
        rows.append([row,right,damage,isolated,rerouted])
    check(sum(sum(row[1:4]) for row in rows)==failures["1B"] and
          sum(row[4] for row in rows)==replaced["1B"],"1B changes differ")
    current = []
    check([len(data["current"][k]) for k in AXES]==[5,4,2],"Unexpected current data")
    max_gap=0
    for key,(top,bottom,lo,hi) in AXES.items():
        def amps(y):
            return hi - (y-top)*(hi-lo)/(bottom-top)
        for i,(x,y,u,v) in enumerate(data["current"][key]):
            left,right = amps(y),amps(v)
            check(abs(x-u)<1 and lo<left<hi and lo<right<hi,"Check the plotted pair")
            if key!="after":
                a,b=current[i][-2:]
                max_gap=max(max_gap,abs(a-left),abs(b-right))
            current.append([key,i+1,x,y,u,v,round(left,4),round(right,4)])
    check(max_gap<.25,"Check paired shunt currents")
    print("Channel    failed    reassigned    remaining")
    for key in ORDER:
        n,h=failures[key],replaced[key]
        print(f"     {key}       {n:2}            {h:2}           {n-h:2}")
    print("Total          45            23           22")
    print("2018 p.5 map / p.13 annual:",len(early),"/",annual[18][4])
    print("1B left blanket shunt current (A):",*[round(r[-2],1) for r in current[:5]])
    print(f"Largest cross-plot difference: {max_gap:.3f} A")
    return {
        "markers":(["mark","channel","intersects"]+[f"{c}{i}_pt" for i in range(1,5) for c in "xy"],marker_log),
        "annual":(["year","x_px","legacy_y_px","eps_y_px","legacy","eps","reassigned"],annual),
        "wiring":(["row_from_root","right_older","left_damage","left_eva","left_rerouted"],rows),
        "shunt":(["plot","sample","left_x_px","left_y_px","right_x_px","right_y_px","left_A","right_A"],current),
    }


def save(dest,data,results):
    dest.mkdir(exist_ok=True,parents=True)
    with (dest/"strings.json").open("w",encoding="utf8",newline="\n") as f:
        json.dump(data,f,separators=(",",":"),allow_nan=False)
        f.write("\n")
    for name,(fields,rows) in results.items():
        with (dest/(name+".csv")).open("w",encoding="utf8",newline="") as f:
            table=csv.writer(f,lineterminator="\n")
            table.writerow(fields)
            table.writerows(rows)


def main():
    parser=ArgumentParser(description="Rebuild ISS power channel failure counts and 1B current readings.")
    parser.add_argument("--cache",type=Path,help="Directory for the NASA files, using original filenames")
    parser.add_argument("--data",type=Path,default=Path(__file__).resolve().parents[1]/"data/iss-power/strings.json")
    parser.add_argument("--out",type=Path,help="Write strings.json and four CSV files")
    mode=parser.add_mutually_exclusive_group()
    mode.add_argument("--light",action="store_true",help="Standard-library verification from strings.json")
    mode.add_argument("--check",action="store_true",help="Compare strings.json with both original files")
    args=parser.parse_args()
    if args.light or args.check:
        published=json.loads(args.data.read_text(encoding="utf8"))
    data=published if args.light else extract(args.cache)
    if args.check:
        check(published==data,"Source extraction differs from strings.json")
    results=analyze(data)
    if args.out:
        save(args.out,data,results)


if __name__=="__main__":
    main()
