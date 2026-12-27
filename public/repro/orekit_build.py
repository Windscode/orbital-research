"""Inspect the published Orekit containers without importing Java classes.

Run with Python 3.10+ and the standard library:
  python orekit_build.py --cache jars --output orekit-build.json
Resolves two POMs and two JARs from Maven Central (~18 MB). Cache files are
verified before parsing. The check does not execute Orekit or assess accuracy.
"""
import argparse
import hashlib
import json
from pathlib import Path
import struct
from urllib.request import urlopen
from xml.etree import ElementTree
import zipfile

ROOT = "https://repo.maven.apache.org/maven2/org/orekit/orekit/"
HASHES = {
    "13.1.10": {
        "pom": "f6a15798ddc1b3699d22438f2bfe8e5af03738b7f8448d5ee3c540e65d41cb8f",
        "jar": "fa1bce7ce87ee53764597b139cd7f4cef0e6be851fd0e81878b4432853832f53",
    },
    "14.0": {
        "pom": "0b02008e50269df60507f93ed92402100dfc19ac687db3c79cebf035dc510bf2",
        "jar": "14a2095c1b946b1e320bd8a73cade00b14f2802a3dd06cc81aef3316b822b00f",
    },
}
SPEC = "https://docs.oracle.com/javase/specs/jvms/se21/html/jvms-4.html"
MAJOR_TO_SE = {52: 8, 65: 21}
EXAMPLE = "org/orekit/time/AbsoluteDate.class"


def inspect(cache, version):
    sources = {}
    for extension, digest in HASHES[version].items():
        filename = f"orekit-{version}.{extension}"
        source = ROOT + version + "/" + filename
        dest = cache / filename
        if not dest.is_file():
            with urlopen(source, timeout=60) as response:
                data = response.read()
            if hashlib.sha256(data).hexdigest() != digest:
                raise ValueError(f"Download differs: {source}")
            dest.write_bytes(data)
        if hashlib.sha256(dest.read_bytes()).hexdigest() != digest:
            raise ValueError(f"Unexpected cached bytes: {filename}")
        sources[extension] = dict(url=source, sha256=digest, bytes=dest.stat().st_size)

    pom = ElementTree.parse(cache / f"orekit-{version}.pom")
    props = pom.find("{*}properties")
    java = props.findtext("{*}orekit.compiler.release") or props.findtext("{*}orekit.compiler.target")
    hip = props.findtext("{*}orekit.hipparchus.version")
    with zipfile.ZipFile(cache / f"orekit-{version}.jar") as jar:
        files = sorted(f for f in jar.namelist() if f.startswith("org/orekit/") and f.endswith(".class"))
        histogram = {}
        for name in files:
            with jar.open(name) as f:
                magic, minor, major = struct.unpack(">IHH", f.read(8))
            if magic != 0xCAFEBABE or minor != 0:
                raise ValueError(name)
            histogram[major] = histogram.get(major, 0) + 1
        header = jar.read(EXAMPLE)[:8]
        major = int.from_bytes(header[6:8], "big")
        if len(histogram) != 1 or MAJOR_TO_SE[major] != int(java.removeprefix("1.")):
            raise ValueError(f"Check target and class versions: {histogram}, {java}")
    return dict(version=version, hipparchus=hip, target=java, java=MAJOR_TO_SE[major],
                classes=len(files), major=major, header=header.hex(" "), sources=sources)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cache", type=Path, default=Path("jars"))
    parser.add_argument("--output", type=Path, default=Path("orekit-build.json"))
    args = parser.parse_args()
    args.cache.mkdir(parents=True, exist_ok=True)
    result = dict(spec=SPEC, example=EXAMPLE,
                  builds=[inspect(args.cache, v) for v in HASHES])
    args.output.write_text(json.dumps(result, indent=2) + "\n", encoding="utf-8", newline="\n")
    for b in result["builds"]:
        print(b["version"], b["classes"], b["header"], "SE", b["java"])
