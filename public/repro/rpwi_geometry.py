#!/usr/bin/env python3
"""JUICE RPWI ideal mechanical baselines and synthetic voltage check.

Python 3.9+, standard library only. This is an educational calculation,
not a decoder of JUICE telemetry. Reproduce the web example with e.g.

    python rpwi_geometry.py --mode 1 --bias channel --mv 1
    python rpwi_geometry.py --mode 0 --field 2 -1 1.5
    python rpwi_geometry.py --csv rpwi-synthetic.csv

Source: Wahlund et al. (2025), Space Science Reviews 221, 1, tables 5 and 6.
Mechanical positions transcribed and differenced, synthetic signals added.
Source licensed under CC BY 4.0: https://creativecommons.org/licenses/by/4.0/
https://doi.org/10.1007/s11214-024-01110-0
Equivalent channel polarity is defined by dU = M E in Table 6.
Mechanical positions and a uniform field are used in lieu of calibrated
effective lengths. The 7153/7152 mm difference is discussed in the article.
"""
import argparse
import csv
import json
import math

# LP1 .. LP4 in spacecraft X,Y,Z, mm. Each pair is positive,negative.
POINTS = ((2484, 2895, 4377), (1455, -3238, 5303),
          (1455, -3238, -1849), (-2768, 2686, 4432))
MODES = (("12", "23", "34"), ("14", "13", "34"),
         ("12", "24", "14"), ("14", "14", "14"))


def dot(a, b):
    return sum(x*y for x, y in zip(a, b))


def cross(a, b):
    return [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]]


def mv(rows, x):
    return [dot(r, x) for r in rows]


def field_from_voltage(mode, rows, u):
    """Analytic solutions independent of the row-basis QR on the website."""
    a, b, c = rows
    if mode == 0:
        # Reciprocal basis, determinant in m^3.
        volume = dot(a, cross(b, c))
        dual = cross(b, c), cross(c, a), cross(a, b)
        return [dot(col, u)/volume for col in zip(*dual)]
    if mode == 3:
        # Three replicates of the same scalar projection.
        return [x*sum(u)/(3*dot(a, a)) for x in a]
    # Orthogonal projection onto the exact triangle-closure relation.
    normal = (1, -1, -1) if mode == 1 else (1, 1, -1)
    v = [x-y*dot(u, normal)/3 for x, y in zip(u, normal)]
    # Express the shortest solution in the span of the first two baselines.
    aa, ab, bb = dot(a, a), dot(a, b), dot(b, b)
    div = aa*bb-ab*ab
    x = (bb*v[0]-ab*v[1])/div
    y = (aa*v[1]-ab*v[0])/div
    return [x*p+y*q for p, q in zip(a, b)]


def solve(mode, field, bias, offset):
    pairs = MODES[mode]
    rows = [[(x-y)/1000 for x, y in zip(POINTS[int(i)-1], POINTS[int(j)-1])]
            for i, j in pairs]
    # Difference the equivalent signals explicitly. A common potential cancels.
    potentials = [dot(p, field)/1000 for p in POINTS]
    if bias == 'lp1':
        potentials[0] += offset
    u = [potentials[int(i)-1]-potentials[int(j)-1] for i, j in pairs]
    if bias == 'channel':
        u[0] += offset
    fit = field_from_voltage(mode, rows, u)
    residual = [v-p for v, p in zip(u, mv(rows, fit))]
    return dict(mode=mode, truth=field, bias=bias, offset=offset, rows=rows,
                rank=(3, 2, 2, 1)[mode], measured=u, field=fit, residual=residual,
                error=math.dist(fit, field), voltage_norm=math.hypot(*residual))


def verify_csv(path):
    """Check one ORBITAL export, including the alternative solution."""
    with open(path, newline='', encoding='utf-8-sig') as f:
        data = list(csv.DictReader(f))
    if len(data) != 3:
        raise ValueError('expected exactly three channels')

    def vector(row, stem):
        return [float(row[f'{stem}_{axis}_mV_per_m']) for axis in 'xyz']

    row = data[0]
    mode = int(row['mode'])
    if mode not in range(4) or row['injected_at'] not in ('none', 'lp1', 'channel'):
        raise ValueError('unknown mode or bias')
    truth = vector(row, 'truth')
    model = solve(mode, truth, row['injected_at'], float(row['setting_mV']))
    alt = vector(row, 'alternative')
    u_fit = mv(model['rows'], model['field'])

    def check(x, y, key):
        if not math.isclose(x, y, rel_tol=0, abs_tol=2e-9):
            raise ValueError(f'{key}: {x} vs {y}')

    for k, item in enumerate(data):
        if (item['source'] != 'synthetic_urf_geometry'
                or item['positive_lp'] + item['negative_lp'] != MODES[mode][k]
                or int(item['channel']) != k+1
                or int(item['rank']) != model['rank']
                or any(item[h] != row[h] for h in ('mode', 'injected_at', 'setting_mV',
                                                   'free_1_mV_per_m', 'free_2_mV_per_m'))):
            raise ValueError(f'channel {k+1}: inconsistent metadata')
        for axis, coord in zip('xyz', model['rows'][k]):
            check(float(item['d'+axis+'_m']), coord, 'baseline')
        for name, value in (('truth', truth), ('minimum_norm', model['field']),
                            ('alternative', alt)):
            check(math.dist(vector(item, name), value), 0, name)
        ideal = dot(model['rows'][k], truth)
        for key, v in [('ideal', ideal), ('shift', model['measured'][k]-ideal),
                       ('measured', model['measured'][k]), ('residual', model['residual'][k])]:
            check(float(item[key+'_mV']), v, key)
        check(dot(model['rows'][k], alt), u_fit[k], 'alternative channel voltage')
    free = [float(row[f'free_{i}_mV_per_m']) for i in range(1, 4-model['rank'])]
    check(math.dist(alt, model['field']), math.hypot(*free), 'alternative distance')
    return model


def main():
    parser = argparse.ArgumentParser(description='JUICE LP geometry, synthetic test')
    parser.add_argument('--mode', type=int, choices=range(4), default=1)
    parser.add_argument('--field', type=float, nargs=3, default=[2, -1, 1.5])
    parser.add_argument('--bias', choices=('none', 'lp1', 'channel'), default='none')
    parser.add_argument('--mv', type=float, default=1)
    parser.add_argument('--csv', help='check a downloaded synthetic CSV')
    parser.add_argument('--suite', action='store_true', help='emit independent reference values')
    args = parser.parse_args()
    if args.suite:
        vectors = [[2, -1, 1.5], [0, 0, 0], [4, 0, 0], [0, 4, 0], [0, 0, 4], [-4, 3.75, -3]]
        out = [solve(m, f, b, v) for f in vectors for m in range(4)
               for b in ('none', 'lp1', 'channel') for v in (1, -2, 0.3)]
        print(json.dumps(out, allow_nan=False))
        return
    result = verify_csv(args.csv) if args.csv else solve(args.mode, args.field, args.bias, args.mv)
    if args.csv:
        print('PASS independent geometry, voltages, shortest fit and alternative')
    for name, key in [('Independent directions', 'rank'), ('Measured (mV)', 'measured'),
                      ('Shortest fit (mV/m)', 'field'), ('Residual (mV)', 'residual'),
                      ('Residual norm (mV)', 'voltage_norm'), ('Error norm (mV/m)', 'error')]:
        print(f'{name}: {result[key]}')


if __name__ == '__main__':
    main()
