#!/usr/bin/env python3
"""Nhạc nền gốc, tự tổng hợp: 120 bpm, vòng hợp âm I-V-vi-IV (Đô trưởng),
pluck Karplus-Strong + bass + kick/hi-hat nhẹ. Ghi ra music.wav."""
import sys, wave
import numpy as np

SR = 44100
DUR = float(sys.argv[1]) if len(sys.argv) > 1 else 24.7
BPM = 120
BEAT = 60 / BPM
N = int(DUR * SR)
rng = np.random.default_rng(7)
out = np.zeros(N)


def midi(m):
    return 440 * 2 ** ((m - 69) / 12)


def add(sig, t0, gain=1.0):
    i = int(t0 * SR)
    if i >= N:
        return
    seg = sig[: N - i]
    out[i:i + len(seg)] += seg * gain


def pluck(freq, dur=0.9, bright=0.5):
    n = int(dur * SR)
    p = max(2, int(SR / freq))
    buf = rng.uniform(-1, 1, p)
    # soften the excitation
    buf = np.convolve(buf, [bright, 1 - bright], mode='same')
    y = np.zeros(n)
    for k in range(n):
        y[k] = buf[k % p]
        buf[k % p] = 0.497 * (buf[k % p] + buf[(k + 1) % p])
    env = np.minimum(1, np.arange(n) / (0.004 * SR))
    return y * env


def bass(freq, dur):
    n = int(dur * SR)
    t = np.arange(n) / SR
    y = np.sin(2 * np.pi * freq * t) + 0.25 * np.sin(4 * np.pi * freq * t)
    env = np.minimum(1, t / 0.01) * np.exp(-t * 2.2)
    return y * env


def kick():
    n = int(0.35 * SR)
    t = np.arange(n) / SR
    f = 50 + 90 * np.exp(-t * 28)
    ph = 2 * np.pi * np.cumsum(f) / SR
    return np.sin(ph) * np.exp(-t * 9)


def hat():
    n = int(0.06 * SR)
    t = np.arange(n) / SR
    x = rng.uniform(-1, 1, n)
    x = np.diff(np.concatenate([[0], x]))  # crude high-pass
    return x * np.exp(-t * 70)


def pad(freqs, dur):
    n = int(dur * SR)
    t = np.arange(n) / SR
    y = sum(np.sin(2 * np.pi * f * t + 0.3 * np.sin(2 * np.pi * 0.3 * t)) for f in freqs)
    a = 0.25
    env = np.minimum(1, t / a) * np.minimum(1, (dur - t) / a)
    return y * env / len(freqs)


# C, G, Am, F  (root midi, chord tones)
CHORDS = [(48, [60, 64, 67, 72]), (43, [59, 62, 67, 71]), (45, [60, 64, 69, 72]), (41, [60, 65, 69, 72])]
bar = 4 * BEAT
nbars = int(np.ceil(DUR / bar))
ARP = [0, 1, 2, 3, 2, 1, 2, 3]
cache = {}
for b in range(nbars):
    root, tones = CHORDS[b % 4]
    t0 = b * bar
    add(pad([midi(m) for m in tones[:3]], bar), t0, 0.10)
    for k in range(8):
        m = tones[ARP[k]] + (12 if (b % 2 and k in (3, 7)) else 0)
        if m not in cache:
            cache[m] = pluck(midi(m))
        add(cache[m], t0 + k * BEAT / 2, 0.22 if k % 2 == 0 else 0.15)
    add(bass(midi(root), BEAT * 1.8), t0, 0.32)
    add(bass(midi(root), BEAT * 1.8), t0 + 2 * BEAT, 0.28)
    if b >= 1:  # drums come in after the first bar
        for k in range(4):
            add(kick(), t0 + k * BEAT, 0.42)
            add(hat(), t0 + k * BEAT + BEAT / 2, 0.08)

# fades + normalise to about -1 dBFS peak, then soft-limit
fi, fo = int(0.15 * SR), int(1.8 * SR)
out[:fi] *= np.linspace(0, 1, fi)
out[-fo:] *= np.linspace(1, 0, fo) ** 1.5
out = np.tanh(out * 1.3)
out *= 0.89 / np.max(np.abs(out))
st = np.stack([out, np.roll(out, int(0.012 * SR)) * 0.96], axis=1)
pcm = (st * 32767).astype('<i2')
with wave.open('music.wav', 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes(pcm.tobytes())
print('ok', DUR)
