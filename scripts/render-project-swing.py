"""Render the original FloWave Swing.stl (Edinburgh DataShare, doi:10.7488/ds/3043).

Usage: python scripts/render-project-swing.py Swing.stl public/data/project-swing/rig.webp
Requires NumPy and Pillow. Original geometry by Gabl, Davey, Nixon and Ingram, CC BY 4.0.
"""
import argparse
import hashlib
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter


def render(source, destination):
    raw = source.read_bytes()
    if hashlib.sha256(raw).hexdigest() != "697daa78e4ecff98fc891638db231cbfb7417ebbb0bb87e73c10c4954a92ddcb":
        raise ValueError("Expected the original, millimetre-based FloWave Swing.stl.")
    records = np.frombuffer(raw, offset=84, dtype=[("normal", "<f4", 3), ("point", "<f4", (3, 3)), ("attribute", "<u2")])
    points = records["point"].astype(float) / 1000
    normals = records["normal"]
    camera = np.array([3.8, -5.9, 2.6])
    camera /= np.linalg.norm(camera)
    horizontal = np.cross([0, 0, 1], camera)
    horizontal /= np.linalg.norm(horizontal)
    vertical = np.cross(camera, horizontal)
    size = (1440, 940)
    scale = 310

    def project(coords):
        return np.stack([size[0] * .5 + scale * (coords @ horizontal),
                         size[1] * .51 - scale * ((coords - [0, 0, 1.10]) @ vertical)], axis=-1)

    y, x = np.mgrid[0:size[1], 0:size[0]]
    light = np.exp(-((x / size[0] - .48) ** 2 * 4 + (y / size[1] - .40) ** 2 * 2.4))
    base = np.array([12, 32, 35]) + light[:, :, None] * np.array([24, 34, 30])
    image = Image.fromarray(base.astype("uint8"))
    ground = ImageDraw.Draw(image)
    for v in np.arange(-4.0, 4.01, .5):
        for a, b in [([v, -4, 0], [v, 4, 0]), ([-4, v, 0], [4, v, 0])]:
            ground.line([tuple(p) for p in project(np.array([a, b]))], fill=(49, 74, 71), width=1)
    # A contact shadow projected from the real surfaces provides depth without adding supports.
    shadow = Image.new("L", size)
    sd = ImageDraw.Draw(shadow)
    floor = points.copy()
    floor[:, :, 0] += floor[:, :, 2] * .22
    floor[:, :, 1] -= floor[:, :, 2] * .11
    floor[:, :, 2] = 0
    for tri in project(floor).astype(int):
        sd.polygon([tuple(p) for p in tri], fill=150)
    image.paste((8, 21, 23), mask=shadow.filter(ImageFilter.GaussianBlur(9)))
    canvas = np.array(image)
    depth = np.full((size[1], size[0]), -np.inf)
    xy = project(points)
    z = points @ camera
    light_direction = np.array([.54, -.40, .74])
    diffuse = np.maximum(0, normals @ light_direction)
    rim = np.maximum(0, normals @ np.array([.7, .4, .3]))
    shade = .33 + .70 * diffuse + .23 * rim
    color = (np.array([217, 221, 202]) * shade[:, None]).clip(0, 255).astype("uint8")
    # Resolve occlusion per pixel. Long rail faces overlap the smaller pivot fittings.
    for i in np.flatnonzero(normals @ camera > 0):
        (ax, ay), (bx, by), (cx, cy) = xy[i]
        x0, y0 = np.maximum(np.floor(xy[i].min(0)).astype(int), 0)
        x1, y1 = np.minimum(np.ceil(xy[i].max(0)).astype(int), [size[0]-1, size[1]-1])
        area = (by-cy)*(ax-cx) + (cx-bx)*(ay-cy)
        if abs(area) < 1e-9 or x1 < x0 or y1 < y0:
            continue
        X = np.arange(x0, x1+1)[None, :] + .5 - cx
        Y = np.arange(y0, y1+1)[:, None] + .5 - cy
        u = ((by-cy)*X + (cx-bx)*Y) / area
        v = ((cy-ay)*X + (ax-cx)*Y) / area
        w = 1-u-v
        d = u*z[i, 0] + v*z[i, 1] + w*z[i, 2]
        local = depth[y0:y1+1, x0:x1+1]
        visible = (u >= 0) & (v >= 0) & (w >= 0) & (d > local)
        local[visible] = d[visible]
        canvas[y0:y1+1, x0:x1+1][visible] = color[i]
    Image.fromarray(canvas).resize((1200, 784), Image.Resampling.LANCZOS).save(destination, quality=90, method=6)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("stl", type=Path)
    parser.add_argument("webp", type=Path)
    args = parser.parse_args()
    render(args.stl, args.webp)
