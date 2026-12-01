"""Recalculate the SB_S355J2N_10_15 branch crossings and optical residuals.

Place histories.json and optical.json beside this script. Use --upstream to
validate the source archive and both original ETH columns. Python 3.8+.
ETH dataset, Studer & Taras: https://doi.org/10.3929/ethz-b-000636803
Terms: https://rightsstatements.org/page/InC-NC/1.0/
"""
import argparse
import csv
import hashlib
import io
import json
import math
from pathlib import Path
import urllib.request
import zipfile


def compare_archive(histories):
    with urllib.request.urlopen(histories["dataFile"], timeout=60) as response:
        content = response.read()
    assert hashlib.sha256(content).hexdigest() == histories["archiveSha256"]
    with zipfile.ZipFile(io.BytesIO(content)) as archive:
        for source in ("experiment", "abaqus"):
            note = histories["sources"][source]
            raw = archive.read(note["member"])
            assert hashlib.sha256(raw).hexdigest() == note["sha256"]
            table = list(csv.reader(raw.decode("utf-8-sig").splitlines(), delimiter=";"))
            assert table[0][0] == "S355J2N" and table[1][0] == "SB_10_15"
            values = [[i, float(row[0]), float(row[1])]
                      for i, row in enumerate(table[3:], start=4)
                      if row[0].strip() and row[1].strip()]
            assert values == histories["curves"][source], source
            print(f"{source}: {len(values)} exact source rows verified")


def first_crossing(points, force, rising):
    peak = max(p[2] for p in points)
    top = [i for i, p in enumerate(points) if p[2] == peak]
    branch = points[:top[0]+1] if rising else points[top[-1]:]
    if branch[0][2] == force:
        return branch[0][1]
    for (_, x0, y0), (_, x1, y1) in zip(branch, branch[1:]):
        if (rising and y0 < force <= y1) or (not rising and y0 > force >= y1):
            return x0 + (x1-x0)*(force-y0)/(y1-y0)
    return None


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--upstream", action="store_true")
    args = parser.parse_args()
    base = Path(__file__).resolve().parent
    histories = json.loads((base/"histories.json").read_text(encoding="utf8"))
    optics = json.loads((base/"optical.json").read_text(encoding="utf8"))
    if args.upstream:
        compare_archive(histories)
    for name, points in histories["curves"].items():
        up = first_crossing(points, 120, True)
        down = first_crossing(points, 120, False)
        print(f"{name:12}: {len(points)} records; at 120 kN {up:.6f} / {down:.6f} mm")
        if name in histories["runs"]:
            summary = histories["runs"][name]
            assert math.isclose(up, summary["pre_peak_travel_mm"], abs_tol=1e-8)
            assert math.isclose(down, summary["post_peak_travel_mm"], abs_tol=1e-8)
            assert max(p[2] for p in points) == summary["peak_kN"]
            for branch in ("pre_peak", "post_peak"):
                comparison = summary["optical_comparison"][branch]
                for index, side in enumerate(("minus", "plus")):
                    residuals = [(row["faces"][name][index]-row["observed"])*100
                                 for row in optics[branch] if row["observed"] is not None
                                 and row["faces"][name][index] is not None]
                    rms = math.sqrt(sum(x*x for x in residuals)/len(residuals))
                    key = f"ccx_{side}_z_strain_rms_error_percentage_points"
                    assert len(residuals) == comparison["gauges_compared"]
                    assert math.isclose(rms, comparison[key], abs_tol=1e-8)
                    print(f"  {branch} / {side} z: {len(residuals)} spans, RMS {rms:.6f} pp")


if __name__ == "__main__":
    main()
