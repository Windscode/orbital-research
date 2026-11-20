"""Rebuild the three CSV files and the figure summaries from the adjacent NOAA netCDF4 files.
Run with Python 3, numpy and h5py. The GFZ JSON is an unchanged API response.
"""
import csv
import hashlib
import json
from datetime import datetime, timedelta, timezone
from pathlib import Path

import h5py
import numpy as np

HERE = Path(__file__).resolve().parent
BASE = "https://data.ngdc.noaa.gov/platforms/solar-space-observing-satellites/goes/goes18/l2/data/xrsf-l2-avg1m_science/2024/05/"
GFZ = "https://kp.gfz.de/app/json/?start=2024-05-10T00:00:00Z&end=2024-05-14T21:00:00Z&index=Kp"
EPOCH = datetime(2000, 1, 1, 12, tzinfo=timezone.utc)
FIELDS = ["xrsa_flux", "xrsb_flux", "xrsa_flag", "xrsb_flag", "xrsa_num", "xrsb_num", "xrsa_flag_excluded", "xrsb_flag_excluded"]


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def extract(path):
    with h5py.File(path) as file:
        times = [EPOCH + timedelta(seconds=float(s)) for s in file["time"][:]]
        assert file["time"].attrs["units"] == b"seconds since 2000-01-01 12:00:00 UTC"
        assert len(times) == 1440 and all((t - times[0]).total_seconds() == i * 60 for i, t in enumerate(times))
        columns = [file[key][:] for key in FIELDS]
        assert all(file[key].attrs["units"] == b"W/m2" for key in FIELDS[:2])
        date = times[0].date().isoformat()
        csv_path = HERE / (date + ".csv")
        with csv_path.open("w", encoding="ascii", newline="") as out:
            writer = csv.writer(out, lineterminator="\n")
            writer.writerow(["utc_start", *FIELDS])
            for instant, row in zip(times, zip(*columns)):
                writer.writerow([instant.strftime("%Y-%m-%dT%H:%M:%SZ"), *[format(float(x), ".9g") for x in row[:2]], *row[2:]])
        flux = columns[1]
        usable = (columns[3] == 0) & (columns[5] > 0) & (columns[5] <= 60) & (flux >= file["xrsb_flux"].attrs["valid_min"][0]) & (flux <= file["xrsb_flux"].attrs["valid_max"][0])
        peak = int(np.argmax(np.where(usable, flux, -np.inf)))
        # A row remains one GOES minute. Repeated Kp values refer to the same three-hour bin.
        kp = json.loads((HERE / "gfz-kp.json").read_text(encoding="utf-8"))
        lookup = {t: (value, status) for t, value, status in zip(kp["datetime"], kp["Kp"], kp["status"])}
        joined_path = HERE / (date + "-paired.csv")
        with csv_path.open(encoding="ascii", newline="") as inp, joined_path.open("w", encoding="ascii", newline="") as out:
            reader = csv.reader(inp)
            writer = csv.writer(out, lineterminator="\n")
            writer.writerow([*next(reader), "kp_start_utc", "kp_end_utc_exclusive", "kp", "kp_status"])
            for instant, values in zip(times, reader):
                start = instant.replace(hour=instant.hour // 3 * 3, minute=0)
                iso = start.strftime("%Y-%m-%dT%H:%M:%SZ")
                end = (start + timedelta(hours=3)).strftime("%Y-%m-%dT%H:%M:%SZ")
                writer.writerow([*values, iso, end, *lookup.get(iso, ("", ""))])
        return {"date": date, "file": path.name, "sha256": digest(path), "source": BASE + path.name,
                "csv": csv_path.name, "csvSha256": digest(csv_path), "paired": joined_path.name, "pairedSha256": digest(joined_path), "rows": len(times), "usableB": int(usable.sum()),
                "peakMinute": peak, "peakB": float(flux[peak]), "fullMinutesB": int(((columns[5] == 60) & usable).sum()),
                "hourlyMaxB": [float(np.max(x[m])) if np.any(m) else None for x, m in zip(np.split(flux, 24), np.split(usable, 24))]}


if __name__ == "__main__":
    days = [extract(path) for path in sorted(HERE.glob("sci_xrsf-l2-avg1m_*.nc"))]
    kp = HERE / "gfz-kp.json"
    out = {"instrument": "NOAA GOES-18 / EXIS XRS", "version": "2.2.2", "days": days,
           "geomagnetic": {"file": kp.name, "sha256": digest(kp), "source": GFZ, "doi": "10.5880/Kp.0001", "license": "CC BY 4.0", "credit": "GFZ Helmholtz Centre for Geosciences · Matzka et al."}}
    (HERE / "manifest.json").write_bytes((json.dumps(out, indent=2, ensure_ascii=False) + "\n").encode("utf-8"))

