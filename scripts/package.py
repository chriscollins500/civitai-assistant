"""Rebuild the published ZIP from the exact, reviewed plugin tree."""
import hashlib
import io
import json
from pathlib import Path
import sys
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

root = Path(__file__).resolve().parents[1]
source = root / "plugins"
receipt = json.loads((root / "release.json").read_bytes())
out = io.BytesIO()
with ZipFile(out, "w") as package:
    for key, digest in sorted(receipt["files"].items()):
        path = source / key
        if not path.resolve().is_relative_to((source / "civitai-assistant").resolve()) or path.is_symlink():
            raise ValueError("Invalid path")
        data = path.read_bytes()
        if hashlib.sha256(data).hexdigest() != digest:
            raise ValueError("Review changed file " + key)
        info = ZipInfo(key, (2026, 12, 28, 0, 0, 0))
        info.external_attr = 0o100644 << 16
        package.writestr(info, data, compress_type=ZIP_DEFLATED)

actual = hashlib.sha256(out.getvalue()).hexdigest()
if actual != receipt["sha256"]:
    raise ValueError("ZIP bytes differ. Check the compression runtime and source revision.")
print(actual)
if sys.argv[1:] == ["--write"]:
    with (root / ("civitai-assistant-" + receipt["version"] + ".zip")).open("xb") as dest:
        dest.write(out.getvalue())
elif sys.argv[1:]:
    raise SystemExit("Use --write to save the verified ZIP.")
