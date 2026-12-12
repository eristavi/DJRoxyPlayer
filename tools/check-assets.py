#!/usr/bin/env python3
"""Reject unscoped production CSS selectors and common global JS writes."""
import re
from pathlib import Path

root = Path(__file__).resolve().parents[1] / "plugin" / "roxyplayer-lite" / "assets"
for path in root.glob("*.css"):
    text = re.sub(r"/\*.*?\*/", "", path.read_text(), flags=re.S)
    # Foundation stylesheet uses ordinary rules and media blocks, no keyframes.
    for match in re.finditer(r"([^{}]+)\{", text):
        selector = match.group(1).strip()
        if selector.startswith("@media"):
            continue
        if not selector.startswith(".roxyplayer-root"):
            raise SystemExit(f"Unscoped rule in {path.name}: {selector}")
        depth = 0
        parts = [""]
        for char in selector:
            if char in "([":
                depth += 1
            elif char in ")]":
                depth -= 1
            if char == "," and depth == 0:
                parts.append("")
            else:
                parts[-1] += char
        if any(not part.strip().startswith(".roxyplayer-root") for part in parts):
            raise SystemExit(f"Unscoped selector list in {path.name}: {selector}")
    print(f"Scoped CSS: {path.name}")
for path in root.glob("*.js"):
    text = path.read_text()
    if re.search(r"\b(?:window|document|globalThis)\.[\w.]+\s*=(?!=)|\.prototype\.[\w]+\s*=(?!=)", text):
        raise SystemExit(f"Global modification in {path.name}")
    print(f"JS namespace check: {path.name}")
