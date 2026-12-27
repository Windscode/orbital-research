#!/usr/bin/env python3
"""Numerical check of the PDF graph in Wieser et al. (2025), Fig. 6.

Article and derived graph measurements: CC BY 4.0, https://creativecommons.org/licenses/by/4.0/
Wieser et al., Direct observations of negative ions on the Lunar surface by
Chang'E-6, https://doi.org/10.1038/s43247-025-02399-7.
Source PDF: https://www.diva-portal.org/smash/get/diva2:2041006/FULLTEXT01.pdf
Changes: calibrate log ticks, round point centres to count integers and report
a normalized segment of the plotted electron line. The PDF is not redistributed.
Matrix: Wieser & Zhang v3, CC BY-NC-SA 4.0, https://doi.org/10.5878/v4sy-3t95.

Needs PyMuPDF. Run separately from the NumPy/SciPy solver:
  python nils_figure6.py FULLTEXT01.pdf --out figure6-v27.json
"""
import argparse
import hashlib
import json
from pathlib import Path
import pymupdf

PDF = '3cf9f07aefc0d00946053c34db793b971ea5486ce19bec6112435ccad2606e5d'
MATRIX = '7c079dab71dace9ac5eae37f1ef4646e4687e291d8fbc8d426cf0cef51bbc0ef'


def valid(path, sha):
    if hashlib.sha256(path.read_bytes()).hexdigest() != sha:
        raise ValueError("Use the indicated version: " + str(path))
    return path


def derive(pdf, matrix):
    records = [line.split() for line in valid(matrix, MATRIX).read_text().splitlines()]
    measured = list(map(int, records[26][1:-1]))
    with pymupdf.open(valid(pdf, PDF)) as doc:
        paths = doc[5].get_drawings()

    # Tick geometry in PDF points. Five equally spaced decades 10^-2 to 10^2.
    ticks = sorted(p["rect"].y0 for p in paths if p["type"] == "s"
                   and abs(p["rect"].x0 - 168.028) < .02
                   and abs(p["rect"].width - 3) < .02 and p["rect"].height < .01)
    if len(ticks) != 5:
        raise ValueError("PDF tick geometry changed")
    zero, decade = ticks[2], (ticks[4] - ticks[0]) / 4
    def count(y):
        return 10**((zero - y) / decade)

    # Use the full span of the 62 straight H− segments only for the M axis.
    # Electron line vertices are contiguous at M00…M16. The renderer thereafter
    # skips the M17 vertex; avoid inventing clipped or interpolated values.
    def curve(n):
        (p,) = [d for d in paths if d["type"] == "s" and len(d["items"]) == n
                and abs(d["rect"].x0 - 173.166) < .02 and d["dashes"]]
        return p["items"]
    h = curve(62)
    left = h[0][1].x
    step = (h[-1][2].x - left) / 62
    def channel(x):
        u = (x - left) / step
        if abs(u-round(u)) > .01:
            raise ValueError("Off-centre mass coordinate")
        return round(u)

    dots = {}
    deviations = []
    for p in paths:
        r = p["rect"]
        if (p["type"] == "fs" and abs(r.width-2.9) < .02
                and abs(r.height-2.9) < .02 and 171 < r.x0 < 237 and 65 < r.y0 < 118):
            j = channel((r.x0+r.x1)/2)
            c = count((r.y0+r.y1)/2)
            dots[j] = round(c)
            deviations.append(abs(c-round(c)))
    if dots != {i: y for i, y in enumerate(measured) if y} or max(deviations) > .04:
        raise ValueError("The printed observations do not match E25")

    electron = curve(20)
    partial = []
    for i, (_, start, _) in enumerate(electron[:17]):
        if channel(start.x) != i:
            raise ValueError("Unexpected electron abscissa")
        partial.append(count(start.y))
    return dict(
        doi="10.1038/s43247-025-02399-7", attribution="Wieser et al. (2025), Fig. 6",
        license="CC BY 4.0", source="https://www.diva-portal.org/smash/get/diva2:2041006/FULLTEXT01.pdf",
        pdfSha256=PDF, page=6, row=25, matches=len(dots),
        largestRoundingError=round(max(deviations), 5),
        changes="Relative shape digitized at the first 17 consecutive electron curve vertices. "
                "Not an official instrument calibration.",
        relative=[round(c/sum(partial), 10) for c in partial])


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('pdf', type=Path)
    parser.add_argument('--matrix', type=Path, default=Path('nils_exm_matrix_surface.csv'))
    parser.add_argument('--out', type=Path)
    args = parser.parse_args()
    out = derive(args.pdf, args.matrix)
    if args.out:
        args.out.write_text(json.dumps(out, indent=2, ensure_ascii=False)+'\n',
                           encoding='utf8', newline='\n')
    print('Matched', out['matches'], 'nonzero dots. M08/M01 =', out['relative'][8]/out['relative'][1])
