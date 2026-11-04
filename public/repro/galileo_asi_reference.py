"""Read frozen Galileo ASI ASCII tables directly. Python 3, standard library only.

Example: python galileo_asi_reference.py d05t1.tab --channel temperature --start 15 --end 16
Rows are 1-based and inclusive. No clock alignment, calibration, smoothing or interpolation.
The trapezoidal mean assumes a piecewise-linear signal between actual sample times.
"""
import argparse
import hashlib
import json
import math
from pathlib import Path


def analyze(path, channel, start=1, end=None, si=True):
    raw = Path(path).read_bytes()
    parsed = [list(map(float, line.split())) for line in raw.decode("ascii").splitlines() if line.strip()]
    columns = 3 if channel == "pressure" else 2
    if not parsed or any(len(r) != columns or not all(map(math.isfinite, r)) for r in parsed):
        raise ValueError("Invalid ASCII table or non-finite field")
    if any(b[0] <= a[0] for a, b in zip(parsed, parsed[1:])):
        raise ValueError("Archive time must increase strictly")
    if any(r[1] <= 0 for r in parsed):
        raise ValueError("Pressure or absolute temperature must be positive")
    end = len(parsed) if end is None else end
    if not (1 <= start < end <= len(parsed)):
        raise ValueError("Select at least two rows within the archive")
    rows = []
    for i in range(start-1, end):
        r = parsed[i]
        value = r[1] * (100 if si else 1) if channel == "pressure" else r[1] - (0 if si else 273.15)
        row = dict(row=i+1, time=r[0], value=value)
        if channel == "pressure":
            row["sensorC"] = r[2]
        rows.append(row)
    intervals = [b["time"]-a["time"] for a, b in zip(rows, rows[1:])]
    duration = rows[-1]["time"]-rows[0]["time"]
    delta = rows[-1]["value"]-rows[0]["value"]
    integral = math.fsum((b["time"]-a["time"])*(a["value"]+b["value"])/2 for a, b in zip(rows, rows[1:]))
    values = [r["value"] for r in rows]
    summary = dict(count=len(rows), first=rows[0], last=rows[-1], duration=duration, delta=delta,
                   endpointRate=delta/duration, timeMean=integral/duration,
                   sampleMean=math.fsum(values)/len(values), min=min(values), max=max(values),
                   minInterval=min(intervals), maxInterval=max(intervals))
    return dict(file=Path(path).name, sha256=hashlib.sha256(raw).hexdigest(), channel=channel,
                unit=("Pa" if si else "mbar") if channel == "pressure" else ("K" if si else "C"),
                selectedArchiveRows=[start, end], summary=summary, rows=rows)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("table")
    parser.add_argument("--channel", choices=["pressure", "temperature"], required=True)
    parser.add_argument("--start", type=int, default=1)
    parser.add_argument("--end", type=int)
    parser.add_argument("--alternate-unit", action="store_true", help="mbar for pressure, C for temperature")
    args = parser.parse_args()
    try:
        result = analyze(args.table, args.channel, args.start, args.end, not args.alternate_unit)
    except (ValueError, OSError) as error:
        parser.exit(2, str(error)+"\n")
    print(json.dumps(result, ensure_ascii=True, indent=2, allow_nan=False))
