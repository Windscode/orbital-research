"""Extract the two ORBITAL Landsat 7 windows without resampling.

python -m pip install rasterio numpy pillow
python landsat_windows.py --source original-scene --output windows [--fetch]

--fetch retrieves the USGS product from Microsoft's public Planetary Computer
mirror (~163 MiB). The temporary access signature is never written to disk.
Offline mode needs the six original product files in --source.
"""
import argparse
from contextlib import ExitStack
import hashlib
import json
from pathlib import Path
import shutil
from urllib.parse import urlencode
from urllib.request import urlopen

import numpy as np
from PIL import Image
import rasterio
from rasterio.enums import Resampling
from rasterio.windows import Window
from rasterio.warp import transform

PRODUCT = "LE07_L2SP_122044_20061220_20200913_02_T1"
ITEM = "https://planetarycomputer.microsoft.com/api/stac/v1/collections/landsat-c2-l2/items/LE07_L2SP_122044_20061220_02_T1"
BANDS = [
    ("red", "SR_B3.TIF", "9200b9edc5eca14bc6f524118c6cf6397936ad7ce5ef3b1bb5093927d95809d5"),
    ("green", "SR_B2.TIF", "4c5cdcc3a5addc644f602b0a6ba32c0442c3bcea54e20ad4bd16c9c2b2ddd434"),
    ("blue", "SR_B1.TIF", "69ce43c242e4106889d04dad61624861e4722d92fe37651d5bccf343423db8c7"),
    ("qa_pixel", "QA_PIXEL.TIF", "ed7faaea905bd40369b3437795df1fae8ff3fa9143816cd32f4be7f0233a4842"),
    ("qa_radsat", "QA_RADSAT.TIF", "6d86e98ea0ef6bb65981be76cbf3784e196ee3e776e2f236e65855026f4c89ee"),
]
MTL = ("mtl.json", "MTL.json", "055b38320e26e27598778fd67834ffde342972e2c1c1c1a308e77486acdf30d2")
WINDOWS = {"east": Window(6250, 4600, 384, 384), "center": Window(3400, 4600, 384, 384)}


def digest(path):
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def collect(source_dir, fetch):
    item = None
    inputs = []
    for key, suffix, expected in [*BANDS, MTL]:
        path = source_dir / f"{PRODUCT}_{suffix}"
        if fetch and not path.exists():
            if item is None:
                with urlopen(ITEM, timeout=60) as response:
                    item = json.load(response)
            url = item["assets"][key]["href"]
            with urlopen("https://planetarycomputer.microsoft.com/api/sas/v1/sign?" + urlencode({"href": url}), timeout=60) as response:
                signed = json.load(response)["href"]
            temporary = path.with_suffix(path.suffix + ".part")
            with urlopen(signed, timeout=120) as stream, temporary.open("wb") as out:
                shutil.copyfileobj(stream, out)
            if digest(temporary) != expected:
                raise ValueError(f"Source checksum mismatch: {path.name}")
            temporary.replace(path)
        if digest(path) != expected:
            raise ValueError(f"Source checksum mismatch: {path.name}")
        inputs.append({"key": key, "file": path.name, "bytes": path.stat().st_size, "sha256": expected})
    return inputs


def render_rgb(bands, fill):
    # Common display transfer for both windows and the location map.
    sr = bands.astype("float32") * 0.0000275 - 0.2
    rgb = np.rint(255 * np.clip(sr / 0.27, 0, 1) ** (1 / 1.55)).astype("uint8")
    rgb[:, fill] = 0
    return Image.fromarray(rgb.transpose(1, 2, 0))


def sample_window(sources, window, key, out):
    pixels = np.stack([s.read(1, window=window) for s in sources])
    height, width = pixels.shape[1:]
    grid = sources[0].window_transform(window)
    path = out / f"{key}.tif"
    with rasterio.open(path, "w", driver="GTiff", width=width, height=height, count=5, dtype="uint16",
                       crs=sources[0].crs, transform=grid, compress="deflate", predictor=2,
                       interleave="pixel", photometric="MINISBLACK") as ds:
        ds.write(pixels)
        for i, (_, name, _) in enumerate(BANDS, 1):
            ds.set_band_description(i, name.removesuffix(".TIF"))
        ds.update_tags(source_product=PRODUCT, source_col=int(window.col_off), source_row=int(window.row_off))
    # Verify every decoded output value against the source window.
    with rasterio.open(path) as check:
        assert np.array_equal(check.read(), pixels) and check.transform == grid
    fill = (pixels[3] & 1) != 0
    render_rgb(pixels[:3], fill).save(out / f"{key}.webp", quality=94, method=6)
    x, y = grid * (width / 2, height / 2)
    lon, lat = transform(sources[0].crs, "EPSG:4326", [x], [y])
    return {"id": key, "col": int(window.col_off), "row": int(window.row_off),
            "width": width, "height": height, "lon": lon[0], "lat": lat[0],
            "pixels": int(fill.size), "fill": int(fill.sum()),
            "water": int(np.count_nonzero(~fill & ((pixels[3] & 128) != 0))),
            "cloud": int(np.count_nonzero(~fill & ((pixels[3] & 8) != 0))),
            "dropped": int(np.count_nonzero(pixels[4] & 512)),
            "file": path.name, "bytes": path.stat().st_size, "sha256": digest(path)}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source", type=Path, required=True)
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--fetch", action="store_true")
    args = parser.parse_args()
    args.source.mkdir(parents=True, exist_ok=True)
    args.output.mkdir(parents=True, exist_ok=True)
    inputs = collect(args.source, args.fetch)
    mtl_file = args.source / inputs[-1]["file"]
    mtl = json.loads(mtl_file.read_bytes())["LANDSAT_METADATA_FILE"]
    assert mtl["PRODUCT_CONTENTS"]["LANDSAT_PRODUCT_ID"] == PRODUCT
    assert all(float(mtl["LEVEL2_SURFACE_REFLECTANCE_PARAMETERS"][f"REFLECTANCE_MULT_BAND_{i}"]) == 0.0000275
               and float(mtl["LEVEL2_SURFACE_REFLECTANCE_PARAMETERS"][f"REFLECTANCE_ADD_BAND_{i}"]) == -0.2 for i in (1, 2, 3))
    with ExitStack() as stack:
        sources = [stack.enter_context(rasterio.open(args.source / r["file"])) for r in inputs[:-1]]
        ref = sources[0]
        assert all((r.shape, r.crs, r.transform, r.dtypes[0]) == (ref.shape, ref.crs, ref.transform, "uint16") for r in sources)
        windows = [sample_window(sources, w, k, args.output) for k, w in WINDOWS.items()]
        thumb = np.stack([s.read(1, out_shape=(702, 775), resampling=Resampling.nearest) for s in sources[:4]])
        render_rgb(thumb[:3], (thumb[3] & 1) != 0).save(args.output / "scene.webp", quality=91, method=6)
        record = {"product": PRODUCT, "item": ITEM, "scene": mtl["LEVEL1_PROCESSING_RECORD"]["LANDSAT_SCENE_ID"],
                  "date": mtl["IMAGE_ATTRIBUTES"]["DATE_ACQUIRED"], "time": mtl["IMAGE_ATTRIBUTES"]["SCENE_CENTER_TIME"],
                  "sceneCloudCover": float(mtl["IMAGE_ATTRIBUTES"]["CLOUD_COVER"]), "crs": str(ref.crs),
                  "width": ref.width, "height": ref.height, "transform": list(ref.transform)[:6], "bands": [suffix[:-4] for _, suffix, _ in BANDS],
                  "sourceFiles": inputs, "windows": windows}
    shutil.copyfile(mtl_file, args.output / "MTL.json")
    (args.output / "provenance.json").write_bytes((json.dumps(record, indent=2) + "\n").encode())
    for w in windows:
        print(w["id"], w["fill"], "/", w["pixels"], f'= {100 * w["fill"] / w["pixels"]:.4f}%', w["sha256"])


if __name__ == "__main__":
    main()
