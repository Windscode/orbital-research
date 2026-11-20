"""Recheck the 100 microsecond AerospaceSimUE ground-board run from its CSV.

Usage: python board_contact_check.py common-endpoints.csv
Python 3 standard library only. Input energy columns are per integration window.
The producer printed binary64 observations. Fraction.from_float sums those
observations exactly before the cumulative contact-energy comparison.
"""
import argparse
import csv
from collections import defaultdict
from fractions import Fraction
from pathlib import Path


def read_endpoints(path):
    with path.open(encoding="utf8", newline="") as source:
        reader = csv.DictReader(source)
        expected = ["kind", "location", "start_us", "end_us", "coarse",
                    "first_fine", "second_fine", "unit"]
        if reader.fieldnames != expected:
            raise ValueError("Expected the published common-endpoints.csv columns.")
        frames = defaultdict(dict)
        for row in reader:
            end = Fraction(row["end_us"])
            if end - Fraction(row["start_us"]) != Fraction(25, 4):
                raise ValueError("Unexpected common window length.")
            key = (row["kind"], row["location"])
            if key in frames[end]:
                raise ValueError(f"Repeated channel at {end} us: {key}.")
            if (key[0], row["unit"]) not in (("temperature", "K"), ("support_heat", "J")):
                raise ValueError(f"Unknown quantity and unit: {key}, {row['unit']}.")
            frames[end][key] = [float(row[column]) for column in ("coarse", "first_fine", "second_fine")]
    expected_times = [i * Fraction(25, 4) for i in range(1, 17)]
    if sorted(frames) != expected_times:
        raise ValueError("The 16 common endpoints from 6.25 to 100 us are required.")
    keys = set(frames[expected_times[0]])
    if (sum(key[0] == "temperature" for key in keys) != 11 or len(keys) != 27
            or any(set(frame) != keys for frame in frames.values())):
        raise ValueError("Every endpoint needs the same 11 temperature and 16 heat channels.")
    return frames


def check(path):
    frames = read_endpoints(path)
    coarse_totals = defaultdict(Fraction)
    fine_totals = defaultdict(Fraction)
    absolute_budget = Fraction.from_float(1e-12)
    relative_budget = Fraction.from_float(.01)
    temperatures = []
    failures = []
    for end, readings in sorted(frames.items()):
        for (kind, name), (coarse, first_fine, second_fine) in readings.items():
            if kind == "temperature":
                temperatures.append((abs(coarse - second_fine), end, name))
                continue
            coarse_totals[name] += Fraction.from_float(coarse)
            fine_totals[name] += Fraction.from_float(first_fine) + Fraction.from_float(second_fine)
            a, b = coarse_totals[name], fine_totals[name]
            signed_difference = a - b
            limit = absolute_budget + relative_budget * max(abs(a), abs(b))
            if abs(signed_difference) > limit:
                failures.append((end, name, signed_difference, limit))
    maximum, time_us, probe = max(temperatures)
    print(f"Temperature checks within 0.005 K: {sum(d <= .005 for d, _, _ in temperatures)}/{len(temperatures)}")
    print(f"Maximum temperature difference: {maximum:.12g} K, {probe} at {float(time_us):g} us")
    print(f"Cumulative heat checks exceeding the original limit: {len(failures)}/{len(frames)*len(coarse_totals)}")
    for end, name, signed_difference, limit in sorted(failures):
        print(f"{float(end):6.2f} us  {name:10s}  coarse - fine {float(signed_difference*10**12):+.5f} pJ, limit {float(limit*10**12):.5f} pJ")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("csv", type=Path)
    check(parser.parse_args().csv)
