"""Compose and render the original Pocket Ace soundtrack and effects (no samples, no external material).

Run with any Python that has numpy and point it to ffmpeg:
    python scripts/generate_pocket_ace_audio.py --ffmpeg path/to/ffmpeg.exe --out DIR [--only sector-1]

Writes DIR/music/<track>-{base,intense}.ogg, two seamless loops the game plays in sync, and DIR/sounds/<effect>.ogg.
The instruments and the mixer are the ones of the A-Blast soundtrack.
"""
from __future__ import annotations

import argparse
import json
import subprocess
import sys
import tempfile
import wave
from pathlib import Path

import numpy as np

import generate_ablast_music as synth
from generate_ablast_music import SR, Song, arps, band, bassline, crashes, hz, melody, noise, pads, power, saw, times


# ---------------------------------------------------------------- music
def dome():
    """The hum of the dome in the menu: slow glass pads and distant bells."""
    s = Song(72, 8)
    ch = ["Am", "Em", "F", "C", "Am", "Em", "Dm", "E"]
    pads(s, "pad", ch, 4, 0.11, 620)
    pads(s, "low", [c[0] + "5" for c in ch], 2, 0.1, 260)
    for at, m in ((1, 88), (3.5, 83), (6, 84), (9, 81), (11.5, 88), (14, 79), (17, 86), (20.5, 84), (25, 88), (27, 91), (30, 80)):
        s.add("bells", at, chime(m, 2.4), 0.12, 0.6 * (-1) ** int(at))
    arps(s, "arp", ch, (0, 2, 4, 3), 5, 0.09, 1500, per_bar=8)
    s.echo("bells", 1.5, 0.5, 0.5)
    s.reverb("pad", 4, 0.8), s.reverb("bells", 4, 0.8), s.reverb("arp", 3, 0.5)
    return s, ("pad", "low", "bells"), ("arp",)


def sector_1():
    """Pocket arcade: square-wave bounce in a bright key."""
    s = Song(122, 24)
    ch = ["G", "D", "Em", "C", "G", "D", "Am", "D"] * 2 + ["Em", "C", "G", "D", "Em", "C", "Am", "D"]
    for b in range(s.bars):
        s.pattern("drums", b, "kick", "X...X...X...X.x.", 0.75)
        s.pattern("drums", b, "hat", "..x...x...x...x.", 0.6, 0.25)
        s.pattern("idrums", b, "clap", "....X.......X..o", 0.9)
        s.pattern("idrums", b, "hat", "xoxxoxxoxxoxxoxx", 0.5, -0.3)
        if b % 8 == 7:
            s.pattern("idrums", b, "tomh", "........x.x.....", 0.7, -0.3)
            s.pattern("idrums", b, "toml", "............xxXX", 0.7, 0.3)
    pads(s, "pad", ch, 4, 0.06, 1500)
    bassline(s, "bass", ch, "r..r..o.r..r.fo.", 2, 0.34, 1100, 240, odd=True)
    arps(s, "arp", ch, (0, 1, 2, 4, 2, 1, 3, 5), 5, 0.08, 4200)
    hook = [(0, .5, 79), (.5, .5, 83), (1, 1, 86), (2.5, .5, 83), (3, 1, 81), (4, .5, 78), (4.5, .5, 81), (5, 1, 86), (6.5, .5, 81), (7, 1, 78),
            (8, .5, 76), (8.5, .5, 79), (9, 1, 83), (10.5, .5, 79), (11, 1, 78), (12, 1.5, 76), (13.5, .5, 79), (14, 2, 84)]
    back = [(0, .5, 79), (.5, .5, 83), (1, 1, 86), (2.5, .5, 88), (3, 1, 86), (4, 1.5, 81), (5.5, .5, 83), (6, 2, 78), (8, 1, 76), (9, 1, 81), (10, 2, 84), (12, 1, 83), (13, 1, 81), (14, 2, 78)]
    lift = [(0, 2, 83), (2, 2, 79), (4, 2, 84), (6, 2, 88), (8, 3, 86), (11, 1, 83), (12, 4, 81), (16, 2, 83), (18, 2, 88), (20, 2, 91), (22, 2, 88), (24, 2, 84), (26, 2, 88), (28, 4, 90)]
    for at, part in ((0, hook), (4, back), (8, hook), (12, back), (16, lift)):
        for note, length, m in part:
            s.add("lead", at * 4 + note, saw(hz(m), length * s.beat * 0.95, 4200, 1800, 0.12, 0.004, 0.04, odd=True, vibrato=0.1), 0.13)
    crashes(s, "idrums", 8)
    s.duck("pad", 0.5), s.duck("bass", 0.35)
    s.echo("arp", 0.75, 0.45, 0.4), s.echo("lead", 0.75, 0.4, 0.3)
    s.reverb("pad", 2.2, 0.5), s.reverb("lead", 1.6, 0.25), s.reverb("idrums", 0.8, 0.12)
    return s, ("drums", "pad", "bass", "arp"), ("idrums", "lead")


def sector_2():
    """Laser corridor: cold electro with a limping bass."""
    s = Song(130, 24)
    ch = ["Bm", "Bm", "G", "F#m", "Bm", "Bm", "Em", "F#"] * 2 + ["G", "A", "Bm", "Bm", "G", "A", "C", "F#"]
    for b in range(s.bars):
        s.pattern("drums", b, "kick", "X..x..X...x.X...", 0.85)
        s.pattern("drums", b, "hat", "x.x.x.x.x.x.x.x.", 0.45, 0.3)
        s.pattern("idrums", b, "snare", "....X.......X..." if b % 4 != 3 else "....X.....x.X.xX", 0.9)
        s.pattern("idrums", b, "openhat", "..x...x...x...x.", 0.6, -0.3)
        s.pattern("idrums", b, "clang", "...............X" if b % 2 else "......X.........", 0.35, 0.5)
    pads(s, "pad", ch, 3, 0.08, 800)
    bassline(s, "bass", ch, "r..r..r.o..r..f.", 2, 0.4, 1700, 220, odd=True)
    s.drive("bass", 1.8, 0.45)
    arps(s, "arp", ch, (5, 4, 2, 0, 3, 1), 5, 0.07, 3000, per_bar=16)
    cold = [(0, 3, 78), (3, 1, 76), (4, 2, 74), (6, 2, 71), (8, 3, 79), (11, 1, 78), (12, 4, 73)]
    warn = [(0, 1, 83), (1, 1, 85), (2, 2, 86), (4, 3, 83), (8, 1, 79), (9, 1, 83), (10, 2, 88), (12, 4, 85)]
    peak = [(0, 2, 86), (2, 2, 83), (4, 2, 85), (6, 2, 88), (8, 4, 90), (12, 4, 86), (16, 2, 86), (18, 2, 91), (20, 4, 90), (24, 4, 91), (28, 4, 90)]
    for at, part in ((0, cold), (4, warn), (8, cold), (12, warn), (16, peak)):
        melody(s, "lead", at, part, 0.13, 2100, 0.1)
    crashes(s, "idrums", 8)
    s.duck("pad", 0.6), s.duck("bass", 0.3)
    s.echo("arp", 0.75, 0.5, 0.5), s.echo("lead", 1.0, 0.4, 0.3)
    s.reverb("pad", 3, 0.6), s.reverb("lead", 2.4, 0.4), s.reverb("idrums", 1, 0.15)
    return s, ("drums", "pad", "bass", "arp"), ("idrums", "lead")


def sector_3():
    """Red alert: fast, low and never at rest."""
    s = Song(146, 32)
    ch = ["Em", "Em", "C", "D", "Em", "Em", "F", "B"] * 2 + ["Am", "B", "Em", "Em", "Am", "C", "F", "B"] * 2
    for b in range(s.bars):
        s.pattern("drums", b, "kick", "X...X...X...X...", 0.9)
        s.pattern("drums", b, "toml", "..x...x...x...xx" if b % 2 else "..x...x...x.....", 0.45, -0.3)
        s.pattern("idrums", b, "snare", "....X..o....X.o." if b % 4 != 3 else "....X..oX.X.XXXX", 0.95)
        s.pattern("idrums", b, "hat", "xxxxxxxxxxxxxxxx", 0.45, 0.3)
        s.pattern("idrums", b, "openhat", "..x...x...x...x.", 0.6, -0.3)
    pads(s, "pad", ch, 3, 0.08, 1000)
    bassline(s, "bass", ch, "rrrorrrorrrorrfo", 2, 0.36, 1500, 240, odd=True)
    s.drive("bass", 2, 0.42)
    arps(s, "arp", ch, (0, 2, 1, 3, 2, 4, 3, 5), 5, 0.06, 3200)
    power(s, "riff", ch, "X..X..X.X..X..x.", 3, 0.14)
    s.drive("riff", 4, 0.18)
    run = [(0, 1, 76), (1, 1, 79), (2, 2, 83), (4, 1.5, 84), (5.5, .5, 83), (6, 2, 79), (8, 1, 79), (9, 1, 81), (10, 2, 78), (12, 4, 76)]
    cry = [(0, 2, 83), (2, 1, 84), (3, 1, 83), (4, 4, 79), (8, 2, 81), (10, 2, 84), (12, 4, 87)]
    wide = [(0, 4, 88), (4, 4, 87), (8, 6, 88), (14, 2, 91), (16, 4, 88), (20, 4, 84), (24, 4, 89), (28, 4, 87)]
    for at, part in ((0, run), (4, cry), (8, run), (12, cry), (16, wide), (24, wide)):
        melody(s, "lead", at, part, 0.14, 2500, 0.1)
    crashes(s, "idrums", 8)
    s.duck("pad", 0.6), s.duck("bass", 0.4)
    s.echo("lead", 0.75, 0.4, 0.28), s.echo("arp", 0.5, 0.4, 0.3)
    s.reverb("pad", 2.4, 0.5), s.reverb("lead", 2, 0.35), s.reverb("idrums", 0.9, 0.12)
    return s, ("drums", "pad", "bass", "arp"), ("idrums", "riff", "lead")


def boss():
    """Duel with a machine: stabs, rolls and a call that climbs."""
    s = Song(156, 24)
    ch = ["Dm", "Dm", "Bb", "C", "Dm", "Dm", "Eb", "A"] * 2 + ["Gm", "A", "Dm", "Bb", "Gm", "A", "Eb", "A"]
    for b in range(s.bars):
        s.pattern("drums", b, "kick", "X.xX..X.X.xX..X.", 0.9)
        s.pattern("drums", b, "snare", "....X.......X...", 0.9)
        s.pattern("drums", b, "tomm", "..............xx" if b % 2 else "................", 0.8, 0.3)
        s.pattern("idrums", b, "hat", "xxxxxxxxxxxxxxxx", 0.5, 0.3)
        s.pattern("idrums", b, "openhat", "x...x...x...x...", 0.7, -0.3)
        s.pattern("idrums", b, "tomh", "......x.......x." if b % 4 != 3 else "......x.x.x.xxxx", 0.7, -0.4)
    bassline(s, "bass", ch, "r.rr.rr.r.rr.rfo", 2, 0.4, 1600, 240, odd=True)
    s.drive("bass", 2.2, 0.44)
    pads(s, "brass", ch, 3, 0.1, 1100)
    power(s, "riff", ch, "X.....X.X...X.xx", 3, 0.17)
    s.drive("riff", 6, 0.22)
    call = [(0, .5, 74), (.5, .5, 77), (1, 1, 81), (2, 2, 80), (4, .5, 74), (4.5, .5, 77), (5, 1, 82), (6, 2, 81), (8, .5, 77), (8.5, .5, 81), (9, 1, 86), (10, 2, 84), (12, 2, 82), (14, 2, 81)]
    climb = [(0, 2, 82), (2, 2, 86), (4, 4, 85), (8, 2, 86), (10, 2, 89), (12, 4, 86), (16, 2, 91), (18, 2, 86), (20, 4, 88), (24, 4, 87), (28, 4, 85)]
    for at, part in ((0, call), (4, call), (8, call), (12, call), (16, climb)):
        melody(s, "lead", at, part, 0.15, 2800, 0.1)
    crashes(s, "idrums", 4)
    s.duck("bass", 0.35), s.duck("brass", 0.45)
    s.echo("lead", 0.5, 0.4, 0.28)
    s.reverb("drums", 0.9, 0.14), s.reverb("brass", 2, 0.4), s.reverb("lead", 1.6, 0.3)
    return s, ("drums", "bass", "brass"), ("idrums", "riff", "lead")


def victory():
    """High score: the sector 1 tune comes back in full colour."""
    s = Song(128, 16)
    ch = ["G", "D", "Em", "C", "G", "D", "C", "D"] * 2
    for b in range(s.bars):
        s.pattern("drums", b, "kick", "X...X...X...X...", 0.8)
        s.pattern("drums", b, "clap", "....X.......X...", 0.8)
        s.pattern("idrums", b, "hat", "xoxoxoxoxoxoxoxo", 0.6, 0.3)
        s.pattern("idrums", b, "openhat", "..x...x...x...x.", 0.6, -0.3)
    pads(s, "pad", ch, 4, 0.1, 1900)
    bassline(s, "bass", ch, "r.r.r.o.r.r.f.o.", 2, 0.36, 1000, 240)
    arps(s, "arp", ch, (0, 1, 2, 3, 4, 5, 4, 2), 5, 0.07, 3800)
    tune = [(0, .5, 79), (.5, .5, 83), (1, 1, 86), (2.5, .5, 88), (3, 1, 91), (4, 2, 90), (6, 2, 86), (8, .5, 88), (8.5, .5, 86), (9, 1, 83), (10, 2, 88), (12, 4, 84),
            (16, .5, 79), (16.5, .5, 83), (17, 1, 86), (18.5, .5, 88), (19, 1, 91), (20, 2, 93), (22, 2, 90), (24, 2, 91), (26, 2, 88), (28, 4, 90)]
    for at in (0, 8):
        melody(s, "lead", at, tune, 0.15, 2800)
        melody(s, "lead", at, [(a, d, m - 12) for a, d, m in tune], 0.09, 1800)
    crashes(s, "idrums", 4)
    s.duck("pad", 0.45), s.duck("bass", 0.4)
    s.echo("arp", 0.75, 0.5, 0.4)
    s.reverb("pad", 2.4, 0.5), s.reverb("lead", 2.2, 0.4)
    return s, ("drums", "pad", "bass", "arp", "lead"), ("idrums",)


TRACKS = {"dome": dome, "sector-1": sector_1, "sector-2": sector_2, "sector-3": sector_3, "boss": boss, "victory": victory}
# Final balance in dB per instrument. Headset speakers have little bass, so the base layer carries its tune in the mids.
TRIM = {
    "dome": {"low": -5, "arp": 3},
    "sector-1": {"drums": -4, "bass": -4, "pad": 5, "arp": 10, "idrums": 2, "lead": 1},
    "sector-2": {"drums": -5, "bass": -4, "pad": 6, "arp": 10, "idrums": 1, "lead": 2},
    "sector-3": {"drums": -5, "bass": -4, "pad": 6, "arp": 10, "riff": 2, "lead": 2, "idrums": -2},
    "boss": {"drums": -5, "bass": -4, "brass": 7, "riff": 3, "lead": 2, "idrums": -1},
    "victory": {"drums": -2, "bass": -3, "arp": 8, "idrums": 5},
}


# ---------------------------------------------------------------- effects
def chime(midi: float, dur: float) -> np.ndarray:
    t = times(dur)
    return sum(a * np.sin(2 * np.pi * hz(midi) * k * t) * np.exp(-t * d / dur) for k, a, d in ((1, 1, 4), (2.01, 0.4, 7), (3.02, 0.2, 10), (5.4, 0.08, 16)))


def sweep(f0: float, f1: float, dur: float, bend: float, fall: float, square: float = 0.0) -> np.ndarray:
    """Tone that slides from f0 to f1; `bend` and `fall` are the times of the slide and of the fade."""
    t = times(dur)
    phase = 2 * np.pi * np.cumsum(f1 + (f0 - f1) * np.exp(-t / bend)) / SR
    x = np.sin(phase)
    if square:
        x = (1 - square) * x + square * sum(np.sin(k * phase) / k for k in (1, 3, 5, 7))
    return x * np.exp(-t / fall) * np.minimum(1, t / 0.002)


def hiss(dur: float, lo: float, hi: float, fall: float, rise: float = 0.002) -> np.ndarray:
    t = times(dur)
    return band(noise(len(t)), lo, hi) * np.exp(-t / fall) * np.minimum(1, t / rise)


def stack(*parts: tuple[float, np.ndarray]) -> np.ndarray:
    """Adds sounds that start at different seconds."""
    out = np.zeros(max(int(at * SR) + len(x) for at, x in parts))
    for at, x in parts:
        out[int(at * SR):][: len(x)] += x
    return out


def room(x: np.ndarray, seconds: float, mix: float) -> np.ndarray:
    tail = times(seconds)
    ir = band(noise(len(tail)), 300, 7000) * np.exp(-tail / (seconds / 4))
    n = len(x) + len(ir)
    wet = np.fft.irfft(np.fft.rfft(x, n) * np.fft.rfft(ir / np.sqrt((ir ** 2).sum()), n), n)
    return np.pad(x, (0, len(ir))) + wet * mix


def blast(size: float) -> np.ndarray:
    dur = 0.5 * size
    return np.tanh(2 * stack((0, sweep(190, 38, dur, 0.05 * size, 0.16 * size)), (0, 0.9 * hiss(dur, 120, 3800, 0.1 * size)), (0, 0.4 * hiss(0.06, 2500, 12000, 0.015))))


SOUNDS = {
    # The "pew" of an arcade laser: a sharp start and a long slide down.
    "shot": lambda: stack((0, sweep(3000, 480, 0.2, 0.05, 0.065, 0.3)), (0, 0.4 * sweep(4500, 720, 0.14, 0.04, 0.035)), (0, 0.2 * hiss(0.02, 4000, 12000, 0.005))),
    "graze": lambda: room(stack((0, 0.6 * chime(96, 0.16)), (0, 0.5 * hiss(0.12, 5000, 14000, 0.03, 0.02))), 0.2, 0.2),
    "arrival": lambda: room(sweep(260, 900, 0.42, 0.25, 0.16, 0.2) * np.sin(np.pi * times(0.42) / 0.42), 0.5, 0.4),
    "enemy-hit": lambda: stack((0, sweep(900, 420, 0.05, 0.012, 0.018, 0.5)), (0, 0.5 * hiss(0.04, 1800, 8000, 0.01))),
    "shield-hit": lambda: room(stack((0, 0.6 * chime(87, 0.22)), (0, 0.5 * chime(90.4, 0.18))), 0.3, 0.25),
    "enemy-down": lambda: room(stack((0, blast(0.9)), (0.02, 0.35 * sweep(1500, 200, 0.22, 0.06, 0.08, 0.6))), 0.5, 0.25),
    "mine": lambda: room(stack((0, 0.7 * blast(0.6)), (0, 0.5 * sweep(700, 1700, 0.16, 0.08, 0.06, 0.4))), 0.3, 0.2),
    "laser": lambda: room(np.tanh(1.6 * stack((0, 0.8 * saw(110, 0.9, 5200, 500, 0.35, detune=0.2)), (0, 0.7 * saw(55, 0.9, 1500, 300, 0.4)), (0, 0.5 * sweep(3200, 300, 0.3, 0.05, 0.09)))), 0.6, 0.25),
    "pickup": lambda: room(stack(*[(i * 0.055, 0.7 * chime(m, 0.4)) for i, m in enumerate((79, 83, 86, 91))]), 0.6, 0.3),
    "overdrive": lambda: room(np.tanh(1.8 * stack((0, sweep(60, 52, 1.5, 0.2, 0.9)), (0, 0.6 * saw(130, 1.5, 6000, 900, 0.7, detune=0.15)), (0, 0.6 * saw(195, 1.4, 5000, 900, 0.6, detune=0.1)), (0, 0.35 * hiss(1.4, 1500, 9000, 0.5, 0.05)))), 0.8, 0.3),
    "bomb": lambda: room(np.tanh(1.5 * stack((0, 0.6 * sweep(300, 2400, 0.16, 0.12, 0.2, 0.3)), (0.12, blast(2.2)), (0.14, 0.4 * chime(67, 1.2)))), 1.4, 0.35),
    "ship-hit": lambda: room(np.tanh(2 * stack((0, blast(1.1)), (0, 0.6 * sweep(1200, 110, 0.4, 0.09, 0.15, 0.8)), (0.16, 0.45 * sweep(880, 880, 0.09, 1, 0.05, 0.8)), (0.3, 0.45 * sweep(880, 880, 0.09, 1, 0.05, 0.8)))), 0.4, 0.2),
    "wave-start": lambda: room(stack(*[(i * 0.1, 0.6 * saw(hz(m), 0.24, 4200, 1400, 0.1, odd=True)) for i, m in enumerate((67, 74, 79))]), 0.8, 0.35),
    "wave-clear": lambda: room(stack(*[(i * 0.08, 0.5 * saw(hz(m), 0.2 if i < 4 else 0.6, 4600, 1500, 0.12, odd=True)) for i, m in enumerate((67, 71, 74, 79, 83))]), 0.9, 0.35),
    "boss-down": lambda: room(np.tanh(1.4 * stack(*[(at, g * blast(z)) for at, g, z in ((0, 0.8, 1), (0.22, 0.6, 0.8), (0.4, 0.7, 0.9), (0.62, 0.6, 0.7), (0.8, 0.8, 1), (1.05, 1.1, 2.8))], (1.1, 0.5 * chime(55, 2.2)))), 2, 0.4),
    "gameover": lambda: room(stack(*[(i * 0.2, 0.6 * saw(hz(m), 0.3 if i < 3 else 1.1, 2600, 500, 0.25, odd=True, vibrato=0.2)) for i, m in enumerate((74, 70, 67, 62))]), 1.2, 0.35),
}


def write_effect(name: str, out: Path, ffmpeg: str, wav_dir: Path) -> dict:
    x = SOUNDS[name]()
    # The level of each effect is set in the game; here they all peak at the same height.
    x = x / np.abs(x).max() * 0.89
    loud = np.flatnonzero(np.abs(x) > 0.002)
    x = x[: loud[-1] + 1]
    fade = min(len(x), int(0.01 * SR))
    x[-fade:] *= np.linspace(1, 0, fade)
    if not np.isfinite(x).all():
        raise RuntimeError(f"{name}: broken render")
    wav = wav_dir / f"{name}.wav"
    with wave.open(str(wav), "wb") as w:
        w.setnchannels(1), w.setsampwidth(2), w.setframerate(SR)
        w.writeframes((x * 32767).astype("<i2").tobytes())
    ogg = out / f"{name}.ogg"
    subprocess.run([ffmpeg, "-y", "-loglevel", "error", "-i", str(wav), "-c:a", "libvorbis", "-q:a", "5", str(ogg)], check=True)
    return {"sound": name, "seconds": round(len(x) / SR, 2), "kb": round(ogg.stat().st_size / 1024, 1)}


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--ffmpeg", default="ffmpeg")
    ap.add_argument("--out", type=Path, required=True)
    ap.add_argument("--only", choices=sorted(TRACKS | SOUNDS), action="append")
    ap.add_argument("--wav-dir", type=Path, help="keep the WAV renders here")
    args = ap.parse_args()
    synth.TRACKS, synth.TRIM = TRACKS, TRIM
    with tempfile.TemporaryDirectory() as tmp:
        wav_dir = args.wav_dir or Path(tmp)
        for folder in (args.out / "music", args.out / "sounds", wav_dir):
            folder.mkdir(parents=True, exist_ok=True)
        for name in args.only or [*SOUNDS, *TRACKS]:
            if name in SOUNDS:
                report = write_effect(name, args.out / "sounds", args.ffmpeg, wav_dir)
            else:
                report = synth.render(name, args.out / "music", args.ffmpeg, wav_dir)
            print(json.dumps(report), flush=True)
    return 0


if __name__ == "__main__":
    sys.exit(main())
