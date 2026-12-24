#!/usr/bin/env python3
"""Exact production archive inventory; development-only, not a runtime test."""
import json
from pathlib import Path

MANIFEST = Path(__file__).resolve().parents[1] / "config" / "runtime-files.json"


def runtime_files():
    names = json.loads(MANIFEST.read_text(encoding="utf-8"))
    if not isinstance(names, list) or not names or any(
        not isinstance(name, str) or not name or "\\" in name
        or any(part in {"", ".", ".."} or part.startswith(".") for part in name.split("/"))
        for name in names
    ):
        raise SystemExit("Invalid runtime manifest.")
    if names != sorted(set(names)) or "djroxyplayer-lite.php" not in names:
        raise SystemExit("Invalid or duplicate production paths.")
    return set(names)
