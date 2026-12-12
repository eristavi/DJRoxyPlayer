#!/usr/bin/env python3
"""Reject unscoped production CSS selectors, animations, and common global JS writes."""
import re
from pathlib import Path

root = Path(__file__).resolve().parents[1] / "plugin" / "roxyplayer-lite" / "assets"
for path in root.glob("*.css"):
    text = re.sub(r"/\*.*?\*/", "", path.read_text(), flags=re.S)
    # Named keyframes are global by nature; permit only the owned namespace.
    for animation in re.finditer(r"@keyframes\s+([^\s{]+)\s*\{", text):
        if not animation.group(1).startswith("roxyplayer-"):
            raise SystemExit(f"Unscoped keyframe in {path.name}")
    text = re.sub(r"@keyframes\s+roxyplayer-[\w-]+\s*\{(?:[^{}]|\{[^{}]*\})*\}", "", text)
    scope = ".roxyplayer-engine" if path.name == "engine.css" else ".roxyplayer-root"
    for match in re.finditer(r"([^{}]+)\{", text):
        selector = match.group(1).strip()
        if selector.startswith("@media") or selector.startswith("@container roxyplayer-"):
            continue
        if not selector.startswith(scope):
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
        if any(not part.strip().startswith(scope) for part in parts):
            raise SystemExit(f"Unscoped selector list in {path.name}: {selector}")
    if path.name == "engine.css" and re.search(r"--(?!roxyplayer-)[a-z][\w-]*", text):
        raise SystemExit("Engine custom property is not namespaced.")
    print(f"Scoped CSS: {path.name}")
for path in root.glob("*.js"):
    text = path.read_text()
    if re.search(r"\b(?:window|document|globalThis)\.[\w.]+\s*=(?!=)|\.prototype\.[\w]+\s*=(?!=)", text):
        raise SystemExit(f"Global modification in {path.name}")
    print(f"JS namespace check: {path.name}")
