#!/usr/bin/env python3
"""Check immutable reference bytes against the approved Git blob manifest."""
import hashlib
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
REFERENCES = {
    "roxy-player-base.html": "5ebeb594bf62369c842bbdf1f4dabd2e3141246e",
    "Vynil Yellow.svg": "9ff971ab22f64e17efe329ff84121f1510473ebf",
    "roxy-playlists.html": "fffc8462a59a8a696764f3b8a17d1fcfb7e1a9ec",
    "roxy-playlist-editor.html": "b0439e79613ac6e3ff8978b903d982492c02e94a",
    "roxy-gutenberg-single-player.html": "96b4fb5db33f1b245737f3599c768c79fb90fcdd",
    "roxy-gutenberg-playlist-player.html": "2a6cdd352db15fe79e954d749ba09cc2a2d35ea3",
    "roxy-gutenberg-popout-player-revised.html": "95f1a5af026a14c56d95eaec59a3cf65985bdc5f",
    "HANDOVER.md": "150656767ba9043361dd23023241a3a59ce771ad",
    "GUTENBERG-DESIGN.md": "93dcddd86bab66e8a8bfbbdc048457fb444f7750",
    "LICENSE": "f4e527df8c2411162e799eaeb76495f7eb214b7a",
    "plugin/djroxyplayer-lite/assets/brand.svg": "a7f9ef3b2c2982f8f72ea301c804e36398d24588",
    "plugin/djroxyplayer-lite/LICENSE-MIT.txt": "f4e527df8c2411162e799eaeb76495f7eb214b7a",
}


def main():
    failed = []
    for path, expected in REFERENCES.items():
        try:
            content = (ROOT / path).read_bytes()
        except OSError:
            failed.append(path)
            continue
        actual = hashlib.sha1(f"blob {len(content)}\0".encode() + content).hexdigest()
        if actual != expected:
            failed.append(path)
        else:
            print(f"OK {path}")
    if failed:
        raise SystemExit("Immutable reference mismatch: " + ", ".join(failed))


if __name__ == "__main__":
    main()
