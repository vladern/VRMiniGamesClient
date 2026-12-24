"""Volt Bow: what is seen beyond the yard, painted once from the eyes of the player with Cycles.

    python scripts/blender/build_bow_backdrop.py [SAMPLES] [SHRINK]

Everything here is over 45 m away: from there the two eyes see the same picture, so a photo on a dome looks as deep as
the real thing and costs one texture read. Writes two files in public/models/volt-bow:
  ruins-view.webp   the front, sharp: VIEW degrees of azimuth and elevation (the same as in ui/scene/yard/backdrop.constants.ts)
  ruins-sky.webp    the whole ball around, small and soft
"""
import math
import random
import sys
from pathlib import Path

import bpy
import bmesh
import numpy as np
from mathutils import Matrix, Vector, noise

sys.path.insert(0, str(Path(__file__).resolve().parent))
import ruins_kit as k  # noqa: E402
from ruins_kit import Bush, bar, evening, keep, mixed  # noqa: E402

OUT = Path(__file__).resolve().parents[2] / "public" / "models" / "volt-bow"
SAMPLES = int(sys.argv[1]) if len(sys.argv) > 1 else 48
SHRINK = int(sys.argv[2]) if len(sys.argv) > 2 else 1
VIEW = {"side": 112, "down": -14, "up": 42, "size": (4096, 1024)}
HAZE = (18, 300, 0.86)
EYE = (0, 0, 1.6)
rnd = random.Random(12)


def land(x: float, y: float) -> float:
    """Height of the ground far away: a valley full of ruins that climbs to the mountains."""
    far = math.hypot(x, y)
    return -9 + 3.5 * noise.fractal(Vector((x, y, 0)) * 0.018, 1, 2, 4) + max(0, far - 90) * 0.035


def terrain() -> None:
    bm = bmesh.new()
    rows = []
    for i in range(70):
        r = 34 * (1.052 ** i)
        rows.append([])
        for j in range(181):
            a = math.radians(-135 + 270 * j / 180)
            x, y = r * math.sin(a), r * math.cos(a)
            rows[-1].append(bm.verts.new((x, y, land(x, y))))
    for a, b in zip(rows, rows[1:]):
        for j in range(180):
            bm.faces.new((a[j], a[j + 1], b[j + 1], b[j]))
    keep(bm, "field", "land", 180)


def mountains() -> None:
    for far, high, seed, step in ((640, 240, 3.0, 0.75), (430, 95, 9.0, 0.9)):
        bm = bmesh.new()
        rows = []
        for i in range(26):
            rows.append([])
            for j in range(301):
                a = math.radians(-135 + 270 * j / 300)
                r = far + i * 9
                p = Vector((r * math.sin(a), r * math.cos(a), 0))
                # Higher on the right, as a wall that closes the valley
                peak = high * (0.35 + 0.75 * max(0, math.sin(a * 0.9 + 0.15))) * (0.4 + 1.1 * abs(noise.fractal(p * 0.0036 + Vector((seed, 0, 0)), 0.9, 2.1, 7)) ** step)
                rise = min(1, i / 17)
                crag = 16 * noise.fractal(p * 0.03 + Vector((0, 0, i * 0.35)), 0.9, 2, 5)
                rows[-1].append(bm.verts.new(p + Vector((0, 0, -12 + peak * rise ** 0.75 + crag * rise))))
        for a, b in zip(rows, rows[1:]):
            for j in range(300):
                bm.faces.new((a[j], a[j + 1], b[j + 1], b[j]))
        keep(bm, "cliff", "land", 25)


def add_box(bm, x, y, z, frame) -> None:
    vs = [bm.verts.new(frame @ Vector((x[i], y[j], z[h]))) for h in (0, 1) for i, j in ((0, 0), (1, 0), (1, 1), (0, 1))]
    for f in ((3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)):
        bm.faces.new([vs[i] for i in f])


def ruin(x: float, y: float, wide: float, deep: float, floors: int, turn: float, green: Bush, leaf: float, broken: float = 0.35, lift: float = 0.0) -> None:
    """The bones of a building: floors, columns and what is left of its walls, with plants on every ledge."""
    base = land(x, y) - 1 + lift
    frame = Matrix.Translation((x, y, base)) @ Matrix.Rotation(math.radians(turn), 4, "Z")
    bm = bmesh.new()
    storey, bay = 3.3, 3.4
    nx, ny = max(2, round(wide / bay)), max(2, round(deep / bay))
    dx, dy = wide / nx, deep / ny
    hurt = Vector((rnd.uniform(0, 99), rnd.uniform(0, 99), 0))

    def stands(i: float, j: float, f: int) -> bool:
        """The top floors are bitten away from one corner."""
        return f < floors * (1 - broken * (0.35 + 1.1 * noise.noise(Vector((i * 0.45, j * 0.45, 0)) + hurt)) ) or f < 2

    spots = []
    for f in range(floors + 1):
        z = f * storey
        for i in range(nx):
            for j in range(ny):
                if not stands(i, j, f):
                    continue
                a, b = -wide / 2 + i * dx, -deep / 2 + j * dy
                edge = i in (0, nx - 1) or j in (0, ny - 1)
                add_box(bm, (a - 0.12, a + dx + 0.12), (b - 0.12, b + dy + 0.12), (z - 0.32 + rnd.uniform(-0.05, 0.05), z), frame)
                if not edge:
                    continue
                on_top = not stands(i, j, f + 1)
                spots.append((a, b, z, on_top))
                if on_top and rnd.random() < 0.55:
                    continue
                high = storey * (rnd.uniform(0.25, 0.8) if on_top else 1)
                for cx, cy in ((a, b), (a + dx, b), (a, b + dy), (a + dx, b + dy)):
                    if abs(abs(cx) - wide / 2) < 0.1 or abs(abs(cy) - deep / 2) < 0.1:
                        add_box(bm, (cx - 0.24, cx + 0.24), (cy - 0.24, cy + 0.24), (z, z + high), frame)
                sides = [((a, a + dx), (b, b + 0.22))] if j == 0 else []
                sides += [((a, a + dx), (b + dy - 0.22, b + dy))] if j == ny - 1 else []
                sides += [((a, a + 0.22), (b, b + dy))] if i == 0 else []
                sides += [((a + dx - 0.22, a + dx), (b, b + dy))] if i == nx - 1 else []
                for sx, sy in sides:
                    if rnd.random() < 0.78:
                        add_box(bm, sx, sy, (z, z + min(high, rnd.choice((1.0, 0.9, 1.1, 0.6, 0.8, 3.0)))), frame)
                    if not on_top and rnd.random() < 0.75:
                        add_box(bm, sx, sy, (z + storey - 0.95, z + storey - 0.3), frame)
                # The dark inside
                add_box(bm, (max(a, -wide / 2 + 1.6), min(a + dx, wide / 2 - 1.6)), (max(b, -deep / 2 + 1.6), min(b + dy, deep / 2 - 1.6)), (z, z + high * 0.98), frame) if nx > 3 and ny > 3 else None
    keep(bm, "bones", "city", 20)
    # Ivy hangs from the ledges in curtains, and bushes grow on the roofs.
    for a, b, z, on_top in spots:
        cx, cy = a + dx / 2, b + dy / 2
        out = Vector((cx / wide, cy / deep, 0))
        out = Vector((math.copysign(1, out.x), 0, 0)) if abs(out.x) > abs(out.y) else Vector((0, math.copysign(1, out.y), 0))
        rich = noise.noise(Vector((cx * 0.12, cy * 0.12, z * 0.07)) + hurt)
        if rich > 0.0 or (on_top and rich > -0.35):
            long = rnd.uniform(1.5, 7) * (1 + max(0, rich))
            across = Vector((-out.y, out.x, 0))
            rim = Vector((cx, cy, z)) + out * (dx if out.x else dy) * 0.56
            for _ in range(int(16 * long / leaf ** 1.4 * 0.42)):
                t = rnd.random() ** 1.3
                p = rim + across * rnd.gauss(0, 1.1) * (1 - 0.6 * t) + Vector((0, 0, 0.2 - long * t)) + out * rnd.uniform(0, 0.5)
                green.ivy(frame @ p, (frame.to_3x3() @ out).normalized(), leaf * rnd.uniform(0.7, 1.4), 0)
        if on_top and rnd.random() < 0.75:
            green.crown(frame @ Vector((cx, cy, z + 0.4)), (rnd.uniform(1.2, 2.6), rnd.uniform(1.2, 2.6), rnd.uniform(0.6, 1.5)), int(150 / leaf), leaf * 0.7)


def tree_models(count: int = 5) -> list:
    models = []
    for i in range(count):
        high = 1.0
        crown = Bush()
        lean = Vector((rnd.uniform(-0.1, 0.1), rnd.uniform(-0.1, 0.1), 0))
        top = lean + Vector((0, 0, rnd.uniform(0.40, 0.60)))
        parts = [bar([(0, 0, -0.1), lean * 0.4 + Vector((0, 0, 0.28)), top], [0.034, 0.024, 0.016], "bark", "trees", 7, 0.3)]
        for b in range(6 + i % 3):
            a = b * 2.4 + rnd.random()
            tip = top + Vector((math.cos(a) * rnd.uniform(0.12, 0.30), math.sin(a) * rnd.uniform(0.12, 0.30), rnd.uniform(-0.14, 0.38)))
            parts.append(bar([top - Vector((0, 0, rnd.uniform(0.05, 0.25))), top.lerp(tip, 0.6), tip], [0.013, 0.009, 0.005], "bark", "trees", 5))
            crown.crown(tip, (rnd.uniform(0.13, 0.21), rnd.uniform(0.13, 0.21), rnd.uniform(0.07, 0.12)), 900, 0.017)
        models.append([*parts, crown.build(f"crown{i}", "far-leaf")])
    return models


def plant(models: list, x: float, y: float, high: float, base=None) -> None:
    spot = Matrix.Translation((x, y, (land(x, y) if base is None else base) - 0.3)) @ Matrix.Rotation(rnd.uniform(0, 6.28), 4, "Z") @ Matrix.Diagonal((high * rnd.uniform(0.85, 1.2), high * rnd.uniform(0.85, 1.2), high, 1))
    for source in rnd.choice(models):
        ob = bpy.data.objects.new("tree", source.data)
        ob.matrix_world = spot
        bpy.context.scene.collection.objects.link(ob)


def valley() -> None:
    green = Bush()
    # (azimuth in degrees, meters, wide, deep, floors, turn, broken)
    for a, d, wide, deep, floors, turn, broken in (
        (-20, 74, 19, 17, 15, 12, 0.42), (-52, 62, 30, 15, 5, 38, 0.4), (-76, 58, 26, 16, 6, -8, 0.4), (-37, 118, 30, 18, 8, 20, 0.5), (-8, 104, 17, 12, 4, -10, 0.6), (9, 96, 22, 15, 9, -14, 0.5),
        (22, 128, 26, 16, 11, 10, 0.5), (36, 82, 34, 18, 8, -34, 0.38), (53, 68, 24, 16, 7, -50, 0.4), (70, 62, 26, 18, 9, -66, 0.4), (90, 58, 24, 18, 6, 80, 0.4), (-98, 60, 24, 16, 8, 10, 0.4),
        (-2, 170, 30, 18, 12, 6, 0.5), (15, 200, 40, 20, 14, -4, 0.5), (-30, 190, 36, 18, 11, 14, 0.5), (46, 165, 34, 20, 15, -20, 0.5), (-60, 150, 36, 20, 12, 30, 0.5), (62, 150, 30, 20, 12, -40, 0.5),
    ):
        x, y = d * math.sin(math.radians(a)), d * math.cos(math.radians(a))
        ruin(x, y, wide, deep, floors, turn, green, 0.42 if d < 90 else 0.7, broken)
    green.build("creepers", "far-leaf")
    models = tree_models()
    for source in models:
        for ob in source:
            ob.hide_render = True
    for _ in range(620):
        a, d = math.radians(rnd.uniform(-125, 125)), 46 + 250 * rnd.random() ** 1.5
        x, y = d * math.sin(a), d * math.cos(a)
        if noise.noise(Vector((x, y, 0)) * 0.03) > -0.16:
            plant(models, x, y, rnd.choice((4, 6, 8, 10, 14)) * rnd.uniform(0.8, 1.2) * (1 + d / 500))
    # A few that frame the view, over the edge of the terraces
    for a, d, high in ((-33, 47, 13), (-29, 50, 9), (-12, 52, 12), (-6, 48, 8), (4, 50, 10), (17, 50, 14), (24, 47, 11), (33, 49, 9), (-46, 48, 11), (-62, 46, 12)):
        plant(models, d * math.sin(math.radians(a)), d * math.cos(math.radians(a)), high)


def shoot(name: str, size, side: float, down: float, up: float, samples: int, quality: int) -> None:
    scene = bpy.context.scene
    camera = scene.camera.data
    camera.type, camera.panorama_type = "PANO", "EQUIRECTANGULAR"
    camera.longitude_min, camera.longitude_max = math.radians(-side), math.radians(side)
    camera.latitude_min, camera.latitude_max = math.radians(down), math.radians(up)
    scene.render.resolution_x, scene.render.resolution_y = size[0] // SHRINK, size[1] // SHRINK
    scene.cycles.samples = samples
    scene.render.image_settings.file_format = "OPEN_EXR"
    scene.render.image_settings.color_depth = "16"
    raw = Path(bpy.app.tempdir) / f"{name}.exr"
    scene.render.filepath = str(raw)
    bpy.ops.render.render(write_still=True)
    image = bpy.data.images.load(str(raw))
    w, h = image.size
    px = np.empty(w * h * image.channels, np.float32)
    image.pixels.foreach_get(px)
    x = film(px.reshape(h, w, image.channels)[::-1, :, :3] * EXPOSURE)
    srgb = np.where(x <= 0.0031308, x * 12.92, 1.055 * x ** (1 / 2.4) - 0.055)
    if side == 180:
        srgb = close_ring(srgb)
    import cv2
    cv2.imwrite(str(OUT / f"{name}.webp"), (np.clip(srgb, 0, 1)[..., ::-1] * 255 + 0.5).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, quality])
    print(name, w, h, (OUT / f"{name}.webp").stat().st_size // 1024, "KB", flush=True)


def close_ring(px: np.ndarray) -> np.ndarray:
    """The land is only built ahead. Behind the player it is its own reflection, and under everything there is dark ground."""
    import cv2
    h, w, _ = px.shape
    out = px.copy()
    eighth = w // 8
    ease = lambda t: np.clip(t, 0, 1) ** 2 * (3 - 2 * np.clip(t, 0, 1))
    i = np.arange(2 * eighth)
    right, left = px[:, 7 * eighth - 8 - i], px[:, eighth + 7 + i[::-1]]
    mix = ease((i / (2 * eighth) - 0.35) / 0.3)[None, :, None]
    rows = ease((np.arange(h) / h - 0.38) / 0.06)[:, None, None]
    behind = (7 * eighth - 6 + np.arange(2 * eighth + 12)) % w
    i = np.clip(np.arange(2 * eighth + 12) - 6, 0, 2 * eighth - 1)
    right, left, mix = right[:, i], left[:, i], mix[:, i]
    out[:, behind] = px[:, behind] * (1 - rows) + (right * (1 - mix) + left * mix) * rows
    empty = np.abs(out - px[-1, 0]).sum(2) < 0.08
    # The first gap under the horizon, a little earlier for the columns around it too.
    low = int(0.585 * h)
    ends = low + np.argmax(empty[low:], axis=0) - 3
    ends = np.min([np.roll(ends, by) for by in range(-3, 4)], axis=0)
    soil = np.stack([out[max(0, end - 8):end, x].mean(0) for x, end in enumerate(ends)])
    soil = cv2.blur(np.concatenate([soil] * 3)[None], (81, 1))[0, w:2 * w]
    for x, end in enumerate(ends):
        fade = ease(np.arange(h - end) / (0.12 * h))[:, None]
        out[end:, x] = soil[x] * (1 - fade) + np.array((0.17, 0.12, 0.07)) * fade
    return out


# The same as in build_bow_yard.py, so both halves of the picture match.
EXPOSURE = 1.05


def film(x: np.ndarray) -> np.ndarray:
    return np.clip((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0, 1) ** 1.12


def main() -> None:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.max_bounces, scene.cycles.diffuse_bounces, scene.cycles.transmission_bounces = 4, 3, 3
    scene.cycles.use_denoising = True
    scene.view_settings.view_transform = "Raw"
    k.concrete("bones", (0.36, 0.30, 0.235), 0.8, HAZE)
    k.concrete("cliff", (0.30, 0.215, 0.165), 0.35, HAZE)
    k.plain("field", (0.085, 0.092, 0.028), vary=0.5, size=0.25)
    k.plain("bark", (0.10, 0.070, 0.045))
    for name in ("field", "bark"):
        look = k.Look.__new__(k.Look)
        look.mat = k.materials[name]
        look.tree = look.mat.node_tree
        look.bsdf = look.tree.nodes["Principled BSDF"]
        look.at = look.node("NewGeometry").outputs["Position"]
        look.high = look.split(look.at, 2)
        look.haze(*HAZE)
    k.leafy("far-leaf", HAZE)
    terrain(), mountains(), valley(), evening(clouds=True)
    camera = bpy.data.objects.new("eye", bpy.data.cameras.new("eye"))
    camera.location, camera.rotation_euler = EYE, (math.pi / 2, 0, 0)
    camera.data.clip_end = 3000
    scene.collection.objects.link(camera)
    scene.camera = camera
    shoot("ruins-view", VIEW["size"], VIEW["side"], VIEW["down"], VIEW["up"], SAMPLES, 86)
    shoot("ruins-sky", (1024, 512), 180, -90, 90, SAMPLES, 84)


main()
