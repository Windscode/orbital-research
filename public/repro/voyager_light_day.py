"""Compare two frozen JPL Horizons responses. Python 3, standard library only.
Download vectors.json and observer.json to a directory, then run
python voyager_light_day.py path/to/directory
"""
import argparse
import csv
import json
from datetime import datetime
from math import isclose, sqrt
from pathlib import Path


def rows(path):
    result = json.loads(path.read_bytes())["result"]
    body = result.split("$$SOE", 1)[1].split("$$EOE", 1)[0]
    return list(csv.reader(body.strip().splitlines()))


def compare(directory):
    vectors = rows(directory / "vectors.json")
    observer = rows(directory / "observer.json")
    if len(vectors) != len(observer):
        raise ValueError("Different numbers of epochs")
    print("utc,range_km,simultaneous_seconds,downlink_seconds,difference_seconds")
    for v, o in zip(vectors, observer):
        epoch = datetime.strptime(v[1].strip(), "A.D. %Y-%b-%d %H:%M:%S.%f")
        received = datetime.strptime(o[0].strip(), "%Y-%b-%d %H:%M")
        if epoch != received:
            raise ValueError(f"Epoch mismatch at {epoch}")
        distance = sqrt(sum(float(x) ** 2 for x in v[2:5]))
        if not isclose(distance, float(v[9]), abs_tol=0.0001, rel_tol=0):
            raise ValueError(f"Range column mismatch at {epoch}")
        geometric = distance / 299792.458
        downlink = float(o[5]) * 60
        print(f"{epoch:%Y-%m-%d %H:%M},{distance:.3f},{geometric:.8f},"
              f"{downlink:.8f},{geometric-downlink:.8f}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("directory", type=Path)
    compare(parser.parse_args().directory)
