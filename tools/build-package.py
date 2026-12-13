#!/usr/bin/env python3
"""Build a versioned, source-only plugin ZIP and checksum; no runtime tests."""
import hashlib
import re
import runpy
from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parents[1]
PLUGIN = ROOT / "plugin" / "roxyplayer-lite"

ROOT_FILES = {
    "roxyplayer-lite.php", "uninstall.php", "readme.txt",
    "LICENSE.txt", "LICENSE-MIT.txt", "LICENSE-NOTICES.txt",
}
BLOCK_FILES = {
    "blocks/single-player/block.json",
    "blocks/playlist-player/block.json",
    "blocks/popout-player/block.json",
}
DIRECTORIES = {"assets", "includes", "views", "blocks"} | {
    str(Path(name).parent.as_posix()) for name in BLOCK_FILES
}
REQUIRED = ROOT_FILES | BLOCK_FILES | {
    "assets/engine.js", "assets/engine.css", "assets/brand.svg", "assets/contract.js",
    "assets/engine-messages.js", "includes/class-messages.php",
    "assets/media-utils.js", "assets/media-io.js", "assets/mp3-layout.js",
    "assets/engine-player-events.js", "assets/engine-player-render.js",
    "assets/engine-player-transport.js", "assets/engine-player-analysis.js",
    "assets/engine-player-scratch.js", "assets/engine-tracks.js",
    "assets/engine-launcher-controller.js", "assets/engine-artwork.js",
    "assets/engine-appearance.js", "assets/engine-view.js",
    "assets/engine-launcher.js", "assets/engine-popup.js",
    "assets/engine-analysis.js", "assets/engine-media.js", "assets/engine-waveform.js",
    "assets/engine-scratch-rolling.js", "assets/engine-scratch-worker.js", "assets/waveform-mp3-worker.js",
    "includes/class-engine.php", "includes/class-lifecycle.php", "includes/class-contract.php",
    "views/popout.php",
}


def runtime_file(path):
    """Allow only the explicit current production layout, never a repo ZIP."""
    rel = path.relative_to(PLUGIN)
    name = rel.as_posix()
    if name in ROOT_FILES or name in BLOCK_FILES:
        return True
    if len(rel.parts) != 2 or any(part.startswith(".") for part in rel.parts):
        return False
    if rel.parts[0] in {"includes", "views"}:
        return path.suffix == ".php"
    return rel.parts[0] == "assets" and path.suffix in {
        ".js", ".css", ".svg", ".png", ".webp",
    }


def inventory():
    if PLUGIN.is_symlink() or not PLUGIN.is_dir():
        raise SystemExit("Invalid plugin source directory.")
    files = []
    for path in sorted(PLUGIN.rglob("*")):
        name = path.relative_to(PLUGIN).as_posix()
        if path.is_symlink():
            raise SystemExit(f"Symlink not permitted: {name}")
        if path.is_dir():
            if name not in DIRECTORIES:
                raise SystemExit(f"Unexpected runtime directory: {name}")
            continue
        if not path.is_file() or not runtime_file(path):
            raise SystemExit(f"Unexpected runtime file: {name}")
        files.append(path)
    missing = REQUIRED - {path.relative_to(PLUGIN).as_posix() for path in files}
    if missing:
        raise SystemExit("Missing required runtime files: " + ", ".join(sorted(missing)))
    return files


def main():
    # Package identity guard: do not ship mismatched generated configuration or
    # cache-versioned modules. This is not a lint/runtime acceptance gate.
    runpy.run_path(str(ROOT / "tools" / "sync-contract.py"))["synchronize"](check=True)
    files = inventory()
    header = (PLUGIN / "roxyplayer-lite.php").read_text(encoding="utf-8")
    match = re.search(r"^\s*\*\s+Version:\s+([0-9]+\.[0-9]+\.[0-9]+)\s*$", header, re.M)
    if not match:
        raise SystemExit("Missing plugin version.")
    version = match.group(1)
    readme = (PLUGIN / "readme.txt").read_text(encoding="utf-8")
    tags = re.findall(r"^Stable tag:\s*([0-9]+\.[0-9]+\.[0-9]+)\s*$", readme, re.M)
    if tags != [version]:
        raise SystemExit("Version mismatch.")
    output = ROOT / "dist" / f"roxyplayer-lite-{version}.zip"
    output.parent.mkdir(exist_ok=True)
    checksum = output.with_name(output.name + ".sha256")
    expected = [path.relative_to(PLUGIN.parent).as_posix() for path in files]
    total = 0

    # A failed build never replaces the previous complete ZIP. The staging
    # directory is outside the runtime tree and removed even after failure.
    with TemporaryDirectory(prefix=".roxyplayer-build-", dir=output.parent) as stage:
        temporary = Path(stage) / output.name
        with ZipFile(temporary, "w") as archive:
            for path, name in zip(files, expected):
                data = path.read_bytes()
                info = ZipInfo(name, (2026, 1, 1, 0, 0, 0))
                info.compress_type = ZIP_DEFLATED
                info.create_system = 3
                info.external_attr = 0o100644 << 16
                archive.writestr(info, data, compress_type=ZIP_DEFLATED, compresslevel=9)
                total += len(data)
        with ZipFile(temporary) as archive:
            if archive.namelist() != expected or archive.testzip() is not None:
                raise SystemExit("ZIP identity or integrity failure.")
        digest = hashlib.sha256(temporary.read_bytes()).hexdigest()
        temporary_checksum = Path(stage) / checksum.name
        temporary_checksum.write_text(f"{digest}  {output.name}\n", encoding="ascii")
        temporary.replace(output)
        temporary_checksum.replace(checksum)

    print(f"{output.name}: {output.stat().st_size} compressed bytes; "
          f"{total} source bytes; SHA256 {digest}; {len(files)} files")


if __name__ == "__main__":
    main()
