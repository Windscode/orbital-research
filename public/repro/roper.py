#!/usr/bin/env python3
"""Two local, non-migrated RoPeR CH1 sections from Zhurong. No network access.

Python >=3.10, NumPy and bsdtar/libarchive with RAR support (tar.exe on Windows).
Download the authors' archive externally and pass it as the single positional argument.
Data: Jianhui Li & Meng Xu, RoPeR_CH1 Codes v1, 2026-04-29, CC BY 4.0,
https://doi.org/10.6084/m9.figshare.29946872.v1. Credit Tianwen-1 GRAS / NAOC.
Changes: read the records by their PDS4 labels; select quality 0 detection records;
derive normalized real waveform prefixes and paired position, time and scale data.
No MATLAB program from the archive is run. See docs/ROPER_V27.md for differences
between these calculations, the published article and the archived MATLAB code.
"""

import argparse
import hashlib
import json
import re
import subprocess
import xml.etree.ElementTree as ET
from collections import Counter
from datetime import datetime, timedelta, timezone
from pathlib import Path
from shutil import which

import numpy as np

SOURCE = dict(
    title="RoPeR_CH1 Codes",
    authors="Jianhui Li & Meng Xu",
    publisher="Figshare",
    date="2026-04-29",
    doi="10.6084/m9.figshare.29946872.v1",
    licence="https://creativecommons.org/licenses/by/4.0/",
    origin="Tianwen-1 / GRAS / National Astronomical Observatories, CAS",
    url="https://ndownloader.figshare.com/files/61215385",
    size=254189415,
    md5="a677f21993e6e68a60aa1bdf4e369e72",
    sha256="ab0124b12a4230b62cf7a3ccd0b707d0c1738ae832f0483605a0d8080c2ab750",
    changes="Independent processing. Normalized real prefixes and derived telemetry statistics, only.",
)
EPOCH = datetime(2015, 12, 31, 16, tzinfo=timezone.utc)
SECTIONS = (94, 288)
WIDTH, PREFIX, CORR = 6000, 768, 500
RECORD = 48_069
ARTICLE, SCRIPT = (15, 50, 70, 95), (20, 50, 80, 100)
FFT = 8192
PICK = {94: (11, 178), 288: (64, 199)}  # original record number (one-based), aligned sample (zero-based)


def require(ok, reason):
    if not ok:
        raise ValueError(reason)


def sha(data):
    return hashlib.sha256(data).hexdigest()


class Archive:
    """Read only a fixed set of known numeric/label files by streaming to stdout."""
    def __init__(self, path):
        self.tar = which("bsdtar") or which("tar")
        require(self.tar, "bsdtar is required")
        self.path = str(path.resolve())
        require(path.stat().st_size == SOURCE["size"], "Use Figshare v1, file 61215385")
        digest = hashlib.sha256()
        with path.open("rb") as f:
            while block := f.read(2**20):
                digest.update(block)
        require(digest.hexdigest() == SOURCE["sha256"], "Unexpected archive SHA-256")
        self.paths = subprocess.check_output([self.tar, "-tf", self.path]).decode().splitlines()

    def read(self, expr):
        return subprocess.check_output([self.tar, "-xOf", self.path, "Github/" + expr])

    def labels(self, name):
        raw = self.read(name + "/*.2CL")
        for text in re.split(b"(?=<[?]xml version)", raw):
            if text.strip():
                yield ET.fromstring(text.strip()), sha(text)

    def radar(self):
        labels = {}
        for tag, digest in self.labels("LF-RI"):
            check_layout(tag)
            labels[field(tag, "file_name")] = (tag, digest)
        names = [n.split("/")[-1] for n in self.paths if n.startswith("Github/LF-RI/") and n.endswith(".2C")]
        require(len(names) == len(labels) == 109 and set(names) == set(labels), "Incomplete 2C/2CL pairing")
        require(names[0].endswith("_00022_A.2C"), "Need Sol 22 as the correlation reference")
        cmd = [self.tar, "-xOf", self.path, "Github/LF-RI/*.2C"]
        with subprocess.Popen(cmd, stdout=subprocess.PIPE) as tar:
            for name in names:
                label, label_sha = labels[name]
                count = int(field(label, "records"))
                data = tar.stdout.read(count * RECORD)
                b = np.frombuffer(data, dtype="u1").reshape(count, RECORD)
                times = read(b, 5, ">u4").astype("int64") * 1000 + read(b, 9, ">u2")
                for i, key in [(0, "start_date_time"), (-1, "stop_date_time")]:
                    utc = datetime.fromisoformat(field(label, key).replace("Z", "+00:00"))
                    require(utc == EPOCH + timedelta(milliseconds=int(times[i])), name + " time mismatch")
                require(np.all(read(b, 17, ">u2") == 48_000), name + " unexpected valid byte count")
                yield name, b, times, sha(data), label_sha
            require(not tar.stdout.read(1), "Unaccounted-for record")
        require(tar.returncode == 0, "bsdtar failed")


def field(label, name):
    return label.find(".//{*}" + name).text


def check_layout(label):
    require(int(field(label, "record_length")) == RECORD, "Record layout changed")
    require(int(field(label, "repetitions")) == 2 * WIDTH, "Unexpected echo length")
    group = label.find(".//{*}Group_Field_Binary")
    require(int(field(group, "group_location")) == 19, "Wrong echo origin")
    fields = {
        field(elem, "name"): (int(field(elem, "field_location")), field(elem, "data_type"))
        for elem in label.findall(".//{*}Field_Binary")
    }
    check = {
        "Time": (5, "UnsignedBitString"),
        "Work_Mode": (14, "UnsignedBitString"),
        "Detection_Interval_Low": (16, "UnsignedBitString"),
        "Effective_Data_Length": (17, "UnsignedMSB2"),
        "ECHO_DATA": (1, "IEEE754LSBSingle"),
        "Quality_Information": (48069, "UnsignedBitString"),
    }
    for i, axis in enumerate("XYZ"):
        check["Rover_Location_" + axis] = (48037 + i * 4, "IEEE754LSBSingle")
    require(check.items() <= fields.items(), "Incompatible field offsets or byte order")


def read(b, offset, kind, n=1):
    """1-based byte offsets, column stride inherited from the enclosing record."""
    out = b[:, offset - 1:offset - 1 + np.dtype(kind).itemsize * n].view(kind)
    return out if n > 1 else out[:, 0]


def lags(ref, y):
    # Same reference, inclusive first 500 samples and +/-100-lag search as DataSeprartion.m.
    return np.array([np.argmax(abs(np.correlate(ref[:CORR], row[:CORR], "full")[399:600])) - 100
                     for row in y])


def bands(y, mhz, flipped=False):
    # Compare corner choices with one symmetric raised-cosine transfer function.
    g = np.arange(FFT // 2 + 1)
    i, j, k, l = np.rint(np.multiply(mhz, FFT / 400))
    def edge(x):
        return .5 - .5 * np.cos(np.pi * np.clip(x, 0, 1))
    w = edge((g - i) / (j - i)) * edge((l - g) / (l - k))
    if flipped:
        # real(ifft(...)) in BPF.m symmetrizes the one-bin difference from fliplr.
        w = (w + np.roll(w, 1)) / 2
    return np.fft.irfft(np.fft.rfft(y, FFT) * w, FFT)[:, :y.shape[1]]


def residual(a):
    # A separate local experiment, not a claim to reproduce the full-profile winbr.m.
    n = len(a)
    result = np.empty_like(a)
    for r, row in enumerate(a):
        left = min(max(r - 15, 0), n - 30)
        result[r] = row - a[left:left + 30].mean(0)
    return result


def validation(sol, number, full, cropped):
    """Independent NumPy benchmark, spectral truncation bound and V1 filter check."""
    i, t = PICK[sol]
    q = np.flatnonzero(number == i)[0]
    a, b = residual(full), residual(cropped)
    f1, f2, flipped = bands(a, ARTICLE), bands(a, SCRIPT), bands(a, SCRIPT, True)
    p1, p2 = bands(b, ARTICLE), bands(b, SCRIPT)
    def rms(y):
        return np.sqrt(np.mean(y ** 2))
    def rel(x, y):
        return rms(x - y) / rms(y)
    ratios = []
    for low, high in [(85, 165), (165, 325), (325, 565)]:
        key = np.s_[:, low:high]
        ratios.append([round(float(rel(x[key], y[key])), 10) for x, y in
                       [(p1, f1), (p2, f2), (f2, f1), (flipped, f2)]])
    require(max(max(r[0:2]) for r in ratios) < 2e-5, "Prefix error exceeded tolerance")
    return dict(record=i, alignedSample=t, rmsRatio=ratios,
                sampleMicro=[round(float(z[q, t]) * 1e6, 6) for z in (p1, p2, f1, f2)],
                rmsMicro=[round(float(rms(z[:, 85:565])) * 1e6, 6) for z in (p1, p2)])


def save_section(out, name, b, ticks, selected, ref, shifts, data_sha, label_sha):
    sol = int(name.split("_")[-2])
    indices = np.flatnonzero(selected)
    y = read(b[selected], 19, "<f4", WIDTH).astype(float)
    require(np.all(b[selected, 15] == 25) and np.all(np.diff(ticks) > 0), "Not the selected profiles")
    require(len(set(shifts)) == 1 and shifts[0] in {0, 1}, "Mixed lags need individual handling")
    lag = int(shifts[0])
    # Data alignment by integer delay, discard the end sample and zero-fill on the left.
    aligned = np.pad(y[:, :WIDTH - lag], ((0, 0), (lag, 0)))
    norm = np.linalg.norm(y, axis=1)
    unit = y / norm[:, None]
    ratio = norm / np.linalg.norm(aligned, axis=1)
    aligned = aligned * (ratio / norm)[:, None]
    ref_unit = ref / np.linalg.norm(ref)
    prefix = unit[:, :PREFIX].astype("<f4")
    file = f"sol-{sol}-v27.bin"
    (out / file).write_bytes(prefix.tobytes())
    xyz = read(b[selected], 48037, "<f4", 3).astype(float)
    dist = np.r_[0, np.cumsum(np.linalg.norm(np.diff(xyz, axis=0), axis=1))]
    require(np.all(np.diff(dist) > 0), "Non-increasing rover distances")
    times = [iso(ms) for ms in ticks]
    # Multiply a unit vector by its cosine with ref_unit for projection normalization.
    values = np.stack((unit.mean(1), aligned.mean(1), ratio, unit @ ref_unit, aligned @ ref_unit), axis=1)
    records = [dict(record=int(j + 1), frame=int(b[j, 10]), utc=times[j],
                    xyz=xyz[i].round(6).tolist(), distance=round(float(dist[i]), 7),
                    scale=values[i].round(14).tolist()) for i, j in enumerate(indices)]
    derived = np.pad(prefix[:, :PREFIX - lag].astype(float), ((0, 0), (lag, 0)))
    derived = derived * ratio[:, None] - aligned.mean(1)[:, None]
    check = validation(sol, indices + 1, aligned - aligned.mean(1)[:, None], derived)
    meta = dict(sol=sol, name=name, dataSha256=data_sha, labelSha256=label_sha,
                file=file, sha256=sha(prefix.tobytes()), records=records, correction=lag,
                selfTest=(np.flatnonzero(b[:, 13] == 204) + 1).tolist(), check=check)
    print(f"Sol {sol}: {len(indices)} traces, {dist[-1]:.6f} m, lag +{lag}")
    print(json.dumps(check))
    return meta


def iso(ms):
    return (EPOCH + timedelta(milliseconds=int(ms))).isoformat(timespec="milliseconds").replace("+00:00", "Z")


def check_stereo(inp):
    """Auxiliary audit of camera metadata only, not of the radar's Tx/Rx spacing."""
    key = re.compile(r'HX1-Ro_GRAS_NaTeCam([AB])-F-(\d{3})_SCI_N_\d{14}_\d{14}_(\d{5})[.]2C')
    images = {}
    for tag, _ in inp.labels('Camera'):
        uid = field(tag, "logical_identifier")
        m = key.fullmatch(uid)
        require(m, "Unexpected camera ID " + uid)
        side, ordinal, sol = m.groups()
        ext = tag.find(".//{*}Exterior_Orientation_Elements")
        poi = tag.find(".//{*}Vector_Cartesian_3_Pointing")
        require(all(field(t, 'reference_frame') == 'ROVER_COORDINATE_SYSTEM' for t in (ext, poi)),
                "Expected the same frame for camera centre and optical direction")
        cen = np.array([float(field(ext, 'camera_center_position_' + s)) for s in 'xyz'])
        uv = np.array([float(n.text) for n in poi.find('.//{*}Center_Point_Observe_Vector')])
        when = datetime.fromisoformat(field(tag, 'start_date_time').replace("Z", "+00:00"))
        angles = tuple(float(field(tag, 'mast_' + s)) for s in ('pitch', 'yaw'))
        images[uid] = side, (sol, ordinal, *angles), when, cen, uv / np.linalg.norm(uv)
    require(len(images) == 1309, "Expected 1,309 distinct NaTeCam labels")
    pairs, used = [], set()
    for name, (side, selector, t, c, d) in sorted(images.items()):
        if side != 'A':
            continue
        candidates = [b for b, (s, other, u, *_rest) in images.items()
                      if s == 'B' and selector == other and 0 < (u - t).total_seconds() <= 60]
        if len(candidates) != 1:
            continue
        partner = candidates[0]
        require(partner not in used, "Duplicate pair")
        used.add(partner)
        _, _, u, e, v = images[partner]
        dt = (u - t).total_seconds()
        baseline = np.linalg.norm(c - e) * 1000
        angle = np.degrees(np.arccos(np.clip(d @ v, -1, 1)))
        pairs.append((dt, baseline, angle))
        if selector[:2] == ('00288', '002'):
            print("Sol 288 / 002:", name, partner)
            print("A and B in metres:", c, e, "separation", round(baseline, 6), "mm")
    print("NaTeCam matched pairs, labels skipped", len(pairs), len(images) - len(pairs) * 2)
    print("Min/median/max of time (s), centre distance (mm), axis angle (degrees)")
    print(np.quantile(pairs, [0, .5, 1], axis=0))
    require(len(pairs) == 620 and abs(np.median(pairs, axis=0)[1] - 261.703285) < .000001,
            "Unexpected camera metadata distribution")


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("rar", type=Path)
    cli.add_argument("--output", type=Path, default=Path("roper-output"))
    cli.add_argument("--stereo-audit", action="store_true",
                     help="Also compare the NaTeCam A/B camera labels in the same archive")
    args = cli.parse_args()
    inp = Archive(args.rar)
    if args.stereo_audit:
        check_stereo(inp)
    args.output.mkdir(parents=True, exist_ok=True)
    ref = None
    catalog, sections = [], {}
    flags = Counter()
    for name, b, ticks, data_sha, label_sha in inp.radar():
        sol = int(name.split("_")[-2])
        valid = (b[:, 13] == 255) & (b[:, -1] == 0)
        flags.update(zip(b[:, 13].tolist(), b[:, -1].tolist()))
        wave = read(b[valid], 19, "<f4", WIDTH).astype(float)
        if ref is None:
            ref = wave[0]
            data = (ref[:CORR] / np.linalg.norm(ref)).astype("<f4").tobytes()
            (args.output / "reference-v27.bin").write_bytes(data)
            reference = dict(name=name, record=int(np.flatnonzero(valid)[0] + 1), sha256=sha(data),
                             dataSha256=data_sha, labelSha256=label_sha)
        shifts = lags(ref, wave)
        require(np.all(np.abs(wave).argmax(1) + shifts == 86), name + " peak check failed")
        require(np.all(np.isin(shifts, (0, 1))), name + " unexpected phase correction")
        catalog.append([sol, len(b), int((b[:, 13] == 204).sum()), int((b[:, -1] != 0).sum()),
                        int((shifts == 0).sum()), int((shifts == 1).sum())])
        if sol in SECTIONS:
            sections[sol] = save_section(args.output, name, b, ticks, valid, ref, shifts, data_sha, label_sha)
    require(flags == {(255, 0): 5722, (255, 1): 3, (255, 255): 1, (204, 0): 144}, "Flag counts changed")
    print("109 products, 218 UTC endpoints. Frames, self-tests, flagged, lag 0, lag 1:",
          np.sum(catalog, axis=0)[1:])
    require(set(sections) == set(SECTIONS), "Missing section")
    manifest = dict(version=27, source=SOURCE, reference=reference, sections=sections, catalog=catalog,
                    columns=["sol", "records", "selfTests", "qualityNonzero", "shift0", "shift1"],
                    scale=["mean", "alignedMean", "ratio", "projection", "alignedProjection"])
    (args.output / "roper-v27.json").write_bytes((json.dumps(manifest, separators=(",", ":")) + "\n").encode())


if __name__ == "__main__":
    main()
