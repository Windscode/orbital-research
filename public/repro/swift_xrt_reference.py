"""Inspect the two Swift XRT FITS files for GRB 050315.

Install astropy and run: python swift_xrt_reference.py DIRECTORY
DIRECTORY must contain the two .gz files named below. Use --export OUTPUT
to write the complete numeric projection used by the website and a RATEBIN CSV.
The program reads archived products. It does not run instrument calibration.
"""

import argparse
import csv
import gzip
import hashlib
import json
import math
import warnings
from pathlib import Path

from astropy.coordinates import SkyCoord
from astropy.io import fits
from astropy.wcs import FITSFixedWarning, WCS


EVENT_FILE = "sw00111063000xpcw4po_cl.evt.gz"
CURVE_FILE = "sw00111063000xpcsr.lc.gz"
HASHES = {
    EVENT_FILE: (
        "3e960225241471610c395dc3e81e91c649809df48f4165788152f2e4adf7f146",
        "4496071efaa85f1e8dd799b3d6b5d475c3d27921d81daf9abe3ccafca7513d6c",
    ),
    CURVE_FILE: (
        "539b17099f873326eee074c8c3dbe232e97865dd34e1999ca402d26816d5f995",
        "b1183dcd8e7a83b0ac129f266fb13319567e72bc5a3df95e3b94f76a05ca6ce4",
    ),
}
EVENT_COLUMNS = ["TIME", "X", "Y", "PI", "GRADE"]
CURVE_COLUMNS = [
    "TIME", "XAX_E", "TIMEDEL", "FRACEXP", "RATERAW", "RATEBKG",
    "RATENET", "ERRORNET", "RATECOR", "ERRORCOR",
]


def check_file(path):
    packed = path.read_bytes()
    unpacked = gzip.decompress(packed)
    hashes = tuple(hashlib.sha256(data).hexdigest() for data in (packed, unpacked))
    if hashes != HASHES[path.name]:
        raise ValueError(f"Archive bytes differ from the published snapshot: {path.name}")
    with fits.open(path, checksum=True) as hdus:
        for hdu in hdus:
            if hdu.verify_checksum() != 1 or hdu.verify_datasum() != 1:
                raise ValueError(f"FITS checksum mismatch: {path.name}/{hdu.name}")
    return {"gzipBytes": len(packed), "fitsBytes": len(unpacked),
            "gzipSHA256": hashes[0], "fitsSHA256": hashes[1]}


def inspect(directory):
    files = {name: check_file(directory / name) for name in HASHES}
    with fits.open(directory / EVENT_FILE) as events, fits.open(directory / CURVE_FILE) as curve:
        ev = events["EVENTS"]
        cr = curve["RATEBIN"]
        if (ev.header["OBS_ID"], cr.header["OBS_ID"]) != ("00111063000", "00111063000"):
            raise ValueError("Wrong ObsID")
        event_rows = [[float(r["TIME"]), *(int(r[k]) for k in EVENT_COLUMNS[1:])] for r in ev.data]
        gti = [[float(r["START"]), float(r["STOP"])] for r in events["GTI"].data]
        curve_rows = [[float(r[k]) for k in CURVE_COLUMNS] for r in cr.data]
        starts = [a for a, _ in gti]
        stops = [b for _, b in gti]
        ontime = math.fsum(b - a for a, b in gti)
        if not math.isclose(ontime, ev.header["ONTIME"], abs_tol=1e-6):
            raise ValueError("GTI duration differs from header ONTIME")
        if not math.isclose(ontime * ev.header["DEADC"], ev.header["EXPOSURE"], abs_tol=1e-6):
            raise ValueError("Live exposure disagrees with the dead-time correction")
        t0 = ev.header["TSTART"]
        # J2000 from NASA's GRB 050315 XRT entry. FITS pixel coordinates start at 1.
        target = SkyCoord("20h25m54.14s", "-42d36m01.5s", frame="fk5", equinox="J2000")
        pointing = SkyCoord(ev.header["RA_PNT"], ev.header["DEC_PNT"], unit="deg", frame="fk5", equinox="J2000")
        with warnings.catch_warnings():
            # The 2014 header retains older FITS card spellings for the reference dates.
            warnings.simplefilter("ignore", FITSFixedWarning)
            wcs = WCS(ev.header, keysel=["pixel"], colsel=[2, 3], relax=True)
        source_xy = wcs.all_world2pix([[target.ra.deg, target.dec.deg]], 1)[0].tolist()
        selected = {"format": "swift-xrt-050315-v1",
                    "eventHeader": {k: ev.header[k] for k in (
                        "OBS_ID", "OBJECT", "TSTART", "TSTOP", "TIMEZERO", "TIMESYS",
                        "TIMEDEL", "DEADC", "ONTIME", "EXPOSURE", "TRIGTIME",
                        "MJDREFI", "MJDREFF", "TIMEREF", "CLOCKAPP", "PROCVER", "XRTVSUB")},
                    "sourceSky": source_xy,
                    "curveTimeZero": cr.header["TIMEZERO"], "eventColumns": EVENT_COLUMNS,
                    "curveColumns": CURVE_COLUMNS, "gti": gti,
                    "events": event_rows, "curve": curve_rows}
        report = {"files": files, "events": len(event_rows), "goodIntervals": len(gti),
                  "elapsedSeconds": ev.header["TSTOP"] - t0, "gtiSeconds": ontime,
                  "liveSeconds": ev.header["EXPOSURE"],
                  "longestGapSeconds": max(a - b for a, b in zip(starts[1:], stops)),
                  "missingSkyCoordinates": sum(x < 1 or y < 1 for _, x, y, _, _ in event_rows),
                  "firstHalfHourEvents": sum(t0 <= r[0] < t0 + 1800 for r in event_rows),
                  "secondHalfHourEvents": sum(t0 + 1800 <= r[0] < t0 + 3600 for r in event_rows),
                  "sourceSky": source_xy, "pointingSeparationArcsec": target.separation(pointing).arcsec,
                  "rateBins": len(curve_rows),
                  "firstRateBin": dict(zip(CURVE_COLUMNS, curve_rows[0])),
                  "lastRateBin": dict(zip(CURVE_COLUMNS, curve_rows[-1]))}
        return selected, report


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("directory", type=Path)
    parser.add_argument("--export", metavar="DIRECTORY", type=Path)
    args = parser.parse_args()
    data, report = inspect(args.directory)
    print(json.dumps(report, indent=2, allow_nan=False))
    if args.export:
        args.export.mkdir(parents=True, exist_ok=True)
        payload = json.dumps(data, separators=(",", ":"), allow_nan=False) + "\n"
        (args.export / "observation.json").write_bytes(payload.encode("ascii"))
        with (args.export / "ratebin.csv").open("w", encoding="ascii", newline="") as stream:
            writer = csv.writer(stream, lineterminator="\n")
            writer.writerow(["FITS_ROW", *CURVE_COLUMNS])
            writer.writerows([n, *row] for n, row in enumerate(data["curve"], start=1))


if __name__ == "__main__":
    main()
