"""Re-read the public LASP packet stream, XTCE dictionary and version 01 daily product.
Place ctim-2021.ccsds, ctim-xtce.xml, and ctim-l3-daily.txt beside this script.
python verify.py --csv decoded.csv   (no third-party dependencies)
"""
import argparse
import collections
import csv
import hashlib
import struct
import xml.etree.ElementTree as ET
from pathlib import Path

HERE = Path(__file__).resolve().parent
HASHES = {
    "ctim-2021.ccsds": "c6ecdf8325d290dc42c2dd093c8d5b3280d2eeec5af8a1018e1133be17f140e0",
    "ctim-xtce.xml": "de779a36abfff7d213f507781550752fbbf778b6949a9759ed86e3d009281cec",
    "ctim-l3-daily.txt": "988e13664fae95fb00fca89e590717fb9f12d71fcb52258e432ac1b938f9ecfc",
}
FIELDS = {
    1: ("ana_zynq_temp", "ana_proc_temp", "sw_major_version", "sw_minor_version", "sw_ccd_frame_id"),
    32: ("img_state", "img_currprocType", "img_biasStatus_0", "img_biasStatus_15", "packet_checksum"),
    34: ("img_frame_id_bin2d", "img_expose_actual_bin2d", "img_ccd_temp_bin2d", "img_rad_temp_bin2d"),
}
COMMON = ("PKT_APID", "SEQ_CTR", "PKT_LEN", "SHCOARSE", "SHFINE")


def original(name):
    data = (HERE / name).read_bytes()
    assert hashlib.sha256(data).hexdigest() == HASHES[name], name
    return data


def layouts(xml):
    root = ET.fromstring(xml)
    for item in root.iter():
        item.tag = item.tag.rsplit("}", 1)[-1]
    types = {item.get("name"): item for item in root.find(".//ParameterTypeSet")}
    params = {item.get("name"): item.get("parameterTypeRef") for item in root.find(".//ParameterSet")}
    containers = {item.get("name"): item for item in root.find(".//ContainerSet")}
    result = {}
    for apid in FIELDS:
        layout, offset = {}, 0
        specific = containers[f"APID_{apid}_Packet"]
        base = specific.find("BaseContainer")
        assert base.find(".//Comparison").attrib == {"parameterRef": "PKT_APID", "value": str(apid)}
        for container in (containers[base.get("containerRef")], specific):
            for entry in container.find("EntryList"):
                name = entry.get("parameterRef")
                encoding = types[params[name]][0]
                assert entry.tag == "ParameterRefEntry" and not len(entry)
                width = int(encoding.get("sizeInBits"))
                if name in COMMON + FIELDS[apid]:
                    assert encoding.get("encoding") in ("unsigned", "twosComplement")
                    layout[name] = [offset, width, encoding.get("encoding") == "twosComplement"]
                offset += width
        result[apid] = {"fields": layout, "definedBits": offset}
    return result


def decode(blob, layout):
    counts, rows, start, index = collections.Counter(), [], 0, 0
    while start < len(blob):
        ident, seq, length = struct.unpack_from(">HHH", blob, start)
        apid, end = ident & 2047, start + length + 7
        assert (ident >> 12) == 0 and end <= len(blob)
        counts[apid] += 1
        if apid in layout:
            size = (end - start) * 8
            bits = int.from_bytes(blob[start:end], "big")
            for name, (offset, width, signed) in layout[apid]["fields"].items():
                value = (bits >> (size - offset - width)) & ((1 << width) - 1)
                if signed and value >= 1 << (width - 1):
                    value -= 1 << width
                rows.append((index, start, apid, seq & 16383, name, offset, width, value))
        start, index = end, index + 1
    assert index == 1499 and counts[1] == counts[32] == 104 and counts[34] == 1
    return counts, rows


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--csv", type=Path)
    args = parser.parse_args()
    dictionary = layouts(original("ctim-xtce.xml"))
    counts, rows = decode(original("ctim-2021.ccsds"), dictionary)
    print("APID packet counts:", sorted(counts.items()))
    print("APID 1/32/34 dictionary lengths in bits:", [v["definedBits"] for v in dictionary.values()])
    reference = {(i, name): value for i, _, _, _, name, _, _, value in rows}
    assert reference[0, "ana_zynq_temp"] == 7527
    assert reference[159, "SHCOARSE"] == 481168702
    print("Stream packet 0 / ana_zynq_temp:", reference[0, "ana_zynq_temp"])
    daily = [line.split() for line in original("ctim-l3-daily.txt").decode("ascii").splitlines()
             if line.strip() and not line.lstrip().startswith(";")]
    valid = [day for day in daily if float(day[4]) > 0 and float(day[9]) > 0]
    assert len(daily) == 515 and len(valid) == 225 and valid[0][0].startswith("20220805")
    print("Daily rows / positive pairs:", len(daily), len(valid))
    print("First positive daily pair (1 AU, Earth distance; W/m^2):", valid[0][4], valid[0][9])
    if args.csv:
        with args.csv.open("w", newline="", encoding="utf-8") as file:
            writer = csv.writer(file)
            writer.writerow(("stream_index_zero_based", "file_offset", "apid", "sequence", "parameter", "bit_start", "width", "raw"))
            writer.writerows(rows)


if __name__ == "__main__":
    main()
