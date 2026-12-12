"""Generate authorized real recordings and ID3 variants, not silent demos."""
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
