#!/usr/bin/env bash
# Real WordPress, actual native media selection and browser fixtures.
set -euo pipefail

root="$(cd "$(dirname "$0")/.." && pwd)"
wp_root="$(mktemp -d)"
fixtures="$(mktemp -d)"
server_pid=""
remote_pid=""
cleanup() {
  if [ -n "$server_pid" ]; then kill "$server_pid" 2>/dev/null || true; fi
  if [ -n "$remote_pid" ]; then kill "$remote_pid" 2>/dev/null || true; fi
  rm -rf "$wp_root" "$fixtures"
}
trap cleanup EXIT
wp_cmd() { wp --path="$wp_root" "$@"; }

wp_cmd core download --version=6.9 --quiet
wp_cmd config create --dbname=roxyplayer_test --dbuser=roxyplayer_test \
  --dbpass=ci_fixture_password --dbhost="$WP_DB_HOST" --dbprefix=rpci_ --skip-check
wp_cmd core install --url=http://127.0.0.1:8080 --title="RoxyPlayer CI" \
  --admin_user=ci_admin --admin_password=ci_fixture_password --admin_email=ci@example.test --skip-email
cp -R "$root/plugin/roxyplayer-lite" "$wp_root/wp-content/plugins/"
wp_cmd plugin activate roxyplayer-lite
python3 - "$fixtures" <<'PY'
import sys
import struct
import wave
import zlib
from pathlib import Path
out = Path(sys.argv[1])
with wave.open(str(out / "ci-audio.wav"), "wb") as w:
    w.setnchannels(1)
    w.setsampwidth(2)
    w.setframerate(8000)
    w.writeframes(b"\0\0" * 16000)
def chunk(kind, data):
    return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data) & 0xFFFFFFFF)
for filename, color in [("ci-cover.png", (246,203,73)), ("ci-artwork.png", (51,85,153))]:
    raw = (b"\0" + bytes(color) * 64) * 64
    png = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">2I5B",64,64,8,2,0,0,0)) + chunk(b"IDAT", zlib.compress(raw)) + chunk(b"IEND", b"")
    (out / filename).write_bytes(png)
PY
export RP_CI_AUDIO_ID="$(wp_cmd media import "$fixtures/ci-audio.wav" --title='CI Audio' --porcelain)"
export RP_CI_COVER_ID="$(wp_cmd media import "$fixtures/ci-cover.png" --title='CI Cover' --porcelain)"
export RP_CI_ART_ID="$(wp_cmd media import "$fixtures/ci-artwork.png" --title='CI Track Artwork' --porcelain)"
export RP_CI_AUDIO_URL="$(wp_cmd eval "echo wp_get_attachment_url( (int) getenv('RP_CI_AUDIO_ID') );")"
python3 "$root/tools/engine-fixtures.py" "$fixtures"
# Use runner ffmpeg only to generate an original short ID3-tagged recording.
ffmpeg -v error -y -i "$fixtures/ci-engine.wav" -i "$fixtures/ci-cover.png" -map 0:a -map 1:v -c:a libmp3lame -b:a 64k -c:v png -id3v2_version 3 -metadata title="Embedded fixture title" -metadata artist="Embedded fixture artist" -metadata:s:v comment="Cover (front)" -disposition:v attached_pic "$fixtures/ci-engine.mp3"
export RP_CI_ENGINE_AUDIO_ID="$(wp_cmd media import "$fixtures/ci-engine.wav" --title='CI engine tone' --porcelain)"
export RP_CI_ENGINE_MP3_ID="$(wp_cmd media import "$fixtures/ci-engine.mp3" --title='CI tagged recording' --porcelain)"
export RP_CI_ENGINE_LONG_ID="$(wp_cmd media import "$fixtures/ci-engine-long.wav" --title='CI long recording' --porcelain)"
export RP_CI_ENGINE_PAGE="$(wp_cmd post create --post_type=page --post_status=publish --post_name=rp-engine-ci --post_title='Engine CI' --post_content='Native engine fixture' --porcelain)"
export RP_CI_FIXTURE_DIR="$fixtures"
mkdir -p "$wp_root/wp-content/mu-plugins"
cp "$root/tests/engine-fixture.php" "$wp_root/wp-content/mu-plugins/roxyplayer-ci-fixture.php"
python3 -m http.server 8081 --bind 127.0.0.1 --directory "$fixtures" > "$fixtures/remote.log" 2>&1 &
remote_pid="$!"
wp_cmd server --host=127.0.0.1 --port=8080 > "$fixtures/server.log" 2>&1 &
server_pid="$!"
for i in $(seq 1 30); do
  if curl --silent --fail http://127.0.0.1:8080/wp-login.php >/dev/null; then break; fi
  sleep 1
done
mkdir -p "$root/test-results"
if ! python3 "$root/tests/playlists-browser.py" || ! python3 "$root/tests/engine-browser.py"; then
  tail -n 70 "$fixtures/server.log"
  exit 1
fi
