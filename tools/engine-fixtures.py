"""Generate authorized real recordings and ID3 variants, not silent demos."""
import base64
import hashlib
import math
import struct
import sys
import wave
from pathlib import Path

out = Path(sys.argv[1])
rate = 16000
with wave.open(str(out / "ci-engine.wav"), "wb") as w:
    w.setnchannels(1)
    w.setsampwidth(2)
    w.setframerate(rate)
    frames = bytearray()
    for i in range(rate * 12):
        t = i / rate
        amplitude = .2 + .65 * (math.sin(t * 1.7) ** 2)
        sample = int(16000 * amplitude * math.sin(2 * math.pi * (220*t + 1.5*t*t)))
        frames.extend(struct.pack("<h", sample))
    w.writeframes(frames)
# Long, small fixture: real samples, outside scratch duration but within waveform.
with wave.open(str(out / "ci-engine-long.wav"), "wb") as w:
    w.setnchannels(1)
    w.setsampwidth(2)
    w.setframerate(8000)
    second = b"".join(struct.pack("<h", int(3000*math.sin(2*math.pi*220*i/8000))) for i in range(8000))
    for _ in range(361):
        w.writeframesraw(second)

# Small original 440 Hz, 1-second MP3 with a generated yellow PNG cover.
# Retain fixed bytes to avoid installing an encoder on every CI runner.
tagged = base64.b64decode((Path(__file__).resolve().parents[1] / 'tests/fixtures/tagged-tone.mp3.b64').read_text())
assert hashlib.sha256(tagged).hexdigest() == '1460107c9dc34fb7b294eb6e6d5fc55681f9a08eee11b1d6767307696aba9590'
(out / 'ci-engine.mp3').write_bytes(tagged)

# Same synthetic MPEG audio, with both ID3 tags removed for title fallback.
assert tagged[:3] == b"ID3" and all(byte < 128 for byte in tagged[6:10])
size = sum(byte << shift for byte, shift in zip(tagged[6:10], (21, 14, 7, 0)))
start = 10 + size + (10 if tagged[3] == 4 and tagged[5] & 16 else 0)
untagged = tagged[start:]
if len(untagged) >= 128 and untagged[-128:-125] == b"TAG":
    untagged = untagged[:-128]
assert len(untagged) > 128 and untagged[0] == 255 and untagged[1] & 224 == 224
(out / "ci-untagged.mp3").write_bytes(untagged)
