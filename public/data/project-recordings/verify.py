"""Read ORBITAL's AerospaceSimUE board exports and recording comparison examples.

Download board-recordings.json, channel-fixtures.json and this file to one folder.
Run python verify.py or python verify.py --channel H1.board. Python 3.9+.
All fixture times are seconds. The board samples preserve original decimal text.
"""
import argparse
import json
from fractions import Fraction
from math import ulp
from pathlib import Path


def load(path):
    with path.open(encoding="utf-8") as handle:
        return json.load(handle)


def verify_board(data, selected):
    if data["format"] != "orbital-board-recordings/1":
        raise ValueError("Unrecognised board excerpt.")
    channels = data["channels"]
    indices = {channel["id"]: i for i, channel in enumerate(channels)}
    if selected not in indices:
        raise ValueError("Available channels: " + ", ".join(indices))
    reference = next(item for item in data["archives"] if item["id"] == "located")
    index = indices[selected]
    print("Selected channel:", selected, "  Unit:", channels[index]["unit"])
    assert len(channels) == len(indices) == 36
    assert sum(c["method"] == "cumulative" for c in channels) == 22
    assert len({a["runId"] for a in data["archives"]}) == 3
    assert len(reference["probeTable"]["points"]) == 11
    for archive in data["archives"]:
        values_checked = 0
        assert len(archive["frames"]) == 2
        for frame, other in zip(archive["frames"], reference["frames"]):
            assert frame["timeS"] == other["timeS"]
            assert len(frame["values"]) == len(channels)
            for v, w in zip(frame["values"], other["values"]):
                assert float(v) == float(w)
                values_checked += 1
            if archive["id"] == "legacy":
                assert not frame["increments"] and frame["intervalStartS"] is None
            else:
                assert frame["increments"] == other["increments"]
                assert frame["intervalStartS"] == other["intervalStartS"]
            print(archive["id"], frame["timeS"] + " s", frame["values"][index],
                  "window:", frame["increments"].get(selected, "not recorded"))
        print(f"  {values_checked} sampled values match; time basis: {archive['timeBasis']}; "
              f"coordinate table: {archive['probeTable'] is not None}")
    a, b = reference["frames"]
    # First parse the producer's binary64 numbers, then treat those values as exact fractions.
    exact = lambda s: Fraction.from_float(float(s))
    residuals = {key: exact(increment) - exact(b["values"][indices[key]]) + exact(a["values"][indices[key]])
                 for key, increment in b["increments"].items()}
    assert sum(value != 0 for value in residuals.values()) == 10
    print("Second window: exact endpoint subtraction differs from the original increment for 10 of 22 channels.")
    if selected in residuals:
        difference = exact(b["values"][index]) - exact(a["values"][index])
        original = exact(b["increments"][selected])
        print(f"Second window in joules: recorded {float(original):+.17g}; "
              f"from endpoints {float(difference):+.17g}; residual {float(residuals[selected]):+.17g}")
    if selected in reference["probeTable"]["points"]:
        point = reference["probeTable"]["points"][selected]
        print("Recorded probe:", point["material"], point["positionM"], "m in", reference["probeTable"]["frame"])


def verify_fixtures(data):
    runs = data["runs"]
    a, b, c = (runs[k] for k in ("bench-A", "bench-B", "bench-C"))
    for x, y in zip(a, b):
        assert x["time"] == y["time"] and x["sequence"] != y["sequence"]
        assert x["channels"]["temperature"]["value"] == y["channels"]["temperature"]["value"] + 273.15
        assert x["channels"]["voltage"]["value"] == y["channels"]["voltage"]["value"] / 1000
    ea = [f["channels"]["energy"] for f in a]
    eb = [f["channels"]["energy"] for f in b]
    assert {v["value"] for v in ea + eb} == {100000}
    assert ea[1]["start"] == eb[1]["start"] == 1
    signed = ea[1]["increment"] - eb[1]["increment"]
    assert signed == 8e-12
    print(f"1 to 2 s: sampled total difference 0 J; signed interval difference {signed*1e12:g} pJ")
    print(f"Binary64 spacing at 100000 J: {ulp(100000)*1e12:.9f} pJ")
    assert c[0]["channels"]["voltage"]["quality"] == "invalid"
    assert {f["time"] for f in c} - {f["time"] for f in a} == {1.5}
    assert c[0]["channels"]["temperature"]["value"] + 273.15 - a[0]["channels"]["temperature"]["value"] == 273.15
    assert c[-1]["channels"]["temperature"]["unit"] == "V"
    print("Temperature in bench-C: one 273.15 K discrepancy, one extra timestamp and one dimension mismatch.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--channel", default="source-work", help="Board identifier such as Q2.die1 or H1.board.")
    parser.add_argument("--folder", type=Path, default=Path(__file__).resolve().parent)
    args = parser.parse_args()
    verify_board(load(args.folder / "board-recordings.json"), args.channel)
    verify_fixtures(load(args.folder / "channel-fixtures.json"))
