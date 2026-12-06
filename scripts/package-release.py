"""Package the built site as a deterministic, commit-identified ZIP."""
import hashlib
from pathlib import Path
import subprocess
from zipfile import ZipFile, ZipInfo

root = Path(__file__).resolve().parents[1]
commit = subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=root, text=True).strip()
dist = root / "dist"
files = {p.relative_to(dist).as_posix(): p.read_bytes() for p in dist.rglob("*") if p.is_file()}
if "index.html" not in files:
    raise SystemExit("Run npm run build first")
files["LICENSE"] = (root / "LICENSE").read_bytes()
files["README.md"] = (root / "docs/release.md").read_bytes()
files["model.md"] = (root / "docs/model.md").read_bytes()
files["COMMIT"] = (commit + "\n").encode()
files["SHA256SUMS"] = "".join(
    f"{hashlib.sha256(contents).hexdigest()}  {name}\n" for name, contents in sorted(files.items())
).encode()
output = root / "release" / f"mercury-swarm-{commit}.zip"
output.parent.mkdir(exist_ok=True)
with ZipFile(output, "w") as archive:
    for name, contents in sorted(files.items()):
        # Constant entry timestamps and modes keep identical builds byte-for-byte comparable.
        info = ZipInfo(name)
        info.create_system = 3
        info.external_attr = 0o100644 << 16
        archive.writestr(info, contents)
print(output)
