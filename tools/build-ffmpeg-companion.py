#!/usr/bin/env python3
"""Build a separate source-only WP-CLI companion archive; never install it."""
import hashlib
import json
import re
from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parents[1]
COMPANION = ROOT / "extras" / "ffmpeg-cli"
PLUGIN = ROOT / "plugin" / "roxyplayer-lite"


def main():
    version = json.loads((ROOT / "config" / "contract.json").read_text(encoding="utf-8"))["RELEASE_VERSION"]
    if not isinstance(version, str) or not re.fullmatch(r"[0-9]+\.[0-9]+\.[0-9]+", version):
        raise SystemExit("Invalid companion build version.")
    files = {
        "README.md": COMPANION / "README.md",
        "roxyplayer-ffmpeg-cli.php": COMPANION / "roxyplayer-ffmpeg-cli.php",
        **{name: PLUGIN / name for name in ("LICENSE.txt", "LICENSE-MIT.txt", "LICENSE-NOTICES.txt")},
    }
    output = ROOT / "dist" / f"roxyplayer-ffmpeg-cli-{version}.zip"
    output.parent.mkdir(exist_ok=True)
    checksum = output.with_name(output.name + ".sha256")
    with TemporaryDirectory(prefix=".roxyplayer-cli-build-", dir=output.parent) as stage:
        temporary = Path(stage) / output.name
        expected = []
        with ZipFile(temporary, "w") as archive:
            for name, path in sorted(files.items()):
                if path.is_symlink() or not path.is_file():
                    raise SystemExit("Invalid companion source: " + name)
                member = "roxyplayer-ffmpeg-cli/" + name
                expected.append(member)
                info = ZipInfo(member, (2026, 1, 1, 0, 0, 0))
                info.compress_type = ZIP_DEFLATED
                info.create_system = 3
                info.external_attr = 0o100644 << 16
                archive.writestr(info, path.read_bytes(), compress_type=ZIP_DEFLATED, compresslevel=9)
        with ZipFile(temporary) as archive:
            if archive.namelist() != expected or archive.testzip() is not None:
                raise SystemExit("Companion ZIP identity or integrity failure.")
        digest = hashlib.sha256(temporary.read_bytes()).hexdigest()
        temporary_checksum = Path(stage) / checksum.name
        temporary_checksum.write_text(f"{digest}  {output.name}\n", encoding="ascii")
        temporary.replace(output)
        temporary_checksum.replace(checksum)
    print(f"{output.name}: {output.stat().st_size} compressed bytes; SHA256 {digest}; {len(files)} files")


if __name__ == "__main__":
    main()
