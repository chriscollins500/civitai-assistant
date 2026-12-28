"""Rebuild the published ZIP from the exact, reviewed plugin tree."""
import hashlib
import io
import json
import re
from pathlib import Path
import sys
from zipfile import ZIP_DEFLATED, ZIP_STORED, ZipFile, ZipInfo

root = Path(__file__).resolve().parents[1]
source = root / "plugins"
receipt = json.loads((root / "release.json").read_bytes())
version = json.loads((root / "package.json").read_bytes())["version"]
if not re.fullmatch(r"(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)", version, re.ASCII):
    raise ValueError("Expected a stable version")
prepare = sys.argv[1:] == ["--prepare"]
if prepare:
    if tuple(map(int, version.split("."))) <= tuple(map(int, receipt["version"].split("."))):
        raise ValueError("Bump package.json before preparing a new version")
    receipt["version"] = version
elif version != receipt["version"] or sys.argv[1:] not in ([], ["--write"]):
    raise ValueError("Check the version and use --prepare, --write or no arguments")
legacy = version == "1.1.0"
out = io.BytesIO()
with ZipFile(out, "w") as package:
    for key, digest in sorted(receipt["files"].items()):
        path = source / key
        if not path.resolve().is_relative_to((source / "civitai-assistant").resolve()) or path.is_symlink():
            raise ValueError("Invalid path")
        data = path.read_bytes()
        if prepare:
            receipt["files"][key] = hashlib.sha256(data).hexdigest()
        elif hashlib.sha256(data).hexdigest() != digest:
            raise ValueError("Review changed file " + key)
        info = ZipInfo(key, (2026, 12, 28, 0, 0, 0))
        info.external_attr = 0o100644 << 16
        if not legacy:
            info.create_system = 3
        package.writestr(info, data, compress_type=ZIP_DEFLATED if legacy else ZIP_STORED)
    if not legacy:
        info = ZipInfo("civitai-assistant/LICENSE", (2026, 12, 28, 0, 0, 0))
        info.create_system = 3
        info.external_attr = 0o100644 << 16
        package.writestr(info, (root / "LICENSE").read_bytes())

actual = hashlib.sha256(out.getvalue()).hexdigest()
if prepare:
    receipt["sha256"] = actual
    (root / "release.json").write_text(json.dumps(receipt, indent=2) + "\n", encoding="utf-8", newline="\n")
elif actual != receipt["sha256"]:
    raise ValueError("ZIP bytes differ. Check the compression runtime and source revision.")
print(actual)
if sys.argv[1:] == ["--write"]:
    with (root / ("civitai-assistant-" + receipt["version"] + ".zip")).open("xb") as dest:
        dest.write(out.getvalue())
