"""Shared Blender kit for the hard-surface models: primitives, named moving parts and baked metal textures.

No third-party input: the panel detail map is generated here with numpy. Used by the build_*.py scripts next to it.
Blender axes: +X right, -Y front, +Z up (glTF: +X right, +Z front, +Y up).
"""
from __future__ import annotations

import math
import os
import sys
from contextlib import contextmanager
from pathlib import Path

import bpy  # before bmesh: the pip version of Blender needs it
import bmesh
import numpy as np
from mathutils import Euler, Matrix, Vector

DRAFT = bool(os.environ.get("KIT_DRAFT"))  # small and noisy textures, to look at the shapes quickly
MODELS = Path(__file__).resolve().parents[2] / "public" / "models"

# name: (linear base color, metalness, roughness, emission color, emission strength, panel detail)
SURFACES: dict[str, tuple] = {
    "hull": ((0.085, 0.095, 0.130), 0.85, 0.44, None, 0, 1.0),
    "plate": ((0.20, 0.215, 0.27), 0.85, 0.40, None, 0, 1.0),
    "steel": ((0.42, 0.44, 0.50), 0.95, 0.30, None, 0, 0.35),
    "dark": ((0.018, 0.020, 0.028), 0.6, 0.55, None, 0, 0.5),
    "visor": ((0.004, 0.004, 0.008), 0.2, 0.08, None, 0, 0.0),
    "glass": ((0.05, 0.6, 0.8), 0.0, 0.1, None, 0, 0.0),
    "rubber": ((0.012, 0.012, 0.015), 0.0, 0.85, None, 0, 0.0),
    "rock": ((0.05, 0.045, 0.05), 0.0, 0.9, None, 0, 0.0),
    "graphite": ((0.060, 0.064, 0.074), 0.0, 0.40, None, 0, 0.0),
    "copper": ((0.62, 0.28, 0.14), 1.0, 0.27, None, 0, 0.0),
    "brushed": ((0.40, 0.41, 0.43), 1.0, 0.30, None, 0, 0.0),
    "gunmetal": ((0.060, 0.064, 0.074), 0.9, 0.36, None, 0, 0.0),
    "bone": ((0.62, 0.60, 0.55), 0.0, 0.5, None, 0, 0.0),
    "horn": ((0.55, 0.22, 0.03), 0.1, 0.45, (1.0, 0.36, 0.04), 0.85, 0.0),
}
SURFACES |= {
    "wood": ((0.105, 0.043, 0.018), 0.0, 0.46, None, 0, 0.0),
    "leather": ((0.070, 0.030, 0.016), 0.0, 0.72, None, 0, 0.0),
    "cloth": ((0.070, 0.060, 0.050), 0.0, 0.92, None, 0, 0.0),
    "cord": ((0.36, 0.25, 0.13), 0.0, 0.85, None, 0, 0.0),
    "cord-teal": ((0.012, 0.17, 0.19), 0.0, 0.85, None, 0, 0.0),
    "shell": ((0.56, 0.55, 0.51), 0.0, 0.38, None, 0, 0.0),
    "armor": ((0.47, 0.46, 0.42), 0.0, 0.46, None, 0, 0.0),
    "iron": ((0.120, 0.112, 0.105), 0.85, 0.42, None, 0, 0.35),
    "scrap": ((0.215, 0.198, 0.180), 0.85, 0.46, None, 0, 0.5),
    "leather-red": ((0.155, 0.024, 0.014), 0.0, 0.66, None, 0, 0.0),
    "carbon": ((0.030, 0.032, 0.036), 0.0, 0.34, None, 0, 0.0),
    "brass": ((0.50, 0.32, 0.12), 1.0, 0.34, None, 0, 0.0),
    "turquoise": ((0.010, 0.26, 0.24), 0.0, 0.25, None, 0, 0.0),
    "amber": ((0.42, 0.13, 0.03), 0.0, 0.35, None, 0, 0.0),
    "wire-yellow": ((0.66, 0.42, 0.02), 0.0, 0.42, None, 0, 0.0),
    "wire-blue": ((0.02, 0.17, 0.52), 0.0, 0.42, None, 0, 0.0),
    "feather": ((0.17, 0.105, 0.060), 0.0, 0.8, None, 0, 0.0),
    "feather-red": ((0.26, 0.014, 0.012), 0.0, 0.8, None, 0, 0.0),
    "feather-blue": ((0.010, 0.030, 0.12), 0.0, 0.8, None, 0, 0.0),
}
# Grain of the materials that have one: how close its lines are along X, Y and Z, how much it stands out, and how dark it gets.
GRAINS = {"wood": ((170, 170, 7), 0.25, 0.75), "leather": ((420, 420, 420), 0.5, 0.5), "cloth": ((380, 380, 520), 0.45, 0.55), "cord": ((500, 500, 500), 0.35, 0.4),
          "cord-teal": ((500, 500, 500), 0.35, 0.4), "leather-red": ((300, 300, 300), 0.6, 0.55),
          "feather": ((60, 60, 700), 0.4, 0.6), "feather-red": ((60, 60, 700), 0.4, 0.6), "feather-blue": ((60, 60, 700), 0.4, 0.6)}
# Cloth of two tones, with squares of this many meters.
WEAVES = {"carbon": 0.0028}
# Paint that chips off at the edges: what is under it, how small the spots are, and how many (less is more).
CHIPS = {"shell": ((0.075, 0.050, 0.038), 70, 0.60), "armor": ((0.060, 0.046, 0.040), 34, 0.635)}
# Rust in big soft stains.
RUST = {"armor": 0.55, "iron": 0.9, "scrap": 0.75}
# Old machines grow moss where the rain stays: on top, in patches.
MOSS = {"armor"}
GLOWS = {
    "cyan": (0.0, 0.92, 0.80), "blue": (0.10, 0.50, 1.0), "orange": (1.0, 0.30, 0.02), "amber": (1.0, 0.55, 0.03), "magenta": (1.0, 0.05, 0.42),
    "violet": (0.42, 0.10, 1.0), "green": (0.06, 1.0, 0.22), "red": (1.0, 0.05, 0.03), "white": (0.95, 0.98, 1.0),
}


def reset() -> None:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    _materials.clear()
    _parts.clear()
    _detail.clear()


# ---------------------------------------------------------------- detail map

_detail: dict[str, object] = {}


def panel_height(size: int = 1024, seed: int = 11) -> np.ndarray:
    """Tileable height map: panels split at random, with grooves, rivets, vents and raised plates. 0.5 is flat."""
    rng = np.random.default_rng(seed)
    h = np.full((size, size), 0.5, np.float32)
    leaves = []

    def split(x0, y0, x1, y1, depth):
        w, t = x1 - x0, y1 - y0
        if depth == 0 or (max(w, t) < size * 0.16) or (depth < 4 and rng.random() < 0.30):
            leaves.append((x0, y0, x1, y1))
            return
        k = rng.uniform(0.32, 0.68)
        if w > t:
            m = int(x0 + w * k)
            split(x0, y0, m, y1, depth - 1), split(m, y0, x1, y1, depth - 1)
        else:
            m = int(y0 + t * k)
            split(x0, y0, x1, m, depth - 1), split(x0, m, x1, y1, depth - 1)

    split(0, 0, size, size, 6)
    g = max(2, size // 300)
    for x0, y0, x1, y1 in leaves:
        h[y0:y1, x0:x1] = 0.5 + rng.choice([0, 0, 0.05, -0.05])
        for a, b, c, d in ((x0, y0, x0 + g, y1), (x0, y0, x1, y0 + g), (x1 - g, y0, x1, y1), (x0, y1 - g, x1, y1)):
            h[b:d, a:c] = 0.12
        w, t = x1 - x0, y1 - y0
        kind = rng.random()
        if kind < 0.24 and min(w, t) > size * 0.09:  # vent
            n = 5
            cx0, cx1, cy0, cy1 = x0 + w // 4, x1 - w // 4, y0 + t // 4, y1 - t // 4
            for i in range(n):
                y = cy0 + (cy1 - cy0) * i // n
                h[y:y + max(2, (cy1 - cy0) // (n * 2)), cx0:cx1] = 0.15
        elif kind < 0.42 and min(w, t) > size * 0.08:  # inner plate
            m = int(min(w, t) * 0.2)
            h[y0 + m:y1 - m, x0 + m:x1 - m] += 0.12
        if min(w, t) > size * 0.07:  # rivets
            r, m = max(2, size // 250), max(8, size // 64)
            yy, xx = np.ogrid[-r:r + 1, -r:r + 1]
            disc = xx * xx + yy * yy <= r * r
            for px, py in ((x0 + m, y0 + m), (x1 - m, y0 + m), (x0 + m, y1 - m), (x1 - m, y1 - m)):
                h[py - r:py + r + 1, px - r:px + r + 1][disc] = 0.72
    return np.clip(h, 0, 1)


def image_from(name: str, rgb: np.ndarray, srgb: bool = False) -> bpy.types.Image:
    """Blender image from an array of shape (h, w) or (h, w, 3), first row at the top."""
    if rgb.ndim == 2:
        rgb = np.repeat(rgb[..., None], 3, axis=2)
    h, w = rgb.shape[:2]
    img = bpy.data.images.new(name, w, h, alpha=False, float_buffer=False)
    img.colorspace_settings.name = "sRGB" if srgb else "Non-Color"
    px = np.ones((h, w, 4), np.float32)
    px[..., :3] = rgb[::-1]
    img.pixels.foreach_set(px.ravel())
    img.pack()
    return img


# ---------------------------------------------------------------- materials for the bake

_materials: dict[str, bpy.types.Material] = {}
WEAR_RADIUS = 0.012
DETAIL_SCALE = 1.25


def surface(name: str) -> bpy.types.Material:
    """`hull`, `steel`... or `glow-<color>`. Its node tree has one output per channel; see `_show_channel`."""
    if name in _materials:
        return _materials[name]
    if name.startswith("glow-"):
        color = GLOWS[name[5:]]
        base, metal, rough, emit, power, detail = tuple(c * 0.25 for c in color), 0.0, 0.3, color, 1.0, 0.0
    else:
        base, metal, rough, emit, power, detail = SURFACES[name]
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    tree = mat.node_tree
    tree.nodes.clear()
    new, link = tree.nodes.new, tree.links.new

    def math_node(op, a, b=0.0, clamp=True):
        n = new("ShaderNodeMath")
        n.operation, n.use_clamp = op, clamp
        for i, v in enumerate((a, b)):
            if isinstance(v, (int, float)):
                n.inputs[i].default_value = v
            else:
                link(v, n.inputs[i])
        return n.outputs[0]

    def mix(fac, a, b):
        n = new("ShaderNodeMix")
        n.data_type = "RGBA"
        for sock, v in ((n.inputs[0], fac), (n.inputs[6], a), (n.inputs[7], b)):
            if isinstance(v, (int, float)):
                sock.default_value = v
            elif isinstance(v, tuple):
                sock.default_value = (*v[:3], 1)
            else:
                link(v, sock)
        return n.outputs[2]

    out = new("ShaderNodeOutputMaterial")
    coord, geometry = new("ShaderNodeTexCoord"), new("ShaderNodeNewGeometry")
    # World position: every part is baked at rest, so the detail flows across parts.
    scale = new("ShaderNodeVectorMath")
    scale.operation = "SCALE"
    scale.inputs[3].default_value = DETAIL_SCALE
    link(geometry.outputs["Position"], scale.inputs[0])
    bevel = new("ShaderNodeBevel")
    bevel.samples, bevel.inputs[0].default_value = 6, WEAR_RADIUS
    normal = bevel.outputs[0]
    height = None
    if detail > 0:
        if "map" not in _detail:
            _detail["map"] = image_from("panel-height", panel_height())
        tex = new("ShaderNodeTexImage")
        tex.image, tex.projection, tex.projection_blend = _detail["map"], "BOX", 0.05
        link(scale.outputs[0], tex.inputs[0])
        height = tex.outputs[0]
        bump = new("ShaderNodeBump")
        bump.inputs["Strength"].default_value = 0.6 * detail
        bump.inputs["Distance"].default_value = 0.012
        link(height, bump.inputs["Height"])
        link(normal, bump.inputs["Normal"])
        normal = bump.outputs[0]

    grain = None
    if name in GRAINS:
        close, relief, _ = GRAINS[name]
        stretch, lines = new("ShaderNodeVectorMath"), new("ShaderNodeTexNoise")
        stretch.operation = "MULTIPLY"
        stretch.inputs[1].default_value = close
        link(geometry.outputs["Position"], stretch.inputs[0])
        lines.inputs["Scale"].default_value, lines.inputs["Detail"].default_value = 1, 4
        link(stretch.outputs[0], lines.inputs["Vector"])
        grain = lines.outputs[0]
        bump = new("ShaderNodeBump")
        bump.inputs["Strength"].default_value, bump.inputs["Distance"].default_value = relief, 0.002
        link(grain, bump.inputs["Height"])
        link(normal, bump.inputs["Normal"])
        normal = bump.outputs[0]

    noise = new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value, noise.inputs["Detail"].default_value = 9, 6
    link(geometry.outputs["Position"], noise.inputs["Vector"])
    grime = noise.outputs[0]

    dot = new("ShaderNodeVectorMath")
    dot.operation = "DOT_PRODUCT"
    link(bevel.outputs[0], dot.inputs[0])
    link(geometry.outputs["Normal"], dot.inputs[1])
    edge = math_node("MULTIPLY", math_node("SUBTRACT", 1.0, dot.outputs["Value"]), 7.0)
    edge = math_node("MULTIPLY", edge, math_node("MULTIPLY", math_node("SUBTRACT", grime, 0.25), 2.4))
    ao = new("ShaderNodeAmbientOcclusion")
    ao.samples, ao.inputs["Distance"].default_value = 12, 0.22

    glows = emit is not None
    color = base
    worn = metal > 0.3
    if not glows:
        color = mix(math_node("MULTIPLY", math_node("SUBTRACT", grime, 0.35), 1.1), base, tuple(c * 1.7 for c in base))
        if height is not None:
            groove = math_node("SUBTRACT", 1.0, math_node("MULTIPLY", height, 2.6))
            color = mix(groove, color, tuple(c * 0.18 for c in base))
        if grain is not None:
            dark = math_node("MULTIPLY", math_node("SUBTRACT", 0.62, grain), 4.0 * GRAINS[name][2])
            color = mix(dark, color, tuple(c * 0.3 for c in base))
        if name in WEAVES:
            weave = new("ShaderNodeTexChecker")
            weave.inputs["Scale"].default_value = 1 / WEAVES[name]
            link(geometry.outputs["Position"], weave.inputs["Vector"])
            color = mix(weave.outputs["Fac"], color, tuple(c * 2.6 for c in base))
        if name in CHIPS:
            scuffs = new("ShaderNodeTexNoise")
            under, small, most = CHIPS[name]
            scuffs.inputs["Scale"].default_value, scuffs.inputs["Detail"].default_value = small, 8
            link(geometry.outputs["Position"], scuffs.inputs["Vector"])
            spots = math_node("MULTIPLY", math_node("SUBTRACT", scuffs.outputs[0], most), 9.0)
            color = mix(math_node("MULTIPLY", math_node("SUBTRACT", 0.62, scuffs.outputs[0]), 1.1), color, tuple(c * 0.62 for c in base))
            color = mix(math_node("ADD", math_node("MULTIPLY", edge, 3.0), spots), color, under)
        if name in RUST:
            stains = new("ShaderNodeTexNoise")
            stains.inputs["Scale"].default_value, stains.inputs["Detail"].default_value = 6.5, 9
            stains.inputs["Roughness"].default_value = 0.68
            link(geometry.outputs["Position"], stains.inputs["Vector"])
            much = math_node("MULTIPLY", math_node("SUBTRACT", stains.outputs[0], 0.54), 5.0 * RUST[name])
            color = mix(math_node("MULTIPLY", much, RUST[name]), color, (0.135, 0.058, 0.028))
        if name in MOSS:
            patches, fluff, facing = new("ShaderNodeTexNoise"), new("ShaderNodeTexNoise"), new("ShaderNodeSeparateXYZ")
            patches.inputs["Scale"].default_value, patches.inputs["Detail"].default_value = 4.2, 8
            patches.inputs["Roughness"].default_value = 0.66
            fluff.inputs["Scale"].default_value, fluff.inputs["Detail"].default_value = 90, 4
            for texture in (patches, fluff):
                link(geometry.outputs["Position"], texture.inputs["Vector"])
            link(geometry.outputs["Normal"], facing.inputs[0])
            wet = math_node("ADD", math_node("MULTIPLY", facing.outputs[2], 0.16, clamp=False), patches.outputs[0], clamp=False)
            green = mix(math_node("MULTIPLY", math_node("SUBTRACT", fluff.outputs[0], 0.32), 2.8), (0.022, 0.042, 0.008), (0.135, 0.180, 0.030))
            color = mix(math_node("MULTIPLY", math_node("SUBTRACT", wet, 0.665), 16.0), color, green)
        if worn:
            color = mix(edge, color, (0.50, 0.53, 0.60))
        shade = math_node("ADD", math_node("MULTIPLY", ao.outputs["AO"], 0.75), 0.25)
        n = new("ShaderNodeMix")
        n.data_type, n.blend_type, n.inputs[0].default_value = "RGBA", "MULTIPLY", 1.0
        link(color, n.inputs[6]) if not isinstance(color, tuple) else None
        link(shade, n.inputs[7])
        color = n.outputs[2]
    if name == "horn":  # dark rings and a brighter tip
        color = mix(edge, base, (1.0, 0.75, 0.3))

    roughness = math_node("ADD", math_node("MULTIPLY", math_node("SUBTRACT", grime, 0.5), 0.45, clamp=False), rough)
    if worn:
        roughness = math_node("SUBTRACT", roughness, math_node("MULTIPLY", edge, 0.12))
    if glows or name in ("visor", "rubber"):
        roughness = rough
    orm = new("ShaderNodeCombineColor")
    link(ao.outputs["AO"], orm.inputs[0])
    for i, v in ((1, roughness), (2, metal)):
        orm.inputs[i].default_value = v if isinstance(v, (int, float)) else 0
        if not isinstance(v, (int, float)):
            link(v, orm.inputs[i])

    emitted = (0.0, 0.0, 0.0)
    if glows:  # a hot center that turns into the plain color towards the edges, like a lamp behind a lens
        glow = tuple(c * power for c in emit)
        hot = tuple(min(1.0, c * power + 0.07) for c in emit)
        soft = new("ShaderNodeBevel")
        soft.samples, soft.inputs[0].default_value = 8, WEAR_RADIUS * 2.5
        rim = new("ShaderNodeVectorMath")
        rim.operation = "DOT_PRODUCT"
        link(soft.outputs[0], rim.inputs[0])
        link(geometry.outputs["Normal"], rim.inputs[1])
        far = math_node("MULTIPLY", math_node("SUBTRACT", 1.0, rim.outputs["Value"]), 9.0)
        emitted = mix(far, hot, tuple(c * 0.5 for c in glow))
    channels = {"color": color, "orm": orm.outputs[0], "emit": emitted}
    emission, bsdf = new("ShaderNodeEmission"), new("ShaderNodeBsdfPrincipled")
    link(normal, bsdf.inputs["Normal"])
    target = new("ShaderNodeTexImage")
    target.name = "bake-target"

    def show(channel: str, image: bpy.types.Image) -> None:
        target.image = image
        tree.nodes.active = target
        if channel == "normal":
            link(bsdf.outputs[0], out.inputs[0])
            return
        link(emission.outputs[0], out.inputs[0])
        for l in list(emission.inputs[0].links):
            tree.links.remove(l)
        value = channels[channel]
        if isinstance(value, tuple):
            emission.inputs[0].default_value = (*value, 1)
        else:
            link(value, emission.inputs[0])

    _shows[name] = show
    _materials[name] = mat
    return mat


_shows: dict[str, object] = {}

# ---------------------------------------------------------------- moving parts

_parts: dict[str, dict] = {}
_current: list[str] = []


@contextmanager
def part(name: str, pivot=(0, 0, 0), parent: str | None = None):
    """Everything made inside becomes one node of the .glb, that turns around `pivot` (world position)."""
    if name not in _parts:
        _parts[name] = {"objects": [], "pivot": Vector(pivot), "parent": parent}
    _current.append(name)
    try:
        yield
    finally:
        _current.pop()


def _add(bm: bmesh.types.BMesh, mat: str, matrix: Matrix | None = None, smooth: float = 40) -> bpy.types.Object:
    if matrix is not None:
        bm.transform(matrix)
        if matrix.determinant() < 0:
            bmesh.ops.reverse_faces(bm, faces=bm.faces)
    for f in bm.faces:
        f.smooth = True
    for e in bm.edges:
        if len(e.link_faces) == 2 and e.calc_face_angle(0) > math.radians(smooth):
            e.smooth = False
    mesh = bpy.data.meshes.new(mat)
    bm.to_mesh(mesh)
    bm.free()
    mesh.materials.append(surface(mat))
    ob = bpy.data.objects.new(mat, mesh)
    bpy.context.scene.collection.objects.link(ob)
    _parts[_current[-1]]["objects"].append(ob)
    return ob


def stored(color) -> np.ndarray:
    """Linear color as a byte color layer of bmesh keeps it (sRGB)."""
    c = np.clip(np.asarray(color, dtype=float), 0, 1)
    return np.where(c <= 0.0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - 0.055)


def add_mesh(bm: bmesh.types.BMesh, mat: str) -> bpy.types.Object:
    """A shape of its own, already in its place."""
    return _add(bm, mat)


def add_painted(bm: bmesh.types.BMesh) -> bpy.types.Object:
    """Neon that brings its own colors in the color layer `Col` of its corners."""
    ob = _add(bm, "glow-white")
    ob["painted"] = True
    return ob


def place(loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1)) -> Matrix:
    """Rotation in degrees."""
    return Matrix.LocRotScale(Vector(loc), Euler([math.radians(a) for a in rot]), Vector(scale))


def box(size, loc=(0, 0, 0), rot=(0, 0, 0), mat="hull", bevel=0.0, taper=(1.0, 1.0)):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts:
        k = taper if v.co.z > 0 else (1, 1)
        v.co = Vector((v.co.x * size[0] * k[0], v.co.y * size[1] * k[1], v.co.z * size[2]))
    if bevel:
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bevel, segments=1, affect="EDGES")
    return _add(bm, mat, place(loc, rot))


def lathe(profile, loc=(0, 0, 0), rot=(0, 0, 0), mat="hull", seg=20, scale=(1, 1, 1), smooth=40):
    """Turns (radius, height) points around Z."""
    bm = bmesh.new()
    rings = []
    for r, z in profile:
        if r <= 1e-6:
            rings.append([bm.verts.new((0, 0, z))])
        else:
            rings.append([bm.verts.new((r * math.cos(a), r * math.sin(a), z))
                          for a in (2 * math.pi * i / seg for i in range(seg))])
    for a, b in zip(rings, rings[1:]):
        for i in range(seg):
            j = (i + 1) % seg
            face = [a[i % len(a)], a[j % len(a)], b[j % len(b)], b[i % len(b)]]
            unique = list(dict.fromkeys(face))
            if len(unique) > 2:
                bm.faces.new(unique)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if len({z for _, z in profile}) == 1:  # a flat sheet has no inside: it looks up
        down = [f for f in bm.faces if f.normal.z < 0]
        bmesh.ops.reverse_faces(bm, faces=down)
    return _add(bm, mat, place(loc, rot, scale), smooth)


def cyl(r, h, loc=(0, 0, 0), rot=(0, 0, 0), mat="hull", seg=16, r2=None, chamfer=0.0):
    r2 = r if r2 is None else r2
    c = min(chamfer, h / 3)
    profile = [(0, -h / 2), (r - c, -h / 2), (r, -h / 2 + c), (r2, h / 2 - c), (r2 - c, h / 2), (0, h / 2)]
    if not c:
        profile = [(0, -h / 2), (r, -h / 2), (r2, h / 2), (0, h / 2)]
    return lathe(profile, loc, rot, mat, seg)


def ring(r, tube, loc=(0, 0, 0), rot=(0, 0, 0), mat="steel", seg=28, sides=6, flat=1.0):
    """Torus around Z; `flat` squeezes it along its axis."""
    bm = bmesh.new()
    loops = []
    for i in range(seg):
        a = 2 * math.pi * i / seg
        loops.append([bm.verts.new(((r + tube * math.cos(b)) * math.cos(a), (r + tube * math.cos(b)) * math.sin(a),
                                    tube * flat * math.sin(b)))
                      for b in (2 * math.pi * (k + 0.5) / sides for k in range(sides))])
    for i in range(seg):
        a, b = loops[i], loops[(i + 1) % seg]
        for k in range(sides):
            bm.faces.new((a[k], b[k], b[(k + 1) % sides], a[(k + 1) % sides]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return _add(bm, mat, place(loc, rot), 50)


def ball(r, loc=(0, 0, 0), rot=(0, 0, 0), mat="hull", seg=24, scale=(1, 1, 1)):
    n = max(6, seg // 2)
    return lathe([(r * math.sin(math.pi * i / n), -r * math.cos(math.pi * i / n)) for i in range(n + 1)],
                 loc, rot, mat, seg, scale, 60)


def oval(size, loc=(0, 0, 0), rot=(0, 0, 0), mat="hull", round_up=1.0, round_side=1.0, taper=(1.0, 1.0), seg=24):
    """Something between a ball (1) and a soft block (near 0): seen from the side and from above. `taper` widens the top."""
    def bend(v, power):
        return math.copysign(abs(v) ** power, v)

    bm = bmesh.new()
    rows = []
    n = seg // 2
    for i in range(n + 1):
        up = -math.pi / 2 + math.pi * i / n
        out, z = bend(math.cos(up), round_up), bend(math.sin(up), round_up)
        wide = [1 + (t - 1) * (z + 1) / 2 for t in taper]
        around = [0] if i in (0, n) else [2 * math.pi * j / seg for j in range(seg)]
        k = 0 if i in (0, n) else out / 2
        rows.append([bm.verts.new((size[0] * k * bend(math.cos(a), round_side) * wide[0], size[1] * k * bend(math.sin(a), round_side) * wide[1], size[2] / 2 * z)) for a in around])
    for a, b in zip(rows, rows[1:]):
        for j in range(seg):
            face = list(dict.fromkeys((a[j % len(a)], a[(j + 1) % len(a)], b[(j + 1) % len(b)], b[j % len(b)])))
            if len(face) > 2:
                bm.faces.new(face)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return _add(bm, mat, place(loc, rot), 60)


def capsule(start, end, r1, r2, mat="hull", seg=14):
    """Bar with round ends."""
    a, b = Vector(start), Vector(end)
    long, n = (b - a).length, 4
    low = [(r1 * math.sin(math.pi / 2 * i / n), -r1 * math.cos(math.pi / 2 * i / n)) for i in range(n + 1)]
    high = [(r2 * math.cos(math.pi / 2 * i / n), long + r2 * math.sin(math.pi / 2 * i / n)) for i in range(n + 1)]
    ob = lathe(low + [(max(r, 0), z) for r, z in high], mat=mat, seg=seg, smooth=60)
    ob.data.transform(Matrix.Translation(a) @ (b - a).to_track_quat("Z", "Y").to_matrix().to_4x4())
    return ob


def prism(outline, thick, loc=(0, 0, 0), rot=(0, 0, 0), mat="hull", bevel=0.0, shrink=1.0):
    """Extrudes a polygon of (x, z) points along Y, centered. `shrink` narrows the front (-Y) face."""
    bm = bmesh.new()
    cx = sum(p[0] for p in outline) / len(outline)
    cz = sum(p[1] for p in outline) / len(outline)
    back = [bm.verts.new((x, thick / 2, z)) for x, z in outline]
    front = [bm.verts.new((cx + (x - cx) * shrink, -thick / 2, cz + (z - cz) * shrink)) for x, z in outline]
    bm.faces.new(back)
    bm.faces.new(front)
    for i in range(len(outline)):
        j = (i + 1) % len(outline)
        bm.faces.new((back[i], back[j], front[j], front[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if bevel:
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bevel, segments=1, affect="EDGES")
    return _add(bm, mat, place(loc, rot))


def way_at(pts, i: int) -> Vector:
    return (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()


def sides_of(pts) -> list[Vector]:
    """One direction across the path at each point, that turns as little as it can from one to the next."""
    sides, side = [], None
    for i in range(len(pts)):
        along = way_at(pts, i)
        if side is None:
            side = along.cross(Vector((0, 0, 1)) if abs(along.z) < 0.9 else Vector((1, 0, 0))).normalized()
        side = (side - along * side.dot(along)).normalized()
        sides.append(side)
    return sides


def tube(points, radii, mat="steel", seg=10, caps=True, flat=1.0):
    """Round bar through the points, with a radius at each one."""
    bm = bmesh.new()
    pts = [Vector(p) for p in points]
    radii = [radii] * len(pts) if isinstance(radii, (int, float)) else radii
    rings = []
    for i, (p, side) in enumerate(zip(pts, sides_of(pts))):
        up = way_at(pts, i).cross(side)
        rings.append([bm.verts.new(p + (side * math.cos(a) + up * flat * math.sin(a)) * radii[i])
                      for a in (2 * math.pi * k / seg for k in range(seg))])
    for a, b in zip(rings, rings[1:]):
        for k in range(seg):
            bm.faces.new((a[k], a[(k + 1) % seg], b[(k + 1) % seg], b[k]))
    if caps:
        bm.faces.new(rings[0])
        bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return _add(bm, mat, None, 50)


def curve(p0, p1, p2, n=8):
    """Points of a quadratic curve."""
    a, b, c = Vector(p0), Vector(p1), Vector(p2)
    return [a * (1 - t) ** 2 + b * 2 * t * (1 - t) + c * t * t for t in (i / (n - 1) for i in range(n))]


def shell(outline, r, thick, mat="plate", loc=(0, 0, 0), scale=(1, 1, 1), step=11.0, rot=(0, 0, 0)):
    """Armor plate on a sphere. `outline` is a polygon of (azimuth, elevation) in degrees; azimuth 0 is the front (-Y)."""
    bm = bmesh.new()
    bm.faces.new([bm.verts.new((a, e, 0)) for a, e in outline])
    for axis in (0, 1):
        values = [p[axis] for p in outline]
        cut = math.floor(min(values) / step) * step + step
        while cut < max(values) - 0.5:
            at = Vector((cut, 0, 0) if axis == 0 else (0, cut, 0))
            no = Vector((1, 0, 0) if axis == 0 else (0, 1, 0))
            bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=at, plane_no=no, dist=1e-4)
            cut += step
    faces = bm.faces[:]
    made = bmesh.ops.extrude_face_region(bm, geom=faces)
    inner = [v for v in made["geom"] if isinstance(v, bmesh.types.BMVert)]
    inner_set = set(inner)
    for v in bm.verts:
        a, e = math.radians(v.co.x), math.radians(v.co.y)
        k = r if v in inner_set else r - thick
        v.co = Vector((math.sin(a) * math.cos(e) * k, -math.cos(a) * math.cos(e) * k, math.sin(e) * k))
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=1e-5)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return _add(bm, mat, place(loc, rot, scale), 35)


def mirror_x(fn) -> None:
    """Calls fn(side) for the right (+1) and left (-1)."""
    for side in (1, -1):
        fn(side)


# ---------------------------------------------------------------- finish: unwrap, bake, export

def _join(objects: list, name: str) -> bpy.types.Object:
    bpy.ops.object.select_all(action="DESELECT")
    for ob in objects:
        ob.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    if len(objects) > 1:
        bpy.ops.object.join()
    ob = objects[0]
    ob.name = ob.data.name = name
    return ob


def triangles(objects) -> int:
    return sum(len(p.vertices) - 2 for ob in objects for p in ob.data.polygons)


@contextmanager
def _quiet():
    """Hides the line that Blender prints for each baked object."""
    sys.stdout.flush()
    keep, null = os.dup(1), os.open(os.devnull, os.O_WRONLY)
    os.dup2(null, 1)
    try:
        yield
    finally:
        os.dup2(keep, 1)
        os.close(null), os.close(keep)


def finish(out: Path, size: int = 1024, samples: int = 6, empties: dict | None = None, quality: int = 82) -> None:
    """Joins the parts, bakes one texture set for all of them and writes the .glb. `empties`: name -> (part, position)."""
    if DRAFT:
        size, samples = 512, 1
    scene = bpy.context.scene
    joined = {name: _join(data["objects"], name) for name, data in _parts.items() if data["objects"]}
    meshes = list(joined.values())
    bpy.ops.object.select_all(action="DESELECT")
    for ob in meshes:
        ob.select_set(True)
    bpy.context.view_layer.objects.active = meshes[0]
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=0.003, area_weight=0.2, scale_to_bounds=False)
    bpy.ops.object.mode_set(mode="OBJECT")

    scene.render.engine = "CYCLES"
    scene.cycles.samples = samples
    scene.cycles.use_denoising = False
    if scene.world is None:
        scene.world = bpy.data.worlds.new("w")
    images = {}
    for channel in ("color", "orm", "emit", "normal"):
        img = bpy.data.images.new(channel, size, size, alpha=False)
        img.colorspace_settings.name = "sRGB" if channel in ("color", "emit") else "Non-Color"
        images[channel] = img
        for ob in meshes:
            for slot in ob.material_slots:
                _shows[slot.material.name](channel, img)
        scene.render.bake.margin = 6
        with _quiet():
            bpy.ops.object.bake(type="NORMAL" if channel == "normal" else "EMIT")
        img.pack()

    final = bpy.data.materials.new("hull")
    final.use_nodes = True
    tree = final.node_tree
    bsdf = next(n for n in tree.nodes if n.type == "BSDF_PRINCIPLED")
    tex = {}
    for channel, img in images.items():
        tex[channel] = tree.nodes.new("ShaderNodeTexImage")
        tex[channel].image = img
    split, bumps = tree.nodes.new("ShaderNodeSeparateColor"), tree.nodes.new("ShaderNodeNormalMap")
    link = tree.links.new
    link(tex["color"].outputs[0], bsdf.inputs["Base Color"])
    link(tex["orm"].outputs[0], split.inputs[0])
    link(split.outputs[1], bsdf.inputs["Roughness"])
    link(split.outputs[2], bsdf.inputs["Metallic"])
    link(tex["normal"].outputs[0], bumps.inputs["Color"])
    link(bumps.outputs[0], bsdf.inputs["Normal"])
    link(tex["emit"].outputs[0], bsdf.inputs["Emission Color"])
    bsdf.inputs["Emission Strength"].default_value = 1.0
    for ob in meshes:
        ob.data.materials.clear()
        ob.data.materials.append(final)
        for p in ob.data.polygons:
            p.material_index = 0

    set_pivots(joined)
    for name, (owner, at) in (empties or {}).items():
        e = bpy.data.objects.new(name, None)
        scene.collection.objects.link(e)
        e.parent = joined[owner]
        e.location = Vector(at) - _parts[owner]["pivot"]
    export(out, quality)
    print(f"{out.name}: {triangles(meshes)} triangles, {out.stat().st_size // 1024} KB, parts {list(joined)}")


def tile_material(name: str, maps: dict, tint=(1, 1, 1), normal: float = 1.0, shade: bool = True) -> bpy.types.Material:
    """Final material from tileable maps (see surface_tiles.py), darkened by the occlusion kept in the vertices."""
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    tree = mat.node_tree
    bsdf = next(n for n in tree.nodes if n.type == "BSDF_PRINCIPLED")
    new, link = tree.nodes.new, tree.links.new
    tex = {}
    for channel, data in maps.items():
        if channel == "alpha":
            continue
        if channel == "color" and "alpha" in maps:
            data = np.concatenate([data, maps["alpha"][..., None]], -1)
        h, w, c = data.shape
        img = bpy.data.images.new(f"{name}-{channel}", w, h, alpha=c == 4)
        img.colorspace_settings.name = "sRGB" if channel in ("color", "emit") else "Non-Color"
        px = np.ones((h, w, 4), np.float32)
        px[..., :c] = data[::-1]
        img.pixels.foreach_set(px.ravel())
        img.pack()
        tex[channel] = new("ShaderNodeTexImage")
        tex[channel].image = img
    shadow = new("ShaderNodeMix")
    shadow.data_type, shadow.blend_type = "RGBA", "MULTIPLY"
    shadow.inputs[0].default_value = 1.0
    link(tex["color"].outputs[0], shadow.inputs[6])
    if shade:
        vertex = new("ShaderNodeVertexColor")
        vertex.layer_name = "Col"
        link(vertex.outputs[0], shadow.inputs[7])
    else:
        shadow.inputs[7].default_value = (*tint, 1)
    link(shadow.outputs[2], bsdf.inputs["Base Color"])
    if "alpha" in maps:
        link(tex["color"].outputs[1], bsdf.inputs["Alpha"])
        mat.surface_render_method = "BLENDED"
    if "orm" in tex:
        split = new("ShaderNodeSeparateColor")
        link(tex["orm"].outputs[0], split.inputs[0])
        link(split.outputs[1], bsdf.inputs["Roughness"])
        link(split.outputs[2], bsdf.inputs["Metallic"])
    if "normal" in tex:
        bumps = new("ShaderNodeNormalMap")
        bumps.inputs[0].default_value = normal
        link(tex["normal"].outputs[0], bumps.inputs["Color"])
        link(bumps.outputs[0], bsdf.inputs["Normal"])
    if "emit" in tex:
        link(tex["emit"].outputs[0], bsdf.inputs["Emission Color"])
        bsdf.inputs["Emission Strength"].default_value = 1.0
    return mat


def flat_material(name: str, color=(1, 1, 1), emission: float = 0.0, alpha: float = 1.0, metal=0.0, rough=0.5) -> bpy.types.Material:
    """Plain color without textures: neon tubes, holographic glass."""
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = next(n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    bsdf.inputs["Base Color"].default_value = (*color, 1)
    bsdf.inputs["Metallic"].default_value, bsdf.inputs["Roughness"].default_value = metal, rough
    if emission:
        bsdf.inputs["Emission Color"].default_value = (*color, 1)
        bsdf.inputs["Emission Strength"].default_value = emission
    if alpha < 1:
        bsdf.inputs["Alpha"].default_value = alpha
        mat.surface_render_method = "BLENDED"
        mat.use_backface_culling = False
    return mat


def box_uv(ob: bpy.types.Object, tile_m: float) -> None:
    """Texture laid straight on each face, one repeat every `tile_m` meters."""
    mesh = ob.data
    layer = mesh.uv_layers.active or mesh.uv_layers.new(name="UVMap")
    for poly in mesh.polygons:
        n = poly.normal
        axis = max(range(3), key=lambda i: abs(n[i]) + (0.05 if i == 2 else 0))
        u, v = ((1, 2), (0, 2), (0, 1))[axis]
        for li in poly.loop_indices:
            co = mesh.vertices[mesh.loops[li].vertex_index].co
            layer.data[li].uv = (co[u] / tile_m, co[v] / tile_m)


def bake_shade(objects: list, distance: float = 0.8, samples: int = 24, floor: float = 0.18) -> None:
    """Keeps the ambient occlusion of the whole scene in the vertices of the objects (attribute `Col`)."""
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.samples = 2 if DRAFT else samples
    if scene.world is None:
        scene.world = bpy.data.worlds.new("w")
    scene.world.light_settings.distance = distance
    for ob in objects:
        if "Col" not in ob.data.color_attributes:
            ob.data.color_attributes.new("Col", "BYTE_COLOR", "CORNER")
        ob.data.color_attributes.active_color = ob.data.color_attributes["Col"]
        if not ob.data.materials:
            ob.data.materials.append(bpy.data.materials.new("bake"))
    bpy.ops.object.select_all(action="DESELECT")
    for ob in objects:
        ob.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    with _quiet():
        bpy.ops.object.bake(type="AO", target="VERTEX_COLORS")
    for ob in objects:
        data = ob.data.color_attributes["Col"].data
        px = np.empty(len(data) * 4, np.float32)
        data.foreach_get("color", px)
        px = px.reshape(-1, 4)
        px[:, :3] = floor + (1 - floor) * px[:, :3]
        tone = ob.data.attributes.get("tone")
        if tone:
            values = np.empty(len(data), np.float32)
            tone.data.foreach_get("value", values)
            px[:, :3] *= values[:, None]
            ob.data.attributes.remove(tone)
        data.foreach_set("color", px.ravel())


TONES = {"steel": 1.0, "plate": 0.62, "hull": 0.40, "dark": 0.16}


def finish_tiled(out: Path, tiles: dict, tile_m: dict, extra: dict | None = None, quality: int = 80, distance: float = 0.8) -> None:
    """For large scenery: groups what was made by surface, one mesh each. `tiles` maps a surface to its material;
    surfaces in `extra` (neon, glass) get theirs without occlusion. Other `glow-` surfaces become one mesh, `neon`,
    with its colors in the vertices. Everything must be inside `part(...)`."""
    extra = dict(extra or {})
    groups: dict[str, list] = {}
    for data in _parts.values():
        for ob in data["objects"]:
            groups.setdefault(ob.material_slots[0].material.name, []).append(ob)
    merged: dict[str, list] = {}
    for key, obs in groups.items():
        if key.startswith("glow-") and key not in extra:
            _paint(obs, GLOWS[key[5:]])
            extra[key] = next((m for k, m in extra.items() if m.name == "neon"), None) or _vertex_neon()
        target = extra.get(key) or tiles[key]
        merged.setdefault(target.name, []).append((key, obs, target))
    shaded, everything = [], []
    for name, entries in merged.items():
        for key, obs, _ in entries:
            for ob in obs:
                if not ob.get("keep_uv"):
                    box_uv(ob, tile_m.get(key, 2.0))
                tone = ob.data.attributes.new("tone", "FLOAT", "CORNER")
                tone.data.foreach_set("value", np.full(len(tone.data), TONES.get(key, 1.0), np.float32))
        ob = _join([o for _, obs, _ in entries for o in obs], name)
        everything.append(ob)
        if entries[0][2] in tiles.values():
            shaded.append(ob)
        else:
            ob.data.attributes.remove(ob.data.attributes["tone"])
    if shaded:
        bake_shade(shaded, distance)
    for ob in everything:
        target = merged[ob.name][0][2]
        ob.data.materials.clear()
        ob.data.materials.append(target)
        for p in ob.data.polygons:
            p.material_index = 0
        near_first(ob)
    export(out, quality)
    print(f"{out.name}: {triangles(everything)} triangles, {out.stat().st_size // 1024} KB, meshes {[o.name for o in everything]}")


def near_first(ob: bpy.types.Object, eye=(0, 0, 1.5)) -> None:
    """Orders the faces from the player outwards. The GPU then skips what is hidden behind instead of painting it twice."""
    bpy.context.scene.cursor.location = eye
    bpy.ops.object.select_all(action="DESELECT")
    ob.select_set(True)
    bpy.context.view_layer.objects.active = ob
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.mesh.sort_elements(type="CURSOR_DISTANCE", elements={"FACE"})
    bpy.ops.object.mode_set(mode="OBJECT")


def _paint(objects: list, color: tuple) -> None:
    for ob in objects:
        if ob.get("painted"):
            continue
        layer = ob.data.color_attributes.new("Col", "BYTE_COLOR", "CORNER")
        layer.data.foreach_set("color", np.tile(np.array((*color, 1), np.float32), len(layer.data)))
        ob.data.color_attributes.active_color = layer


def _vertex_neon() -> bpy.types.Material:
    mat = flat_material("neon")
    tree = mat.node_tree
    vertex = tree.nodes.new("ShaderNodeVertexColor")
    vertex.layer_name = "Col"
    tree.links.new(vertex.outputs[0], next(n for n in tree.nodes if n.type == "BSDF_PRINCIPLED").inputs["Base Color"])
    return mat


def set_pivots(joined: dict) -> None:
    """Moves each part to its pivot and hangs it from its parent."""
    for name, ob in joined.items():
        pivot = _parts[name]["pivot"]
        ob.data.transform(Matrix.Translation(-pivot))
        parent = _parts[name]["parent"]
        base = _parts[parent]["pivot"] if parent else Vector()
        ob.location = pivot - base
        if parent:
            ob.parent = joined[parent]


def export(out: Path, quality: int = 82) -> None:
    out.parent.mkdir(parents=True, exist_ok=True)
    for mat in bpy.data.materials:  # the back of a solid part is never seen, and drawing it is not free
        mat.use_backface_culling = mat.surface_render_method != "BLENDED"
    bpy.ops.export_scene.gltf(filepath=str(out), export_format="GLB", export_yup=True, export_image_format="WEBP",
                              export_image_quality=quality, export_animations=False, export_tangents=False)
