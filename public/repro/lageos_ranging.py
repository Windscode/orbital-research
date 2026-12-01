"""Re-read the December 1, 2026 LAGEOS-1 observations, using Python 3 stdlib.

Download this file with the four CRD snapshots to the same directory. Run
python lageos_ranging.py. Use --check-upstream to compare the saved text with
the Data field on the four corresponding EUROLAS Data Center pages.
"""
import argparse
import hashlib
import html
import re
from decimal import Decimal as D
from pathlib import Path
from urllib.request import urlopen

ARCHIVES = (
    ("greenbelt", "npt2/1186330", "b04ae1354208083381279c07deb557069c4a5fc655f12098d1b45d56a1c934b8"),
    ("tsukuba", "npt2/1186399", "e0a2bcceffb3055a1be621b4f7a8aac054de41d6e925b34a729d8e857d90764b"),
    ("simosato", "npt2/1186419", "a522f9bd12bc17d49fd951ed6c33780bec1dff2d4db575bebe6da985101d2154"),
    ("simosato-full", "frd2/1169452", "34caf303609c8c2e672231192e7670706d9ed0fd4c7d3d9c857c3974458d94b9"),
)
C = D(299792458)


def edc_text(source):
    with urlopen(f"https://edc.dgfi.tum.de/en/data/{source}/", timeout=30) as response:
        page = response.read().decode("utf-8")
    match = re.search(r"""<p class=['"]code['"]>(.*?)</p>""", page, flags=re.S)
    if match is None:
        raise ValueError(f"EDC Data block missing in {source}")
    lines = re.sub(r"<br\s*/?>", "\n", match.group(1), flags=re.I)
    return (html.unescape(lines).replace("\xa0", " ").strip("\r\n") + "\n").encode("ascii")


def read(directory, check_upstream):
    sessions = {}
    for station, source, fingerprint in ARCHIVES:
        path = directory / f"{station}-20261201.crd"
        data = path.read_bytes()
        if hashlib.sha256(data).hexdigest() != fingerprint:
            raise ValueError(f"Snapshot SHA-256 mismatch: {path.name}")
        if check_upstream and edc_text(source) != data:
            raise ValueError(f"EDC Data block differs from snapshot: {source}")
        rows = [line.split() for line in data.decode("ascii").splitlines() if line.strip()]
        h4 = next(row for row in rows if row[0].upper() == "H4")
        if h4[20] != "2":
            raise ValueError(f"Expected two-way range: {path.name}")
        sessions[station] = [r for r in rows if r[0] in ("10", "11")]
        if not all(r[4] == "2" for r in sessions[station]):
            raise ValueError(f"Expected station transmit epochs: {path.name}")
    return sessions


def report(sessions):
    print("station,index,transmit_seconds_utc,two_way_seconds,slant_range_km,returns,bin_rms_ps,equivalent_scatter_mm")
    for name, rows in sessions.items():
        for i, row in enumerate(rows, 1):
            if row[0] != "11":
                continue
            km = D(row[2]) * C / 2000
            mm = D(row[7]) * C / D("2e9")
            print(f"{name},{i},{row[1]},{row[2]},{km:.9f},{row[6]},{row[7]},{mm:.6f}")

    full = sessions["simosato-full"]
    normal = sessions["simosato"]
    counted = 0
    print("\nSimosato: UTC-aligned windows, and single-shot minus normal-point TOF at the identical epoch")
    for row in normal:
        epoch, width = D(row[1]), D(row[5])
        start = (epoch // width) * width
        bin_rows = [r for r in full if start <= D(r[1]) < start + width]
        if len(bin_rows) != int(row[6]):
            raise ValueError(f"Full-rate count differs from the normal-point header at {epoch}")
        shot, = [r for r in bin_rows if D(r[1]) == epoch]
        delta = (D(shot[2]) - D(row[2])) * D("1e12")
        print(f"{start:.0f}..{start + width:.0f} UTC s: {len(bin_rows):2d} returns, {delta:+.0f} ps")
        counted += len(bin_rows)
    if counted != len(full):
        raise ValueError("Some full-rate records fall outside the five bins")
    print("\nNearest Tsukuba record for each Simosato epoch (Simosato minus Tsukuba)")
    for row in normal:
        other = min(sessions["tsukuba"], key=lambda r: abs(D(row[1])-D(r[1])))
        lag = D(row[1]) - D(other[1])
        distance = (D(row[2])-D(other[2])) * C / 2000
        print(f"{row[1]} vs {other[1]} UTC s: {lag:+.6f} s, {distance:+.6f} km")


if __name__ == "__main__":
    here = Path(__file__).resolve().parent
    default_dir = here if (here / "greenbelt-20261201.crd").exists() else here.parent / "data" / "lageos-slr"
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--dir", type=Path, default=default_dir, help="directory containing the four CRD files")
    parser.add_argument("--check-upstream", action="store_true", help="verify text against EDC using the network")
    args = parser.parse_args()
    report(read(args.dir, args.check_upstream))
