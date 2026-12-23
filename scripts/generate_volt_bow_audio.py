"""Compose and render the original Volt Bow soundtrack, the voices and the steps of its machines (no samples, no external material).

Run with any Python that has numpy and point it to ffmpeg:
    python scripts/generate_volt_bow_audio.py --out public/volt-bow [--only march]

Writes OUT/music/<track>-{base,intense}.ogg, two seamless loops the game plays in sync, and OUT/sounds/<effect>.ogg.
War drums, low strings, horns and voices, all made from sines and noise. The mixer is the one of the A-Blast soundtrack.
"""
from __future__ import annotations

import argparse
import json
import sys
import tempfile
from functools import lru_cache
from pathlib import Path

import numpy as np

import generate_ablast_music as synth
import generate_pocket_ace_audio as effects
from generate_ablast_music import SR, Song, band, chord, hz, noise, times
from generate_pocket_ace_audio import room, stack

# Mouth shapes: (frequency, width, strength) of each formant.
AH = ((720, 130, 1.0), (1150, 170, 0.7), (2600, 300, 0.25))
OH = ((430, 100, 1.0), (820, 130, 0.6), (2500, 300, 0.12))
OO = ((320, 80, 1.0), (680, 120, 0.4), (2300, 300, 0.05))
EH = ((560, 110, 1.0), (1750, 220, 0.6), (2550, 300, 0.3))


# ---------------------------------------------------------------- instruments
def curve(t: np.ndarray, points) -> np.ndarray:
    """Straight lines between (second, value) points."""
    return np.interp(t, [p[0] for p in points], [p[1] for p in points])


def fades(t: np.ndarray, attack: float, release: float) -> np.ndarray:
    return np.minimum(1, t / attack) * np.clip((t[-1] - t) / release, 0, 1)


@lru_cache(maxsize=2000)
def horn(midi: float, dur: float, force: float = 1.0) -> np.ndarray:
    """Three players: the sound opens as they blow, and starts a little under the note."""
    t = times(dur + 0.18)
    swell = np.minimum(1, t / 0.07) * (0.75 + 0.25 * np.minimum(1, t / max(dur, 0.3)))
    out = np.zeros_like(t)
    for k, cents in enumerate((-7, 1, 8)):
        f = hz(midi) * 2 ** (cents / 1200) * (1 - 0.018 * np.exp(-t / 0.035)) * (1 + 0.0035 * np.sin(2 * np.pi * (5.1 + 0.3 * k) * t + k) * np.clip(t * 2 - 0.5, 0, 1))
        phase = 2 * np.pi * np.cumsum(f) / SR + k
        cut = (350 + hz(midi) * 1.6 + 1500 * force) * (0.35 + 0.65 * swell)
        for n in range(1, min(26, int(9000 / hz(midi))) + 1):
            out += np.sin(n * phase) / n ** 0.75 / (1 + (n * hz(midi) / cut) ** 3)
    return out * swell * np.clip((t[-1] - t) / 0.18, 0, 1) * 0.24


@lru_cache(maxsize=2000)
def bow(midi: float, dur: float, bite: float = 1.0) -> np.ndarray:
    """A section of low strings that digs into a short note."""
    t = times(dur + 0.12)
    out = np.zeros_like(t)
    for k, cents in enumerate((-11, -4, 3, 10)):
        phase = 2 * np.pi * hz(midi) * 2 ** (cents / 1200) * t + 1.7 * k
        for n in range(1, min(28, int(8000 / hz(midi))) + 1):
            out += np.sin(n * phase + n * k) / n / (1 + (n * hz(midi) / 3200) ** 2)
    out = out * 0.25 + 0.10 * bite * band(noise(len(t)), 900, 5000) * np.exp(-t / 0.02)
    return band(out, 60, 5200) * np.minimum(1, t / 0.012) * (0.45 + 0.55 * np.exp(-t / 0.09)) * np.clip((t[-1] - t) / 0.12, 0, 1)


@lru_cache(maxsize=2000)
def section(midi: float, dur: float) -> np.ndarray:
    """The same strings on a long note."""
    t = times(dur + 0.4)
    out = np.zeros_like(t)
    for k, cents in enumerate((-9, -3, 4, 11)):
        phase = 2 * np.pi * np.cumsum(hz(midi) * 2 ** (cents / 1200) * (1 + 0.003 * np.sin(2 * np.pi * (4.8 + 0.4 * k) * t + k))) / SR
        for n in range(1, min(20, int(6000 / hz(midi))) + 1):
            out += np.sin(n * phase + n * k) / n / (1 + (n * hz(midi) / 2000) ** 2)
    return out * fades(t, 0.25, 0.4) * 0.2


def sung(f0: np.ndarray, shapes, rough: float = 0.0, breath: float = 0.03) -> np.ndarray:
    """A voice of any size: `f0` is its pitch at each sample, `shapes` are (second, mouth) pairs that melt into each other."""
    t = np.arange(len(f0)) / SR
    shake = 1 + rough * 0.05 * np.interp(t, np.arange(0, t[-1] + 0.02, 0.011), noise(len(np.arange(0, t[-1] + 0.02, 0.011))))
    phase = 2 * np.pi * np.cumsum(f0 * shake) / SR
    mouths = [[curve(t, [(at, mouth[i][j]) for at, mouth in shapes]) for j in range(3)] for i in range(3)]
    out = np.zeros_like(t)
    for n in range(1, min(70, int(6500 / f0.min())) + 1):
        x = n * f0
        amp = sum(s * np.exp(-(((x - f) / w) ** 2)) for f, w, s in mouths) + 0.05
        out += amp * np.sin(n * phase + 0.6 * n * n) / n ** 0.25 * (x < 9000)
    # The throat closes and opens slower than the pitch: that is what makes it a growl.
    growl = 1 - 0.5 * rough * (0.5 + 0.5 * np.sin(phase / 2)) - 0.25 * rough * (0.5 + 0.5 * np.sin(phase / 3))
    return out * growl + breath * band(noise(len(t)), 500, 4500) * 1.4


@lru_cache(maxsize=400)
def choir(midi: float, dur: float, shape: str = "ah") -> np.ndarray:
    t = times(dur + 0.3)
    mouth = {"ah": AH, "oh": OH}[shape]
    out = np.zeros_like(t)
    for k in range(5):
        f = hz(midi) * 2 ** ((k * 7 - 14) / 1200) * (1 + 0.005 * np.sin(2 * np.pi * (4.7 + 0.35 * k) * t + 2 * k))
        out += sung(f, ((0, OO), (0.2, mouth), (dur, mouth)), 0, 0.02)
    return out * fades(t, 0.22, 0.3) * 0.14


@lru_cache(maxsize=40)
def shout(midi: float, take: int = 0) -> np.ndarray:
    """A crowd that shouts 'hoh!' at once, more or less."""
    parts = []
    for k in range(9):
        t = times(0.34 + 0.02 * (k % 3))
        f = hz(midi) * (0.9 + 0.028 * k) * curve(t, ((0, 0.9), (0.05, 1.12), (0.34, 0.78)))
        voice = sung(f, ((0, AH), (0.12, OH), (0.34, OO)), 0.5, 0.10)
        parts.append((0.004 * ((k * 5 + take * 3) % 9), voice * np.minimum(1, t / 0.018) * np.exp(-t / 0.13)))
    return stack(*parts) * 0.34


@lru_cache(maxsize=40)
def drum(size: float, take: int = 0) -> np.ndarray:
    """War drum: a slack skin that falls in pitch, the knock of the stick and the body of wood."""
    t = times(1.5 * size)
    low = 72 / size * (1 + 0.012 * take)
    f = low * (1 + 0.75 * np.exp(-t / 0.03))
    skin = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / (0.34 * size))
    second = 0.6 * np.sin(2 * np.pi * np.cumsum(f * 1.59) / SR) * np.exp(-t / (0.13 * size)) + 0.42 * np.sin(2 * np.pi * np.cumsum(f * 2.3) / SR) * np.exp(-t / (0.07 * size))
    knock = 1.0 * band(noise(len(t)), 300, 3800) * np.exp(-t / 0.013) + 0.10 * band(noise(len(t)), 80, 700) * np.exp(-t / 0.09)
    return np.tanh(1.7 * (0.8 * skin + second + knock)) * 0.8


def drums(size: float, take: int = 0) -> np.ndarray:
    """Three drummers that are nearly together."""
    return stack((0, drum(size, take)), (0.009, 0.6 * drum(size * 0.93, take + 1)), (0.017, 0.5 * drum(size * 1.06, take + 2))) * 0.62


@lru_cache(maxsize=20)
def scrap(pitch: float, ring: float = 0.35) -> np.ndarray:
    """A hammer on a plate of an old machine."""
    t = times(ring * 4)
    modes = (1, 1.47, 2.09, 2.56, 3.39, 4.08, 5.3, 6.7)
    body = sum(np.sin(2 * np.pi * pitch * m * t + i) * np.exp(-t / (ring / (1 + 0.5 * i))) / (1 + 0.35 * i) for i, m in enumerate(modes))
    return 0.22 * body + 0.4 * band(noise(len(t)), 1800, 8000) * np.exp(-t / 0.006)


@lru_cache(maxsize=20)
def carnyx(points: tuple, dur: float, force: float = 1.0) -> np.ndarray:
    """Old war horn: raw, not quite in tune, with a rattle in its mouth. `points` are (second, midi)."""
    t = times(dur)
    out = np.zeros_like(t)
    for k, cents in enumerate((-12, 0, 9)):
        f = hz(curve(t, points)) * 2 ** (cents / 1200) * (1 + 0.004 * np.sin(2 * np.pi * 5 * t + k))
        phase = 2 * np.pi * np.cumsum(f) / SR + k
        open_ = np.minimum(1, t / 0.22) * np.clip((dur - t) / 0.5, 0, 1)
        cut = 300 + 2100 * force * open_
        out += sum(np.sin(n * phase) / n ** 0.6 / (1 + (n * f / cut) ** 3) for n in range(1, 30)) * open_
    return np.tanh(out * 0.32) * (1 + 0.12 * np.sin(2 * np.pi * 27 * t)) * 0.7


# ---------------------------------------------------------------- music
def line(s: Song, bus: str, bar: int, notes, voice, gain: float, pan: float = 0.0, up: int = 0) -> None:
    """(beats, midi) one after another; 0 is a rest."""
    at = bar * 4.0
    for beats, midi in notes:
        if midi:
            s.add(bus, at, voice(midi + up, round(beats * s.beat * 0.96, 3)), gain, pan)
        at += beats


def riff(s: Song, bus: str, chords, steps: str, moves, gain: float, octave: int = 2) -> None:
    """Short strings on each step of the bar. 'X' digs in, 'x' is plain; `moves` are the half tones over the root of each step."""
    for bar, name in enumerate(chords):
        root = (chord(name)[0] - 2) % 12 + 2 + 12 * (octave + 1)
        third = chord(name)[1][1]
        for k, c in enumerate(steps):
            if c == ".":
                continue
            move = third if moves[k] == 3 else moves[k]
            length = round(4 / len(steps) * s.beat * 0.8, 3)
            loud = gain * (1.0 if c == "X" else 0.6)
            s.add(bus, bar * 4 + k * 4 / len(steps), bow(root + move, length), loud, -0.35)
            s.add(bus, bar * 4 + k * 4 / len(steps), bow(root + move + 12, length), loud * 0.6, 0.4)


def beat(s: Song, bus: str, bars, steps: str, voices, gain: float, pan: float = 0.0) -> None:
    for bar in bars:
        for k, c in enumerate(steps):
            if c in "xXo":
                s.add(bus, bar * 4 + k * 4 / len(steps), voices[(bar * 3 + k) % len(voices)], gain * {"X": 1.0, "x": 0.68, "o": 0.38}[c], pan)


def triad(name: str, low: int) -> list[int]:
    """The notes of a chord, each as close over `low` as it can be."""
    pitch, moves = chord(name)
    return sorted(low + (pitch + m - low) % 12 for m in moves)


def swells(s: Song, bus: str, chords, first: int, low: int, voice, gain: float) -> None:
    for i, name in enumerate(chords):
        for k, midi in enumerate(triad(name, low)):
            s.add(bus, (first + i) * 4, voice(midi, round(4 * s.beat, 3)), gain, (-0.5, 0.0, 0.5)[k])


BIG = [drums(1.25, i) for i in (0, 2)]
MID = [drums(0.78, i) for i in (0, 1, 3)]
SMALL = [drum(0.42, i) for i in (0, 2, 4, 5)]


def march():
    """The first waves: the machines come out of the ruins, and the drums of the wall answer."""
    s = Song(100, 24)
    call = ["Dm", "Dm", "Bb", "C", "Dm", "Dm", "Gm", "A"]
    theme = ["Dm", "Bb", "F", "C", "Dm", "Gm", "Bb", "A"]
    chords = call + theme + theme
    riff(s, "strings", chords, "X.xX.xX.xX.xX.x.", (0, 0, 0, 0, 0, 3, 7, 0, 5, 3, 0, 0, 7, 0, 5, 3), 0.42)
    for bar, name in enumerate(chords):
        s.add("drone", bar * 4, section(triad(name, 38)[0] if chord(name)[0] == 2 else 26 + (chord(name)[0] - 2) % 12, round(4 * s.beat, 3)), 0.55)
    beat(s, "low", range(24), "X.....x.X.......", BIG, 0.62)
    beat(s, "mid", range(24), "....x..o....x.oo", MID, 0.34, 0.25)
    s.add("far", 2, carnyx(((0, 50), (0.3, 50), (0.5, 57), (2.2, 57), (2.6, 55)), 2.7), 0.34, -0.5)
    s.add("far", 18, carnyx(((0, 50), (0.3, 50), (0.5, 53), (1.4, 57), (2.3, 57), (2.7, 50)), 2.9), 0.34, 0.5)
    swells(s, "low-horns", theme, 8, 50, horn, 0.16)

    tune = [(2, 62), (1, 65), (1, 69), (3, 70), (1, 69), (2.5, 72), (0.5, 69), (1, 65), (3, 67), (1, 64),
            (1.5, 69), (1.5, 74), (1, 72), (2, 70), (1, 67), (1, 70), (2, 74), (1, 72), (1, 70), (3, 69), (1, 61)]
    crown = tune[:-2] + [(2, 69), (2, 73)]
    line(s, "theme", 8, tune, lambda m, d: horn(m, d, 0.9), 0.40, -0.15)
    line(s, "theme", 16, crown, lambda m, d: horn(m, d, 1.5), 0.42, -0.15)
    line(s, "theme", 16, crown, lambda m, d: horn(m, d, 1.3), 0.30, 0.3, 12)
    beat(s, "war", range(24), "X..x..X.x..X..x.", MID, 0.5, -0.2)
    beat(s, "war", range(24), "X.......X.....X.", BIG, 0.5)
    beat(s, "sticks", range(24), "oxoxxoxooxoxxoxx", SMALL, 0.2, 0.45)
    beat(s, "scrap", range(24), "....X.......X..o", [scrap(410), scrap(365)], 0.42, 0.35)
    for bar in (3, 7, 11, 15, 19, 23):
        for k, at in enumerate((2, 2.5, 3, 3.25, 3.5, 3.75)):
            s.add("war", bar * 4 + at, MID[k % 3], 0.4 + 0.06 * k, 0.5 - 0.2 * k)
    for bar in range(0, 24, 2):
        s.add("men", bar * 4, shout(50, bar % 5), 0.55, -0.3)
        s.add("men", bar * 4 + 7, shout(53, bar % 3), 0.45, 0.3)
    swells(s, "choir", call, 0, 50, lambda m, d: choir(m, d, "oh"), 0.20)
    swells(s, "choir", theme, 8, 57, choir, 0.22)
    swells(s, "choir", theme, 16, 62, choir, 0.24)
    for name, seconds, mix in (("strings", 1.6, 0.28), ("drone", 2, 0.3), ("low", 2.4, 0.34), ("mid", 2, 0.4), ("far", 4, 1.1), ("low-horns", 2.6, 0.5), ("theme", 2.6, 0.5),
                               ("war", 2.2, 0.34), ("sticks", 1.6, 0.35), ("scrap", 2.4, 0.4), ("men", 2.4, 0.5), ("choir", 3.2, 0.7)):
        s.reverb(name, seconds, mix)
    return s, ("strings", "drone", "low", "mid", "far", "low-horns"), ("theme", "war", "sticks", "scrap", "men", "choir")


def siege():
    """The last waves, with the brutes: a gallop that doesn't let go."""
    s = Song(138, 32)
    push = ["Em", "Em", "F", "Em", "Em", "G", "F", "B"]
    theme = ["Em", "C", "G", "D", "Am", "C", "F", "B"]
    chords = push + theme + push + theme
    riff(s, "strings", chords, "X.xX.xX.xX.x", (0, 0, 0, 0, 0, 0, 3, 0, 0, 5, 0, 3), 0.46)
    for bar, name in enumerate(chords):
        s.add("drone", bar * 4, section(28 + (chord(name)[0] - 4) % 12, round(4 * s.beat, 3)), 0.55)
    beat(s, "low", range(32), "X.....X.....", BIG, 0.6)
    beat(s, "mid", range(32), "..xx....xx.o", MID, 0.34, 0.25)
    for first in (0, 16):
        s.add("far", first * 4, carnyx(((0, 40), (0.2, 40), (0.45, 52), (2.4, 52), (2.9, 47)), 3.0, 1.3), 0.42, -0.4)
        s.add("far", first * 4 + 16, carnyx(((0, 40), (0.2, 40), (0.45, 53), (1.5, 52), (2.4, 52), (2.9, 40)), 3.0, 1.3), 0.42, 0.4)
    swells(s, "low-horns", theme, 8, 47, horn, 0.17)
    swells(s, "low-horns", theme, 24, 47, horn, 0.17)

    tune = [(3, 64), (1, 67), (2, 71), (2, 72), (3, 74), (1, 71), (2, 69), (2, 66), (3, 72), (1, 71), (2, 67), (2, 64), (3, 65), (1, 69), (4, 63)]
    crown = tune[:-1] + [(2, 71), (2, 75)]
    line(s, "theme", 8, tune, lambda m, d: horn(m, d, 1.2), 0.42, -0.15)
    line(s, "theme", 24, crown, lambda m, d: horn(m, d, 1.6), 0.42, -0.15)
    line(s, "theme", 24, crown, lambda m, d: horn(m, d, 1.4), 0.30, 0.3, 12)
    # Low horns that bite over the gallop
    for first in (0, 16):
        for i, name in enumerate(push):
            for at, long in ((0, 0.6), (1, 0.28), (1 + 2 / 3, 0.28), (2, 0.9)):
                s.add("stabs", (first + i) * 4 + at, horn(40 + (chord(name)[0] - 4) % 12, long * s.beat, 1.7), 0.42, 0.1)
    beat(s, "war", range(32), "X.xX.xX.xXxx", MID, 0.5, -0.2)
    beat(s, "war", range(32), "X.....X..X..", BIG, 0.5)
    beat(s, "sticks", range(32), "xoxxoxxoxxox", SMALL, 0.2, 0.45)
    beat(s, "scrap", range(32), "...X.....X..", [scrap(455), scrap(395)], 0.40, 0.35)
    for bar in range(3, 32, 4):
        for k in range(6):
            s.add("war", bar * 4 + 2 + k / 3, MID[k % 3], 0.4 + 0.07 * k, 0.5 - 0.2 * k)
    for bar in [*range(0, 8), *range(16, 24)]:
        s.add("men", bar * 4 + (0 if bar % 2 else 2), shout(52, bar % 5), 0.6, 0.3 if bar % 2 else -0.3)
    swells(s, "choir", theme, 8, 59, choir, 0.24)
    swells(s, "choir", theme, 24, 64, choir, 0.26)
    swells(s, "choir", push, 16, 52, lambda m, d: choir(m, d, "oh"), 0.2)
    for name, seconds, mix in (("strings", 1.4, 0.26), ("drone", 2, 0.3), ("low", 2, 0.3), ("mid", 1.8, 0.36), ("far", 3.6, 0.9), ("low-horns", 2.4, 0.45), ("theme", 2.4, 0.45),
                               ("stabs", 1.8, 0.35), ("war", 1.8, 0.3), ("sticks", 1.4, 0.3), ("scrap", 2.2, 0.35), ("men", 2.2, 0.45), ("choir", 3, 0.65)):
        s.reverb(name, seconds, mix)
    return s, ("strings", "drone", "low", "mid", "far", "low-horns"), ("theme", "stabs", "war", "sticks", "scrap", "men", "choir")


TRACKS = {"march": march, "siege": siege}
TRIM = {"march": {"strings": 4, "sticks": 6, "scrap": 5, "mid": 3, "war": -1}, "siege": {"strings": 4, "sticks": 6, "scrap": 5, "mid": 2, "war": -1.5, "theme": 2, "stabs": 2, "choir": 1}}


# ---------------------------------------------------------------- the machines
def tinny(x: np.ndarray, pitch: float, much: float) -> np.ndarray:
    """The voice comes out of a chest of metal: some of it shakes the plates, and the speaker is too small."""
    t = np.arange(len(x)) / SR
    plates = band(x, pitch * 2.6, pitch * 3.0) + band(x, pitch * 4.6, pitch * 5.1)
    return np.tanh(1.8 * (x * (1 - 0.35 * much) + much * 0.45 * x * np.sin(2 * np.pi * pitch * t) + much * 0.8 * plates))


def howl(take: int) -> np.ndarray:
    """Robot dog: two barks that end in a howl."""
    k = (1.0, 1.12, 0.92)[take]
    bark = lambda dur, top: (lambda t: sung(top * k * curve(t, ((0, 0.6), (0.05, 1.0), (dur, 0.55))), ((0, OH), (0.05, AH), (dur, OH)), 1, 0.15) * np.minimum(1, t / 0.01) * np.exp(-t / (dur * 0.5)))(times(dur))
    t = times(1.05)
    song = sung(k * curve(t, ((0, 190), (0.16, 430), (0.6, 470 if take != 1 else 400), (1.05, 260))), ((0, OO), (0.2, AH), (0.6, OH), (1.05, OO)), 0.55, 0.06) * fades(t, 0.05, 0.4)
    first = () if take == 2 else ((0, bark(0.2, 300)),)
    parts = stack(*first, (0.2, bark(0.22, 330)), (0.42, song))
    return room(tinny(parts * 0.5, 610 * k, 0.6), 1.3, 0.3)


def order(take: int) -> np.ndarray:
    """Guard: a short command, like a sergeant with a broken speaker."""
    k = (1.0, 0.92, 1.08)[take]
    words = (((0, 0.18, OH, EH, 150), (0.24, 0.62, AH, AH, 215)), ((0, 0.16, AH, OH, 170), (0.2, 0.16, AH, OH, 170), (0.42, 0.55, EH, AH, 220)), ((0, 0.75, OO, AH, 205),))[take]
    parts = []
    for at, dur, first, last, top in words:
        t = times(dur)
        parts.append((at, sung(top * k * curve(t, ((0, 0.75), (dur * 0.3, 1.0), (dur * 0.7, 0.97), (dur, 0.7))), ((0, first), (dur * 0.35, last), (dur, last)), 0.85, 0.12) * fades(t, 0.02, 0.14)))
    return room(tinny(stack(*parts) * 0.5, 480 * k, 0.75), 1.2, 0.28)


def roar(take: int) -> np.ndarray:
    """Brute: a horn, an engine and a throat at the same time."""
    k = (1.0, 0.9, 1.1)[take]
    dur = 1.9
    t = times(dur)
    throat = sung(k * curve(t, ((0, 48), (0.3, 86), (1.0, 92), (dur, 50))), ((0, OO), (0.35, AH), (1.1, AH), (dur, OO)), 1, 0.2) * fades(t, 0.12, 0.7)
    blow = carnyx(((0, 33), (0.35, 38 + take), (1.2, 38 + take), (dur, 31)), dur, 1.5)
    return room(np.tanh(1.4 * (tinny(throat * 0.45, 210 * k, 0.5) + 0.7 * blow)), 1.8, 0.35)


def paw(take: int) -> np.ndarray:
    """Claws of steel on stone, and a light body over them."""
    t = times(0.16)
    k = (1.0, 1.13, 0.9, 1.05)[take]
    claws = sum(np.where(t >= d, np.exp(-np.maximum(0, t - d) / 0.004), 0) for d in (0, 0.006 * k, 0.013))
    return stack((0, 0.5 * band(noise(len(t)), 2200 * k, 7500) * claws), (0, 0.7 * effects.sweep(210 * k, 95, 0.12, 0.02, 0.03)), (0.004, 0.16 * scrap(900 * k, 0.03)[: len(t)]), (0.02, 0.05 * effects.sweep(700 * k, 1300, 0.1, 0.06, 0.04, 0.4)))


def boot(take: int) -> np.ndarray:
    """Guard: a foot like a plate."""
    k = (1.0, 1.1, 0.92, 1.04)[take]
    return stack((0, 0.9 * effects.sweep(150 * k, 62, 0.2, 0.025, 0.055)), (0, 0.45 * effects.hiss(0.09, 700, 4200, 0.014)), (0.004, 0.42 * scrap(330 * k, 0.07)), (0.03, 0.07 * effects.sweep(420 * k, 760, 0.14, 0.08, 0.05, 0.5)))


def stomp(take: int) -> np.ndarray:
    """Brute: the ground shakes and small stones jump."""
    k = (1.0, 1.08, 0.93, 1.03)[take]
    stones = [(0.05 + 0.028 * i, 0.10 * effects.hiss(0.03, 1500 + 350 * i, 7000, 0.006)) for i in range(6)]
    return room(stack((0, 1.1 * drum(1.15 / k, take)[: int(0.7 * SR)]), (0, 0.5 * effects.hiss(0.2, 150, 1500, 0.05)), (0.008, 0.34 * scrap(170 * k, 0.16)), *stones), 0.7, 0.16)


def call(notes, voice=horn, last: float = 1.6, up=(0, 7)) -> tuple:
    """(second, seconds, midi) for the horns, in two voices."""
    return tuple((at, 0.5 * voice(midi + u, dur, 1.4)) for at, dur, midi in notes for u in up)


SOUNDS = {
    **{f"{name}-{i}": (lambda make=make, i=i: make(i)) for name, make, takes in (("paw", paw, 4), ("boot", boot, 4), ("stomp", stomp, 4), ("howl", howl, 3), ("order", order, 3), ("roar", roar, 3)) for i in range(takes)},
    # A blow on the doors of the yard: old iron that rattles on its hinges.
    "gate": lambda: room(stack((0, 0.9 * drums(0.95)), (0.003, 0.8 * scrap(118, 0.5)), (0.006, 0.4 * scrap(203, 0.3)), *[(0.09 + 0.05 * i, (0.16 - 0.03 * i) * scrap(420 + 60 * i, 0.05)) for i in range(4)]), 1.4, 0.3),
    # A new wave: the war horn of the yard and its drums.
    "horn": lambda: room(stack((0, drums(1.25)), (0, carnyx(((0, 38), (0.25, 38), (0.5, 45), (1.9, 45), (2.4, 43)), 2.5, 1.4)), (0.05, 0.6 * carnyx(((0, 50), (0.25, 50), (0.5, 57), (1.9, 57), (2.4, 55)), 2.4)), (1.2, 0.7 * drums(1.25, 1)), (1.5, 0.8 * drums(1.1, 2))), 2.6, 0.45),
    "clear": lambda: room(stack((0, 0.7 * drums(1.1)), *call(((0, 0.28, 57), (0.3, 0.28, 62), (0.6, 1.5, 65))), (0.6, 0.8 * drums(1.25)), (0.6, 0.6 * choir(62, 1.6)), (0.6, 0.5 * choir(69, 1.6))), 2.4, 0.4),
    "lost": lambda: room(stack((0, drums(1.3)), *call(((0, 0.7, 57), (0.75, 0.7, 53), (1.5, 2.2, 50)), up=(0, -12)), (0.75, 0.8 * drums(1.3, 1)), (1.5, 1.1 * drums(1.4, 2)), (1.5, 0.7 * choir(50, 2.3, "oh")), (1.5, 0.5 * choir(53, 2.3, "oh"))), 3, 0.5),
    "won": lambda: room(stack(*[(at, g * drums(1.2, i)) for i, (at, g) in enumerate(((0, 0.9), (0.6, 0.6), (0.9, 0.7), (1.2, 1), (2.4, 1.1)))], *call(((0, 0.5, 62), (0.6, 0.25, 62), (0.9, 0.25, 66), (1.2, 1.1, 69), (2.4, 2.4, 74)), up=(0, -5, -12)), (1.2, 0.6 * choir(66, 1.1)), (2.4, 0.8 * choir(62, 2.5)), (2.4, 0.7 * choir(66, 2.5)), (2.4, 0.7 * choir(69, 2.5))), 3, 0.5),
}


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--ffmpeg", default="ffmpeg")
    ap.add_argument("--out", type=Path, required=True)
    ap.add_argument("--only", choices=sorted([*TRACKS, *SOUNDS]), action="append")
    ap.add_argument("--wav-dir", type=Path, help="keep the WAV renders here")
    args = ap.parse_args()
    synth.TRACKS, synth.TRIM, effects.SOUNDS = TRACKS, TRIM, SOUNDS
    with tempfile.TemporaryDirectory() as tmp:
        wav_dir = args.wav_dir or Path(tmp)
        for folder in (args.out / "music", args.out / "sounds", wav_dir):
            folder.mkdir(parents=True, exist_ok=True)
        for name in args.only or [*SOUNDS, *TRACKS]:
            if name in SOUNDS:
                report = effects.write_effect(name, args.out / "sounds", args.ffmpeg, wav_dir)
            else:
                report = synth.render(name, args.out / "music", args.ffmpeg, wav_dir)
            print(json.dumps(report), flush=True)
    return 0


if __name__ == "__main__":
    sys.exit(main())
