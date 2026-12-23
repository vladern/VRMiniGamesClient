"""Capital letters as double neon tubes, like a real sign: the tube follows the outline of a thick letter.

The skeletons are strokes of our own on a grid 1.5 tall, so no font is needed. Needs shapely (`pip install shapely`) next to bpy.
"""
from __future__ import annotations

import math

import bmesh
import numpy as np
from mathutils import Vector
from shapely import LineString, Point, Polygon, box, union_all
from shapely.ops import substring

import hard_surface_kit as k

HEIGHT = 1.5
HALF = 0.135  # from the middle of the stroke to the tube
ROUND = 0.055  # of the corners of the outline
GAP = 0.05  # where the glass ends and goes back through the plate
# Linear colors of each tube: its edge and its hot middle
TINTS = {
    "cyan": ((0.015, 0.60, 0.70), (0.55, 1.0, 1.0)),
    "magenta": ((1.0, 0.035, 0.28), (1.0, 0.52, 0.72)),
    "amber": ((1.0, 0.24, 0.012), (1.0, 0.78, 0.36)),
}


def _arc(cx: float, cz: float, rx: float, rz: float, a0: float, a1: float, n: int = 20) -> list:
    return [(cx + rx * math.cos(math.radians(a0 + (a1 - a0) * i / n)), cz + rz * math.sin(math.radians(a0 + (a1 - a0) * i / n))) for i in range(n + 1)]


def _skeleton(letter: str, w: float) -> list:
    """Strokes of a letter `w` wide. They stay HALF away from its box; the diagonals leave it and are cut later."""
    l, r, b, t, m = HALF, w - HALF, HALF, HEIGHT - HALF, 0.77
    c, rx, rz = w / 2, w / 2 - HALF, HEIGHT / 2 - HALF
    stem = [(l, b), (l, t)]
    upper, lower = (t - m) / 2, (m - b) / 2
    bowl = [(l, t), *_arc(r - 0.05 - upper, t - upper, upper, upper, 90, -90), (l, m)]
    return {
        "B": [stem, bowl, [(l, m), *_arc(r - lower, b + lower, lower, lower, 90, -90), (l, b)]],
        "C": [_arc(c, HEIGHT / 2, rx, rz, 42, 318, 40)],
        "E": [stem, [(l, t), (r, t)], [(l, 0.75), (r - 0.06, 0.75)], [(l, b), (r, b)]],
        "K": [stem, [(l, 0.52), (r + 0.10, t + 0.32)], [(l + 0.30 * w, 0.80), (r + 0.10, b - 0.32)]],
        "L": [stem, [(l, b), (r, b)]],
        "O": [_arc(c, HEIGHT / 2, rx, rz, 0, 360, 48)],
        "R": [stem, bowl, [(c + 0.04, 0.66), (r + 0.12, b - 0.32)]],
        "S": [[*_arc(c, t - (t - 0.75) / 2, rx, (t - 0.75) / 2, 28, 270), *_arc(c, b + (0.75 - b) / 2, rx, (0.75 - b) / 2, 90, -152)]],
        "T": [[(l - HALF, t), (r + HALF, t)], [(c, t), (c, b)]],
        "V": [[(l - 0.10, t + 0.32), (c, b + 0.05), (r + 0.10, t + 0.32)]],
        "W": [[(l - 0.06, t + 0.32), (w * 0.29, b + 0.05), (c, 0.98), (w * 0.71, b + 0.05), (r + 0.06, t + 0.32)]],
        "Y": [[(l - 0.12, t + 0.32), (c, 0.70), (r + 0.12, t + 0.32)], [(c, 0.75), (c, b)]],
    }[letter]


def _loops(letter: str, w: float) -> list[LineString]:
    """Outline of the letter and of its holes."""
    body = union_all([LineString(s).buffer(HALF, cap_style="square", join_style="mitre", quad_segs=6) for s in _skeleton(letter, w)])
    body = body.intersection(box(0, 0, w, HEIGHT))
    body = body.buffer(-ROUND, join_style="mitre").buffer(2 * ROUND, quad_segs=3).buffer(-ROUND, quad_segs=3).simplify(0.006)
    shape: Polygon = max(getattr(body, "geoms", [body]), key=lambda p: p.area)
    return [LineString(ring.coords) for ring in (shape.exterior, *shape.interiors) if Polygon(ring).area > 0.01]


def _cut(loop: LineString, at: tuple) -> list:
    """Opens the loop near a point."""
    start = loop.project(Point(at))
    points = [*substring(loop, start, loop.length).coords, *substring(loop, 0, start).coords[1:]]
    return list(substring(LineString(points), GAP, loop.length - GAP).coords)


def glass(points: list, y: float, radius: float, tint: str, back: float = 0.0, sides: int = 6) -> None:
    """Lit tube on the XZ plane, seen from -Y: hot in the middle, saturated at the edges. The half that nobody sees is not made.
    With `back`, its ends turn towards the plate."""
    path = [Vector((x, 0, z)) for x, z in points]
    closed = (path[0] - path[-1]).length < 1e-4
    if closed:
        path.pop()
    n = len(path)
    edge, hot = (np.array(c) for c in TINTS[tint])
    bm = bmesh.new()
    layer = bm.loops.layers.color.new("Col")
    rows = []
    for i, p in enumerate(path):
        a = (p - path[i - 1]).normalized() if closed or i else (path[1] - p).normalized()
        b = (path[(i + 1) % n] - p).normalized() if closed or i < n - 1 else a
        along = (a + b).normalized()
        side = Vector((along.z, 0, -along.x)) / max(0.6, along.dot(a))
        rows.append([(p + Vector((0, y, 0)), side, 1.0)])
    if back and not closed:
        first, last = rows[0][0], rows[-1][0]
        out0, out1 = (path[0] - path[1]).normalized(), (path[-1] - path[-2]).normalized()
        for (p, side, _), out, where in ((first, out0, 0), (last, out1, len(rows) + 1)):
            rows.insert(where, [(p + out * radius * 0.9 + Vector((0, back, 0)), side, 0.45)])
    rings = []
    for ((p, side, power),) in rows:
        ring = []
        for j in range(sides + 1):
            t = math.radians(-20 + 220 * j / sides)
            color = (edge + (hot - edge) * max(0.0, math.sin(t)) ** 4.5) * power
            ring.append((bm.verts.new(p + side * math.cos(t) * radius - Vector((0, math.sin(t) * radius, 0))), (*k.stored(color), 1.0)))
        rings.append(ring)
    for r, s in zip(rings, rings[1:] + (rings[:1] if closed else [])):
        for j in range(sides):
            corners = [r[j], s[j], s[j + 1], r[j + 1]]
            face = bm.faces.new([v for v, _ in corners])
            for corner, (_, color) in zip(face.loops, corners):
                corner[layer] = color
    k.add_painted(bm)


def write(text: str, center: tuple, height: float, width: float, tint: str, radius: float) -> list[LineString]:
    """Text on the XZ plane, facing -Y, as wide as asked: the letters get wider, not the tubes. Returns the path of the tubes."""
    unit, space = height / HEIGHT, 0.20
    w = (width / unit + space) / len(text) - space
    tubes = []
    for i, letter in enumerate(text):
        x0, z0 = center[0] - width / 2 + i * (w + space) * unit, center[2] - height / 2
        for j, loop in enumerate(_loops(letter, w)):
            left, low, _, _ = loop.bounds
            points = [(x0 + x * unit, z0 + z * unit) for x, z in _cut(loop, (left, low + 0.12) if j else (left + 0.16, low))]
            glass(points, center[1], radius, tint, back=0.09)
            tubes.append(LineString(points))
    return tubes
