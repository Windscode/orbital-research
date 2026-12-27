"""Extract the Gaia DR4 epoch_astrometry sample for the nine LORRI guide stars.

Run from the repository root, with standard Python 3.10 or later:
  python public/repro/gaia_transits.py --cache gaia-cache --check
The first run downloads two public CSVs (about 1.1 MB together). Subsequent
runs use the cache. To emit a new snapshot pass --out transits.json instead.
No login required. Remove only your own cached files to check a later release.

Source identifiers are taken from public/data/pluto/index.json, which itself
comes from the Gaia DR3 / IRSA query documented in pluto_lorri.py. Sources
are re-identified against the DR4 dr3_neighbourhood table. Metadata:
https://gea.esac.esa.int/archive/documentation/GDR4/Catalogue_consolidation/chap_cu9dr3xm/sec_cu9dr3xm_table_generation/
https://gea.esac.esa.int/archive/documentation/GDR4/Gaia_archive/chap_datamodel/sec_dm_astrometry/ssec_dm_epoch_astrometry.html
https://arxiv.org/abs/1609.04153 (§3.1, 3.3)

This work has made use of data from the European Space Agency (ESA) mission
Gaia, processed by the Gaia Data Processing and Analysis Consortium (DPAC).
https://www.cosmos.esa.int/web/gaia/dpac/consortium
"""

import argparse
from collections import Counter
import csv
import hashlib
import io
import json
from pathlib import Path
from statistics import median
import time
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
from urllib.request import Request, urlopen

DATA = Path("public/data/gaia/transits.json")
TAP = "https://gea.esac.esa.int/tap-server/tap/sync"
DATALINK = "https://gea.esac.esa.int/data-server/data"
FIELDS = ["transit_id", "sm_ns", "dt_ns", "mu", "gates", "ccd_proc_flags",
          "used_by_agis_al_bits", "ac_rate"]


def require(ok, message):
    if not ok:
        raise ValueError(message)


def read_csv(url, path):
    if not path.exists():
        for attempt in range(4):
            try:
                with urlopen(Request(url, headers={"Accept": "text/csv"}), timeout=150) as data:
                    body = data.read()
                require(body.startswith((b"source_id,", b"solution_id,")), "Unexpected CSV header")
                path.write_bytes(body)
                break
            except (HTTPError, URLError, TimeoutError) as exc:
                if attempt >= 3 or (isinstance(exc, HTTPError) and exc.code not in (429, 502, 503, 504)):
                    raise
                time.sleep(10 * (attempt + 1))
    raw = path.read_bytes()
    print(path.name, len(raw), hashlib.sha256(raw).hexdigest())
    return list(csv.DictReader(io.StringIO(raw.decode("utf8"))))


def array(text, cast):
    values = [cast(v.strip()) for v in text.strip("()").split(",")]
    require(len(values) == 10, "Expected ten slots SM, AF1...AF9")
    return values


def flag(text):
    require(text in ("true", "false"), "Unexpected Boolean")
    return text == "true"


def chip_index(row):
    tid = int(row[0])
    view, ccd = 1+((tid >> 15) & 3), (tid >> 12) & 7
    require(view in (1, 2) and 1 <= ccd <= 7, "Unknown FoV / row")
    return view, ccd


def compress(record):
    times = array(record["obs_time_tcb"], int)
    mu = array(record["mu"], float)
    gates = array(record["gates"], int)
    flags = array(record["ccd_proc_flags"], int)
    agis = array(record["used_by_agis_al"], flag)
    require(sorted(set(times)) == times, "Check individual exposure centres")
    require(all(v == int(v) for v in mu), "DR4 uses integer AC window centres")
    require(all((v & 15) <= 12 for v in gates), "Unknown TDI gate number")
    require(all(not u or not f & 15 for u, f in zip(agis, flags)), "Failed AL fit retained")
    require((flags[1] & 15) == 0, "Pair comparison requires successful AF1 fits")
    # Keep the original absolute TCB value as decimal text; take differences
    # as integers before any conversion to floating point or JavaScript.
    result = [record["transit_id"], str(times[0]), [t-times[0] for t in times],
              list(map(int, mu)), gates, flags, sum(int(v) << n for n, v in enumerate(agis)),
              float(record["ac_rate"])]
    _, ccd = chip_index(result)
    if ccd == 4:
        # Contrary to the documented null, the December 2026 Gaia-model CSV
        # has numerical placeholders in the last slot of every row-4 transit.
        require((flags[9] & 15) == 6 and not agis[9], "Revisit row-4 placeholders")
    return result


def mid_af1(r):
    return int(r[1]) + r[2][1]


def dataset(cache):
    cache.mkdir(exist_ok=True, parents=True)
    doc = json.loads(Path("public/data/pluto/index.json").read_text(encoding="utf8"))
    stars = doc["frames"]["72p"]["stars"]
    keys = [star["id"] for star in stars]
    require(len(set(keys)) == len(keys) == 9, "Check the original 72p star list")
    sql = "SELECT * FROM gaiadr4.dr3_neighbourhood WHERE dr3_source_id IN (" + ",".join(keys) + ")"
    tap = TAP + "?" + urlencode(dict(REQUEST="doQuery", LANG="ADQL", FORMAT="csv", QUERY=sql))
    neighbours = read_csv(tap, cache / "esa-cross.csv")
    candidates = []
    for key in keys:
        block = [r for r in neighbours if r["dr3_source_id"] == key]
        # Check the decision from DR4 docs §21.2 independently.
        for r in block:
            close = float(r["angular_distance"]) < 60 and -.25 <= float(r["magnitude_difference"]) <= .35
            require(flag(r["proper_motion_propagation"]), "No proper motion propagation")
            require(flag(r["probable_match"]) == close, "Check positional / photometric match")
        require(sum(flag(r["probable_match"]) for r in block) == 1, "Ambiguous DR3 to DR4 match")
        candidates.append(sorted(block, key=lambda r: float(r["angular_distance"])))

    identifiers = [next(r["source_id"] for r in nodes if flag(r["probable_match"])) for nodes in candidates]
    url = DATALINK + "?" + urlencode(dict(
        ID=",".join(identifiers), RELEASE="Gaia DR4", RETRIEVAL_TYPE="EPOCH_ASTROMETRY",
        FORMAT="csv", DATA_STRUCTURE="DATAMODEL_GAIA"))
    rows = read_csv(url, cache / "esa-g4-nine.csv")
    require(set(r["source_id"] for r in rows) == set(identifiers), "Unexpected epoch source list")
    require(len({r["transit_id"] for r in rows}) == len(rows), "Duplicate transit identifier")
    solutions = {r["solution_id"] for r in rows}
    require(len(solutions) == 1, "Multiple astrometric solutions")
    groups, spans, counts = [], {1: [], 2: []}, Counter()
    for star, match, nodes in zip(stars, identifiers, candidates):
        passes = [compress(r) for r in rows if r["source_id"] == match]
        passes.sort(key=mid_af1)
        selected = next(r for r in nodes if r["source_id"] == match)
        rejected = [dict(id=r["source_id"], mas=float(r["angular_distance"]),
                         dg=float(r["magnitude_difference"])) for r in nodes if r["source_id"] != match]
        groups.append(dict(dr3=star["id"], dr4=match, mag=star["mag"], mas=float(selected["angular_distance"]),
                           dg=float(selected["magnitude_difference"]), rejected=rejected, passes=passes))
        for r in passes:
            view, ccd = chip_index(r)
            counts["preceding" if view == 1 else "following"] += 1
            counts["row4"] += int(ccd == 4)
            counts["usedAL"] += r[6].bit_count()
            counts["ipdOK"] += sum((v & 15) == 0 for v in r[5][:9 if ccd == 4 else 10])
        for first, second in zip(passes, passes[1:]):
            view = chip_index(first)[0]
            if view == chip_index(second)[0]:
                continue
            seconds = (mid_af1(second)-mid_af1(first))*1.e-9
            if abs(seconds - (6390 if view == 1 else 15210)) <= 60:
                spans[view].append(seconds)
    print("Snapshot", dict(counts))
    for view, values in spans.items():
        print("AF1", view, len(values), min(values), median(values), max(values))
    return dict(solution=next(iter(solutions)), schema=FIELDS, cross=tap, epochs=url, stars=groups)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cache", required=True, type=Path)
    group = parser.add_mutually_exclusive_group(required=True)
    group.add_argument("--out", type=Path)
    group.add_argument("--check", action="store_true")
    args = parser.parse_args()
    result = dataset(args.cache)
    packed = (json.dumps(result, ensure_ascii=False, allow_nan=False, separators=(",", ":"))+"\n").encode()
    print("Transits", len(packed), hashlib.sha256(packed).hexdigest())
    if args.check:
        require(result == json.loads(DATA.read_text(encoding="utf8")), "Snapshot differs")
    else:
        args.out.parent.mkdir(exist_ok=True, parents=True)
        args.out.write_bytes(packed)
