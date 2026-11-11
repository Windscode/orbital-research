"""Independent dense-matrix KF replay. Python standard library only.
Usage: python estimation_reference.py orbital-estimation.json
The observations are regenerated from the documented seed; no JS estimates are used.
"""
import json
import math
import sys


def transpose(a):
    return list(map(list, zip(*a)))


def mul(a, b):
    return [[sum(x*y for x, y in zip(row, col)) for col in zip(*b)] for row in a]


def add(a, b):
    return [[x+y for x, y in zip(ar, br)] for ar, br in zip(a, b)]


def normals(seed):
    state = seed
    while True:
        state = (1664525*state+1013904223) & 0xffffffff
        u = (state+.5)/4294967296
        state = (1664525*state+1013904223) & 0xffffffff
        v = (state+.5)/4294967296
        r, angle = math.sqrt(-2*math.log(u)), 2*math.pi*v
        yield r*math.cos(angle)
        yield r*math.sin(angle)


def replay(scenario, seed):
    settings = {'matched': (.1, 10), 'gap': (.1, 10), 'low-r': (.1, 3),
                'zero-q': (0, 10), 'bias': (.1, 10)}
    q, sigma = settings[scenario]
    random = normals(seed)
    F, H = [[1., 1.], [0., 1.]], [[1., 0.]]
    Q, R = [[q/3, q/2], [q/2, q]], sigma*sigma
    records = [dict(time=k, anees=0., anis=None if k == 0 or scenario == 'gap' and 20 <= k <= 40 else 0., positionRmse=0., positionCoverage=0.) for k in range(121)]
    trace = []
    for trial in range(200):
        truth = [[20*next(random)], [1+5*next(random)]]
        x, P = [[0.], [1.]], [[400., 0.], [0., 25.]]
        for k in range(121):
            z = innovation = S = nis = None
            if k:
                n0, n1, noise = next(random), next(random), 10*next(random)
                truth = add(mul(F, truth), [[math.sqrt(.1/3)*n0], [.05/math.sqrt(.1/3)*n0+math.sqrt(.025)*n1]])
                z = None if scenario == 'gap' and 20 <= k <= 40 else truth[0][0]+noise+(25 if scenario == 'bias' and k >= 60 else 0)
                x, P = mul(F, x), add(mul(mul(F, P), transpose(F)), Q)
                if z is not None:
                    innovation = z-mul(H, x)[0][0]
                    S = mul(mul(H, P), transpose(H))[0][0]+R
                    K = [[v[0]/S] for v in mul(P, transpose(H))]
                    x = add(x, mul(K, [[innovation]]))
                    A = [[float(i == j)-mul(K, H)[i][j] for j in range(2)] for i in range(2)]
                    P = add(mul(mul(A, P), transpose(A)), mul(mul(K, [[R]]), transpose(K)))
                    nis = innovation*innovation/S
            a, b, c = P[0][0], (P[0][1]+P[1][0])/2, P[1][1]
            e, ev = x[0][0]-truth[0][0], x[1][0]-truth[1][0]
            nees = (c*e*e-2*b*e*ev+a*ev*ev)/(a*c-b*b)
            band = 1.959963984540054*math.sqrt(a)
            row = records[k]
            row['anees'] += nees/200
            if nis is not None:
                row['anis'] += nis/200
            row['positionRmse'] += e*e/200
            row['positionCoverage'] += int(abs(e) <= band)/200
            if trial == 0:
                trace.append(dict(time=k, truthPosition=truth[0][0], truthVelocity=truth[1][0], position=x[0][0], velocity=x[1][0], p00=a, p01=b, p11=c, measurement=z, innovation=innovation, innovationVariance=S, nis=nis, nees=nees, error=e, bound=band))
    for row in records:
        row['positionRmse'] = math.sqrt(row['positionRmse'])
    return dict(trace=trace, ensemble=records)


if __name__ == '__main__':
    with open(sys.argv[1], encoding='utf-8-sig') as f:
        packet = json.load(f)
    if packet['schema'] != 'orbital-estimation/v1':
        raise ValueError('Unsupported packet schema')
    result = replay(packet['scenario'], packet['seed'])
    errors = {}
    for group in ('trace', 'ensemble'):
        if len(packet[group]) != 121:
            raise ValueError('Expected 121 epochs')
        worst = 0.
        for actual, expected in zip(result[group], packet[group]):
            for key, value in actual.items():
                if value is None or expected[key] is None:
                    if value is not expected[key]:
                        raise ValueError('Missing-data mismatch: '+key)
                else:
                    worst = max(worst, abs(value-expected[key]))
        errors[group+'_max_absolute_difference'] = worst
    print(json.dumps(dict(scenario=packet['scenario'], seed=packet['seed'], method='Independent dense-matrix Joseph filter; regenerated observations', comparison=errors, final=result['ensemble'][-1]), indent=2))
    if max(errors.values()) > 1e-7:
        sys.exit(1)
