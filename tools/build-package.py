#!/usr/bin/env python3
"""Package only production plugin sources with deterministic ZIP metadata."""
import hashlib
import re
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parents[1]
PLUGIN = ROOT / "plugin" / "roxyplayer-lite"


def main():
    header = (PLUGIN / "roxyplayer-lite.php").read_text(encoding="utf-8")
    match = re.search(r"^\s*\*\s+Version:\s+([0-9]+\.[0-9]+\.[0-9]+)\s*$", header, re.M)
    if not match:
        raise SystemExit("Missing plugin version.")
    version = match.group(1)
    readme = (PLUGIN / "readme.txt").read_text(encoding="utf-8")
    if f"Stable tag: {version}\n" not in readme:
        raise SystemExit("Version mismatch.")
    output = ROOT / "dist" / f"roxyplayer-lite-{version}.zip"
    output.parent.mkdir(exist_ok=True)
    total = 0
    with ZipFile(output, "w") as archive:
        for path in sorted(PLUGIN.rglob("*")):
            if not path.is_file():
                continue
            if path.is_symlink() or path.suffix not in {".php", ".svg", ".txt", ".json", ".js", ".css", ".png", ".webp", ".mo", ".po", ".md"}:
                raise SystemExit(f"Unexpected runtime file: {path.name}")
            data = path.read_bytes()
            info = ZipInfo(path.relative_to(PLUGIN.parent).as_posix(), (2026, 1, 1, 0, 0, 0))
            info.compress_type = ZIP_DEFLATED
            info.external_attr = 0o100644 << 16
            archive.writestr(info, data, compress_type=ZIP_DEFLATED, compresslevel=9)
            total += len(data)
    with ZipFile(output) as archive:
        if archive.testzip() is not None:
            raise SystemExit("ZIP integrity failure.")
        if "roxyplayer-lite/roxyplayer-lite.php" not in archive.namelist():
            raise SystemExit("Missing plugin entry point.")
    digest = hashlib.sha256(output.read_bytes()).hexdigest()
    print(f"{output.name}: {output.stat().st_size} compressed bytes; {total} source bytes; SHA256 {digest}")


if __name__ == "__main__":
    main()
