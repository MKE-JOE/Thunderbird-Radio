"""Generate three original, quiet instrumental demos. No external audio samples."""
import math
import random
import struct
import wave
from pathlib import Path

OUT = Path(__file__).resolve().parents[1] / 'dist' / 'audio'
RATE = 22050
DURATION = 24
random.seed(23)

def hz(note):
    return 440 * 2 ** ((note - 69) / 12)

def make(name, chords, melody, beat):
    values = []
    for index in range(RATE * DURATION):
        t = index / RATE
        section = min(3, int(t / 6))
        chord = chords[section]
        local = t % 6
        pad_env = min(1, local / .65) * min(1, (6 - local) / .9)
        pad = sum((math.sin(2 * math.pi * hz(note) * t) + .25 * math.sin(2 * math.pi * hz(note) * 2.003 * t)) for note in chord) / len(chord) * .11 * pad_env
        pluck_t = t % beat
        note_index = int(t / beat) % len(melody)
        note = hz(melody[note_index])
        pluck = (math.sin(2 * math.pi * note * pluck_t) + .2 * math.sin(2 * math.pi * note * 2 * pluck_t)) * math.exp(-pluck_t * 4.5) * min(1, pluck_t / .012) * .12
        bass = math.sin(2 * math.pi * hz(chord[0] - 12) * t) * .07 * pad_env
        pulse_t = t % (beat * 2)
        kick = math.sin(2 * math.pi * (48 * pulse_t + 18 * (1 - math.exp(-pulse_t * 20)))) * math.exp(-pulse_t * 17) * .07
        fade = min(1, t / 1.2) * min(1, (DURATION - t) / 2.4)
        sample = max(-.95, min(.95, (pad + pluck + bass + kick) * fade))
        values.append(struct.pack('<h', int(sample * 32767)))
    with wave.open(str(OUT / name), 'wb') as f:
        f.setnchannels(1)
        f.setsampwidth(2)
        f.setframerate(RATE)
        f.writeframes(b''.join(values))

OUT.mkdir(exist_ok=True, parents=True)
make('01-first-light.wav', [[48, 55, 60, 64], [45, 52, 57, 60], [41, 48, 53, 57], [43, 50, 55, 59]], [72, 76, 79, 76, 69, 72, 76, 72], .75)
make('02-windows-open.wav', [[50, 57, 62, 65], [46, 53, 58, 62], [48, 55, 60, 64], [45, 52, 57, 60]], [74, 77, 81, 77, 70, 74, 79, 76], .5)
make('03-after-hours.wav', [[45, 52, 57, 60], [41, 48, 53, 57], [48, 55, 60, 64], [43, 50, 55, 59]], [69, 72, 76, 79, 76, 72, 67, 71], 1)
print('Generated three original 24-second demos.')
