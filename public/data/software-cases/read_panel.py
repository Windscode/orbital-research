"""Read the supplied SI BDF deck with pyNastran 1.4.1. Use Python 3.12."""

import json
import sys
from pathlib import Path

from pyNastran.bdf.bdf import read_bdf
from pyNastran.bdf.mesh_utils.mass_properties import mass_properties


def inspect(path):
    model = read_bdf(path, xref=True, debug=False)
    element = model.elements[101]
    prop = model.properties[element.Pid()]
    mass, center, _ = mass_properties(model)
    return {
        "elementId": int(element.eid),
        "propertyId": int(prop.pid),
        "materialId": int(prop.Mid1()),
        "areaM2": float(element.Area()),
        "thicknessM": float(prop.t),
        "densityKgM3": float(prop.mid1_ref.rho),
        "massKg": float(mass),
        "centroidM": [float(value) for value in center],
    }


if __name__ == "__main__":
    deck = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).with_name("instrument-panel.bdf")
    print(json.dumps(inspect(deck), indent=2))
