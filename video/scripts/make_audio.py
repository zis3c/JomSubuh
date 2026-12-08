import math
import random
import struct
import wave
from pathlib import Path

SR = 48_000
DURATION = 18.0
ROOT = Path(__file__).resolve().parent.parent
# click.wav and chime.wav are used by the compositions; bed.wav and swell.wav are unused extras.
OUT_SHARED = ROOT / "public" / "shared" / "audio"
OUT_ARCHIVE = ROOT / "archive" / "audio"
OUT_SHARED.mkdir(parents=True, exist_ok=True)
OUT_ARCHIVE.mkdir(parents=True, exist_ok=True)
random.seed(17)

# D Maqam Bayati. The second is a half-flat E, which gives the modal colour.
D2 = 73.42
A2 = 110.00
D3 = 146.83
F3 = 174.61
G3 = 196.00
A3 = 220.00
C4 = 261.63
D4 = 293.66
EHALF4 = 311.13
F4 = 349.23
G4 = 392.00
A4 = 440.00
BB4 = 466.16
C5 = 523.25
D5 = 587.33


def write_wav(name: str, left: list[float], right: list[float]) -> None:
    peak = max(1e-9, max(max(abs(v) for v in left), max(abs(v) for v in right)))
    scale = 0.32 / peak
    frames = bytearray()
    for index in range(len(left)):
        l = max(-1.0, min(1.0, left[index] * scale))
        r = max(-1.0, min(1.0, right[index] * scale))
        frames += struct.pack("<hh", int(l * 32767), int(r * 32767))
    out_dir = OUT_SHARED if name in ("click.wav", "chime.wav") else OUT_ARCHIVE
    with wave.open(str(out_dir / name), "wb") as handle:
        handle.setnchannels(2)
        handle.setsampwidth(2)
        handle.setframerate(SR)
        handle.writeframes(frames)


def add_drone(left: list[float], right: list[float], freq: float, amp: float) -> None:
    total = len(left)
    for i in range(total):
        t = i / SR
        fade = min(1.0, t / 2.0) * min(1.0, (DURATION - t) / 3.0)
        drift = 1.0 + 0.0008 * math.sin(2 * math.pi * 0.11 * t)
        value = (
            math.sin(2 * math.pi * freq * drift * t) * 0.72
            + math.sin(2 * math.pi * freq * 2 * t) * 0.18
            + math.sin(2 * math.pi * freq * 3 * t) * 0.06
        ) * amp * fade
        left[i] += value
        right[i] += value * 0.97


def add_ney_line(
    left: list[float],
    right: list[float],
    points: list[tuple[float, float]],
    amp: float,
    pan: float = 0.0,
) -> None:
    total = len(left)
    phase = 0.0
    breath = 0.0
    freq = points[0][1]
    target = freq
    start_freq = freq
    transition = 1.0
    point_index = 1
    for i in range(total):
        t = i / SR
        if point_index < len(points) and t >= points[point_index][0]:
            start_freq = freq
            target = points[point_index][1]
            transition = 0.0
            point_index += 1
        if transition < 1.0:
            transition = min(1.0, transition + 1.0 / (0.28 * SR))
            smooth = transition * transition * (3 - 2 * transition)
            freq = start_freq + (target - start_freq) * smooth
        else:
            freq = target
        env = min(1.0, t / 1.5) * min(1.0, (DURATION - t) / 2.2)
        breath = breath * 0.992 + (random.random() * 2 - 1) * 0.015
        vibrato = 1.0 + 0.0028 * math.sin(2 * math.pi * 4.3 * t) * min(1.0, t / 1.0)
        phase += 2 * math.pi * freq * vibrato / SR
        value = (
            math.sin(phase) * 0.66
            + math.sin(phase * 2) * 0.14
            + math.sin(phase * 3) * 0.045
            + breath * 0.12
        ) * amp * env
        left[i] += value * (1.0 - pan)
        right[i] += value * (1.0 + pan)


def add_oud(
    left: list[float],
    right: list[float],
    start: float,
    freq: float,
    amp: float,
    pan: float = 0.0,
) -> None:
    begin = max(0, int(start * SR))
    delay = max(2, int(SR / freq))
    buffer = [random.random() * 2 - 1 for _ in range(delay)]
    for _ in range(3):
        for i in range(1, delay):
            buffer[i] = (buffer[i] + buffer[i - 1]) * 0.5
    length = min(int(2.2 * SR), len(left) - begin)
    for i in range(length):
        index = i % delay
        nxt = (index + 1) % delay
        current = buffer[index]
        buffer[index] = (current + buffer[nxt]) * 0.498
        value = current * amp
        left[begin + i] += value * (1.0 - pan)
        right[begin + i] += value * (1.0 + pan)


def add_drum(
    left: list[float],
    right: list[float],
    start: float,
    amp: float,
) -> None:
    begin = max(0, int(start * SR))
    length = min(int(0.9 * SR), len(left) - begin)
    thump = 0.0
    for i in range(length):
        t = i / SR
        thump = thump * 0.992 + (random.random() * 2 - 1) * 0.015
        value = (
            math.sin(2 * math.pi * (62 - 14 * min(1.0, t / 0.35)) * t) * 0.8
            + thump * 1.6
        ) * amp * math.exp(-5.5 * t)
        left[begin + i] += value
        right[begin + i] += value * 0.94


def build_bed() -> None:
    total = int(DURATION * SR)
    left = [0.0] * total
    right = [0.0] * total

    add_drone(left, right, D2, 0.034)
    add_drone(left, right, A2, 0.020)
    add_drone(left, right, D3, 0.014)

    ney_line = [
        (0.0, D4),
        (2.0, F4),
        (4.2, EHALF4),
        (6.0, D4),
        (8.0, G4),
        (9.8, F4),
        (11.8, EHALF4),
        (13.8, D4),
        (16.0, A3),
    ]
    add_ney_line(left, right, ney_line, 0.052, pan=0.05)

    oud_phrase = [
        (2.0, D3, 0.034, 0.2),
        (5.3, F3, 0.030, -0.15),
        (9.8, A3, 0.032, 0.18),
        (13.8, D3, 0.030, -0.12),
        (16.0, D3, 0.026, 0.12),
    ]
    for start, freq, amp, pan in oud_phrase:
        add_oud(left, right, start, freq, amp, pan=pan)

    for start in (4.0, 8.0, 12.0):
        add_drum(left, right, start, 0.022)

    for i in range(total):
        t = i / SR
        fade = min(1.0, t / 1.2) * min(1.0, (DURATION - t) / 2.2)
        left[i] *= fade
        right[i] *= fade

    write_wav("bed.wav", left, right)


def build_click() -> None:
    total = int(0.11 * SR)
    left = [0.0] * total
    right = [0.0] * total
    for i in range(total):
        t = i / SR
        env = math.exp(-42 * t)
        value = (
            math.sin(2 * math.pi * 1720 * t) * 0.6
            + math.sin(2 * math.pi * 2680 * t) * 0.25
        ) * env
        left[i] = value
        right[i] = value * 0.92
    write_wav("click.wav", left, right)


def build_chime() -> None:
    total = int(2.6 * SR)
    left = [0.0] * total
    right = [0.0] * total
    for offset, freq, pan, amp in [
        (0.00, D5, -0.15, 0.20),
        (0.10, A4, 0.12, 0.13),
    ]:
        begin = int(offset * SR)
        for i in range(min(int(2.2 * SR), total - begin)):
            t = i / SR
            env = math.exp(-2.0 * t) * min(1.0, t / 0.015)
            value = (
                math.sin(2 * math.pi * freq * t) * 0.66
                + math.sin(2 * math.pi * freq * 2.01 * t) * 0.12
                + math.sin(2 * math.pi * freq * 3.01 * t) * 0.035
            ) * amp * env
            left[begin + i] += value * (1.0 - pan)
            right[begin + i] += value * (1.0 + pan)
    write_wav("chime.wav", left, right)


def build_swell() -> None:
    total = int(1.8 * SR)
    left = [0.0] * total
    right = [0.0] * total
    low_l = 0.0
    low_r = 0.0
    for i in range(total):
        t = i / SR
        env = math.sin(math.pi * min(1.0, t / 1.8)) ** 2
        low_l = low_l * 0.985 + (random.random() * 2 - 1) * 0.02
        low_r = low_r * 0.985 + (random.random() * 2 - 1) * 0.02
        sweep = math.sin(2 * math.pi * (180 + 220 * t) * t) * 0.03
        left[i] = (low_l + sweep) * env
        right[i] = (low_r + sweep) * env
    write_wav("swell.wav", left, right)


build_bed()
build_click()
build_chime()
build_swell()
print("audio generated")
