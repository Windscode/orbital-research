"""Solar incidence at the BepiColombo MPO origin for August 2026.

Python 3.11+, pip install numpy spiceypy. The script verifies the byte
digests below and the filenames against ESA's operational meta-kernel.
  python bepi_sun.py --cache kernels --output sun.json

No electrical performance, local shadowing, limb darkening, nonuniform cell
response or transformation to a particular solar cell is modelled. Position
and attitude kernels are different kinds of evidence. Times are individual
UTC noon samples, not day averages.
"""
import argparse
import hashlib
import json
from pathlib import Path
from urllib.request import urlopen

import numpy as np
import spiceypy as sp

HOST="https://spiftp.esac.esa.int/data/SPICE/BEPICOLOMBO/kernels/"
FILES = {
    "mk/bc_ops_v434_20261226_002.tm": "338da15774be9b2f7fb745fc513c89997adbbabbe72e59008c6fba9dd52cc248",
    "fk/bc_mpo_v41.tf": "7cbe5b75bdb2085e56b008ce98a57637fb27faad83abad322d45d168ab088459",
    "fk/bc_mtm_v12.tf": "a91531576bc92bf40c18b7720c98f3a7a959a380ca4588394369d3341a919462",
    "lsk/naif0012.tls": "678e32bdb5a744117a467cd9601cd6b373f0e9bc9bbde1371d5eee39600a039b",
    "sclk/bc_mpo_step_20261223.tsc": "f4ec191d998ba47300a57f003ee56756d1ce708432761a11fb3650963d92194b",
    "sclk/bc_mpo_fict_20181127.tsc": "eac8727ee22feea437206009f953a92f0190cb66ae3ac593016e54d8409b34ac",
    "ck/bc_mtm_sc_cruise_v02.bc": "4c9134143fabf1293cb5c617ac4e90319268088892ab537a38b41bfcff785aff",
    "ck/bc_mpo_sa_scm_20260801_20260831_s20260828_v01.bc": "64f76da40f6936e22c67872f0fcb61a6fb5fcebcc1ff914c30fdefb4f06a74fc",
    "ck/bc_mtm_sa_scm_20260801_20260831_s20260828_v01.bc": "cfcd7e91f77f94f6e7e2b23e61140e44643afba093a5cae3e290542f853f5cdf",
    "ck/bc_mpo_sc_scm_20260801_20260831_s20260828_v01.bc": "e25167e2610ba650fab6f6ef663c2c2b50708d5aef1417e8275c8057a17cc3ea",
    "spk/bc_mpo_fcp_00259_20181020_20270712_v02.bsp": "289c42be48f301b5628bb0b623d9c342e1e15b0cce3afa6a35a658d75fa806fd",
    "spk/de432s.bsp": "363f32e14f5255359ac32c4d38080cf28ab55564a5e16696a75f63394b666e9b",
}
RADIUS = 695700.0  # km, IAU 2015 Resolution B3
WINGS = ("MPO_SA", "MTM_SA+X", "MTM_SA-X")
NODES, WEIGHTS = np.polynomial.legendre.leggauss(160)


def acquire(folder, key):
    path = folder / Path(key).name
    if not path.is_file():
        print("Retrieving", key, flush=True)
        with urlopen(HOST + key, timeout=180) as response:
            data = response.read()
        if hashlib.sha256(data).hexdigest() != FILES[key]:
            raise ValueError("unexpected response for " + key)
        path.write_bytes(data)
    if hashlib.sha256(path.read_bytes()).hexdigest() != FILES[key]:
        raise ValueError("checksum mismatch for " + key)
    return str(path)


def incident(beta, alpha):
    """Irradiance of a uniform spherical cap onto a unit plane.

    Integrate polar rings of the apparent solar disk independently of the
    closed-form projected solid angle used in the browser. For points at
    angular distance r from the disk centre, n.s = a+b*cos(phi). Restrict
    azimuth to the visible half space n.s>0. The full face-on integral is
    pi*sin(alpha)**2. Split at the transition from full to partial rings.
    """
    total = 0.0
    x = min(abs(np.pi/2 - beta), alpha)
    for low, high in ((0, x), (x, alpha)):
        if high <= low:
            continue
        r = low + .5 * (high-low) * (NODES+1)
        a = np.cos(beta) * np.cos(r)
        b = np.sin(beta) * np.sin(r)
        arc = np.arccos(np.clip(-a/np.maximum(b, 1e-20), -1, 1))
        total += (high-low) * np.dot(WEIGHTS, (a*arc+b*np.sin(arc))*np.sin(r))
    return max(0, float(total/(np.pi*np.sin(alpha)**2)))


def sample(day):
    utc = f"2026-08-{day:02d}T12:00:00"
    et = sp.str2et(utc)
    # Compute apparent direction at -121, then rotate at the moment of
    # reception. No propagation between the MPO origin and the three wings.
    r, lt = sp.spkpos("SUN", et, "J2000", "CN+S", "-121")
    g, _ = sp.spkpos("SUN", et, "J2000", "NONE", "-121")
    rot = sp.pxform("J2000", "MPO_SPACECRAFT", et)
    sun = rot @ r
    geometric = rot @ g
    distance = np.linalg.norm(sun)
    radius = np.arcsin(RADIUS / distance)
    result = []
    for key in WINGS:
        n = sp.pxform(key, "MPO_SPACECRAFT", et)[:, 2].copy()
        beta = sp.vsep(n, sun)
        # Independent frame path: apparent vector in the array frame.
        direct = sp.pxform("J2000", key, et) @ r
        if abs(direct[2]/distance - np.cos(beta)) > 2e-12:
            raise ValueError("orientation mismatch " + key)
        result.append(dict(frame=key, normal=n.round(12).tolist(),
                           geometricDeg=round(np.degrees(sp.vsep(n, geometric)), 10),
                           betaDeg=round(np.degrees(beta), 10),
                           fraction=round(incident(beta, radius), 12)))
    return dict(utc=utc+"Z", sun=sp.vhat(sun).round(12).tolist(),
                distanceKm=round(distance, 5), lightTime=round(lt, 7),
                radiusDeg=round(np.degrees(radius), 10), wings=result)


def build(folder, output):
    folder.mkdir(exist_ok=True, parents=True)
    output.parent.mkdir(exist_ok=True, parents=True)
    try:
        paths = {k: acquire(folder, k) for k in FILES}
        manifest = Path(paths[next(iter(FILES))]).read_text(encoding="ascii")
        for key in list(FILES)[1:]:
            if key not in manifest:
                raise ValueError("unlisted kernel " + key)
            sp.furnsh(paths[key])
        rows = [sample(i) for i in range(1, 32)]
    finally:
        sp.kclear()
    data = dict(host=HOST, files=FILES, solarRadiusKm=RADIUS,
                observer=-121, correction="CN+S", reference="MPO_SPACECRAFT", days=rows)
    output.write_text(json.dumps(data, separators=(",", ":"), allow_nan=False)+"\n",
                      encoding="utf-8", newline="\n")
    print("Noon samples:", len(rows))
    print(rows[17])


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cache", type=Path, default=Path("kernels"))
    parser.add_argument("--output", type=Path, default=Path("sun.json"))
    args = parser.parse_args()
    build(args.cache, args.output)
