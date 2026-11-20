"""Recheck five lunar reflectors against the original JPL table and LOLA windows.

Unzip lunar-frame-kit.zip and run:
  python -m pip install spiceypy==8.4.0 pyproj==3.8.0 rasterio==1.5.2 numpy==2.5.5
  python lunar_frames.py
  python lunar_frames.py --check-source
The first command after installation is offline. --check-source re-reads 10
small strips of the original PDS IMG files and the binary orientation kernel.
--build regenerates window products in --data, including PNGs (needs Pillow).

Coordinates in reflectors.csv: Park et al. 2021, AJ 161:105, Table 1,
doi:10.3847/1538-3881/abd414. XYZ components in both columns are metres.
Terrain and counts: NASA GSFC LOLA Science Team / PDS, doi:10.17189/1520642.
Frame kernel: NAIF/JPL and the JPL Solar System Dynamics group.
"""
import argparse
import csv
import hashlib
import json
import math
import re
from pathlib import Path
from urllib.request import Request, urlopen
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

import numpy as np
import pyproj
import rasterio
from rasterio.transform import from_origin
import spiceypy as spice

ARCHIVE = "https://pds-geosciences.wustl.edu/lro/lro-l-lola-3-rdr-v1/lrolol_1xxx/data/lola_gdr/cylindrical/img/"
KERNEL = "moon_de440_250416.tf"
KERNEL_HASH = "a47c71e9c9f33796bdafb2c9d69a7ee447b6016ecad80f71cd6f3e479f9cf768"
BPC = "moon_pa_de440_200625.bpc"
BPC_URL = "https://naif.jpl.nasa.gov/pub/naif/generic_kernels/pck/" + BPC
BPC_HASH = "60cd55aa401ea2ea97360636f567554bfe4e37bb829f901b4460a455dfaf783f"
SIZE = 96
PPD = 1024
RADIUS = 1737400.0
PROJ = "+proj=eqc +lat_ts=0 +lat_0=0 +lon_0=180 +R=1737400 +units=m"


def sha(content):
    return hashlib.sha256(content).hexdigest()


def check(condition, message):
    if not condition:
        raise ValueError(message)


def fetch(url, start=None, end=None, total=None):
    headers = {"User-Agent": "ORBITAL-science-data"}
    if start is not None:
        headers["Range"] = f"bytes={start}-{end}"
    with urlopen(Request(url, headers=headers), timeout=90) as source:
        if start is not None:
            expected = f"bytes {start}-{end}/{total}"
            check(source.status == 206 and source.headers.get("Content-Range") == expected,
                  f"Server did not serve the selected source range: {expected}")
        data = source.read()
    if start is not None:
        check(len(data) == end - start + 1, "Truncated source range")
    return data


def field(label, key):
    match = re.search(r"^\s*" + key + r"\s*=\s*([^\r\n]+)", label, re.M)
    if not match:
        raise ValueError(f"Missing label field {key}")
    return match.group(1).strip().strip('"')


def number(label, key):
    return float(field(label, key).split()[0])


def angles(xyz):
    _, lon, lat = spice.reclat(xyz)
    return math.degrees(lon) % 360, math.degrees(lat)


def lunar_map_crs():
    definition = pyproj.CRS.from_proj4(PROJ).to_json_dict()
    definition["name"] = "Moon / LOLA Simple Cylindrical (DE421 ME)"
    geographic = definition["base_crs"]
    geographic["name"] = "Moon (DE421 Mean Earth/Polar Axis)"
    geographic["datum"]["name"] = "Moon DE421 Mean Earth/Polar Axis"
    geographic["datum"]["ellipsoid"]["name"] = "LOLA 1737400 m reference sphere"
    return rasterio.crs.CRS.from_wkt(pyproj.CRS.from_json_dict(definition).to_wkt())


def frame_result(row, rotation):
    pa = np.array([float(row["pa_" + ax + "_m"]) for ax in "xyz"])
    published = np.array([float(row["mer_" + ax + "_m"]) for ax in "xyz"])
    me = rotation @ pa
    residual = float(np.linalg.norm(me - published))
    # The published columns are rounded to the nearest millimetre.
    check(residual < 0.002, f"{row['id']}: independent Table 1 check failed")
    return pa, me, residual


def label_pair(row, folder, refresh):
    docs, names = [], []
    for kind in ("ldem", "ldec"):
        filename = f"{kind}_1024_{row['tile']}.lbl"
        path = folder / filename
        if refresh:
            raw = fetch(ARCHIVE + filename)
            if path.exists():
                check(raw == path.read_bytes(), f"Archive label changed: {filename}")
            else:
                path.write_bytes(raw)
        docs.append(path.read_text(encoding="ascii"))
        names.append(filename)
    for doc in docs:
        check(field(doc, "COORDINATE_SYSTEM_NAME") == "MEAN EARTH/POLAR AXIS OF DE421", "Wrong frame")
        check(field(doc, "POSITIVE_LONGITUDE_DIRECTION") == "EAST", "Wrong longitude")
        check(field(doc, "MAP_PROJECTION_TYPE") == "SIMPLE CYLINDRICAL", "Wrong projection")
        check(number(doc, "MAP_RESOLUTION") == PPD and number(doc, "A_AXIS_RADIUS") * 1000 == RADIUS,
              "Wrong grid resolution or radius")
    for key in ("MAXIMUM_LATITUDE", "WESTERNMOST_LONGITUDE", "LINE_SAMPLES", "LINES"):
        check(number(docs[0], key) == number(docs[1], key), f"Different pixel grids: {key}")
    for key in ("START_TIME", "STOP_TIME"):
        check(field(docs[0], key) == field(docs[1], key), f"Grid/epoch mismatch: {key}")
    check(number(docs[0], "SCALING_FACTOR") == 0.5 and number(docs[0], "OFFSET") == RADIUS,
          "Unexpected height convention")
    return docs, names


def sample_orig(doc, filename, left, top, cache):
    nc, nr, bits = [int(number(doc, k)) for k in ("LINE_SAMPLES", "LINES", "SAMPLE_BITS")]
    ty = {8: np.dtype("i1"), 16: np.dtype("<i2")}[bits]
    check(field(doc, "SAMPLE_TYPE") == "LSB_INTEGER", "Unexpected sample type")
    check(0 <= left <= nc-SIZE and 0 <= top <= nr-SIZE, "Window crosses tile edge")
    # The LDEC label also lists RECORD_BYTES=61440. Its actual file size and
    # 8-bit sample type both imply a 30720-byte row. Validate the full object
    # length in Content-Range before using the derived row length.
    row_bytes = nc * ty.itemsize
    start, end = top*row_bytes, (top+SIZE)*row_bytes-1
    total = nr * row_bytes
    key = f"{filename}.{start}-{end}.bin"
    path = cache / key if cache else None
    if path and path.exists():
        raw = path.read_bytes()
    else:
        raw = fetch(ARCHIVE + filename, start, end, total)
        if path:
            path.write_bytes(raw)
    strip = np.frombuffer(raw, ty).reshape(SIZE, nc)
    return strip[:, left:left+SIZE].copy(), {"file":filename,"bytes":total,"start":start,
            "end":end,"stripSha256":sha(raw),"sampleBits":bits,
            "labelRecordBytes":int(number(doc,"RECORD_BYTES"))}


def preview(out, prefix, dn, count):
    from PIL import Image
    palette = np.array([[19,50,59],[44,86,86],[99,132,111],[186,171,123],[243,224,181]])
    scale = (dn.astype(float)-dn.min()) / max(1, int(dn.max())-int(dn.min()))
    rgb = np.stack([np.interp(scale, np.linspace(0,1,len(palette)), c) for c in palette.T], axis=-1)
    Image.fromarray(np.rint(rgb).astype("uint8")).save(out/(prefix+"-height.png"))
    count_palette = np.array([[24,44,55],[96,187,161],[241,204,117],[255,249,205]], dtype="uint8")
    Image.fromarray(count_palette[np.minimum(count,3)]).save(out/(prefix+"-counts.png"))


def site(row, rotation, folder, refresh, build, cache=None):
    pa, me, residual = frame_result(row, rotation)
    docs, labels = label_pair(row, folder, refresh)
    north, west = number(docs[0], "MAXIMUM_LATITUDE"), number(docs[0], "WESTERNMOST_LONGITUDE")
    positions = [angles(me), angles(pa)]
    # Both points are drawn on the ME grid. The second deliberately skips the rotation.
    grid = [[(lon-west)*PPD, (north-lat)*PPD] for lon, lat in positions]
    left, top = [math.floor((a+b)/2) - SIZE//2 for a,b in zip(*grid)]
    project = pyproj.Proj(PROJ)
    west_x, north_y = project(west + left/PPD, north - top/PPD)
    m_per_px = math.radians(1 / PPD) * RADIUS
    transform = from_origin(west_x, north_y, m_per_px, m_per_px)
    crs = lunar_map_crs()
    originals, ranges = [], []
    if refresh:
        for doc, label in zip(docs,labels):
            original, span = sample_orig(doc, label.replace(".lbl",".img"), left, top, cache)
            originals.append(original)
            ranges.append(span)
    key = row["id"]
    image = folder / (key+".tif")
    if build:
        with rasterio.open(image,"w",driver="GTiff",width=SIZE,height=SIZE,count=2,
                           dtype="int16",crs=crs,transform=transform,compress="deflate") as ds:
            ds.write(originals[0],1)
            ds.write(originals[1].astype("int16"),2)
            ds.set_band_description(1,"LOLA LDEM raw DN: height(m) = DN * 0.5")
            ds.set_band_description(2,"LOLA LDEC count per source pixel")
            ds.update_tags(FRAME="MEAN EARTH/POLAR AXIS OF DE421", SOURCE_LABELS=", ".join(labels))
    with rasterio.open(image) as ds:
        check(ds.shape == (SIZE,SIZE) and ds.count == 2 and ds.tags()["FRAME"] ==
              "MEAN EARTH/POLAR AXIS OF DE421", f"{key}: unexpected grid")
        check(ds.transform.almost_equals(transform) and ds.crs == crs,
              f"{key}: wrong affine or CRS")
        height, count = ds.read()
        check(count.min() >= 0, "Negative shot count")
        if refresh:
            check(np.array_equal(originals[0],height) and np.array_equal(originals[1],count),
                  f"{key}: source and GIS file differ")
        samples = []
        for (lon,lat),(gx,gy) in zip(positions,grid):
            y,x = ds.index(*project(lon,lat))
            check((x+left,y+top) == (math.floor(gx),math.floor(gy)), "GIS and label address different pixels")
            samples.append({"lon":lon,"lat":lat,"x":gx-left,"y":gy-top,"col":x+left,
                            "row":y+top,"dn":int(height[y,x]),"count":int(count[y,x])})
        if build:
            preview(folder,key,height,count)
        # The plain numerical copy also allows reading individual pixels without
        # a TIFF decoder in the browser. Compare every value with the GIS product.
        pixel_file = folder / (key+"-pixels.json")
        if build:
            pixels = {"width":SIZE,"height":SIZE,"order":"row-major",
                      "elevationDn":height.ravel().tolist(),"counts":count.ravel().tolist()}
            pixel_file.write_text(json.dumps(pixels,separators=(",",":"))+"\n",encoding="utf-8",newline="\n")
        pixels = json.loads(pixel_file.read_text(encoding="utf-8"))
        check(pixels["width"]==SIZE and pixels["height"]==SIZE and pixels["order"]=="row-major" and
              np.array_equal(pixels["elevationDn"],height.ravel()) and np.array_equal(pixels["counts"],count.ravel()),
              f"{key}: numerical preview does not match its two GIS bands")
    return {"id":key,"name":row["name"],"tile":row["tile"],"labels":labels,"sourceRanges":ranges,
            "paXYZ":pa.tolist(),"meXYZ":me.tolist(),
            "projected":samples[0],"unrotated":samples[1],"referenceErrorMm":residual*1000,
            "chordM":float(np.linalg.norm(me-pa)),"left":left,"top":top,"size":SIZE,
            "minM":float(height.min())/2,"maxM":float(height.max())/2,
            "sampledCells":int(np.count_nonzero(count)),"maxCount":int(count.max()),
            "version":field(docs[0],"PRODUCT_VERSION_ID"),"sha256":sha(image.read_bytes()),
            "pixelsSha256":sha(pixel_file.read_bytes())}


def bundle(folder, records):
    """Keep each public input and output next to the runnable script after extraction."""
    names = {"reflectors.csv", "report.json", KERNEL}
    for record in records:
        names.update(record["labels"])
        names.update(record["id"] + suffix for suffix in (".tif", "-height.png", "-counts.png", "-pixels.json"))
    files = {name: folder/name for name in names}
    files["lunar_frames.py"] = Path(__file__)
    with ZipFile(folder/"lunar-frame-kit.zip","w") as kit:
        for name in sorted(files):
            entry = ZipInfo(name,(2026,11,20,0,0,0))
            entry.compress_type = ZIP_DEFLATED
            kit.writestr(entry,files[name].read_bytes())


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--data",type=Path,default=Path("."))
    ap.add_argument("--cache",type=Path,help="optional cache for online byte ranges and binary PCK")
    ap.add_argument("--check-source",action="store_true")
    ap.add_argument("--build",action="store_true")
    args = ap.parse_args()
    folder = args.data
    if args.cache:
        args.cache.mkdir(parents=True,exist_ok=True)
    rows = list(csv.DictReader((folder/"reflectors.csv").read_text(encoding="utf-8").splitlines()))
    filename = folder / KERNEL
    check(sha(filename.read_bytes()) == KERNEL_HASH, "Unexpected frame kernel")
    spice.furnsh(str(filename))
    inverse, parent = spice.tkfram(31009)
    check(parent == 31008, "Unexpected base frame")
    rotation = inverse.T
    refresh = args.check_source or args.build
    if refresh:
        from tempfile import TemporaryDirectory
        with TemporaryDirectory() as temp:
            bpc = (args.cache or Path(temp)) / BPC
            if not bpc.exists():
                bpc.write_bytes(fetch(BPC_URL))
            check(sha(bpc.read_bytes()) == BPC_HASH, "Unexpected binary orientation kernel")
            spice.furnsh(str(bpc))
            direct = spice.pxform("MOON_PA_DE440","MOON_ME_DE440_ME421",0)
            check(np.allclose(direct,rotation,rtol=0,atol=1e-14),"Kernel routes disagree")
            spice.unload(str(bpc))
    # CSPICE's kernel pool is shared process-wide. Keep its calls sequential.
    records = [site(row,rotation,folder,refresh,args.build,args.cache) for row in rows]
    report = folder/"report.json"
    if args.build:
        obj={"reviewedOn":"2026-11-20","versions":{"SpiceyPy":spice.__version__,"CSPICE":spice.tkvrsn("TOOLKIT"),
             "pyproj":pyproj.__version__,"PROJ":pyproj.proj_version_str,"Rasterio":rasterio.__version__,
             "GDAL":rasterio.__gdal_version__},"rotation":rotation.tolist(),"kernelSha256":KERNEL_HASH,
             "bpcSha256":BPC_HASH,"coordinatesSha256":sha((folder/"reflectors.csv").read_bytes()),
             "sources":{"reflectors":"https://doi.org/10.3847/1538-3881/abd414",
                 "frameKernel":"https://naif.jpl.nasa.gov/pub/naif/generic_kernels/fk/satellites/"+KERNEL,
                 "orientationKernel":BPC_URL,"dataset":"https://doi.org/10.17189/1520642","pds":ARCHIVE},
             "projection":PROJ,"units":{"xyz":"m","chordM":"m","referenceErrorMm":"mm",
                 "lon":"degrees east [0,360)","lat":"planetocentric degrees north",
                 "dn":"height(m) above reference sphere = 0.5 * DN","count":"shots per original pixel",
                 "row":"zero based, north to south, in the original tile","col":"zero based, eastward, in the original tile"},
             "sites":records}
        report.write_text(json.dumps(obj,indent=2)+"\n",encoding="utf-8",newline="\n")
        bundle(folder,records)
    else:
        expected = json.loads(report.read_text(encoding="utf-8"))
        check(expected["coordinatesSha256"]==sha((folder/"reflectors.csv").read_bytes()),"Input table changed")
        check(len(expected["sites"])==len(records),"Reflector count differs")
        for actual,saved in zip(records,expected["sites"]):
            for key in ("id","sha256","pixelsSha256","left","top","minM","maxM","sampledCells","maxCount"):
                check(actual[key]==saved[key],f"Mismatch: {actual['id']} {key}")
            for key in ("projected","unrotated"):
                for field_name,value in actual[key].items():
                    check(abs(value-saved[key][field_name])<1e-7,f"Mismatch: {key} {field_name}")
            for key in ("paXYZ","meXYZ","referenceErrorMm","chordM"):
                check(np.allclose(actual[key],saved[key],rtol=0,atol=1e-7),f"Mismatch: {key}")
            if refresh:
                check(actual["sourceRanges"]==saved["sourceRanges"],"Original strip identity changed")
    for rec in records:
        print(f"{rec['name']:12}  skipped rotation {rec['chordM']:.2f} m  table residual {rec['referenceErrorMm']:.3f} mm")
    spice.kclear()


if __name__ == "__main__":
    main()
