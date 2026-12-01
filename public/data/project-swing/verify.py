"""Recalculate the FloWave public study excerpt. Python 3.8+, standard library.

Place measurements.json beside this script, then run: python verify.py
An optional argument supplies a different input path. SI units throughout.
"""
import json
import math
import sys
from itertools import product
from pathlib import Path
from statistics import mean


def from_releases(p1, p2, doc):
    h, g = doc["axisSpacing"], doc["gravity"]
    lengths = [mean(g / ((2*math.pi / r["period"])**2 + r["decay"]**2) for r in runs)
               for runs in (p1, p2)]
    a, b = lengths
    depth = h*(b-h)/(a-b+2*h)
    mass = doc["bareMass"] + doc["sensorMass"]
    return depth*1000, mass*depth*(a-depth)


def from_solids(solids, density, doc):
    parts = [(part["volume"]*(density if part["id"] == "frame-aluminium" else part["density"]),
              part["centerY"], part["centerZ"], part["centralXPerMass"]) for part in solids]
    p1 = doc["pivots"]["P1"]["axisHeight"]
    parts.append((doc["sensorMass"], 0., p1-doc["sensorDepth"], 0.))
    mass = math.fsum(m for m, _, _, _ in parts)
    y = math.fsum(m*y for m, y, _, _ in parts)/mass
    z = math.fsum(m*z for m, _, z, _ in parts)/mass
    result = {"mass": mass}
    for pivot, pivot_values in doc["pivots"].items():
        height = pivot_values["axisHeight"]
        about_pivot = math.fsum(m*(j+part_y**2+(part_z-height)**2) for m, part_y, part_z, j in parts)
        radius = math.hypot(y, z-height)
        result[pivot] = 2*math.pi*math.sqrt(about_pivot/(mass*doc["gravity"]*radius))
    return result


def main():
    path = Path(sys.argv[1]) if len(sys.argv)>1 else Path(__file__).with_name("measurements.json")
    doc = json.loads(path.read_text(encoding="utf-8"))
    p1, p2 = [doc["pivots"][p]["runs"] for p in ("P1", "P2")]
    print("P1-run P2-run   depth_below_P1_mm   central_Ixx_kg_m2")
    for a, b in product(p1, p2):
        print(f"{a['run']:6d} {b['run']:6d}   %17.6f   %17.6f" % from_releases([a], [b], doc))
    print("all six          %17.6f   %17.6f" % from_releases(p1, p2, doc))
    print("density      model            mass_kg        P1_s        P2_s")
    nominal = next(p["density"] for p in doc["solids"] if p["id"] == "frame-aluminium")
    for label, density in (("nominal", nominal), ("sensitivity", doc["frameDensityCase"])):
        cad = from_solids(doc["solids"], density, doc)
        for name, result in [("CAD", cad)] + [(str(m["cells"]), from_solids(m["solids"], density, doc)) for m in doc["meshes"]]:
            print(f"{density:7.1f} {name:>10s} {result['mass']:18.9f} {result['P1']:11.8f} {result['P2']:11.8f}")
        for m in doc["meshes"]:
            calculated = from_solids(m["solids"], density, doc)
            for key, recorded in m["recorded"][label].items():
                if abs(calculated[key]-recorded) > 1e-8:
                    raise ValueError(f"Published mesh summary mismatch: {m['cells']} {label} {key}")
    sample = doc["staticSpecimen"]
    # Similar regular hexagons have areas proportional to side length squared.
    outer = sample["side"]**2 * sample["height"]
    inner = (sample["side"] - 2*sample["wall"]/math.sqrt(3))**2 * (sample["height"]-sample["base"])
    height = (outer*sample["height"]-inner*(sample["height"]+sample["base"]))/(2*(outer-inner))
    print(f"Uniform open hexagon centroid above its base: {height*1000:.6f} mm")
    for row in sample["sets"]:
        print(f"{row['id']}  settings {row['settings']:2d}  fitted {row['height']*1000:.1f} mm"
              f"  minus uniform {(row['height']-height)*1000:+.4f} mm")
    print(f"Pooled {sample['pooledSettings']} settings: {sample['pooledHeight']*1000:.1f} mm")


if __name__ == "__main__":
    main()
