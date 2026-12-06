"""Synthesize the reel's 30-second track from cues.json (numpy only, no samples).

    python branding/reel/music.py            # writes branding/reel/out/music.wav

Every hit the picture lands on (impacts, typing, score blips, card hops, the Submit click)
comes from the same cues.json that reel.js reads, so sound and motion cannot drift apart.
Mastering (two-pass loudnorm to about -14 LUFS) uses ffmpeg.
"""
from __future__ import annotations

import json
import pathlib
import subprocess
import wave

import numpy as np

HERE = pathlib.Path(__file__).resolve().parent
OUT = HERE / "out"
C = json.loads((HERE / "cues.json").read_text())

SR = 44100
DUR = C["duration"]
N = int(SR * DUR)
BEAT = 60 / C["bpm"]
S16 = BEAT / 4
rng = np.random.default_rng(7)

# Buses: "duck" is sidechained to the kick, "dry" is not; "send" feeds the reverb.
duck = np.zeros((2, N))
dry = np.zeros((2, N))
send = np.zeros((2, N))
arpbus = np.zeros((2, N))


def mtof(m: float) -> float:
    return 440.0 * 2 ** ((m - 69) / 12)


def tt(dur: float) -> np.ndarray:
    return np.arange(int(dur * SR)) / SR


def place(bus: np.ndarray, sig: np.ndarray, t: float, gain=1.0, pan=0.0, rev=0.0):
    """Mix a mono (n,) or stereo (2, n) signal into a bus at time t (seconds)."""
    i = int(round(t * SR))
    if i >= N or gain == 0:
        return
    if sig.ndim == 1:
        a = (pan + 1) * np.pi / 4
        sig = np.vstack([sig * np.cos(a), sig * np.sin(a)])
    n = min(sig.shape[1], N - i)
    if i < 0:
        sig, n, i = sig[:, -i:], min(sig.shape[1] + i, N), 0
    bus[:, i:i + n] += sig[:, :n] * gain
    if rev:
        send[:, i:i + n] += sig[:, :n] * gain * rev


def ffilt(x: np.ndarray, lo: float | None = None, hi: float | None = None, order=4) -> np.ndarray:
    """Zero-phase high/low-pass by spectral weighting (fine for noise and one-shots)."""
    X = np.fft.rfft(x)
    f = np.fft.rfftfreq(len(x), 1 / SR)
    H = np.ones_like(f)
    if hi:
        H *= 1 / np.sqrt(1 + (f / hi) ** (2 * order))
    if lo:
        H *= 1 / np.sqrt(1 + (lo / np.maximum(f, 1e-3)) ** (2 * order))
    return np.fft.irfft(X * H, len(x))


def noise(dur: float) -> np.ndarray:
    return rng.standard_normal(int(dur * SR))


def fade_edges(x: np.ndarray, a=0.002, r=0.01) -> np.ndarray:
    n = x.shape[-1]
    na, nr = max(1, int(a * SR)), max(1, int(r * SR))
    env = np.ones(n)
    env[:na] = np.linspace(0, 1, na)
    env[-nr:] *= np.linspace(1, 0, nr)
    return x * env


# ------------------------------------------------------------------ instruments
def kick(punch=1.0) -> np.ndarray:
    t = tt(0.5)
    f = 46 + 135 * np.exp(-t / 0.032)
    body = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.3)
    click = ffilt(noise(0.5), lo=2500) * np.exp(-t / 0.0035) * 0.35
    return fade_edges(np.tanh(1.8 * punch * (body + click)) * 0.95, a=0.0005)


def clap() -> np.ndarray:
    t = tt(0.4)
    n = ffilt(noise(0.4), lo=900, hi=5200)
    env = np.zeros_like(t)
    for d in (0.0, 0.011, 0.022):
        m = t >= d
        env[m] += np.exp(-(t[m] - d) / 0.005)
    m = t >= 0.03
    env[m] += 0.9 * np.exp(-(t[m] - 0.03) / 0.13)
    tone = np.sin(2 * np.pi * 190 * t) * np.exp(-t / 0.05) * 0.4
    s = n * env * 0.5 + tone
    return fade_edges(s / np.max(np.abs(s)), a=0.0005)


def hat(open_=False) -> np.ndarray:
    d = 0.5 if open_ else 0.12
    t = tt(d)
    n = ffilt(noise(d), lo=7200)
    s = n * np.exp(-t / (0.22 if open_ else 0.032))
    return fade_edges(s / np.max(np.abs(s)), a=0.0005)


def saw_additive(f: float, t: np.ndarray, kmax: int, amp_fn) -> np.ndarray:
    k = np.arange(1, kmax + 1)[:, None]
    ph = rng.uniform(0, 2 * np.pi)
    return (np.sin(2 * np.pi * f * k * t[None, :] + ph * k) / k * amp_fn(k, t[None, :])).sum(0)


def bass(m: int, dur: float) -> np.ndarray:
    f = mtof(m)
    t = tt(dur)
    kmax = int(min(28, 2600 / f))

    def amp(k, tv):
        cutoff = 260 + 1100 * np.exp(-tv / 0.07)
        return 1 / np.sqrt(1 + (k * f / cutoff) ** 6)

    s = saw_additive(f, t, kmax, amp) * 0.55 + np.sin(2 * np.pi * f / 2 * t) * 0.6
    return fade_edges(np.tanh(1.4 * s) * 0.8, a=0.003, r=0.02)


def pluck(m: float, dur=0.38, bright=1.0) -> np.ndarray:
    f = mtof(m)
    t = tt(dur)
    kmax = int(min(40, 10000 / f))
    out = []
    for cents in (-7, 7):
        ff = f * 2 ** (cents / 1200)
        out.append(saw_additive(ff, t, kmax, lambda k, tv: np.exp(-tv * (7 + 1.1 * k / bright))))
    return fade_edges(np.vstack(out) * 0.5, a=0.0015, r=0.03)


def pad(notes: list[int], dur: float, bright: float, attack=0.35, release=0.5) -> np.ndarray:
    t = tt(dur + release)
    sig = np.zeros((2, len(t)))
    for m in notes:
        for j, cents in enumerate((-9, 0, 9)):
            f = mtof(m) * 2 ** (cents / 1200)
            kmax = max(1, int(min(14, bright / f)))
            v = saw_additive(f, t, kmax, lambda k, tv: np.ones_like(tv))
            pan = (-0.7, 0.0, 0.7)[j]
            a = (pan + 1) * np.pi / 4
            sig[0] += v * np.cos(a)
            sig[1] += v * np.sin(a)
    env = np.minimum(1, t / attack)
    env[t > dur] *= np.exp(-(t[t > dur] - dur) / (release / 3))
    env *= 1 + 0.06 * np.sin(2 * np.pi * 0.5 * t)
    return sig * env / (len(notes) * 3) * 1.3


def riser(dur: float) -> np.ndarray:
    t = tt(dur)
    x = t / dur
    segs = 10
    n = noise(dur)
    out = np.zeros_like(t)
    for s in range(segs):
        lo = 300 * (8000 / 300) ** (s / (segs - 1))
        band = ffilt(n, lo=lo, hi=lo * 3)
        w = np.clip(1 - np.abs(x * (segs - 1) - s), 0, 1)
        out += band * w
    f = 140 * (1700 / 140) ** x
    sweep = np.sin(2 * np.pi * np.cumsum(f) / SR) * 0.25
    s = (out / np.max(np.abs(out)) * 0.7 + sweep) * x ** 2.2
    return fade_edges(s, a=0.01, r=0.01)


def reverse_cymbal(dur=1.0) -> np.ndarray:
    t = tt(dur)
    s = ffilt(noise(dur), lo=4000) * (t / dur) ** 3
    return fade_edges(s / np.max(np.abs(s)), a=0.01, r=0.003)


def impact(big=1.0) -> np.ndarray:
    t = tt(2.2)
    f = 62 * np.exp(-t / 0.6) + 30
    boom = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / (0.7 * big))
    crash = ffilt(noise(2.2), lo=2800) * np.exp(-t / (0.8 * big)) * 0.35
    s = np.tanh(1.6 * (boom + crash))
    return fade_edges(s, a=0.0005, r=0.05)


def whoosh(dur=0.55) -> np.ndarray:
    t = tt(dur)
    x = t / dur
    n = ffilt(noise(dur), lo=500, hi=4200)
    env = np.sin(np.pi * x) ** 2
    s = n / np.max(np.abs(n)) * env
    pan = -0.8 + 1.6 * x
    a = (pan + 1) * np.pi / 4
    return np.vstack([s * np.cos(a), s * np.sin(a)])


def blip(m: float, dur=0.07) -> np.ndarray:
    t = tt(dur)
    f = mtof(m)
    s = np.sin(2 * np.pi * f * t + 0.6 * np.sin(2 * np.pi * f * 2 * t)) * np.exp(-t / 0.025)
    return fade_edges(s, a=0.0008, r=0.01)


def tick(gain=1.0) -> np.ndarray:
    t = tt(0.03)
    s = ffilt(noise(0.03), lo=2500, hi=9000) * np.exp(-t / 0.004)
    s += np.sin(2 * np.pi * 2600 * t) * np.exp(-t / 0.003) * 0.6
    return s / np.max(np.abs(s)) * gain


def mouse_click() -> np.ndarray:
    t = tt(0.06)
    s = ffilt(noise(0.06), lo=1500) * np.exp(-t / 0.003)
    m = t > 0.035
    s[m] += ffilt(noise(0.06), lo=1500)[m] * np.exp(-(t[m] - 0.035) / 0.003) * 0.7
    return s / np.max(np.abs(s))


# ------------------------------------------------------------------ harmony
CHORDS = {
    "Am": (45, [57, 60, 64], [69, 72, 76, 81]),
    "F": (41, [53, 57, 60], [65, 69, 72, 77]),
    "C": (48, [55, 60, 64], [67, 72, 76, 79]),
    "G": (43, [55, 59, 62], [67, 71, 74, 79]),
}
PENTA = [69, 72, 74, 76, 79, 81, 84, 86, 88, 91]


def chord_at(t: float):
    return CHORDS[C["chords"][min(int(t // 2), len(C["chords"]) - 1)]]


def in_range(t, rngs):
    return any(a <= t < b for a, b in rngs)


# ------------------------------------------------------------------ arrangement
K, CL, HC, HO = kick(), clap(), hat(), hat(True)
kick_times: list[float] = []

# Drums
for a, b in C["drums"]:
    t = a
    while t < b - 1e-6:
        beat_i = int(round(t / BEAT))
        place(dry, K, t, 0.95)
        kick_times.append(t)
        if beat_i % 2 == 1:
            place(dry, CL, t, 0.55, rev=0.25)
        place(dry, HO if a >= 20 else HC, t + BEAT / 2, 0.22 if a >= 20 else 0.3, pan=0.25)
        if a >= 12:
            for s in (1, 3):
                place(dry, HC, t + s * S16, 0.12, pan=-0.3)
        t += BEAT

# Snare roll into 12
roll_times = [C["roll"][0] + i * S16 for i in range(4)] + [C["roll"][0] + 0.5 + i * S16 / 2 for i in range(8)]
for i, t in enumerate(roll_times):
    place(dry, CL, t, 0.15 + 0.45 * i / (len(roll_times) - 1), pan=0.12 * (-1) ** i, rev=0.2)

# Intro hats ticking in from 2 s, getting louder
for i in range(16):
    place(dry, HC, 2.0 + i * S16 / 1, 0.04 + 0.12 * i / 15, pan=0.3 * (-1) ** i)

# Outro kicks
for t in (26.0, 28.0):
    place(dry, kick(1.2), t, 1.0)
    kick_times.append(t)

# Bass: 16th-note root / octave bounce in drum sections, long notes in the outro
for a, b in C["drums"]:
    t = a
    while t < b - 1e-6:
        root = chord_at(t)[0]
        place(duck, bass(root, S16 * 1.6), t, 0.55)
        place(duck, bass(root + 12, S16 * 0.9), t + 2 * S16, 0.35)
        place(duck, bass(root, S16 * 0.9), t + 3 * S16, 0.3)
        t += BEAT
place(duck, bass(43, 2.0), 26.0, 0.5)
place(duck, bass(45, 1.9), 28.0, 0.55)

# Pads under everything (filtered open across the intro)
for bar in range(15):
    t0 = bar * 2.0
    notes = chord_at(t0)[1]
    if 19 <= t0 < 20:
        continue
    if t0 < 4:
        bright = 500 + 700 * bar
        g = 0.5
    elif t0 < 26:
        bright, g = 2400, 0.32
    else:
        bright, g = 3200, 0.5
    dur = 2.0 if not (18 <= t0 < 20) else 1.0
    if bar == 14:
        dur = 1.6
    place(duck, pad(notes, dur, bright), t0, g, rev=0.45)
# Breakdown pad (thin, suspended) 19 -> 19.85
place(dry, pad([55, 59, 62, 67], 0.8, 900, attack=0.2, release=0.08), 19.0, 0.42, rev=0.6)

# Arp plucks
for a, b, lift, g in ((4, 12, 0, 0.16), (12, 19, 12, 0.13), (20, 26, 12, 0.15), (26, 27.75, 12, 0.12)):
    t, i = a, 0
    pat = [0, 1, 2, 1, 3, 2, 1, 2]
    while t < b - 1e-6:
        tones = chord_at(t)[2]
        m = tones[pat[i % 8]] + lift - 12
        fade = 1.0 if a != 26 else max(0.0, 1 - (t - 26) / 1.75)
        place(arpbus, pluck(m, bright=1.4 if lift else 1.0), t, g * (1.15 if i % 4 == 0 else 1) * fade, rev=0.35)
        t += S16
        i += 1

# Ping-pong dotted-eighth echo on the arp
d = int(0.375 * SR)
echo = np.zeros_like(arpbus)
echo[1, d:] += arpbus[0, :-d] * 0.32 + arpbus[1, :-d] * 0.32
echo[0, 2 * d:] += echo[1, :-2 * d] * 0.45
duck += arpbus + echo
send += (arpbus + echo) * 0.2

# Stinger chord at 28 (logo lock)
for m in (57, 64, 69, 72, 76, 81):
    place(dry, pluck(m, dur=1.8, bright=2.2), 28.0, 0.12, rev=0.6)
place(dry, pad([57, 64, 69, 72], 1.4, 3600, attack=0.05, release=0.5), 28.0, 0.5, rev=0.6)

# ------------------------------------------------------------------ FX synced to picture
place(dry, impact(0.8), 0.0, 0.5, rev=0.3)
place(dry, riser(2.0), 2.0, 0.45, rev=0.2)
place(dry, riser(0.75), 19.25, 0.35, rev=0.2)
for t in C["impacts"]:
    big = 1.4 if t in (20, 28) else 1.0
    place(dry, reverse_cymbal(1.0 if t != 28 else 0.75), t - (1.0 if t != 28 else 0.75), 0.22)
    place(dry, impact(big), t, 0.75 if t != 28 else 0.6, rev=0.35)
for t in C["whooshes"]:
    place(dry, whoosh(), t - 0.275, 0.28, rev=0.25)

ty = C["typing"]
for i, ch in enumerate(ty["text"]):
    place(dry, tick(0.45 + 0.25 * rng.random()), ty["start"] + i * ty["step"], 0.55, pan=rng.uniform(-0.3, 0.3))
place(dry, tick(1.0), C["enter"], 0.8)
place(dry, kick(0.6), C["enter"], 0.35)

for j, t in enumerate(C["pops"]):
    place(dry, blip(PENTA[j % len(PENTA)] + 12), t, 0.12, pan=rng.uniform(-0.6, 0.6), rev=0.3)
for j, t in enumerate(C["scoreRows"]):
    for s in range(4):
        place(dry, blip(PENTA[(s * 2 + j) % len(PENTA)]), t + s * S16 / 2, 0.11, pan=0.2, rev=0.3)
for j, t in enumerate(C["bars"]):
    place(dry, blip(PENTA[j + 2], dur=0.12), t, 0.14, rev=0.3)
for j, t in enumerate(C["checks"]):
    place(dry, blip(PENTA[j + 4]), t, 0.15, rev=0.3)
place(dry, mouse_click(), C["press"], 0.5)
for t in C["fields"]:
    for s in range(3):
        place(dry, tick(0.5), t + s * 0.04, 0.35, pan=0.3)
place(dry, mouse_click(), C["click"], 0.9)
for j, t in enumerate(C["hops"]):
    place(dry, blip(PENTA[j * 2 + 1], dur=0.1), t, 0.16, pan=-0.5 + j * 0.33, rev=0.3)
    place(dry, kick(0.5), t, 0.18)
for j, t in enumerate(C["features"]):
    place(dry, blip(PENTA[j + 5], dur=0.09), t, 0.14, rev=0.35)
lg = C["logo"]
for j, t in enumerate([lg["ears"], lg["eyes"], *lg["mouth"]]):
    place(dry, blip(PENTA[j + 3]), t, 0.13, rev=0.4)
for i in range(len("Hunts the listings. You click Submit.")):
    if i % 2 == 0:
        place(dry, tick(0.25), lg["tagline"] + 0.05 + i * 0.028, 0.18)

# Heartbeat in the breakdown
for t in (19.0, 19.5):
    for dt, g in ((0, 0.4), (0.16, 0.25)):
        place(dry, ffilt(kick(0.7), hi=300), t + dt, g)

# ------------------------------------------------------------------ mix
tline = np.arange(N) / SR
sc = np.ones(N)
for tk in kick_times:
    i0 = int(tk * SR)
    i1 = min(N, i0 + int(0.4 * SR))
    x = tline[i0:i1] - tk
    sc[i0:i1] = np.minimum(sc[i0:i1], 1 - 0.72 * (1 - np.exp(-x / 0.004)) * np.exp(-x / 0.11))

# Breakdown gap: the duck bus drops out for the last eighth before the click
gap = (tline > 19.85) & (tline < 20.0)
mix = duck * sc * np.where(gap, 0.0, 1.0) + dry

# Reverb: FFT convolution with a decaying stereo noise tail
ir_t = tt(1.8)
irs = []
for ch in range(2):
    ir = ffilt(rng.standard_normal(len(ir_t)), lo=200, hi=7000) * np.exp(-ir_t / 0.42)
    ir[: int(0.018 * SR)] = 0
    irs.append(ir / np.sqrt(np.sum(ir ** 2)))
L2 = 1 << int(np.ceil(np.log2(N + len(ir_t))))
for ch in range(2):
    wet = np.fft.irfft(np.fft.rfft(send[ch], L2) * np.fft.rfft(irs[ch], L2), L2)[:N]
    mix[ch] += wet * 0.35

# End: tail fades to silence by 30.0
fade = np.ones(N)
f0 = int(29.2 * SR)
fade[f0:] = np.linspace(1, 0, N - f0) ** 2
mix *= fade

mix = np.tanh(mix * 1.1) / 1.1
mix /= np.max(np.abs(mix)) / 0.89

OUT.mkdir(exist_ok=True)
raw = OUT / "music_raw.wav"
with wave.open(str(raw), "wb") as w:
    w.setnchannels(2)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes((mix.T * 32767).astype("<i2").tobytes())

# Two-pass loudnorm to about -14 LUFS, true peak -1 dBTP.
probe = subprocess.run(
    ["ffmpeg", "-hide_banner", "-nostats", "-i", str(raw), "-af",
     "loudnorm=I=-14:TP=-1.0:LRA=11:print_format=json", "-f", "null", "-"],
    capture_output=True, text=True, check=True).stderr
m = json.loads(probe[probe.rindex("{"): probe.rindex("}") + 1])
af = ("loudnorm=I=-14:TP=-1.0:LRA=11:linear=true:"
      f"measured_I={m['input_i']}:measured_TP={m['input_tp']}:measured_LRA={m['input_lra']}:"
      f"measured_thresh={m['input_thresh']}:offset={m['target_offset']},alimiter=limit=0.89:level=false")
subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-i", str(raw), "-af", af,
                "-ar", str(SR), "-t", str(DUR), str(OUT / "music.wav")], check=True)
print("wrote", OUT / "music.wav", "input loudness", m["input_i"], "LUFS")
