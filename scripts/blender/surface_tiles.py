"""Tileable PBR textures made only with numpy: metal panels, wet rooftop and building fronts. No third-party input."""
from __future__ import annotations

import numpy as np


def noise(size: int, seed: int, power: float = 1.6, low: float = 1.0) -> np.ndarray:
    """Tileable cloud noise from 0 to 1. A higher `power` makes softer, larger clouds."""
    rng = np.random.default_rng(seed)
    fy, fx = np.fft.fftfreq(size)[:, None] * size, np.fft.rfftfreq(size)[None] * size
    f = np.hypot(fx, fy)
    f[0, 0] = 1
    spectrum = np.exp(2j * np.pi * rng.random(f.shape)) / f ** power
    spectrum[f < low] = 0
    n = np.fft.irfft2(spectrum, (size, size))
    lo, hi = np.percentile(n, (1, 99))
    return np.clip((n - lo) / (hi - lo), 0, 1).astype(np.float32)


def blur(a: np.ndarray, r: int) -> np.ndarray:
    """Tileable box blur, twice."""
    for _ in range(2):
        for axis in (0, 1):
            a = sum(np.roll(a, k, axis) for k in range(-r, r + 1)) / (2 * r + 1)
    return a


def normal_of(height: np.ndarray, strength: float) -> np.ndarray:
    dx = (np.roll(height, -1, 1) - np.roll(height, 1, 1)) * strength
    dy = (np.roll(height, -1, 0) - np.roll(height, 1, 0)) * strength
    n = np.stack([-dx, dy, np.ones_like(height)], -1)  # +Y up, rows go down
    return n / np.linalg.norm(n, axis=-1, keepdims=True) * 0.5 + 0.5


def relief(height: np.ndarray, strength: float) -> np.ndarray:
    """Light and shadow of the bumps with the light from the upper left. Drawn in the color, it saves the game a normal map."""
    return np.clip(1 + (height - np.roll(height, (-2, -2), (0, 1))) * strength, 0.35, 1.9)[..., None]


def mix(a, b, k):
    return a + (np.asarray(b, np.float32) - a) * k[..., None]


def to_srgb(c: np.ndarray) -> np.ndarray:
    c = np.clip(c, 0, 1)
    return np.where(c <= 0.0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - 0.055)


def scratches(size: int, seed: int, count: int) -> np.ndarray:
    rng = np.random.default_rng(seed)
    out = np.zeros((size, size), np.float32)
    for _ in range(count):
        x, y, a, n = rng.uniform(0, size), rng.uniform(0, size), rng.normal(0.5, 0.5), int(rng.uniform(20, size * 0.25))
        t = np.arange(n)
        out[(y + np.sin(a) * t).astype(int) % size, (x + np.cos(a) * t).astype(int) % size] = rng.uniform(0.3, 1)
    return out


def metal(size: int, height: np.ndarray, base=(0.10, 0.11, 0.145), seed: int = 3, painted: bool = False) -> dict[str, np.ndarray]:
    """Worn dark panels over the given panel height map (0.5 is flat). `painted` gives one texture with everything in its color,
    for scenery: the game draws it with a cheap material (scenery-coat.ts)."""
    cloud, fine = noise(size, seed, 1.7), noise(size, seed + 1, 0.9, 8)
    grooves = np.clip((0.42 - height) * 4, 0, 1)
    raised = np.clip((height - 0.52) * 6, 0, 1)
    edge = np.clip(np.abs(height - blur(height, 2)) * 5, 0, 1) * (1 - grooves)
    marks = scratches(size, seed, 160)
    color = np.ones((size, size, 3), np.float32) * np.array(base, np.float32) * (0.75 + 0.55 * cloud[..., None])
    # Neighbor panels differ a little in tone.
    color *= (0.9 + 2.2 * np.clip(height - 0.45, 0, 0.12))[..., None]
    color = mix(color, (0.42, 0.45, 0.52), np.clip(edge * fine * 1.3 + marks * 0.22 + raised * 0.05, 0, 1))
    color = mix(color, np.array(base) * 0.12, grooves * 0.9)
    rough = np.clip(0.30 + 0.34 * cloud + 0.10 * (fine - 0.5) + grooves * 0.4 - edge * 0.12, 0.12, 1)
    occlusion = np.clip(0.55 + blur(height, 6) * 0.9, 0, 1) * (1 - 0.6 * grooves)
    orm = np.stack([occlusion, rough, np.full_like(rough, 0.85) * (1 - grooves * 0.5)], -1)
    if painted:
        shade = relief(height + fine * 0.02, 5.0) * (0.35 + 0.65 * occlusion[..., None])
        return {"color": to_srgb(color * shade * (1.25 - 0.5 * rough[..., None]))}
    return {"color": to_srgb(color), "orm": orm, "normal": normal_of(height + fine * 0.012, 5.0)}


def wet_roof(size: int, seed: int = 21) -> dict[str, np.ndarray]:
    """Concrete slabs after the rain. `alpha` is how solid the floor is: puddles let the mirrored world show through."""
    cloud, fine, soft = noise(size, seed, 1.6), noise(size, seed + 1, 0.7, 10), noise(size, seed + 2, 2.3)
    height = 0.5 + 0.10 * (fine - 0.5) + 0.05 * (cloud - 0.5)
    g = max(2, size // 256)
    slabs = 2
    joint = np.zeros((size, size), np.float32)
    for i in range(slabs):
        at = i * size // slabs
        joint[at:at + g, :] = 1
        joint[:, at:at + g] = 1
    rng = np.random.default_rng(seed)
    walk = np.cumsum(rng.normal(0, 1, (size, 2)), 0)
    walk -= np.linspace(0, 1, size)[:, None] * walk[-1]
    for k in range(2):  # hairline cracks
        cx = (size * (0.27 + 0.45 * k) + walk[:, k] * 2.4).astype(int) % size
        joint[np.arange(size), cx] = np.maximum(joint[np.arange(size), cx], 0.8)
    height -= joint * 0.3
    wet = np.clip((soft - 0.50) * 5.5 + 0.35, 0, 1)
    wet = np.clip(wet + joint * 0.2, 0, 1)
    pool = np.clip((soft - 0.62) * 9, 0, 1)
    color = np.ones((size, size, 3), np.float32) * np.array((0.075, 0.08, 0.10), np.float32) * (0.6 + 0.6 * cloud + 0.3 * fine)[..., None]
    color *= (1 - 0.55 * wet)[..., None]
    color = mix(color, (0.006, 0.007, 0.011), joint * 0.8)
    rough = np.clip(0.72 - 0.42 * wet - 0.24 * pool + 0.1 * (fine - 0.5), 0.05, 1)
    flat = height * (1 - pool) + 0.5 * pool
    alpha = np.clip(0.97 - 0.30 * wet - 0.36 * pool, 0, 1)
    color *= relief(flat, 4.0) * (1.2 - 0.4 * rough[..., None])
    return {"color": to_srgb(color), "alpha": alpha}


LIGHTS = np.array([(1.0, 0.72, 0.36), (1.0, 0.86, 0.62), (0.55, 0.85, 1.0), (0.92, 0.96, 1.0)], np.float32)


def facades(size: int = 1024, seed: int = 5) -> dict[str, np.ndarray]:
    """Atlas of 4x2 building fronts, each different, with their lit windows in `emit`."""
    rng = np.random.default_rng(seed)
    w, h = size // 4, size // 2
    color, emit = np.zeros((size, size, 3), np.float32), np.zeros((size, size, 3), np.float32)
    grain = noise(size, seed, 1.3)
    kinds = [  # window width and height, gaps, share of lit ones, glass or concrete
        (10, 7, 6, 9, .34, 0), (22, 5, 4, 8, .30, 1), (6, 9, 6, 7, .40, 0), (w, 4, 0, 8, .42, 1),
        (14, 10, 7, 8, .26, 0), (5, 14, 5, 5, .30, 1), (9, 5, 4, 5, .36, 0), (30, 9, 4, 5, .24, 1)]
    for i, (ww, wh, gx, gy, lit, glass) in enumerate(kinds):
        x0, y0 = (i % 4) * w, (i // 4) * h
        wall = np.array((0.030, 0.034, 0.055) if glass else (0.048, 0.046, 0.058), np.float32)
        block = np.ones((h, w, 3), np.float32) * wall * (0.6 + 0.8 * grain[y0:y0 + h, x0:x0 + w, None])
        shine = np.zeros((h, w, 3), np.float32)
        cols = max(1, (w - gx) // (ww + gx)) if ww < w else 8
        for row in range((h - gy) // (wh + gy)):
            y = gy + row * (wh + gy)
            busy = rng.random() < 0.18  # some floors are all lit
            tone = LIGHTS[rng.integers(4)]
            for c in range(cols):
                cw = ww if ww < w else w // 8
                x = gx + c * (cw + gx)
                pane = slice(y, y + wh), slice(x, min(w, x + cw))
                block[pane] = (0.012, 0.016, 0.028)
                if busy or rng.random() < lit:
                    k = rng.uniform(0.25, 1.0) ** 1.4
                    t = tone if busy else LIGHTS[rng.choice(4, p=(.42, .3, .14, .14))]
                    fade = np.linspace(1, 0.55, wh)[:, None, None]
                    shine[pane] = t * k * fade
            if row % 9 == 8:
                block[y + wh:y + wh + 2] *= 2.2
        for c in range(0, w, w // 4):
            block[:, c:c + 2] *= 1.9
        color[y0:y0 + h, x0:x0 + w], emit[y0:y0 + h, x0:x0 + w] = block, shine
    return {"color": to_srgb(color), "emit": to_srgb(emit)}
