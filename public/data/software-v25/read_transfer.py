"""Read the NASA NESC Enceladus design study in its native reference frame.

Requires spiceypy with CSPICE. Only the supplied SPK is needed for these
geometric states and ET seconds. Run alongside Enceladus_NRHO.bsp.
"""
import csv
import math
from pathlib import Path

import spiceypy as spice


HERE = Path(__file__).resolve().parent
KERNEL = str(HERE / "Enceladus_NRHO.bsp")


def generate():
    spice.furnsh(KERNEL)
    try:
        target, = spice.spkobj(KERNEL)
        coverage = spice.spkcov(KERNEL, int(target))
        assert spice.wncard(coverage) == 1
        start, end = spice.wnfetd(coverage, 0)
        with (HERE / "enceladus-geometric.csv").open("w", newline="", encoding="utf-8") as out:
            writer = csv.writer(out, lineterminator="\n")
            writer.writerow(["et_s_past_J2000", "x_km", "y_km", "z_km", "vx_km_s", "vy_km_s", "vz_km_s", "radius_km"])
            for index in range(97):
                et = start + (end - start) * index / 96
                state, _ = spice.spkgeo(int(target), et, "J2000", 602)
                writer.writerow([f"{et:.6f}", *(f"{x:.12f}" for x in state), f"{math.hypot(*state[:3]):.12f}"])
        print(f"{spice.tkvrsn('TOOLKIT')} | object {target:d}, center 602 | {end - start:.3f} s")
    finally:
        spice.unload(KERNEL)


if __name__ == "__main__":
    generate()
