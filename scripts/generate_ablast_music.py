"""Compose and render the original A-Blast soundtrack (no samples, no external material).

Run with any Python that has numpy (image-to-3D's works) and point it to ffmpeg:
    python scripts/generate_ablast_music.py --ffmpeg path/to/ffmpeg.exe [--only boss] [--wav-dir DIR]

Every track is two seamless loops of the same length, public/ablast/music/<track>-base.ogg and
<track>-intense.ogg, that the game plays in sync: the base always sounds and the intense layer fades in
with the fight. All voices are additive (no aliasing) and are mixed into circular buffers, so tails,
echoes and reverb wrap around the loop point.
"""
from __future__ import annotations

import argparse
import json
import subprocess
import sys
import tempfile
import wave
from functools import lru_cache
from pathlib import Path

import numpy as np

SR = 44100
RNG = np.random.default_rng(7)
NOTE = {"C": 0, "C#": 1, "D": 2, "Eb": 3, "E": 4, "F": 5, "F#": 6, "G": 7, "Ab": 8, "A": 9, "Bb": 10, "B": 11}
QUALITY = {"": (0, 4, 7), "m": (0, 3, 7), "5": (0, 7, 12), "dim": (0, 3, 6), "sus": (0, 5, 7)}


def hz(midi: float) -> float:
    return 440.0 * 2 ** ((midi - 69) / 12)


def chord(name: str) -> tuple[int, tuple[int, ...]]:
    """'F#m' -> (pitch class, intervals)."""
    root = name[:2] if name[:2] in NOTE else name[:1]
    return NOTE[root], QUALITY[name[len(root):]]


# ---------------------------------------------------------------- voices
def times(dur: float) -> np.ndarray:
    return np.arange(int(dur * SR)) / SR


def env(t: np.ndarray, dur: float, attack: float, release: float) -> np.ndarray:
    return np.minimum(1, t / max(attack, 1e-4)) * np.clip((dur - t) / max(release, 1e-4), 0, 1)


@lru_cache(maxsize=4000)
def saw(f: float, dur: float, cut0: float, cut1: float, decay: float, attack: float = 0.004, release: float = 0.03,
        detune: float = 0.0, odd: bool = False, vibrato: float = 0.0) -> np.ndarray:
    """Low-passed saw (or square) whose cutoff falls from cut0 to cut1."""
    t = times(dur)
    cut = cut1 + (cut0 - cut1) * np.exp(-t / decay)
    out = np.zeros_like(t)
    for d in ((0.0,) if detune == 0 else (-detune, 0.0, detune)):
        base = f * 2 ** (d / 12)
        phase = 2 * np.pi * base * t + vibrato * np.sin(2 * np.pi * 5.5 * t) * np.minimum(1, t * 3)
        for n in range(1, min(40, int(15000 / base)) + 1):
            if odd and n % 2 == 0:
                continue
            g = 1 / (1 + (n * base / cut) ** 4)
            if g.max() < 0.003:
                break
            out += np.sin(n * phase + d * 9 * n) / n * g
    return out * env(t, dur, attack, release) * (0.5 if detune else 1)


@lru_cache(maxsize=500)
def choir(f: float, dur: float) -> np.ndarray:
    """'Aah' voices: harmonics shaped by two vowel formants, three slightly detuned singers."""
    t = times(dur)
    out = np.zeros_like(t)
    for k, d in enumerate((-0.09, 0.0, 0.08)):
        base = f * 2 ** (d / 12)
        phase = 2 * np.pi * base * t + 0.25 * np.sin(2 * np.pi * (4.6 + k * 0.5) * t + k)
        for n in range(1, min(30, int(5000 / base)) + 1):
            x = n * base
            amp = np.exp(-((x - 750) / 260) ** 2) + 0.6 * np.exp(-((x - 1200) / 300) ** 2) + 0.18 * np.exp(-((x - 2700) / 500) ** 2) + 0.25 / n
            out += amp * np.sin(n * phase + k * n)
    return out * env(t, dur, 0.18, 0.25) * 0.35


def noise(n: int) -> np.ndarray:
    return RNG.standard_normal(n)


def band(x: np.ndarray, lo: float, hi: float) -> np.ndarray:
    spec = np.fft.rfft(x)
    f = np.fft.rfftfreq(len(x), 1 / SR)
    spec *= 1 / (1 + (np.maximum(lo, 1) / np.maximum(f, 1)) ** 6) / (1 + (f / hi) ** 6)
    return np.fft.irfft(spec, len(x))


@lru_cache(maxsize=None)
def drum(kind: str) -> np.ndarray:
    if kind in ("kick", "softkick"):
        t = times(0.34)
        f = 46 + (150 if kind == "kick" else 90) * np.exp(-t / 0.028)
        x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.13)
        if kind == "kick":
            x = np.tanh(x * 2.2) + 0.25 * band(noise(len(t)), 2500, 9000) * np.exp(-t / 0.004)
        return x * 0.9
    if kind == "snare":
        t = times(0.26)
        body = np.sin(2 * np.pi * (185 + 90 * np.exp(-t / 0.015)) * t) * np.exp(-t / 0.05)
        return 0.6 * body + 0.5 * band(noise(len(t)), 1400, 9500) * np.exp(-t / 0.075)
    if kind == "clap":
        t = times(0.24)
        hits = sum(np.where(t >= d, np.exp(-np.maximum(0, t - d) / (0.012 if d < 0.02 else 0.07)), 0) for d in (0, 0.011, 0.023))
        return 0.42 * band(noise(len(t)), 900, 6500) * hits
    if kind in ("hat", "openhat"):
        t = times(0.05 if kind == "hat" else 0.22)
        return 0.3 * band(noise(len(t)), 7500, 16000) * np.exp(-t / (0.014 if kind == "hat" else 0.07))
    if kind == "crash":
        t = times(1.8)
        return 0.34 * band(noise(len(t)), 3500, 15000) * np.exp(-t / 0.55)
    if kind == "clang":
        t = times(0.5)
        x = sum(np.sin(2 * np.pi * f * t + i) * np.exp(-t / (0.16 - i * 0.02)) for i, f in enumerate((421, 688, 1133, 1791, 2477)))
        return 0.16 * x
    if kind.startswith("tom"):
        t = times(0.4)
        f = {"tomh": 165, "tomm": 120, "toml": 82}[kind] * (1 + 0.6 * np.exp(-t / 0.04))
        return 0.85 * np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.14)
    if kind == "bell":
        t = times(3.2)
        return 0.3 * sum(a * np.sin(2 * np.pi * f * t) * np.exp(-t / d) for f, a, d in ((131, 1, 1.4), (262, .6, 1), (311, .5, .8), (393, .4, .6), (660, .25, .4)))
    raise ValueError(kind)


# ---------------------------------------------------------------- mixer
class Song:
    def __init__(self, bpm: float, bars: int):
        self.beat = 60 / bpm
        self.bars = bars
        self.n = int(round(bars * 4 * self.beat * SR))
        self.buses: dict[str, np.ndarray] = {}
        self.kicks: list[float] = []

    def add(self, bus: str, at_beat: float, x: np.ndarray, gain: float, pan: float = 0.0) -> None:
        """Mix mono `x` at a beat position, wrapping past the end of the loop."""
        buf = self.buses.setdefault(bus, np.zeros((2, self.n)))
        i = int(round(at_beat * self.beat * SR)) % self.n
        x = x[: self.n]
        left, right = np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)
        first = min(len(x), self.n - i)
        for ch, g in ((0, left), (1, right)):
            buf[ch, i:i + first] += x[:first] * g * gain
            buf[ch, : len(x) - first] += x[first:] * g * gain

    def hit(self, bus: str, at: float, kind: str, gain: float = 1.0, pan: float = 0.0) -> None:
        if "kick" in kind:
            self.kicks.append(at)
        self.add(bus, at, drum(kind), gain, pan)

    def pattern(self, bus: str, bar: int, kind: str, steps: str, gain: float = 1.0, pan: float = 0.0) -> None:
        """16-step line: 'x' hit, 'X' accent, 'o' ghost."""
        for k, c in enumerate(steps):
            if c in "xXo":
                self.hit(bus, bar * 4 + k * 4 / len(steps), kind, gain * {"x": 0.8, "X": 1.0, "o": 0.4}[c], pan)

    def duck(self, bus: str, depth: float) -> None:
        """Sidechain: pull the bus down under every kick."""
        g = np.ones(self.n)
        t = times(0.24)
        dip = 1 - depth * np.exp(-t / 0.09)
        for k in self.kicks:
            i = int(round(k * self.beat * SR)) % self.n
            m = min(len(dip), self.n - i)
            g[i:i + m] = np.minimum(g[i:i + m], dip[:m])
        self.buses[bus] *= g

    def echo(self, bus: str, beats: float, feedback: float, mix: float) -> None:
        dry = self.buses[bus]
        d = int(beats * self.beat * SR)
        wet = np.zeros_like(dry)
        tap = dry
        for k in range(1, 5):
            tap = np.roll(tap, d, axis=1)[::-1] * (feedback if k > 1 else 1)
            wet += tap
        self.buses[bus] = dry + wet * mix

    def reverb(self, bus: str, seconds: float, mix: float) -> None:
        t = times(min(seconds * 2.2, self.n / SR))
        x = self.buses[bus]
        out = []
        for ch in range(2):
            ir = np.zeros(self.n)
            ir[: len(t)] = band(noise(len(t)), 250, 6500) * np.exp(-t / (seconds / 3)) * np.minimum(1, t / 0.012)
            ir /= np.sqrt((ir ** 2).sum())
            out.append(np.fft.irfft(np.fft.rfft(x[ch]) * np.fft.rfft(ir), self.n))
        self.buses[bus] = x + np.stack(out) * mix

    def drive(self, bus: str, amount: float, gain: float) -> None:
        self.buses[bus] = np.tanh(self.buses[bus] * amount) * gain

    def mix(self, names: tuple[str, ...]) -> np.ndarray:
        return sum(self.buses[b] for b in names if b in self.buses)


# ---------------------------------------------------------------- parts
def pads(s: Song, bus: str, chords: list[str], octave: int, gain: float, cut: float, voice=None) -> None:
    for bar, name in enumerate(chords):
        root, ivs = chord(name)
        for k, iv in enumerate(ivs):
            m = 12 * octave + root + iv
            dur = 4 * s.beat + 0.25
            x = voice(hz(m), dur) if voice else saw(hz(m), dur, cut, cut, 1, 0.25, 0.3, 0.12)
            s.add(bus, bar * 4, x, gain, (k - 1) * 0.55)


def bassline(s: Song, bus: str, chords: list[str], steps: str, octave: int, gain: float, cut0: float, cut1: float, odd=False) -> None:
    """Steps: 'r' root, 'o' octave, 'f' fifth, '.' rest; as many per bar as characters."""
    unit = 4 / len(steps)
    for bar, name in enumerate(chords):
        root, _ = chord(name)
        for k, c in enumerate(steps):
            if c == ".":
                continue
            m = 12 * octave + root + {"r": 0, "o": 12, "f": 7}[c]
            s.add(bus, bar * 4 + k * unit, saw(hz(m), unit * s.beat * 0.92, cut0, cut1, 0.07, odd=odd), gain)


def arps(s: Song, bus: str, chords: list[str], order: tuple[int, ...], octave: int, gain: float, cut: float, per_bar: int = 16) -> None:
    unit = 4 / per_bar
    for bar, name in enumerate(chords):
        root, ivs = chord(name)
        ladder = [root + iv + 12 * o for o in (0, 1) for iv in ivs]
        for k in range(per_bar):
            m = 12 * octave + ladder[order[k % len(order)] % len(ladder)]
            s.add(bus, bar * 4 + k * unit, saw(hz(m), unit * s.beat * 1.4, cut, 300, 0.06, odd=True), gain * (1 if k % 4 == 0 else 0.72),
                  0.5 * (-1) ** k)


def melody(s: Song, bus: str, start_bar: int, notes: list[tuple[float, float, int]], gain: float, cut: float, detune=0.08) -> None:
    """Notes are (beat, length in beats, midi)."""
    for at, length, m in notes:
        s.add(bus, start_bar * 4 + at, saw(hz(m), length * s.beat, cut * 1.6, cut, 0.2, 0.012, 0.06, detune, vibrato=0.12), gain)


def power(s: Song, bus: str, chords: list[str], steps: str, octave: int, gain: float) -> None:
    unit = 4 / len(steps)
    for bar, name in enumerate(chords):
        root, _ = chord(name)
        for k, c in enumerate(steps):
            if c == ".":
                continue
            length = unit * s.beat * (0.95 if c == "X" else 0.55)
            for iv in (0, 7, 12):
                s.add(bus, bar * 4 + k * unit, saw(hz(12 * octave + root + iv), length, 3200, 1500, 0.1), gain * (1 if c == "X" else 0.8))


def crashes(s: Song, bus: str, every: int) -> None:
    for bar in range(0, s.bars, every):
        s.hit(bus, bar * 4, "crash", 0.8, 0.3 if bar % (2 * every) else -0.3)


# ---------------------------------------------------------------- tracks: each returns (song, base buses, intense buses)
def orbit():
    """Bright synthwave cruise."""
    s = Song(118, 24)
    ch = ["Am", "F", "C", "G", "Am", "F", "Dm", "E"] * 2 + ["F", "G", "Am", "Em", "F", "G", "C", "E"]
    for b in range(s.bars):
        s.pattern("drums", b, "kick", "X...x...X...x...", 0.75)
        s.pattern("drums", b, "hat", "..x...x...x...x.", 0.6, 0.2)
        s.pattern("idrums", b, "clap", "....X.......X...", 0.9)
        s.pattern("idrums", b, "hat", "xoxoxoxoxoxoxoxX", 0.6, -0.3)
        if b % 8 == 7:
            s.pattern("idrums", b, "snare", "........x.x.xxXX", 0.7)
    pads(s, "pad", ch, 4, 0.085, 1300)
    bassline(s, "bass", ch, "r.rr.rr.r.rr.ror", 2, 0.34, 900, 220)
    arps(s, "arp", ch, (0, 2, 4, 5, 3, 1, 4, 2), 5, 0.075, 3200)
    hook = [(0, 1.5, 76), (1.5, .5, 74), (2, 2, 72), (4, 1.5, 77), (5.5, .5, 76), (6, 2, 72), (8, 1.5, 79), (9.5, .5, 76), (10, 2, 74), (12, 1, 71), (13, 1, 74), (14, 2, 79)]
    tail = [(0, 1.5, 76), (1.5, .5, 81), (2, 2, 79), (4, 1.5, 77), (5.5, .5, 76), (6, 2, 74), (8, 1, 74), (9, 1, 77), (10, 2, 81), (12, 1, 80), (13, 1, 76), (14, 2, 71)]
    lift = [(0, 2, 81), (2, 2, 84), (4, 2, 83), (6, 2, 79), (8, 3, 84), (11, 1, 83), (12, 4, 79), (16, 2, 81), (18, 2, 84), (20, 2, 86), (22, 2, 83), (24, 4, 88), (28, 2, 86), (30, 2, 83)]
    for at, part in ((0, hook), (4, tail), (8, hook), (12, tail), (16, lift)):
        melody(s, "lead", at, part, 0.15, 2600)
    crashes(s, "idrums", 8)
    s.duck("pad", 0.5), s.duck("bass", 0.45)
    s.echo("arp", 0.75, 0.5, 0.45), s.echo("lead", 0.75, 0.45, 0.3)
    s.reverb("pad", 2.4, 0.5), s.reverb("lead", 2.0, 0.35), s.reverb("idrums", 0.9, 0.12)
    return s, ("drums", "pad", "bass", "arp"), ("idrums", "lead")


def foundry():
    """Industrial: hammers, anvils and a gritty phrygian riff."""
    s = Song(128, 24)
    ch = ["Dm", "Dm", "Eb", "Dm", "Dm", "Dm", "Cm", "Eb"] * 2 + ["Bb", "C", "Dm", "Dm", "Bb", "C", "Eb", "A"]
    for b in range(s.bars):
        s.pattern("drums", b, "kick", "X...X...X...X.x.", 0.85)
        s.pattern("drums", b, "clang", "......x......x.." if b % 2 else "..........X...o.", 0.9, 0.5 if b % 2 else -0.5)
        s.pattern("drums", b, "toml", "............x.xx" if b % 4 == 3 else "..........x.....", 0.5, -0.2)
        s.pattern("idrums", b, "snare", "....X..o....X.o.", 0.95)
        s.pattern("idrums", b, "openhat", "..x...x...x...x.", 0.7, 0.3)
        s.pattern("idrums", b, "hat", "xxxxxxxxxxxxxxxx", 0.4, -0.3)
        s.pattern("idrums", b, "clang", "X.......X.......", 0.5, 0.1)
    bassline(s, "bass", ch, "rr.rr.rrr.rr.fro", 2, 0.4, 1500, 260, odd=True)
    s.drive("bass", 2.2, 0.42)
    pads(s, "pad", [c if c.endswith("m") else c for c in ch], 3, 0.1, 700)
    power(s, "riff", ch, "X..x..X.x..xX.x.", 3, 0.16)
    s.drive("riff", 5, 0.2)
    motif = [(0, .75, 74), (.75, .75, 75), (1.5, 1, 74), (3, .5, 70), (3.5, .5, 72), (4, 3, 74), (8, .75, 79), (8.75, .75, 77), (9.5, 1, 75), (11, 1, 74), (12, 3.5, 70)]
    climb = [(0, 2, 77), (2, 2, 74), (4, 2, 79), (6, 2, 76), (8, 4, 81), (12, 2, 79), (14, 2, 77), (16, 2, 77), (18, 2, 82), (20, 2, 79), (22, 2, 84), (24, 4, 82), (28, 4, 81)]
    for at in (4, 12):
        melody(s, "lead", at, motif, 0.13, 1900)
    melody(s, "lead", 16, climb, 0.14, 2200)
    crashes(s, "idrums", 8)
    s.duck("pad", 0.6), s.duck("bass", 0.4)
    s.echo("lead", 0.5, 0.4, 0.3)
    s.reverb("drums", 1.6, 0.22), s.reverb("pad", 2.8, 0.5), s.reverb("lead", 1.8, 0.3)
    return s, ("drums", "bass", "pad"), ("idrums", "riff", "lead")


def hive():
    """Fast, uneasy breakbeat under half-time alien pads."""
    s = Song(168, 32)
    ch = ["F#m", "F#m", "D", "D", "Bm", "Bm", "C#", "C#"] * 2 + ["D", "D", "E", "E", "F#m", "F#m", "C", "C#"] * 2
    for b in range(s.bars):
        s.pattern("drums", b, "softkick", "X.........x.....", 1.0)
        s.pattern("drums", b, "hat", "..x...x...x...x.", 0.5, 0.35)
        s.pattern("idrums", b, "kick", "X.........X....." if b % 2 == 0 else "X..x......X.....", 0.85)
        s.pattern("idrums", b, "snare", "....X..o.o..X..o" if b % 4 != 3 else "....X..o.oX.X.XX", 0.95)
        s.pattern("idrums", b, "hat", "x.xxx.xxx.xxx.xx", 0.5, -0.3)
    pads(s, "pad", ch, 4, 0.075, 1000)
    arps(s, "arp", ch, (0, 3, 1, 4, 2, 5), 5, 0.07, 2600, per_bar=12)
    bassline(s, "bass", ch, "r.....r...r.....", 2, 0.42, 500, 160)
    bassline(s, "ibass", ch, "r..r..r.r..r.ro.", 2, 0.34, 1800, 260, odd=True)
    s.drive("ibass", 2.5, 0.28)
    eerie = [(0, 6, 73), (6, 2, 72), (8, 6, 69), (14, 2, 73), (16, 6, 74), (22, 2, 71), (24, 8, 68)]
    rise = [(0, 4, 78), (4, 4, 81), (8, 4, 80), (12, 4, 83), (16, 8, 85), (24, 4, 84), (28, 4, 80)]
    for at, part in ((0, eerie), (8, eerie), (16, rise), (24, rise)):
        melody(s, "lead", at, part, 0.12, 1700, 0.14)
    crashes(s, "idrums", 8)
    s.duck("pad", 0.4)
    s.echo("arp", 1.0, 0.55, 0.5), s.echo("lead", 1.5, 0.5, 0.35)
    s.reverb("pad", 3.5, 0.7), s.reverb("arp", 2.5, 0.35), s.reverb("lead", 3, 0.5), s.reverb("idrums", 0.8, 0.1)
    return s, ("drums", "pad", "arp", "bass"), ("idrums", "ibass", "lead")


def boss():
    """Galloping low riff with sirens."""
    s = Song(150, 24)
    ch = ["E5", "E5", "G5", "F5", "E5", "E5", "Bb5", "B5"] * 2 + ["C5", "D5", "E5", "E5", "C5", "D5", "F5", "B5"]
    for b in range(s.bars):
        s.pattern("drums", b, "kick", "X..xX..xX..xX.xx", 0.9)
        s.pattern("drums", b, "snare", "....X.......X...", 0.95)
        s.pattern("drums", b, "hat", "x.x.x.x.x.x.x.x.", 0.5, 0.25)
        if b % 4 == 3:
            s.pattern("drums", b, "tomh", "........xx......", 0.8, -0.4)
            s.pattern("drums", b, "tomm", "..........xx....", 0.8, 0)
            s.pattern("drums", b, "toml", "............xxxx", 0.9, 0.4)
        s.pattern("idrums", b, "kick", "xxxxxxxxxxxxxxxx", 0.5)
        s.pattern("idrums", b, "openhat", "x...x...x...x...", 0.8, -0.3)
    bassline(s, "bass", ch, "r.rrr.rrr.rrr.ro", 2, 0.4, 1400, 240, odd=True)
    s.drive("bass", 2, 0.45)
    pads(s, "brass", [c.replace("5", "") + "5" for c in ch], 3, 0.1, 900)
    power(s, "riff", ch, "X.xxX.xxX.xxX.X.", 3, 0.17)
    s.drive("riff", 6, 0.24)
    siren = [(0, 1, 76), (1, 1, 77), (2, 1, 76), (3, 1, 71), (4, 1, 76), (5, 1, 77), (6, 2, 79), (8, 1, 82), (9, 1, 81), (10, 1, 79), (11, 1, 77), (12, 4, 78)]
    charge = [(0, 1.5, 79), (1.5, 1.5, 76), (3, 1, 79), (4, 1.5, 81), (5.5, 1.5, 78), (7, 1, 81), (8, 4, 83), (12, 2, 88), (14, 2, 86), (16, 1.5, 84), (17.5, 1.5, 79), (19, 1, 84), (20, 1.5, 86), (21.5, 1.5, 81), (23, 1, 86), (24, 4, 84), (28, 4, 83)]
    for at in (0, 4, 8, 12):
        melody(s, "lead", at, siren, 0.14, 2600, 0.1)
    melody(s, "lead", 16, charge, 0.15, 2800, 0.1)
    crashes(s, "idrums", 4)
    s.duck("bass", 0.35), s.duck("brass", 0.4)
    s.echo("lead", 0.5, 0.4, 0.28)
    s.reverb("drums", 0.9, 0.14), s.reverb("brass", 2, 0.4), s.reverb("lead", 1.6, 0.3)
    return s, ("drums", "bass", "brass"), ("idrums", "riff", "lead")


def final():
    """Choir, bells and racing strings for the Hive Mother."""
    s = Song(160, 32)
    ch = ["Cm", "Cm", "Ab", "Ab", "Fm", "Fm", "G", "G"] * 2 + ["Ab", "Bb", "Cm", "Cm", "Ab", "Bb", "G", "G", "Fm", "Cm", "Ab", "Eb", "Fm", "C#", "G", "G"]
    for b in range(s.bars):
        s.pattern("drums", b, "kick", "X.....x.X.....x.", 0.9)
        s.pattern("drums", b, "toml", "..xx..x...xx..xx", 0.6, -0.3)
        s.pattern("drums", b, "tomm", "....x.......x...", 0.6, 0.3)
        s.pattern("idrums", b, "snare", "....X.......X.oo" if b % 4 != 3 else "....X...x.x.XXXX", 1.0)
        s.pattern("idrums", b, "kick", "x.xxx.xxx.xxx.xx", 0.55)
        s.pattern("idrums", b, "openhat", "x...x...x...x...", 0.8, 0.3)
        if b % 4 == 0:
            s.hit("bell", b * 4, "bell", 0.9)
    pads(s, "choir", ch, 4, 0.2, 0, voice=choir)
    arps(s, "strings", ch, (0, 1, 2, 1, 3, 1, 2, 1), 4, 0.1, 2400)
    bassline(s, "bass", ch, "r.r.r.r.r.r.r.o.", 2, 0.4, 900, 200)
    power(s, "riff", ch, "X.xxx.xxX.xxx.X.", 3, 0.15)
    s.drive("riff", 5, 0.2)
    theme = [(0, 3, 79), (3, 1, 80), (4, 4, 79), (8, 3, 75), (11, 1, 77), (12, 4, 72), (16, 3, 80), (19, 1, 79), (20, 4, 77), (24, 4, 79), (28, 4, 83)]
    fate = [(0, 4, 84), (4, 4, 86), (8, 6, 87), (14, 2, 86), (16, 4, 84), (20, 4, 82), (24, 8, 83), (32, 4, 84), (36, 4, 79), (40, 4, 80), (44, 4, 82), (48, 4, 84), (52, 4, 85), (56, 8, 83)]
    for at, part in ((0, theme), (8, theme), (16, fate)):
        melody(s, "lead", at, part, 0.14, 2300, 0.1)
        for k in (-1, 1):
            melody(s, "ilead", at, [(a, d, m + 12 * (k > 0)) for a, d, m in part], 0.06, 3000, 0.15)
    crashes(s, "idrums", 4)
    s.duck("bass", 0.4)
    s.echo("strings", 0.75, 0.4, 0.3)
    for b, sec, m in (("choir", 3.2, 0.7), ("strings", 1.8, 0.3), ("bell", 3.5, 0.5), ("lead", 2.4, 0.4), ("drums", 1.2, 0.18)):
        s.reverb(b, sec, m)
    return s, ("drums", "choir", "strings", "bass", "bell", "lead"), ("idrums", "riff", "ilead")


def victory():
    """Triumphant major-key parade."""
    s = Song(124, 16)
    ch = ["C", "G", "Am", "F", "C", "G", "F", "G"] * 2
    for b in range(s.bars):
        s.pattern("drums", b, "kick", "X...X...X...X...", 0.8)
        s.pattern("drums", b, "clap", "....X.......X...", 0.8)
        s.pattern("idrums", b, "hat", "xoxoxoxoxoxoxoxo", 0.6, 0.3)
        s.pattern("idrums", b, "openhat", "..x...x...x...x.", 0.6, -0.3)
    pads(s, "pad", ch, 4, 0.1, 1800)
    bassline(s, "bass", ch, "r.r.r.r.r.r.o.o.", 2, 0.36, 1000, 240)
    arps(s, "arp", ch, (0, 1, 2, 3, 4, 5, 4, 2), 5, 0.07, 3800)
    fan = [(0, 1, 79), (1, .5, 79), (1.5, .5, 79), (2, 2, 84), (4, 2, 83), (6, 2, 86), (8, 1.5, 88), (9.5, .5, 86), (10, 2, 84), (12, 4, 81),
           (16, 1, 79), (17, .5, 79), (17.5, .5, 84), (18, 2, 88), (20, 2, 86), (22, 2, 91), (24, 3, 89), (27, 1, 88), (28, 4, 86)]
    for at in (0, 8):
        melody(s, "lead", at, fan, 0.17, 2600)
        melody(s, "lead", at, [(a, d, m - 12) for a, d, m in fan], 0.1, 1800)
    crashes(s, "idrums", 4)
    s.duck("pad", 0.45), s.duck("bass", 0.4)
    s.echo("arp", 0.75, 0.5, 0.4)
    s.reverb("pad", 2.4, 0.5), s.reverb("lead", 2.2, 0.4)
    return s, ("drums", "pad", "bass", "arp", "lead"), ("idrums",)


# Final balance in dB per instrument, set from measured levels so melodies sit on top of the rhythm.
TRIM = {
    "orbit": {"arp": 6, "idrums": 7, "lead": 1},
    "foundry": {"drums": -2, "idrums": 5, "riff": 5, "lead": 5},
    "hive": {"arp": 4, "lead": 2, "ibass": 4, "idrums": -2},
    "boss": {"drums": -4, "riff": 3, "lead": 3, "bass": 1, "brass": 1, "idrums": -1},
    "final": {"choir": -7, "strings": 6, "lead": 2, "drums": -2, "riff": 3, "idrums": -2, "ilead": 3},
    "victory": {"arp": 6, "idrums": 6},
}
TRACKS = {"orbit": orbit, "foundry": foundry, "hive": hive, "boss": boss, "final": final, "victory": victory}


def write_wav(path: Path, x: np.ndarray) -> None:
    with wave.open(str(path), "wb") as w:
        w.setnchannels(2), w.setsampwidth(2), w.setframerate(SR)
        w.writeframes((np.clip(x, -1, 1).T * 32767).astype("<i2").tobytes())


def render(name: str, out: Path, ffmpeg: str, wav_dir: Path) -> dict:
    song, base_names, intense_names = TRACKS[name]()
    for bus, db in TRIM[name].items():
        song.buses[bus] *= 10 ** (db / 20)
    base, intense = song.mix(base_names), song.mix(intense_names)
    full = base + intense
    # One gain for both layers so that together they stay just under clipping.
    gain = 1.15 / np.percentile(np.abs(full), 99.9)
    report = {"track": name, "seconds": round(song.n / SR, 2)}
    for layer, x in (("base", base), ("intense", intense)):
        y = np.tanh(x * gain * 0.8)
        jump = float(np.abs(y[:, 0] - y[:, -1]).max())
        if not np.isfinite(y).all() or np.abs(y).max() < 0.1:
            raise RuntimeError(f"{name}-{layer}: silent or broken render")
        wav = wav_dir / f"{name}-{layer}.wav"
        write_wav(wav, y)
        ogg = out / f"{name}-{layer}.ogg"
        subprocess.run([ffmpeg, "-y", "-loglevel", "error", "-i", str(wav), "-c:a", "libvorbis", "-q:a", "4", str(ogg)], check=True)
        report[layer] = {"rms_db": round(20 * np.log10(np.sqrt((y ** 2).mean())), 1), "peak": round(float(np.abs(y).max()), 2),
                         "loop_jump": round(jump, 3), "kb": ogg.stat().st_size // 1024}
    both = np.tanh(base * gain * 0.8) + np.tanh(intense * gain * 0.8)
    report["sum_peak"] = round(float(np.abs(both).max()), 2)
    return report


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--ffmpeg", default="ffmpeg")
    ap.add_argument("--only", choices=sorted(TRACKS), action="append")
    ap.add_argument("--wav-dir", type=Path, help="keep the WAV renders here")
    args = ap.parse_args()
    out = Path(__file__).resolve().parents[1] / "public/ablast/music"
    out.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        wav_dir = args.wav_dir or Path(tmp)
        wav_dir.mkdir(parents=True, exist_ok=True)
        for name in args.only or TRACKS:
            print(json.dumps(render(name, out, args.ffmpeg, wav_dir)), flush=True)
    return 0


if __name__ == "__main__":
    sys.exit(main())
