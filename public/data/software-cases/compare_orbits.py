"""Generate the CSV with REBOUND 4.4.10. All quantities are dimensionless."""

import csv
import math
import sys
from pathlib import Path

import rebound


def system(integrator, steps=None):
    sim = rebound.Simulation()
    sim.G = 1
    sim.add(m=1)
    sim.add(m=3e-6, a=1, e=0.05)
    sim.add(m=1e-3, a=2.3, e=0.1, f=0.7)
    sim.move_to_com()
    sim.integrator = integrator
    if steps:
        sim.dt = math.tau / steps
    return sim


def relative_position(sim):
    planet, star = sim.particles[1], sim.particles[0]
    return (planet.x - star.x, planet.y - star.y, planet.z - star.z)


def compare(path):
    epochs = (1, 5, 10, 25, 50)
    ref = system("ias15")
    positions = {}
    for epoch in epochs:
        ref.integrate(epoch * math.tau)
        positions[epoch] = relative_position(ref)
    with path.open("w", newline="", encoding="ascii") as output:
        table = csv.writer(output, lineterminator="\n")
        table.writerow(("steps_per_2pi", "periods_of_2pi", "heliocentric_position_error", "relative_energy_error"))
        for steps in (16, 32, 64):
            experiment = system("whfast", steps)
            energy0 = experiment.energy()
            done = 0
            for epoch in epochs:
                endpoint = epoch * steps
                experiment.steps(endpoint - done)
                done = endpoint
                separation = math.dist(relative_position(experiment), positions[epoch])
                energy_error = abs((experiment.energy() - energy0) / energy0)
                table.writerow((steps, epoch, format(separation, ".12g"), format(energy_error, ".12g")))


if __name__ == "__main__":
    dest = Path(sys.argv[1]) if len(sys.argv) > 1 else Path("orbit-comparison.csv")
    compare(dest)
