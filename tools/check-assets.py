#!/usr/bin/env python3
"""Reject unscoped production CSS selectors, animations, and common global JS writes."""
import re
from pathlib import Path

root = Path(__file__).resolve().parents[1] / "plugin" / "djroxyplayer-lite" / "assets"
# Exact owned roots introduced by the approved Studio, Gutenberg and queue batches.
# Never permit arbitrary WordPress or document selectors.
SCOPES = {
    "engine.css": (".djroxyplayer-engine",),
    "playlists.css": (".djroxyplayer-root",),
    "admin.css": (".djroxyplayer-admin",),
    "settings.css": (".djroxyplayer-settings",),
    "waveform-queue.css": ("#djroxyplayer-waveform-queue",),
    "block.css": (".djroxyplayer-launcher", ".wp-block-djroxyplayer-single-player",
                  ".wp-block-djroxyplayer-playlist-player", ".wp-block-djroxyplayer-popout-player"),
    "block-editor.css": (".djroxyplayer-block-inspector", ".djroxyplayer-block-url-modal",
                         ".djroxyplayer-block-playlist-modal", ".wp-block-djroxyplayer-single-player",
                         ".wp-block-djroxyplayer-playlist-player", ".wp-block-djroxyplayer-popout-player"),
}


def split_selectors(selector):
    depth = 0
    quote = None
    escaped = False
    parts = [""]
    for char in selector:
        if escaped:
            parts[-1] += char
            escaped = False
            continue
        if char == "\\":
            escaped = True
        elif quote:
            if char == quote:
                quote = None
        elif char in "'\"":
            quote = char
        elif char in "([":
            depth += 1
        elif char in ")]":
            depth -= 1
        elif char == "," and depth == 0:
            parts.append("")
            continue
        parts[-1] += char
    if depth or quote or escaped:
        raise ValueError("Unbalanced selector")
    return [part.strip() for part in parts]


def scoped(selector, roots):
    # A leading :is()/:where() is scoped only if every alternative is owned.
    if selector.startswith((":is(", ":where(")):
        start = selector.index("(")
        depth = 1
        for index in range(start + 1, len(selector)):
            if selector[index] == "(":
                depth += 1
            elif selector[index] == ")":
                depth -= 1
                if depth == 0:
                    return all(scoped(part, roots) for part in split_selectors(selector[start + 1:index]))
        return False
    return any(re.match(re.escape(scope) + r"(?![\w-])", selector) for scope in roots)


for path in root.glob("*.css"):
    text = re.sub(r"/\*.*?\*/", "", path.read_text(), flags=re.S)
    for animation in re.finditer(r"@keyframes\s+([^\s{]+)\s*\{", text):
        if not animation.group(1).startswith("djroxyplayer-"):
            raise SystemExit(f"Unscoped keyframe in {path.name}")
    text = re.sub(r"@keyframes\s+djroxyplayer-[\w-]+\s*\{(?:[^{}]|\{[^{}]*\})*\}", "", text)
    if path.name not in SCOPES:
        raise SystemExit(f"Missing explicit owned scope for {path.name}")
    for match in re.finditer(r"([^{}]+)\{", text):
        selector = match.group(1).strip()
        if selector.startswith(("@media", "@supports", "@container djroxyplayer-")):
            continue
        if not all(scoped(part, SCOPES[path.name]) for part in split_selectors(selector)):
            raise SystemExit(f"Unscoped selector in {path.name}: {selector}")
    # WordPress supplies its native admin accent; only read that external
    # property, never define or override it. All other properties stay owned.
    if re.search(r"--(?!djroxyplayer-)[a-z][\w-]*\s*:", text):
        raise SystemExit(f"Unnamespaced custom property declaration in {path.name}")
    references = set(re.findall(r"--(?!djroxyplayer-)[a-z][\w-]*", text))
    allowed = {"--wp-admin-theme-color"} if path.name in {"playlists.css", "settings.css"} else set()
    if references - allowed:
        raise SystemExit(f"Unnamespaced custom property reference in {path.name}: {references - allowed}")
    print(f"Scoped CSS: {path.name}")
for path in root.glob("*.js"):
    text = path.read_text()
    # The two existing, owned admin flags coordinate mutually exclusive
    # manual and automatic generation. Permit only these exact writes in
    # their owning modules; all other global/prototype writes remain errors.
    owned_flags = {
        "waveform-queue.js": "window.djroxyplayerAutoWaveformBusy",
        "waveforms-admin.js": "window.djroxyplayerManualWaveformBusy",
    }
    for match in re.finditer(r"\b(?:window|document|globalThis)\.[\w.]+\s*=(?!=)|\.prototype\.[\w]+\s*=(?!=)", text):
        if match.group(0).rsplit("=", 1)[0].strip() != owned_flags.get(path.name):
            raise SystemExit(f"Global modification in {path.name}: {match.group(0)}")
    print(f"JS namespace check: {path.name}")
