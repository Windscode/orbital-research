"""Independently read the three archived EarthScope products with pymseed.

Place this file beside s0173a.mseed, elyse.station.xml and s0173a.quakeml.xml.
Install pymseed==1.1.0, then run python verify_seis.py (no network needed).
"""
from collections import defaultdict
from datetime import datetime, timezone
from hashlib import sha256
from pathlib import Path
import json
import struct
import sys
import xml.etree.ElementTree as ET

import pymseed

ROOT = Path(__file__).resolve().parent


def digest(values, encoding):
    return sha256(struct.pack("<" + str(len(values)) + encoding, *values)).hexdigest()


def iso(nanoseconds):
    return datetime.fromtimestamp(nanoseconds / 1e9, timezone.utc).isoformat(timespec="milliseconds")


def read_report():
    files = ["s0173a.mseed", "elyse.station.xml", "s0173a.quakeml.xml"]
    traces = defaultdict(lambda: {"counts": [], "times": [], "records": 0})
    with pymseed.MS3RecordReader(str(ROOT / files[0]), unpack_data=True) as reader:
        for record in reader:
            net, sta, location, channel = pymseed.sourceid2nslc(record.sourceid)
            assert (net, sta, location) == ("XB", "ELYSE", "02")
            assert record.samprate == 20 and record.encoding == 11 and record.reclen == 512
            trace = traces[channel]
            trace["counts"].extend(record.datasamples)
            trace["times"].extend(pymseed.sample_time(record.starttime, i, record.samprate)
                                  for i in range(record.samplecnt))
            trace["records"] += 1
    inventory = ET.parse(ROOT / files[1])
    summary = {}
    for ch in inventory.findall(".//{*}Channel"):
        axis = ch.get("code")
        values, times = traces[axis]["counts"], traces[axis]["times"]
        sensitivity = ch.find("./{*}Response/{*}InstrumentSensitivity")
        assert all(25_000_000 < b - a < 75_000_000 for a, b in zip(times, times[1:]))
        assert all(t % 1_000_000 == 0 for t in times)
        summary[axis] = dict(records=traces[axis]["records"], samples=len(values),
                             first=iso(times[0]), last=iso(times[-1]), min=min(values), max=max(values),
                             counts_i32le_sha256=digest(values, "i"),
                             utc_milliseconds_i64le_sha256=digest([t // 1_000_000 for t in times], "q"),
                             azimuth_deg=float(ch.findtext("./{*}Azimuth")),
                             dip_deg=float(ch.findtext("./{*}Dip")), rate_hz=float(ch.findtext("./{*}SampleRate")),
                             sensitivity=float(sensitivity.findtext("./{*}Value")),
                             frequency_hz=float(sensitivity.findtext("./{*}Frequency")),
                             input_unit=sensitivity.findtext("./{*}InputUnits/{*}Name"),
                             output_unit=sensitivity.findtext("./{*}OutputUnits/{*}Name"))
    event = ET.parse(ROOT / files[2]).find(".//{*}event")
    origin = next(o for o in event.findall("./{*}origin") if o.get("publicID") == event.findtext("./{*}preferredOriginID"))
    picks = []
    for arrival in origin.findall("./{*}arrival"):
        phase = arrival.findtext("./{*}phase")
        if phase not in {"P", "S"}:
            continue
        pick = next(p for p in event.findall("./{*}pick") if p.get("publicID") == arrival.findtext("./{*}pickID"))
        picks.append(dict(phase=phase, utc=pick.findtext("./{*}time/{*}value"),
                          lower_seconds=float(pick.findtext("./{*}time/{*}lowerUncertainty")),
                          upper_seconds=float(pick.findtext("./{*}time/{*}upperUncertainty")),
                          channel=pick.find("./{*}waveformID").get("channelCode")))
    return dict(reader="EarthScope pymseed "+pymseed.__version__+" / libmseed "+pymseed.libmseed_version,
                source_sha256={f: sha256((ROOT / f).read_bytes()).hexdigest() for f in files}, channels=summary,
                event_id=event.get("publicID"), preferred_origin=origin.get("publicID"), picks=sorted(picks,key=lambda p:p["phase"]))


if __name__ == "__main__":
    report = read_report()
    print(json.dumps(report, indent=2))
    reference = ROOT / "reference.json"
    if reference.is_file():
        expected = json.loads(reference.read_text(encoding="utf8"))
        keys = ["source_sha256", "channels", "event_id", "preferred_origin", "picks"]
        if any(report[k] != expected[k] for k in keys):
            raise SystemExit("Decoded data differ from reference.json")
        print("Verified all samples, timestamps, channel metadata and phase picks.", file=sys.stderr)
