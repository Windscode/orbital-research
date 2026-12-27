#!/usr/bin/env python3
"""Recover the 3 x 63 NILS response at each of 48 energy settings.

Independent numerical reader for Wieser & Zhang, Swedish Institute of Space
Physics and National Space Science Center (2025), v3. Data and derived science
results: CC BY-NC-SA 4.0. Source software: R. Canu-Blot / M. Wieser, Apache-2.0.
https://doi.org/10.5878/v4sy-3t95
https://researchdata.se/en/catalogue/dataset/2024-442/3
https://creativecommons.org/licenses/by-nc-sa/4.0/
https://www.apache.org/licenses/LICENSE-2.0

Use Python 3.12+, NumPy and SciPy. With the original observation matrix,
README.txt and nils_analysis.zip in the working directory run:
  python nils_spectrum.py --out recomputed
The inputs are read locally. No software in the archive is imported or run.
See --help to change input paths or print another energy row.
"""
from __future__ import annotations
import argparse
import ast
import hashlib
import io
import json
from pathlib import Path
import zipfile

import numpy as np
from scipy.optimize import brentq, minimize
from scipy.special import erf, erfc
from scipy.stats import chi2

MATRIX = "7c079dab71dace9ac5eae37f1ef4646e4687e291d8fbc8d426cf0cef51bbc0ef"
README = "8c57ee806ae4e87c00d8f6e0fb8c4b5a2e7438c1be56fefdcba596d62f3a0a7d"
PACKAGE = "85fd9dbefc3016cd79ecdd6afda0072da0e19d34655a118d8455e49971ac3a8e"
DT = 0.03125
SCANS = 171
DIRECTIONS = [4, 5, 6, 7, 12, 13, 14, 15]
CUTOFF = float(chi2.ppf(0.90, df=1))


def verified(path, expected):
    data = path.read_bytes()
    if hashlib.sha256(data).hexdigest() != expected:
        raise ValueError("Unexpected data version or contents: " + str(path))
    return data


def member(archive, suffix):
    matches = [m for m in archive.namelist() if m.endswith("/" + suffix)]
    if len(matches) != 1:
        raise ValueError("Ambiguous archive entry: " + suffix)
    return archive.read(matches[0])


def vector(tree, assignment, size):
    """Read one literal vector. lambda, interp and other syntax are not evaluated."""
    (node,) = [n for n in tree.body if isinstance(n, ast.Assign)
               and getattr(n.targets[0], "id", "") == assignment]
    (data,) = [ast.literal_eval(n) for n in ast.walk(node)
               if isinstance(n, ast.List) and len(n.elts) == size]
    v = np.asarray(data, dtype=float)
    if v.shape != (size,) or not np.all(np.isfinite(v)):
        raise ValueError(assignment)
    return v


def calibration(package):
    with zipfile.ZipFile(io.BytesIO(package)) as arc:
        cal = ast.parse(member(arc, 'calibration.py'))
        masses = ast.parse(member(arc, 'get_mass_functions.py'))
        (electron,) = [f for f in masses.body if isinstance(f, ast.FunctionDef)
                       and f.name == 'electron_response']
        steps = np.load(io.BytesIO(member(arc, 'elev_step.npy')), allow_pickle=False)
        times = np.load(io.BytesIO(member(arc, 'time.npy')), allow_pickle=False)
    # eta_start and eta_stop use interp(e,E[::-1],vector[::-1]). At the
    # tabulated nodes E themselves the vectors therefore stay in file order.
    values = {v: vector(cal, v, 48) for v in ['E', 'ETOF', 'eta_start', 'eta_stop']}
    values.update({v: vector(electron, v, 48) for v in ['mu', 'sigma', 'lbd']})
    geom = vector(cal, 'GF_without_eff_speed_based', 16)
    elev = vector(cal, 'elev', 16)
    active = np.where((elev >= -70) & (elev <= -5))[0]
    if active.tolist() != DIRECTIONS:
        raise ValueError("Direction mask")
    n = np.bincount(steps.astype(int).ravel(), minlength=16)
    if len(n) != 16 or n.sum() != len(times) or len(steps) != len(times):
        raise ValueError("Directions and times do not align")
    summary = dict(
        nominalDeg=elev[active].tolist(),
        speedGF=geom[active].tolist(),
        summedGF=float(geom[active].sum()),
        directions=active.tolist(),
        directionSamples=n.tolist(),
        startUtc=str(times.min()) + "Z",
        endUtc=str(times.max()) + "Z",
        referenceScans=SCANS, stepSeconds=DT,
        readmeScans=172, readmeSeconds=43.3,
    )
    return values, summary


def response(values):
    """Recompute conditional shapes for M00…M62, with M63 omitted.

    Formulas match the v3 mass functions, including the location of the
    skewness term outside the factor 1/sqrt(2) for the oxygen response.
    The common normalization of a 64-bin template cancels on conditioning.
    """
    m = np.arange(63)
    ns = np.linspace(3., 1600., 5000)
    ticks = np.floor(ns / 1600 * (2**16)).astype(np.int64)
    table = []
    for k, e in enumerate(values["E"]):
        # Bin before integrating the electron response, as in the archive.
        channel = (ticks * int(values['ETOF'][k])) >> 18
        width, rate, loc = (values[v][k] for v in ('sigma', 'lbd', 'mu'))
        arg = loc + rate * width**2 - ns
        density = (rate * .5 * np.exp(rate * (loc - ns + rate * width**2 * .5))
                   * erfc(arg / (np.sqrt(2) * width)))
        electrons = np.bincount(channel, density, minlength=64)[:63]
        # Two energy-dependent Lorentz profiles for H−.
        amplitude = 2.87 + 3.26 * np.exp(-e / 723)
        line1 = 10.31 - 2.02 * np.exp(-e / 1977)
        line2 = 11.96 - 6.38 * np.exp(-e / 792)
        scale = 1.92 - .86 * np.exp(-e / 694)
        hydrogen = (amplitude / (1 + ((m - line1) / scale)**2)
                    + 1 / (1 + ((m - line2) / 1.8)**2))
        decay = 8.46 + 3.32 * np.exp(-e / 110)
        dx, sigma = m - 35., 4.67
        oxygen = (np.exp(-.5 * ((m - .667 * 35) / 5.7)**2)
                  + 16.75 / decay * np.exp(.5 * (sigma / decay)**2 - dx / decay)
                  * (1 + erf(dx / (np.sqrt(2) * sigma) - sigma / decay)))
        parts = np.asarray([electrons, hydrogen, oxygen])
        table.append(parts / parts.sum(axis=1, keepdims=True))
    table = np.array(table, dtype='<f8')
    if not np.isfinite(table).all() or table.min() < 0:
        raise ArithmeticError("Response")
    return table


def fit(counts, kernels, fixed_h=None):
    """Minimize Poisson deviance on the nonnegative orthant using SciPy."""
    y = counts.astype(float)
    active = [0, 1, 2, 3] if fixed_h is None else [0, 2, 3]
    basis = kernels[active]
    offset = 0 if fixed_h is None else fixed_h * kernels[1]
    nz = y > 0
    peak = y[nz]
    n = float(y.sum())
    # Separating the constant term keeps the function finite at empty bins.
    def evaluate(x):
        mu = offset + x @ basis
        positive = np.maximum(1e-100, mu[nz])
        objective = mu.sum() - n + np.dot(peak, np.log(peak / positive))
        gradient = basis.sum(axis=1) - basis[:, nz] @ (peak / positive)
        return objective, gradient
    opt = minimize(evaluate, np.full(len(active), n / 4.), jac=True,
                   method='L-BFGS-B', bounds=[(0., None)] * len(active),
                   options=dict(ftol=5e-15, gtol=1e-10, maxiter=600, maxls=100))
    bad = np.where(opt.x > 2e-7, opt.jac, np.minimum(opt.jac, 0.))
    if np.max(np.abs(bad)) > 2e-6:
        raise RuntimeError(f"Incomplete optimization: {opt}")
    x = np.zeros(4)
    x[active] = opt.x
    if fixed_h is not None:
        x[1] = fixed_h
    return x, 2 * float(opt.fun)


def reference(counts, basis, e, start, stop, gf):
    x, dev = fit(counts, basis)
    if abs(x.sum() - counts.sum()) > 1e-3:
        raise RuntimeError("Total is not conserved")
    no_h, null_dev = fit(counts, basis, 0.)
    def delta(v):
        return fit(counts, basis, v)[1] - dev - CUTOFF
    lo = 0. if null_dev - dev <= CUTOFF else brentq(delta, 0., x[1])
    hi = brentq(delta, x[1], counts.sum() * 2 + 10.)
    flux = x[1] / (2 * SCANS * DT * e * start * stop * gf)
    return dict(theta=x.tolist(), deviance=dev, noHydrogen=no_h.tolist(),
                delta=null_dev - dev, bounds=[lo, hi], flux=float(flux))


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--matrix', type=Path, default=Path('nils_exm_matrix_surface.csv'))
    ap.add_argument('--bundle', type=Path, default=Path('nils_analysis.zip'))
    ap.add_argument('--readme', type=Path, default=Path('README.txt'))
    ap.add_argument('--out', type=Path)
    ap.add_argument('--curve', type=Path, help='Independent E25 check using nils_figure6.py output')
    ap.add_argument('--prefix', type=int, default=17, choices=range(18))
    ap.add_argument('--row', type=int, default=25, choices=range(48))
    ap.add_argument('--all', action='store_true', help='print independent fits for all rows')
    args = ap.parse_args()
    verified(args.readme, README)
    matrix = np.loadtxt(io.BytesIO(verified(args.matrix, MATRIX)), skiprows=1)
    if matrix.shape != (48, 65):
        raise ValueError("Matrix shape")
    values, summary = calibration(verified(args.bundle, PACKAGE))
    table = response(values)
    if args.curve:
        fig = json.loads(args.curve.read_text(encoding="utf8"))
        shape = np.asarray(fig["relative"], dtype=float)
        if (fig["row"] != 25 or shape.shape != (17,) or fig["matches"] != 15
                or not np.all(shape > 0.) or abs(shape.sum()-1.) > 1e-8):
            raise ValueError("Expected a normalized E25 figure segment")
        prefix = args.prefix
        trial = np.vstack([table[25], np.full(63, 1 / 63.)])
        if prefix:
            fraction = trial[0, :prefix].sum()
            trial[0, :prefix] = fraction * shape[:prefix] / shape[:prefix].sum()
        test = reference(matrix[25, 1:-1], trial, values['E'][25],
                         values['eta_start'][25], values['eta_stop'][25], summary['summedGF'])
        print(json.dumps(dict(row=25, adjusted=prefix, **test)))
        if args.out is None and not args.all:
            return
    data = table.tobytes()
    refs = {}
    for i in range(48):
        y = matrix[i, 1:-1]
        basis = np.vstack([table[i], np.full(63, 1 / 63.)])
        if args.all or i in (0, 18, 24, 25, 31, 39, 47, args.row):
            r = reference(y, basis, values['E'][i], values['eta_start'][i],
                          values['eta_stop'][i], summary['summedGF'])
            if i in (0, 18, 24, 25, 31, 39, 47):
                refs[i] = r
            if args.all or i == args.row:
                print(json.dumps(dict(row=i, eV=float(matrix[i, 0]), **r)))
    if args.out:
        meta = dict(
            doi="10.5878/v4sy-3t95", article="10.1038/s43247-025-02399-7",
            instrument="10.1007/s11214-025-01162-w",
            credit="Wieser & Zhang (2025), IRF / NSSC. Version 3.",
            license="CC BY-NC-SA 4.0 (data and derived results). Apache-2.0 (v3 software).",
            changes="Independent evaluation of three v3 responses conditional on M00-M62. "
                    "Original CSV unchanged. Profile-likelihood checks by SciPy.",
            matrixSha256=MATRIX, readmeSha256=README, bundleSha256=PACKAGE,
            responseSha256=hashlib.sha256(data).hexdigest(),
            shape=[48, 3, 63], dtype="<f8", species=["e-", "H-", "O-"],
            energyEV=values['E'].tolist(), timeMultiplier=values['ETOF'].astype(int).tolist(),
            startEfficiency=values['eta_start'].tolist(), stopEfficiency=values['eta_stop'].tolist(),
            **summary, intervalCutoff=CUTOFF, reference=refs)
        args.out.mkdir(exist_ok=True, parents=True)
        (args.out / 'response-v27.bin').write_bytes(data)
        (args.out / 'calibration-v27.json').write_text(
            json.dumps(meta, ensure_ascii=False, indent=2, allow_nan=False) + '\n',
            encoding='utf8', newline='\n')


if __name__ == '__main__':
    main()
