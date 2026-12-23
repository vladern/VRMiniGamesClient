"""Parts that the rooftop of Cyber Blocks and the court of Cyber Volley share: wet floor, railings, machines, sign, trusses."""
import math

import bmesh
import numpy as np
import shapely

import hard_surface_kit as k
from hard_surface_kit import box, curve, cyl, tube
from neon_letters import glass, write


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


def _lit_plate(x: float, y: float, z: float, width: float, height: float, lamps: list) -> None:
    """Plate behind the tubes, with the light that each group of tubes throws on it. `lamps`: (tubes, linear color)."""
    nx, nz = 54, 27
    xs, zs = np.linspace(x - width / 2, x + width / 2, nx + 1), np.linspace(z - height / 2, z + height / 2, nz + 1)
    dots = shapely.points(*np.meshgrid(xs, zs))
    light = np.full((nz + 1, nx + 1, 3), (0.0022, 0.0022, 0.0045))
    for tubes, color in lamps:
        far = shapely.distance(dots, shapely.union_all(tubes))
        light += np.exp(-far / 0.17)[..., None] * np.array(color)
    bm = bmesh.new()
    layer = bm.loops.layers.color.new("Col")
    verts = [[bm.verts.new((a, y, c)) for a in xs] for c in zs]
    for i in range(nz):
        for j in range(nx):
            corners = [(i, j), (i, j + 1), (i + 1, j + 1), (i + 1, j)]
            face = bm.faces.new([verts[a][b] for a, b in corners])
            for corner, (a, b) in zip(face.loops, corners):
                corner[layer] = (*k.stored(light[a, b]), 1.0)
    k.add_painted(bm)


def _clip(tube_path, share: float, y: float, plate_y: float, radius: float) -> None:
    """Metal clamp that holds a tube to the plate."""
    p, q = (tube_path.interpolate(share + d, normalized=True) for d in (-0.004, 0.004))
    turn = math.degrees(math.atan2(q.y - p.y, q.x - p.x))
    front = y - radius - 0.008
    box((0.028, plate_y - front, radius * 2 + 0.024), (p.x, (front + plate_y) / 2, p.y), (0, -turn, 0), mat="steel")


def neon_sign(first: str, second: str, x: float, y: float, z: float, width: float, height: float, foot: float | None = 0.0) -> None:
    """The sign of the covers: cyan and magenta words of double tube on a plate they light, in an amber frame, on two masts."""
    w, h, r, thin = width / 2, height / 2, 0.24, 0.036
    front, plate_y = y - 0.03, y + 0.13
    inner_w, size = width - 0.62, (height - 0.72) / 2
    top = write(first, (x, front, z + size / 2 + 0.09), size, inner_w, "cyan", thin)
    low = write(second, (x, front, z - size / 2 - 0.09), size, inner_w, "magenta", thin)
    corners = []
    for cx, cz, a0 in ((w - r, h - r, 0), (-w + r, h - r, 90), (-w + r, -h + r, 180), (w - r, -h + r, 270)):
        corners += [(x + cx + r * math.cos(math.radians(a0 + t)), z + cz + r * math.sin(math.radians(a0 + t))) for t in range(0, 91, 15)]
    corners.append(corners[0])
    glass(corners, front, 0.045, "amber")
    frame = shapely.LineString(corners)
    _lit_plate(x, plate_y, z, width - 0.04, height - 0.04, [(top, (0.004, 0.115, 0.135)), (low, (0.15, 0.006, 0.055)), ([frame], (0.05, 0.013, 0.001))])
    box((width, 0.08, height), (x, plate_y + 0.045, z), mat="dark", bevel=0.02)
    for s in (-1, 1):  # raised edge of the plate and the bars that carry the tubes
        box((0.05, 0.16, height + 0.05), (x + s * w, plate_y, z), mat="hull", bevel=0.012)
        box((width + 0.05, 0.16, 0.05), (x, plate_y, z + s * h), mat="hull", bevel=0.012)
        for dz in (0.3, 0.72):
            box((width - 0.06, 0.03, 0.045), (x, plate_y - 0.015, z + s * (size * dz + 0.09)), mat="plate")
    for dx in (-0.36, 0, 0.36):
        box((0.05, 0.03, height - 0.06), (x + dx * width, plate_y - 0.012, z), mat="plate")
    for word in (top, low):
        for path in (t for t in word if t.length > 1.6):
            for share in (0.22, 0.68):
                _clip(path, share, front, plate_y, thin)
        ends = [t.coords[0] for t in word if t.length > 1.6]
        for (ax, az), (bx, bz) in zip(ends, ends[1:]):  # the wire goes from letter to letter behind the glass
            box((0.045, 0.05, 0.15), (ax, plate_y - 0.03, az + 0.03), mat="dark")
            sag = curve((ax, plate_y - 0.03, az), ((ax + bx) / 2, plate_y - 0.03, min(az, bz) - 0.17), (bx, plate_y - 0.03, bz), 7)
            tube(sag, 0.011, "dark", 4, caps=False)
    for share in (0.06, 0.19, 0.31, 0.44, 0.56, 0.69, 0.81, 0.94):
        _clip(frame, share, front, plate_y, 0.045)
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


