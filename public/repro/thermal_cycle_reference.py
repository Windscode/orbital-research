"""Independent implicit-trapezoid solver. Python standard library only.
Usage: python thermal_cycle_reference.py orbital-thermal-cycle.json [--step 0.5]
No flight telemetry is used. Temperatures in K, time in s, powers in W.
"""
import argparse
import json
import math

SIGMA = 5.670374419e-8

def solve(p, step=1.0):
    if not math.isfinite(step) or step <= 0 or step > 60:
        raise ValueError('Reference step must be finite and in (0, 60] seconds')
    cb, cr, g = p['busCapacity'], p['radiatorCapacity'], p['conductance']
    b, r = p['initialBus'], p['initialRadiator']
    k = p['epsilon'] * SIGMA * p['area']
    earth = p['epsilon'] * p['earthFlux'] * p['area'] * p['earthView']
    def rates(b, r, q):
        exchange = g*(b-r)
        return ((p['internalPower']-exchange)/cb,
                (exchange+q-k*(r**4-p['sink']**4))/cr)
    time = 0.0
    for cycle in range(p['cycles']):
        for sun in (True, False):
            end = cycle*p['period'] + (p['sunDuration'] if sun else p['period'])
            q = earth + (p['alpha']*p['solarFlux']*p['solarArea'] if sun else 0)
            while time < end-1e-8:
                h = min(step, end-time)
                f0 = rates(b, r, q)
                bn, rn = b+h*f0[0], r+h*f0[1]
                for iteration in range(20):
                    f1 = rates(bn, rn, q)
                    u = bn-b-h*(f0[0]+f1[0])/2
                    v = rn-r-h*(f0[1]+f1[1])/2
                    a, bb = 1+h*g/(2*cb), -h*g/(2*cb)
                    cc, d = -h*g/(2*cr), 1+h*(g+4*k*rn**3)/(2*cr)
                    det = a*d-bb*cc
                    db, dr = (d*u-bb*v)/det, (-cc*u+a*v)/det
                    bn, rn = bn-db, rn-dr
                    if max(abs(db), abs(dr)) < 1e-11:
                        break
                else:
                    raise RuntimeError('Newton iteration did not converge')
                b, r, time = bn, rn, min(end, time+h)
    return {'finalBus': b, 'finalRadiator': r, 'method': 'implicit trapezoid + Newton', 'stepSeconds': step}

if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('packet')
    parser.add_argument('--step', type=float, default=1.0)
    args = parser.parse_args()
    with open(args.packet, encoding='utf-8-sig') as stream:
        packet = json.load(stream)
    if packet.get('format') != 'orbital-thermal-cycle' or packet.get('version') != 1:
        raise ValueError('Unsupported packet format')
    result = solve(packet['parameters'], args.step)
    result['differenceFromBrowser_K'] = {k: result[k]-packet['result'][k] for k in ('finalBus','finalRadiator')}
    print(json.dumps(result, indent=2))
