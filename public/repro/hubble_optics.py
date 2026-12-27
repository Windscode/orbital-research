"""Reproduce a two-mirror, on-axis meridional ray check of the HST OTA.

Run with Python >= 3.9. No dependencies or network required.
Sources
  NASA, The Hubble Space Telescope Optical Systems Failure Report (1990),
  Appendix E, Tables E-1 and E-2. https://ntrs.nasa.gov/citations/19910003124
  Lallo (2012), Fig. 3 and Table 1. https://doi.org/10.1117/1.OE.51.1.011011

Metric dimensions. Primary vertex at axial coordinate z=0. The secondary
vertex is at z=separation. Incoming light travels along -z, back focus at
z=-1.5. Both sag surfaces rise toward +z for increasing radius. The signed
transverse coordinate is positive on the incident side of the axis.

These are two historical prescriptions as tabulated in 1990. Later estimates
of the primary conic differ. This is not a fitted flight prescription, nor a
model of the diffraction PSF, COSTAR or an instrument's corrective optics.
"""
from math import atan, hypot, sin, sqrt, cos
import json

# R_primary, K_primary, |R_secondary|, K_secondary, separation (m).
TABLES = {
    "E-1": (11.040, -1.0022985, 1.358, -1.496, 4.906072),
    "E-2": (11.04170, -1.013236, 1.358065, -1.496, 4.906888),
}


def sag(x, r, conic):
    return x * x / (r + sqrt(r * r - (1 + conic) * x * x))


def slope(x, r, conic):
    return x / sqrt(r * r - (1 + conic) * x * x)


def trace(x, prescription):
    r1, k1, r2, k2, separation = prescription
    z1 = sag(x, r1, k1)
    # Solve x2 = x - tan(2 alpha) * (z2 - z1) for the exact second hit.
    angle = 2 * atan(slope(x, r1, k1))
    tangent = sin(angle) / cos(angle)
    x2 = x - tangent * (separation - z1)
    for _ in range(8):
        error = x2 - x + tangent * (separation + sag(x2, r2, k2) - z1)
        x2 -= error / (1 + tangent * slope(x2, r2, k2))
    z2 = separation + sag(x2, r2, k2)
    assert abs(x2 - (x - tangent * (z2 - z1))) < 1e-12
    assert 0 < x2 < 0.281 / 2
    beta = angle - 2 * atan(slope(x2, r2, k2))
    dz = cos(beta)
    dx = sin(beta)
    assert abs(hypot(dx, dz) - 1) < 1e-12
    hole = x2 - z2 * dx / dz
    assert 0 < hole < 0.6 / 2
    return {
        "primary_hit_mm": x * 1e3,
        "secondary_hit_mm": round(x2 * 1e3, 6),
        "return_at_primary_vertex_plane_mm": round(hole * 1e3, 6),
        "transverse_at_minus_1p5_m_um": round((hole - 1.5 * dx / dz) * 1e6, 6),
        "axis_intercept_mm": round((z2 - x2 * dz / dx) * 1e3, 6),
    }


def check():
    output = {}
    for key, prescription in TABLES.items():
        rays = [trace(x, prescription) for x in (0.4, 0.6, 0.8, 1.0, 1.2)]
        output[key] = {
            "rays": rays,
            "edge_minus_inner_axis_intercept_mm":
                round(rays[-1]["axis_intercept_mm"] - rays[0]["axis_intercept_mm"], 6)
        }
    return output


if __name__ == "__main__":
    print(json.dumps(check(), indent=2))
