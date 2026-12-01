"""Run with Python 3 from any directory. Decode the archived EIT images without FITS libraries."""
import array
import gzip
import hashlib
import json
import pathlib
import sys
import urllib.request


def decode(raw):
    header = {}
    for offset in range(0, len(raw), 80):
        card = raw[offset:offset + 80].decode("ascii")
        key = card[:8].strip()
        if key == "END":
            start = ((offset + 80 + 2879) // 2880) * 2880
            break
        if card[8:10] == "= ":
            value = card[10:].strip()
            header[key] = (value[1:value.index("'", 1)].strip() if value.startswith("'")
                           else value.split("/")[0].strip())
    assert header["BITPIX"] == "16" and header["NAXIS"] == "2"
    assert float(header.get("BSCALE", 1)) == 1 and float(header.get("BZERO", 0)) == 0
    width, height = int(header["NAXIS1"]), int(header["NAXIS2"])
    pixels = array.array("h")
    pixels.frombytes(raw[start:start + width * height * 2])
    if sys.byteorder == "little":
        pixels.byteswap()
    return header, pixels


if __name__ == "__main__":
    folder = pathlib.Path(__file__).resolve().parent
    for frame in json.loads((folder / "frames.json").read_text(encoding="utf-8")):
        local = folder / (frame["id"] + ".fts.gz")
        if local.exists():
            raw = gzip.decompress(local.read_bytes())
        elif "--fetch" in sys.argv:
            url = "https://lasco-www.nrl.navy.mil/lz/level_05/981013/c4/" + frame["id"] + ".fts"
            with urllib.request.urlopen(url, timeout=45) as response:
                raw = response.read()
        else:
            raise SystemExit("Missing " + local.name + ". Use --fetch to check the NRL original.")
        assert hashlib.sha256(raw).hexdigest() == frame["sha256"]
        header, pixels = decode(raw)
        zeros = {i for i, value in enumerate(pixels) if value == 0}
        tiles = {y * int(header["NAXIS1"]) + x for col, row in frame["zeroTiles"]
                 for y in range(row, row + 32) for x in range(col, col + 32)}
        assert tiles == zeros and len(zeros) == frame["zeros"] == int(header["DATAZER"])
        assert header["SECTOR"] == frame["sector"] and header["TIME-OBS"] == frame["time"]
        assert float(header["EXPTIME"]) == frame["exposure"]
        print(frame["id"], header["TIME-OBS"], header["SECTOR"], "zero pixels:", len(zeros))
