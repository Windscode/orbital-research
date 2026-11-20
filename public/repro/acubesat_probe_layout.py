"""Draw the AcubeSAT PCB crop used in the AerospaceSimUE probe case.

python -m pip install Pillow
python acubesat_probe_layout.py obc-adcs-board.kicad_pcb probe-layout.webp

Input: SpaceDot AcubeSAT OBC PCB revision 4bf4822e (CERN-OHL-P-2.0).
The input SHA-256 fixes the KiCad format this reader handles. The crop
shows front straight/arc tracks, vias, front pads and F.Fab line segments.
Zones and inner layers are omitted. The website places probe markers separately.
"""
import argparse
from collections import Counter
import hashlib
import math
from pathlib import Path
import re
from PIL import Image, ImageDraw


def render(source, output):
    raw = source.read_bytes()
    if hashlib.sha256(raw).hexdigest() != "b8aa1702e335da2414b512b800fa8443d88fb2923f34c6adfae343cb5eabbf1b":
        raise ValueError("This plot expects the published AcubeSAT 4bf4822e board.")
    text = raw.decode("utf-8")
    # KiCad board millimetres. Increasing Y runs down the KiCad page.
    xmin, ymin, xmax, ymax, scale = 121, 57, 139, 70, 144
    canvas = Image.new("RGB", ((xmax-xmin)*scale, (ymax-ymin)*scale), "#182e31")
    draw = ImageDraw.Draw(canvas)
    track, pad, via, hole, outline = "#54786e", "#b6a57d", "#97a68d", "#203138", "#849993"

    def screen(p):
        return (round((p[0]-xmin)*scale), round((p[1]-ymin)*scale))

    def stroke(points, width, color):
        radius = width/2
        if (max(x for x,y in points) < xmin-radius or min(x for x,y in points) > xmax+radius
                or max(y for x,y in points) < ymin-radius or min(y for x,y in points) > ymax+radius):
            return
        pixels = [screen(p) for p in points]
        draw.line(pixels, fill=color, width=max(1, round(width*scale)), joint="curve")
        for x,y in (points[0], points[-1]):
            draw.ellipse((screen((x-radius,y-radius)), screen((x+radius,y+radius))),fill=color)

    def coord(line, key):
        values = re.search(r"\("+key+r" ([^)]*)\)", line)
        return tuple(map(float, values[1].split()))

    def turn(point, angle):
        a = math.radians(-angle)
        x,y = point
        return x*math.cos(a)-y*math.sin(a), x*math.sin(a)+y*math.cos(a)

    def arc_points(start, mid, end):
        ax,ay=start
        bx,by=mid
        cx,cy=end
        det=2*(ax*(by-cy)+bx*(cy-ay)+cx*(ay-by))
        if abs(det)<1.e-12:
            return [start, mid, end]
        aa,bb,cc=ax*ax+ay*ay,bx*bx+by*by,cx*cx+cy*cy
        x=(aa*(by-cy)+bb*(cy-ay)+cc*(ay-by))/det
        y=(aa*(cx-bx)+bb*(ax-cx)+cc*(bx-ax))/det
        begin, middle, last=[math.atan2(py-y,px-x) for px,py in (start,mid,end)]
        sweep=(last-begin)%math.tau
        if (middle-begin)%math.tau>sweep:
            sweep-=math.tau
        radius=math.hypot(ax-x,ay-y)
        steps=max(3,math.ceil(abs(sweep)*radius*14))
        return [(x+radius*math.cos(begin+i*sweep/steps),y+radius*math.sin(begin+i*sweep/steps)) for i in range(steps+1)]

    for line in re.findall(r'^  \((?:segment|arc) [^\n]*\(layer "F\.Cu"\)[^\n]*',text,re.M):
        start,end=coord(line,"start"),coord(line,"end")
        if line.lstrip().startswith("(arc "):
            points=arc_points(start,coord(line,"mid"),end)
        else:
            points=[start,end]
        stroke(points,coord(line,"width")[0],track)

    for line in re.findall(r'^  \(via [^\n]*',text,re.M):
        if '"F.Cu"' not in line:
            continue
        x,y=coord(line,"at")[:2]
        if not xmin-1<=x<=xmax+1 or not ymin-1<=y<=ymax+1:
            continue
        for radius,color in ((coord(line,"size")[0]/2,via),(coord(line,"drill")[0]/2,hole)):
            draw.ellipse((screen((x-radius,y-radius)),screen((x+radius,y+radius))),fill=color)

    selected=Counter()
    for footprint in re.findall(r'^  \(footprint .*?^  \)',text,re.S|re.M):
        if ' (layer "F.Cu")' not in footprint.splitlines()[0]:
            continue
        at=coord(footprint,"at")
        x,y=at[:2]
        angle=at[2] if len(at)>2 else 0
        def place(point):
            dx,dy=turn(point,angle)
            return x+dx,y+dy
        for line in re.findall(r'\(fp_line [^\n]*\(layer "F\.Fab"\)[^\n]*',footprint):
            stroke([place(coord(line,"start")),place(coord(line,"end"))],coord(line,"width")[0],outline)
        for shape,location,dimensions,layers in re.findall(r'\(pad "[^"]*" \S+ (\S+) +\(at ([^)]*)\)\s*\(size ([^)]*)\).*?\(layers ([^)]*)\)',footprint):
            if '"F.Cu"' not in layers and '"*.Cu"' not in layers:
                continue
            at=list(map(float,location.split()))
            px,py=place(at[:2])
            w,h=map(float,dimensions.split())
            radius=math.hypot(w,h)/2
            if px+radius<xmin or px-radius>xmax or py+radius<ymin or py-radius>ymax:
                continue
            selected[shape]+=1
            if shape=="circle":
                draw.ellipse((screen((px-w/2,py-h/2)),screen((px+w/2,py+h/2))),fill=pad)
                continue
            if shape not in ("rect","roundrect"):
                raise ValueError("Unexpected pad shape in this crop: "+shape)
            # All cropped roundrects use the same 0.25 radius ratio at this revision.
            size=(max(1,round(w*scale)),max(1,round(h*scale)))
            mask=Image.new("L",size)
            brush=ImageDraw.Draw(mask)
            brush.rounded_rectangle((0,0,size[0]-1,size[1]-1),radius=round(min(size)*0.25) if shape=="roundrect" else 0,fill=255)
            mask=mask.rotate(at[2] if len(at)>2 else 0,expand=True,resample=Image.Resampling.BICUBIC)
            sx,sy=screen((px,py))
            canvas.paste(pad,(sx-mask.width//2,sy-mask.height//2,sx-mask.width//2+mask.width,sy-mask.height//2+mask.height),mask)
    canvas.resize((1008,728),Image.Resampling.LANCZOS).save(output,lossless=True)
    print("Crop 121–139 mm × 57–70 mm in KiCad coordinates.",dict(selected))


if __name__=="__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("board",type=Path)
    parser.add_argument("image",type=Path)
    args=parser.parse_args()
    render(args.board,args.image)
