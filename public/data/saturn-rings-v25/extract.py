"""Rebuild samples.json from the two original Cassini RSS tables beside this file.

Run with Python 3: python extract.py
Columns are documented in the accompanying, unmodified PDS3 .LBL files.
The native grid is sampled every 2.5 km. Exact multiples of 10 km in both
bands are kept for the browser comparison; no interpolation or averaging.
"""

import csv
import json
import math
from pathlib import Path

DIRECTORY = Path(__file__).resolve().parent
STEP_KM = 10
COLUMNS = ["radiusKm", "tauX", "tauS", "powerX", "powerS", "thresholdX", "thresholdS"]


def read_band(band):
    path = DIRECTORY / f"RSS_2005_123_{band}43_E_TAU_10KM.TAB"
    selected = {}
    with path.open(encoding="ascii", newline="") as stream:
        for line_number, fields in enumerate(csv.reader(stream), start=1):
            row = tuple(map(float, fields))
            if len(row) != 13 or not all(map(math.isfinite, row)):
                raise ValueError(f"{path.name}:{line_number}: invalid RSS row")
            if row[0] % STEP_KM == 0:
                selected[int(row[0])] = row
    return selected


def main():
    x_band = read_band("X")
    s_band = read_band("S")
    radii = sorted(x_band.keys() & s_band.keys())
    rows = []
    for radius in radii:
        x_row, s_row = x_band[radius], s_band[radius]
        # The same station recorded both frequencies at the same geometry.
        if x_row[1:5] != s_row[1:5] or x_row[9:13] != s_row[9:13]:
            raise ValueError(f"Unmatched observation at {radius} km")
        rows.append([radius, x_row[6], s_row[6], x_row[5], s_row[5], x_row[8], s_row[8]])

    result = {
        "columns": COLUMNS,
        "stepKm": STEP_KM,
        "minKm": radii[0],
        "maxKm": radii[-1],
        "rows": rows,
    }
    output = json.dumps(result, separators=(",", ":"), allow_nan=False) + "\n"
    (DIRECTORY / "samples.json").write_bytes(output.encode("ascii"))
    print(f"{len(rows):,} paired rows from {radii[0]:,} to {radii[-1]:,} km")


if __name__ == "__main__":
    main()

