"""Compare a hosted simulator with a locally trusted release ZIP."""
import argparse
import hashlib
from urllib.parse import urljoin
from urllib.request import urlopen
from zipfile import ZipFile

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("archive", help="ZIP from the CI build of the intended revision")
parser.add_argument("address", help="Simulator directory URL, including its trailing slash")
args = parser.parse_args()
if not args.address.endswith("/"):
    parser.error("the simulator directory URL must end in /")

with ZipFile(args.archive) as archive:
    paths = {name: name for name in archive.namelist()}
    paths[""] = "index.html"
    for path, name in paths.items():
        expected = hashlib.sha256(archive.read(name)).digest()
        with urlopen(urljoin(args.address, path), timeout=20) as response:
            actual = hashlib.file_digest(response, "sha256").digest()
        if actual != expected:
            raise SystemExit(f"Different bytes served at {urljoin(args.address, path)} (expected {name})")
    print(f"Verified {len(archive.namelist())} served files and the directory entry point for {archive.read('COMMIT').decode().strip()}")
