#!/usr/bin/env python3
"""Synchronize generated release/configuration source; no runtime dependency."""
import argparse
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PLUGIN = ROOT / "plugin" / "djroxyplayer-lite"
SOURCE = ROOT / "config" / "contract.json"
DESIGN = ROOT / "config" / "design-tokens.json"
MESSAGES = ROOT / "config" / "messages.json"
PHP = PLUGIN / "includes" / "class-contract.php"
JS = PLUGIN / "assets" / "contract.js"


def php_value(value, level=1):
    if isinstance(value, dict):
        keys = [php_value(key) for key in value]
        width = max((len(key) for key in keys), default=0)
        return "array(\n" + "".join(
            "\t" * (level + 1) + php_value(key).ljust(width) + " => "
            + php_value(item, level + 1) + ",\n"
            for key, item in value.items()
        ) + "\t" * level + ")"
    if isinstance(value, list):
        return "array( " + ", ".join(map(php_value, value)) + " )"
    if isinstance(value, str):
        return "'" + value.replace("\\", "\\\\").replace("'", "\\'") + "'"
    if isinstance(value, bool):
        return "true" if value else "false"
    return str(value)


def js_value(value):
    encoded = json.dumps(value, ensure_ascii=True, separators=(",", ":"))
    return "Object.freeze(" + encoded + ")" if isinstance(value, (dict, list)) else encoded


def replace_one(source, pattern, replacement, name):
    changed, count = re.subn(pattern, replacement, source, flags=re.M)
    if count != 1:
        raise SystemExit("Cannot synchronize " + name)
    return changed


def design_sources(defaults, outputs):
    """Emit only marked, owned token declarations and the existing palette."""
    design = json.loads(DESIGN.read_text(encoding="utf-8"))
    tokens = design["tokens"]
    scopes = design["scopes"]
    palettes = design["playerPalettes"]
    expected_files = {
        "admin.css", "block-editor.css", "block.css", "engine.css",
        "playlists.css", "settings.css", "waveform-queue.css",
    }
    expected_palette_keys = {
        "player-bg", "player-deep", "player-surface", "player-line",
        "player-text", "player-muted", "wave-idle", "player-hover",
    }
    if set(scopes) != expected_files or set(palettes) != {"dark", "light"}:
        raise SystemExit("Unexpected design token file or palette inventory.")
    if any(set(palette) != expected_palette_keys or
           any(not isinstance(value, str) or not re.fullmatch(r"#[a-fA-F0-9]{6}", value)
               for value in palette.values()) for palette in palettes.values()):
        raise SystemExit("Invalid player palette definitions.")
    if any(not re.fullmatch(r"[a-z][a-z0-9-]*", name) or
           not isinstance(value, str) or not value.strip() or
           re.search(r"[;{}\r\n]", value) for name, value in tokens.items()):
        raise SystemExit("Invalid design token definition.")
    ink = design["playerBeforeMountAccentInk"]
    if not isinstance(ink, str) or not re.fullmatch(r"#[a-fA-F0-9]{6}", ink):
        raise SystemExit("Invalid initial player accent ink.")
    # Keep the pre-mount appearance independent of JavaScript and preserve
    # the runtime palette/contrast overrides applied to each player instance.
    fallback = {
        "accent": defaults["accent"].lower(),
        "radius": str(defaults["cornerRadius"]) + "px",
        "wave-height": str(defaults["waveHeight"]) + "px",
        **palettes["dark"],
        "wave-fill": defaults["accent"].lower(),
        "accent-ink": ink,
    }
    start = "/* BEGIN GENERATED DJROXYPLAYER DESIGN TOKENS */"
    end = "/* END GENERATED DJROXYPLAYER DESIGN TOKENS */"
    emitted = set()
    for filename, scope in scopes.items():
        path = PLUGIN / "assets" / filename
        source = path.read_text(encoding="utf-8")
        selector = scope["selector"]
        keys = scope["tokens"]
        if (not isinstance(selector, str) or not selector.strip() or
                re.search(r"[{};]", selector) or not isinstance(keys, list) or
                keys != sorted(set(keys)) or not set(keys) <= set(tokens)):
            raise SystemExit("Invalid design token scope: " + filename)
        # Exact token dependencies are local to the stylesheet. This permits
        # independent Gutenberg portals and waveform/receiver rendering.
        body = re.sub(re.escape(start) + r"[\s\S]*?" + re.escape(end), "", source)
        referenced = set(re.findall(r"var\(--djroxyplayer-token-([a-z0-9-]+)\)", body))
        if referenced != set(keys):
            raise SystemExit("Design token dependency mismatch: " + filename)
        emitted.update(keys)
        lines = ["\t--djroxyplayer-token-" + key + ":" + tokens[key] + ";" for key in keys]
        if filename == "engine.css":
            lines += ["\t--djroxyplayer-" + key + ":" + value + ";" for key, value in fallback.items()]
        block = start + "\n" + selector + " {\n" + "\n".join(lines) + "\n}\n" + end
        outputs[path] = replace_one(
            source, re.escape(start) + r"[\s\S]*?" + re.escape(end),
            lambda _: block, filename + " design tokens",
        )
    if emitted != set(tokens):
        raise SystemExit("Unused design tokens in manifest.")
    path = PLUGIN / "assets" / "engine-appearance.js"
    start = "// BEGIN GENERATED DJROXYPLAYER PLAYER PALETTES"
    end = "// END GENERATED DJROXYPLAYER PLAYER PALETTES"
    block = start + "\nexport const palettes = " + json.dumps(
        palettes, ensure_ascii=True, indent=2
    ) + ";\n" + end
    outputs[path] = replace_one(
        outputs[path], re.escape(start) + r"[\s\S]*?" + re.escape(end),
        lambda _: block, "JavaScript player palettes",
    )


def message_sources(outputs):
    """Emit the PHP literal gettext map and independent English fallback."""
    data = json.loads(MESSAGES.read_text(encoding="utf-8"))
    strings = data["strings"]
    comments = data["comments"]
    if not isinstance(strings, dict) or not strings or not isinstance(comments, dict):
        raise SystemExit("Invalid message catalogue.")
    if any(not re.fullmatch(r"[a-z][A-Za-z0-9]*", key) or
           not isinstance(value, str) or not value or
           re.search(r"[\r\n\x00]", value) for key, value in strings.items()):
        raise SystemExit("Invalid presentation message.")
    if not set(comments) <= set(strings) or any(
        not isinstance(value, str) or "*/" in value or re.search(r"[\r\n]", value)
        for value in comments.values()
    ):
        raise SystemExit("Invalid translator comment.")
    path = PLUGIN / "includes" / "class-messages.php"
    start = "// BEGIN GENERATED DJROXYPLAYER GETTEXT MESSAGES."
    end = "// END GENERATED DJROXYPLAYER GETTEXT MESSAGES."
    lines = []
    width = max(len(php_value(key)) for key in strings)
    for key, value in strings.items():
        if key in comments:
            lines.append("\t\t\t/* translators: " + comments[key] + " */")
        lines.append("\t\t\t" + php_value(key).ljust(width) + " => __( " + php_value(value) + ", 'djroxyplayer-lite' ),")
    block = start + "\n" + "\n".join(lines) + "\n\t\t\t" + end
    outputs[path] = replace_one(
        path.read_text(encoding="utf-8"),
        re.escape(start) + r"[\s\S]*?" + re.escape(end),
        lambda _: block, "PHP gettext messages",
    )
    path = PLUGIN / "assets" / "engine-messages.js"
    start = "// BEGIN GENERATED DJROXYPLAYER ENGLISH MESSAGES"
    end = "// END GENERATED DJROXYPLAYER ENGLISH MESSAGES"
    block = start + "\nconst english = Object.freeze(" + json.dumps(
        strings, ensure_ascii=False, indent=2
    ) + ");\n" + end
    outputs[path] = replace_one(
        outputs[path], re.escape(start) + r"[\s\S]*?" + re.escape(end),
        lambda _: block, "English fallback messages",
    )


def generated_sources():
    data = json.loads(SOURCE.read_text(encoding="utf-8"))
    version = data["RELEASE_VERSION"]
    if not isinstance(version, str) or not re.fullmatch(r"[0-9]+\.[0-9]+\.[0-9]+", version):
        raise SystemExit("Invalid release version in configuration contract.")
    if any(not re.fullmatch(r"[A-Z][A-Z0-9_]*", key) for key in data):
        raise SystemExit("Invalid configuration constant name.")
    header = """<?php
/** Generated by tools/sync-contract.py from config/contract.json. Do not edit.
 *
 * @package DJRoxyPlayer
 */

namespace DJRoxyPlayer;

defined( 'ABSPATH' ) || exit;

/** Provide shared generated release, appearance and resource-limit constants. */
final class Contract {
"""
    width = max(len(key) for key in data)
    php = header + "".join(
        "\tpublic const " + key.ljust(width) + " = " + php_value(value) + ";\n"
        for key, value in data.items()
    ) + "}\n"
    js = "// Generated by tools/sync-contract.py from config/contract.json. Do not edit.\n" + "".join(
        "export const " + key + " = " + js_value(value) + ";\n"
        for key, value in data.items()
    )
    outputs = {PHP: php, JS: js}
    entry = PLUGIN / "djroxyplayer-lite.php"
    outputs[entry] = replace_one(
        entry.read_text(encoding="utf-8"),
        r"^(\s*\*\s+Version:\s+)[0-9]+\.[0-9]+\.[0-9]+$",
        lambda m: m[1] + version, "plugin header",
    )
    readme = PLUGIN / "readme.txt"
    outputs[readme] = replace_one(
        readme.read_text(encoding="utf-8"),
        r"^Stable tag: [0-9]+\.[0-9]+\.[0-9]+$",
        "Stable tag: " + version, "readme stable tag",
    )
    # Keep versioned imports, including worker URLs, in the committed source.
    # Do not rewrite deployment authorization, historic docs or locked assets.
    for path in sorted((PLUGIN / "assets").glob("*.js")):
        if path == JS:
            continue
        content = path.read_text(encoding="utf-8")
        outputs[path] = re.sub(
            r"(?<=\.js\?ver=)[0-9]+\.[0-9]+\.[0-9]+(?=['\"])",
            version, content,
        )
    design_sources(data["APPEARANCE_DEFAULTS"], outputs)
    message_sources(outputs)
    return outputs


def synchronize(check=False):
    for path, content in generated_sources().items():
        existing = path.read_text(encoding="utf-8") if path.is_file() else None
        if existing == content:
            continue
        if check:
            raise SystemExit("Stale generated release source: " + str(path.relative_to(ROOT)) +
                             ". Run python3 tools/sync-contract.py before packaging.")
        path.write_text(content, encoding="utf-8", newline="\n")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="Report stale generated source without editing.")
    synchronize(parser.parse_args().check)
