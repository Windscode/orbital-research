"""Synthetic two-node thermal inference reference, Python 3 standard library.

python thermal_inference.py --output control.json
python thermal_inference.py --check control.json

The A and B temperatures are sampled together. Packet completion changes when
a reading is available, never when it was measured. The 'received' cases
intentionally make that error. No flight telemetry or external files are used.

Units are s, K, J/K, W and W/K. Each case reports the count of admitted G
nodes and the extrema of the projections onto G and P. These extrema need
not occur together and do not assert a filled rectangle. Minimax measures
the absolute residual against the rounded centres, before bin half-widths
are applied. A null extent means that no grid point passed the bin test.
"""

import argparse
import json
import math
from pathlib import Path

CAPACITY = 50.0
INITIAL = 300
POWER = 80
CONDUCTANCE = 2
STOP = 18
LOW, HIGH = 40, 120
G_GRID = tuple(i / 100 for i in range(10, 801))
SUBSTEPS = 10  # classic RK4 steps per tenth of a second
# Fixed baseline packet schedule. The last sample never completes reception.
SAMPLES = (1, 5, 9, 13, 17, 21, 25, 29)
RECEIVED = (13.1, 16.1, 19.1, 22.1, 25.1, 28.1, 31.1, None)
PACKET_SETS = ((4,), (4, 6), (1, 2, 3, 4, 5), tuple(range(1, 8)), (7,))
EVENTS = sorted({0, STOP, 36, *SAMPLES, *(t for t in RECEIVED if t is not None)})


def integrate(power, g, substeps=SUBSTEPS):
    """Independent RK4 of the two temperature rises, starting from equilibrium."""
    h = 0.1 / substeps
    a = b = 0.0
    last = 0
    values = {}

    def rate(x, y, heater):
        exchange = g * (x - y)
        return (heater - exchange) / CAPACITY, exchange / CAPACITY

    # Integer ticks avoid timing drift. STOP is an event, so all four stages
    # of the step ending at 18 s use the left limit, the next step uses zero.
    for t in EVENTS:
        tick = round(t * 10)
        heater = power if t <= STOP else 0.0
        for _ in range((tick - last) * substeps):
            a1, b1 = rate(a, b, heater)
            a2, b2 = rate(a + h*a1/2, b + h*b1/2, heater)
            a3, b3 = rate(a + h*a2/2, b + h*b2/2, heater)
            a4, b4 = rate(a + h*a3, b + h*b3, heater)
            a += (h/6) * (a1 + 2*a2 + 2*a3 + a4)
            b += (h/6) * (b1 + 2*b2 + 2*b3 + b4)
        energy = CAPACITY * (a + b)
        if abs(energy - power * min(t, STOP)) > 2e-9:
            raise ArithmeticError('Heat balance check failed')
        values[t] = a, b
        last = tick
    return values


def observe(truth, q):
    """Round to the nearest grid centre, half up, for the three positive scales."""
    scale = round(1 / q)
    def values(i):
        return [math.floor((INITIAL + truth[t][i])*scale + 0.5) / scale
                for t in SAMPLES]
    return {'q': q, 'A': values(0), 'B': values(1)}


def window(row, tolerance):
    """For fixed G intersect closed P intervals. Every sampled response is positive."""
    lo, hi = LOW, HIGH
    for rise, response in row:
        lower = (rise - tolerance) / response
        upper = (rise + tolerance) / response
        if lower > lo:
            lo = lower
        if upper < hi:
            hi = upper
        if lo > hi:
            return None
    return lo, hi


def minimax(rows):
    """Bisect on the residual bound, retaining the same closed power range."""
    def admits(limit):
        return any(window(row, limit) is not None for row in rows)

    if admits(0.0):
        return 0.0
    lower, upper = 0.0, 1.0
    while not admits(upper):
        upper *= 2
    while upper - lower > 1e-12:
        mid = (lower + upper) / 2
        if admits(mid):
            upper = mid
        else:
            lower = mid
    return upper


def constraints(obs, packets, channels, clock, unit):
    if not packets or any(i < 1 or i > len(RECEIVED) or RECEIVED[i-1] is None
                          for i in packets):
        raise ValueError('Select one or more fully received one-based packets')
    if clock not in ('sample', 'received') or channels not in ('A', 'AB'):
        raise ValueError('Unsupported timestamp or channel selection')
    times = SAMPLES if clock == 'sample' else RECEIVED
    # Use ticks for the observed rises to avoid subtracting two large
    # absolute temperatures after rounding to tenths of a kelvin.
    scale = round(1 / obs['q'])
    points = [
        (times[i-1], j, (round(obs[name][i-1] * scale) - INITIAL*scale) / scale)
        for i in packets for j, name in enumerate(channels)
    ]
    return [tuple((rise, values[t][j]) for t, j, rise in points) for values in unit]


def solve(obs, packets, channels, clock, unit):
    rows = constraints(obs, packets, channels, clock, unit)
    half = obs['q'] / 2
    passed = []
    for g, row in zip(G_GRID, rows):
        bounds = window(row, half)
        if bounds is not None:
            passed.append((g, *bounds))
    residual = minimax(rows)
    if ((passed and residual > half + 2e-12) or
            (not passed and residual < half - 2e-12)):
        raise ArithmeticError('Inconsistent residual and interval tests')
    if clock == 'sample' and not any(g == CONDUCTANCE and lo <= POWER <= hi
                                     for g, lo, hi in passed):
        raise ArithmeticError('Correct clock lost the generating parameters')
    return {
        'q': obs['q'], 'packets': list(packets), 'channels': channels, 'clock': clock,
        'count': len(passed),
        'gMin': passed[0][0] if passed else None,
        'gMax': passed[-1][0] if passed else None,
        'pMin': round(min(p[1] for p in passed), 10) if passed else None,
        'pMax': round(max(p[2] for p in passed), 10) if passed else None,
        'minimax': round(residual, 10),
    }


def generate():
    # Truth is integrated at 80 W. The inverse problem independently uses
    # 1 W rises on the entire G grid. Superposition is exact for this model.
    truth = integrate(POWER, CONDUCTANCE)
    unit = [integrate(1.0, g) for g in G_GRID]
    if any(x <= 0 for response in unit for t in EVENTS if t for x in response[t]):
        raise ArithmeticError('Unexpected nonpositive unit response')
    readings = [observe(truth, q) for q in (0.5, 0.1, 1)]
    cases = [
        solve(obs, ids, channels, clock, unit)
        for obs in readings
        for channels in ('A', 'AB')
        for ids in PACKET_SETS
        for clock in ('sample', 'received')
    ]
    return {
        'schema': 1,
        'setup': {
            'synthetic': True, 'capacityEachJPerK': CAPACITY, 'initialK': INITIAL,
            'heaterStopS': STOP, 'powerW': POWER, 'conductanceWPerK': CONDUCTANCE,
            'powerRangeW': [LOW, HIGH], 'gGridWPerK': [G_GRID[0], G_GRID[-1], 0.01],
            'stepS': 0.1 / SUBSTEPS, 'integrator': 'RK4',
            'truthColumns': ['t_s', 'A_K', 'B_K'],
            'rounding': 'nearest, half up; closed intervals for inference',
            'minimax': 'min over grid G and continuous P of max absolute centre residual (K)',
        },
        'samples': list(SAMPLES), 'received': list(RECEIVED),
        'truth': [[t, round(INITIAL+a, 10), round(INITIAL+b, 10)]
                  for t, (a, b) in truth.items()],
        'readings': readings,
        'cases': cases,
    }


def main():
    parser = argparse.ArgumentParser(description='Reproduce the synthetic thermal inference cases.')
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument('--check', type=Path, metavar='JSON')
    mode.add_argument('--output', type=Path, metavar='JSON')
    args = parser.parse_args()
    data = generate()
    if args.check is not None:
        disk = json.loads(args.check.read_text(encoding='utf-8'))
        if disk != data:
            raise SystemExit('Control mismatch. Inspect the inputs and regenerated cases.')
        print('Verified %d cases, %d G nodes, %d RK4 checkpoints.' %
              (len(data['cases']), len(G_GRID), len(data['truth'])))
    else:
        encoded = (json.dumps(data, indent=1, allow_nan=False) + '\n').encode('utf-8')
        args.output.parent.mkdir(parents=True, exist_ok=True)
        args.output.write_bytes(encoded)
        print('Generated %d cases (%d bytes).' % (len(data['cases']), len(encoded)))


if __name__ == '__main__':
    main()
