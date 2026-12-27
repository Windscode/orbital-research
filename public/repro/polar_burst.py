"""Recompute the GRB 170207A teaching sample from two hash-locked POLAR products.

Offline, no third-party modules: python polar_burst.py --check grb170207a.json
Rebuild: python -m pip install numpy==2.5.5 uproot==5.7.9
         python polar_burst.py --root raw --download --output rebuilt.json
Omit --download to use files previously obtained from the project or archive.
Only derived histograms and diagnostics are for publication. Keep raw files local.

POLAR Collaboration. We acknowledge the Department of Astronomy of the University
of Geneva for providing the data products. Cite M. Kole et al., The POLAR Gamma-Ray
Burst Polarization Catalog, A&A 644, A124 (2020). See docs/POLAR_V26.md.
"""

import argparse
import base64
import hashlib
import io
import json
import math
from datetime import datetime
from pathlib import Path
from urllib.request import urlopen

BASE = "https://www.astro.unige.ch/polar/"
ARCHIVE = "https://web.archive.org/web/"
EPOCH = "2017-02-07T21:45:03.670Z"
T0 = datetime.fromisoformat(EPOCH.replace("Z", "+00:00")).timestamp()
START, STOP, HZ = -100, 145, 4
STEPS = (STOP - START) * HZ
BANDS = [10, 50, 100, 150, 300, 500, 750]
SECTORS = 24  # 15 degree bins, followed by a separate no-angle counter
TARGET = "6a1008de2965e5fbec842797f027d7897b9b89fde2ba239a2150c3a5a2727878"


def product(name, timestamp, size, sha256, cdx):
    source = BASE + "sites/default/Public/photons/" + name
    return dict(name=name, url=source, archive=ARCHIVE + timestamp + "id_/" + source,
                bytes=size, sha256=sha256, cdx=cdx)


PRODUCTS = [
    product("data_GRB_for_170207A.root", "20251106213548", 2238425,
            "b0da4a9f8b3c0c9db71bdbff711f23d7394a8dbbec6fbb01f97d0b824ad4a87d",
            "BUZB22PR53CZC7TPV5TTQHDVRIER3V6Y"),
    product("RMF_ARF_170207A.root", "20251106211505", 147183,
            "8891b9d47676f27c0462ad9380e9a527660083cae16b302f41c1c919583b2ec3",
            "5HX732USSUQXX3OQUWGVETLEGXJ62HCQ"),
]


def require(condition, description):
    if not condition:
        raise ValueError(description)


def read_root(directory, item, download):
    path = directory / item["name"]
    fetched = not path.exists() and download
    if fetched:
        with urlopen(item["archive"], timeout=90) as response:
            blob = response.read(item["bytes"] + 1)
    else:
        require(path.is_file(), f"Supply {path} or add --download")
        blob = path.read_bytes()
    require(len(blob) == item["bytes"] and blob[:4] == b"root"
            and int.from_bytes(blob[12:16], "big") == len(blob), f"Truncated/wrong ROOT: {path}")
    require(hashlib.sha256(blob).hexdigest() == item["sha256"], f"SHA-256 mismatch: {path}")
    # CDX archives identify captures by a Base32 SHA-1 (not the compressed record length).
    digest = base64.b32encode(hashlib.sha1(blob, usedforsecurity=False).digest()).decode("ascii")
    require(digest == item["cdx"], f"CDX capture mismatch: {path}")
    if fetched:
        path.parent.mkdir(parents=True, exist_ok=True)
        with path.open("xb") as target:
            target.write(blob)
    return io.BytesIO(blob)


def bin_events(source):
    import numpy as np
    import uproot

    with uproot.open(source) as root:
        tree = root["polar_out"]
        fields = ["Energy", "tunix", "dead_ratio", "scatter_angle"]
        require(set(tree.keys()) == set(fields) and tree.num_entries == 248499, "Unexpected event tree")
        values = tree.arrays(fields, library="np")
    energy, unix, dead, angle = [values[key].astype(np.float64) for key in fields]
    require(all(np.isfinite(x).all() for x in (energy, unix, dead, angle)), "Nonfinite event")
    require((np.diff(unix) > 0).all() and T0 == 1486503903.67, "Unexpected time ordering or epoch")
    require(((0 <= dead) & (dead < 1)).all(), "Bad dead_ratio")
    require(((angle == np.floor(angle)) & (-1 <= angle) & (angle <= 360)).all(), "Bad angle")
    t = unix - T0
    require(t[0] < START and t[-1] >= STOP, "Incomplete event coverage")
    in_time = (START <= t) & (t < STOP)
    keep = in_time & (energy >= BANDS[0]) & (energy < BANDS[-1])
    channel = np.searchsorted(BANDS, energy[keep], side="right") - 1
    tick = np.floor((t[keep] - START) * HZ).astype(int)
    a = angle[keep].astype(int)
    azimuth = np.where(a < 0, SECTORS, (a % 360) // (360 // SECTORS))
    cube = np.zeros((STEPS, len(BANDS) - 1, SECTORS + 1), dtype=np.int64)
    np.add.at(cube, (tick, channel, azimuth), 1)
    # The same 10–750 keV event sample defines a shared exposure before subgrouping.
    # A fixed time mesh prevents a plotting rebin from changing that exposure.
    events = np.bincount(tick, minlength=STEPS)
    require(events.min() > 0 and np.array_equal(events, cube.sum((1, 2))), "Gap or count loss")
    fraction = np.bincount(tick, weights=dead[keep], minlength=STEPS) / events
    live_ns = np.rint((1.0 - fraction) * (1e9 / HZ)).astype(np.int64)
    audit = dict(rows=len(unix), outsideTime=int((~in_time).sum()),
                 outsideBand=int((in_time & ~keep).sum()), selected=len(tick),
                 noAngle=int((a < 0).sum()), wrapped=int((a == 360).sum()), atZero=int((a == 0).sum()),
                 bandCounts=cube.sum((0, 2)).tolist())
    require(audit["selected"] == 243899 and audit["noAngle"] == int(cube[:, :, -1].sum()),
            "Selection/angle mismatch")
    return dict(counts=cube.ravel().tolist(), liveNs=live_ns.tolist(), audit=audit)


def bin_response(source):
    import numpy as np
    import uproot

    with uproot.open(source) as root:
        # rsp indices are NOT keV. Use the explicit low/high bounds in the file.
        edges = np.arange(151) * 5.0 + 2.5
        for key, expected in [("ER_low", edges[:-1]), ("ER_high", edges[1:]), ("EM_bounds", edges)]:
            require(np.array_equal(root[key].values(), expected), f"Energy grid mismatch: {key}")
        # uproot TH2 axes: x = reconstructed, y = incident. Transpose to incident-major.
        response = root["rsp"].values().astype(np.float64).T
        require(response.shape == (150, 150) and np.isfinite(response).all()
                and response.min() >= 0, "Invalid spectral response")
        center, graph = root["Graph"].values()
        rmf = np.vstack([root[f"RMF_{k:02d}"].values() for k in range(150)]).astype(np.float64)
        require(np.array_equal(center, edges[:-1] + 2.5), "Incident grid mismatch")
        require(np.max(np.abs(response - graph[:, None] * rmf)) < 1e-6, "Response axis/scale mismatch")
    # Some high-energy RMFs sum to slightly more than 1. Use rsp itself for areas.
    area = response.sum(axis=1)
    require(np.array_equal(np.flatnonzero(area == 0), [0, 1]), "Unexpected empty channels")
    merged = response.reshape(150, 30, 5).sum(axis=2)
    packed = np.rint(merged * 1e6).astype(np.int64)
    require(np.max(np.abs(packed.sum(axis=1) * 1e-6 - area)) <= 15e-6, "Rebin precision loss")
    return dict(areaMicro=packed.ravel().tolist())


def rebuild(directory, download):
    events, response = [read_root(directory, it, download) for it in PRODUCTS]
    return dict(schema=1, burst="GRB 170207A", epoch=EPOCH, unix=T0,
                start=START, stop=STOP, step=1 / HZ, bands=BANDS, sectors=SECTORS,
                products=PRODUCTS, source=BASE + "grb-light-curves?page=1",
                readme=BASE + "content/readme-data-products",
                paper="https://doi.org/10.1051/0004-6361/202037915",
                credit="POLAR Collaboration. We acknowledge the Department of Astronomy of the "
                       "University of Geneva for providing the data products.",
                citation="M. Kole et al. (2020), The POLAR Gamma-Ray Burst Polarization Catalog, "
                         "Astronomy & Astrophysics 644, A124.",
                **bin_events(events), **bin_response(response))


def reference(data):
    """An independent stdlib reduction of the default and comparison intervals."""
    require(data["products"] == PRODUCTS and data["unix"] == T0 and data["bands"] == BANDS,
            "Dataset metadata mismatch")
    stride = (len(BANDS) - 1) * (SECTORS + 1)
    matrix, live, area = data["counts"], data["liveNs"], data["areaMicro"]
    require(len(matrix) == STEPS * stride and len(live) == STEPS and len(area) == 150 * 30,
            "Malformed array lengths")
    require(sum(matrix) == 243899 and sum(matrix[SECTORS::SECTORS+1]) == 113226,
            "Bad event or missing-angle total")

    def window(a, b):
        i, j = (a - START) * HZ, (b - START) * HZ
        live_sum = sum(live[i:j])
        centroid = sum((k + 0.5) * live[k] for k in range(i, j)) / (HZ * live_sum) + START
        return sum(matrix[i*stride:j*stride]), live_sum / 1e9, centroid

    n1, t1, x1 = window(-75, -10)
    n2, t2, x2 = window(55, 110)
    print("   window      N_on    exposure_s    background     net       sigma    net/s")
    for a, b in [(0, 25), (0, 10), (15, 25), (30, 50), (0, 50)]:
        n, t, x = window(a, b)
        w = (x - x1) / (x2 - x1)
        alpha, beta = t * (1 - w) / t1, t * w / t2
        bg = alpha * n1 + beta * n2
        sigma = math.sqrt(n + alpha**2 * n1 + beta**2 * n2)
        print(f"[{a:3},{b:3})  {n:8}  {t:11.7f}  {bg:11.3f}  {n-bg:10.3f}  {sigma:8.3f}  {(n-bg)/t:8.3f}")

    # A duration sensitivity check, not a reproduction of the catalog T90.
    # Keep negative residuals. Use a first upcrossing with linear within-bin interpolation.
    for model in ["linear", "before", "after"]:
        cumulative = [0.0]
        for k in range(-START * HZ, (50 - START) * HZ):
            x = START + (k + 0.5) / HZ
            w = {"linear": (x - x1) / (x2 - x1), "before": 0, "after": 1}[model]
            rate = sum(matrix[k*stride:(k+1)*stride]) * 1e9 / live[k]
            bg = (1 - w) * n1 / t1 + w * n2 / t2
            cumulative.append(cumulative[-1] + (rate - bg) / HZ)

        def crossing(fraction):
            level = cumulative[-1] * fraction
            j = next(i for i, value in enumerate(cumulative) if value >= level)
            sub_bin = (level - cumulative[j-1]) / (cumulative[j] - cumulative[j-1])
            return (j - 1 + sub_bin) / HZ

        lo, hi = crossing(0.05), crossing(0.95)
        print(f"[0,50) s {model:6}  5%={lo:.6f}  95%={hi:.6f}  span={hi-lo:.6f} s")

    for i in [0, 1, 19, 39, 99, 149]:
        row = area[i*30:(i+1)*30]
        peak = row.index(max(row))
        label = f"peak [{2.5+peak*25}, {27.5+peak*25}) keV, p={max(row)/sum(row):.8f}" if sum(row) else "p undefined"
        print(f"{5*(i+1):3} keV  A={sum(row)*1e-6:10.6f} cm^2  {label}")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("--check", type=Path, help="Check the binned JSON offline with stdlib only")
    mode.add_argument("--root", type=Path, help="Directory for local input ROOT files")
    parser.add_argument("--download", action="store_true", help="Fetch missing products from the pinned archive")
    parser.add_argument("--output", type=Path, help="Write the derived JSON here")
    args = parser.parse_args()
    if args.check:
        if args.download or args.output:
            parser.error("--download / --output require --root")
        blob = args.check.read_bytes()
    else:
        data = rebuild(args.root, args.download)
        blob = (json.dumps(data, separators=(",", ":"), allow_nan=False) + "\n").encode("ascii")
    sha = hashlib.sha256(blob).hexdigest()
    print(f"grb170207a.json   {len(blob)} bytes   sha256 {sha}")
    require(sha == TARGET, "Unexpected aggregate digest")
    reference(json.loads(blob))
    if args.output:
        args.output.parent.mkdir(parents=True, exist_ok=True)
        args.output.write_bytes(blob)


if __name__ == "__main__":
    main()
