"""Parts that the rooftop of Cyber Blocks and the court of Cyber Volley share: wet floor, railings, machines, sign, trusses."""
import math

import bmesh

import hard_surface_kit as k
from hard_surface_kit import box, cyl, tube
from neon_letters import write


def wet_floor(half: float, step: float = 0.45) -> None:
    """Square floor at the height 0, cut in small pieces so it can keep the shade of what stands on it."""
    bm = bmesh.new()
    bmesh.ops.create_grid(bm, x_segments=round(2 * half / step), y_segments=round(2 * half / step), size=half)
    ob = k._add(bm, "rock")
    ob["keep_uv"] = True
    layer = ob.data.uv_layers.new(name="UVMap")
    for poly in ob.data.polygons:
        for li in poly.loop_indices:
            co = ob.data.vertices[ob.data.loops[li].vertex_index].co
            layer.data[li].uv = (co.x / 5.0, co.y / 5.0)


def fence(half: float, glow: str = "cyan", gap: float = 1.5) -> None:
    """Low wall and railing along the edge of the roof, with a thin light under the handrail."""
    count = round(2 * half / gap)
    for turn in range(4):
        a = turn * math.pi / 2
        c, s = math.cos(a), math.sin(a)

        def put(size, u, v, z, mat, bevel=0.0):
            box(size, (u * c - v * s, u * s + v * c, z), (0, 0, turn * 90), mat, bevel)

        put((2 * half + 0.3, 0.28, 0.24), 0, half, 0.12, "hull", 0.03)
        put((2 * half + 0.34, 0.36, 0.05), 0, half, 0.26, "plate", 0.015)
        for i in range(count + 1):
            put((0.06, 0.06, 0.86), -half + i * 2 * half / count, half, 0.68, "plate", 0.012)
            put((0.12, 0.12, 0.04), -half + i * 2 * half / count, half, 0.30, "steel", 0.01)
        for z in (0.52, 0.76):
            put((2 * half, 0.026, 0.026), 0, half, z, "plate")
        put((2 * half + 0.1, 0.09, 0.055), 0, half, 1.12, "steel", 0.015)
        put((2 * half - 0.2, 0.02, 0.018), 0, half - 0.03, 1.08, f"glow-{glow}")


def cooler(x: float, y: float, turn: float = 0.0, size=(1.5, 1.0, 0.95)) -> None:
    """Air machine with a fan on top."""
    w, d, h = size
    c, s = math.cos(math.radians(turn)), math.sin(math.radians(turn))

    def at(a, b, z):
        return (x + a * c - b * s, y + a * s + b * c, z)

    for a in (-w * 0.4, w * 0.4):
        box((0.1, d * 0.9, 0.14), at(a, 0, 0.07), (0, 0, turn), "dark")
    box((w, d, h), at(0, 0, 0.14 + h / 2), (0, 0, turn), "hull", 0.03)
    for i in range(7):
        box((w * 0.82, 0.03, 0.045), at(0, -d / 2 - 0.012, 0.32 + i * h * 0.105), (20, 0, turn), "steel")
    top = 0.14 + h
    cyl(d * 0.40, 0.10, at(-w * 0.12, 0, top + 0.05), mat="plate", seg=20, chamfer=0.02)
    cyl(d * 0.35, 0.02, at(-w * 0.12, 0, top + 0.105), mat="dark", seg=20)
    for i in range(5):
        box((d * 0.62, 0.07, 0.012), at(-w * 0.12, 0, top + 0.12), (10, 0, turn + i * 36), "steel")
    box((0.16, 0.03, 0.05), at(w * 0.36, -d / 2 - 0.02, h * 0.92), (0, 0, turn), "glow-orange")


def pipe(points, r: float = 0.06) -> None:
    tube(points, r, "plate", 8)
    for a, b in zip(points, points[1:]):
        n = max(1, int(math.dist(a, b) / 1.1))
        for i in range(n):
            t = (i + 0.5) / n
            p = [a[j] + (b[j] - a[j]) * t for j in range(3)]
            flat = abs(b[2] - a[2]) < 0.01
            spin = (90, 0, math.degrees(math.atan2(b[1] - a[1], b[0] - a[0])) - 90) if flat else (0, 0, 0)
            cyl(r * 1.35, 0.05, p, spin, "steel", 10)


def grating(x: float, y: float, w: float, d: float, turn: float = 0.0) -> None:
    """Floor grid with dark below."""
    c, s = math.cos(math.radians(turn)), math.sin(math.radians(turn))
    box((w, d, 0.012), (x, y, 0.006), (0, 0, turn), "dark")
    for a, b, lx, ly in ((0, d / 2, w, 0.05), (0, -d / 2, w, 0.05), (w / 2, 0, 0.05, d), (-w / 2, 0, 0.05, d)):
        box((lx, ly, 0.03), (x + a * c - b * s, y + a * s + b * c, 0.015), (0, 0, turn), "steel")
    n = round(w / 0.085)
    for i in range(1, n):
        a = -w / 2 + w * i / n
        box((0.022, d, 0.024), (x + a * c, y + a * s, 0.012), (0, 0, turn), "plate")


def truss(x: float, y: float, z0: float, z1: float, w: float = 0.42) -> None:
    """Lattice mast."""
    legs = [(x + a * w / 2, y + b * w / 2) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    for a, b in legs:
        tube([(a, b, z0), (a, b, z1)], 0.035, "plate", 5)
    n = max(1, round((z1 - z0) / 0.62))
    for i in range(n):
        lo, hi = z0 + (z1 - z0) * i / n, z0 + (z1 - z0) * (i + 1) / n
        for j in range(4):
            p, q = legs[j], legs[(j + 1) % 4]
            if i % 2:
                p, q = q, p
            tube([(*p, lo), (*q, hi)], 0.018, "steel", 4, caps=False)
    box((w + 0.3, w + 0.3, 0.06), (x, y, z0 + 0.03), mat="plate", bevel=0.015)


def neon_sign(first: str, second: str, x: float, y: float, z: float, width: float, height: float, foot: float | None = 0.0) -> None:
    """The sign of the covers: cyan and magenta words in an orange frame, on two masts."""
    w, h, r = width / 2, height / 2, 0.28
    box((width - 0.25, 0.06, height - 0.25), (x, y + 0.16, z), mat="dark", bevel=0.02)
    for i in range(5):
        box((width - 0.1, 0.05, 0.05), (x, y + 0.12, z - h + 0.2 + i * (height - 0.4) / 4), mat="plate")
    for i in range(9):
        box((0.04, 0.05, height - 0.2), (x - w + 0.2 + i * (width - 0.4) / 8, y + 0.12, z), mat="plate")
    corners = []
    for cx, cz, a0 in ((w - r, h - r, 0), (-w + r, h - r, 90), (-w + r, -h + r, 180), (w - r, -h + r, 270)):
        corners += [(x + cx + r * math.cos(math.radians(a0 + t)), y - 0.02, z + cz + r * math.sin(math.radians(a0 + t))) for t in (0, 30, 60, 90)]
    corners.append(corners[0])
    tube(corners, 0.05, "glow-orange", 6, caps=False)
    tube([(a, b - 0.036, c) for a, b, c in corners], 0.02, "glow-amber", 4, caps=False)
    size = (height - 0.75) / 2
    write(first, (x, y - 0.03, z + size / 2 + 0.11), size, "cyan", 0.045)
    write(second, (x, y - 0.03, z - size / 2 - 0.11), size, "magenta", 0.045)
    if foot is not None:
        for s in (-1, 1):
            truss(x + s * width * 0.32, y + 0.45, foot, z + h * 0.7)
            for dz in (-h * 0.55, h * 0.5):
                box((0.1, 0.36, 0.1), (x + s * width * 0.32, y + 0.28, z + dz), mat="steel")


def floor_ring(x: float, y: float, rx: float, ry: float, glow: str, thick: float = 0.02) -> None:
    n = 72
    pts = [(x + rx * math.cos(2 * math.pi * i / n), y + ry * math.sin(2 * math.pi * i / n), 0.012) for i in range(n + 1)]
    tube(pts, thick, f"glow-{glow}", 4, caps=False, flat=0.5)


def floor_material(size: int = 1024):
    from surface_tiles import wet_roof
    return k.tile_material("floor", wet_roof(size))


def metal_material(size: int = 1024):
    from surface_tiles import metal
    return k.tile_material("hull", metal(size, k.panel_height(size), (0.20, 0.21, 0.27), painted=True))


