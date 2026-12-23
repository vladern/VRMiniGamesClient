"""Volt Bow stage: a concrete yard at dusk with three ways to the gate, and its moving parts.

    python scripts/blender/build_bow_yard.py [SAMPLES]

The light is worked out here with Cycles and kept in the textures, so on the headset every pixel costs one texture read.
Blender axes: x = game x, y = -game z, z = game y. The blocks match src/components/pages/play/volt-bow/domain/yard-solids.constants.ts.
yard.glb: near, wide and city. yard-parts.glb: deck_a, deck_b, block, rope, door_l, door_r, target_bridge, target_block.
Every mesh has the lit color on its first UV set and straight UVs in meters on the second one, for the fine grain.
"""
import math
import random
import sys
from pathlib import Path

import bpy
import bmesh
import numpy as np
from shapely import LineString, constrained_delaunay_triangles, unary_union
from mathutils import Euler, Matrix, Vector

OUT = Path(__file__).resolve().parents[2] / "public" / "models" / "volt-bow"
SAMPLES = int(sys.argv[1]) if len(sys.argv) > 1 else 96
YARD, CANAL, DECK, UNDER = -4.0, -6.2, -2.58, -10.0
SUN_WAY = Vector((0.62, -0.50, -0.40))
EYES = [Vector((x, y, z)) for x in (-1.6, 1.6) for y in (-2.0, 0.7) for z in (0.8, 2.1)]
groups: dict[str, list] = {}
materials: dict[str, bpy.types.Material] = {}


# ---------------------------------------------------------------- materials

def stone(name: str, color, seam: float, rough: float = 0.8, metal: float = 0.0, haze: bool = False) -> None:
    """Cast concrete or plain metal: large stains, fine grain, joints every `seam` meters and darker corners."""
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    tree = mat.node_tree
    bsdf = tree.nodes["Principled BSDF"]
    new, link = tree.nodes.new, tree.links.new
    position = new("ShaderNodeNewGeometry").outputs["Position"]

    def noise(size, detail, stretch=(1, 1, 1)):
        grow = new("ShaderNodeVectorMath")
        grow.operation = "MULTIPLY"
        grow.inputs[1].default_value = stretch
        link(position, grow.inputs[0])
        node = new("ShaderNodeTexNoise")
        node.inputs["Scale"].default_value, node.inputs["Detail"].default_value = size, detail
        link(grow.outputs[0], node.inputs["Vector"])
        return node.outputs[0]

    def span(value, a, b, c, d):
        node = new("ShaderNodeMapRange")
        link(value, node.inputs[0])
        for i, v in enumerate((a, b, c, d)):
            node.inputs[i + 1].default_value = v
        return node.outputs[0]

    def times(a, b):
        node = new("ShaderNodeMath")
        node.operation = "MULTIPLY"
        link(a, node.inputs[0]), link(b, node.inputs[1])
        return node.outputs[0]

    tone = times(span(noise(0.35, 3), 0.3, 0.7, 0.88, 1.09), span(noise(9, 6), 0.3, 0.7, 0.95, 1.04))
    tone = times(tone, span(noise(1.6, 6, (1, 1, 0.14)), 0.5, 0.75, 1.0, 0.9))  # rain marks, long on the walls
    if seam:
        axes = new("ShaderNodeSeparateXYZ")
        link(position, axes.inputs[0])
        for i in range(3):
            fold = new("ShaderNodeMath")
            fold.operation = "PINGPONG"
            link(axes.outputs[i], fold.inputs[0])
            fold.inputs[1].default_value = seam / 2
            tone = times(tone, span(fold.outputs[0], 0.004, 0.022, 0.5, 1.0))
    tinted = new("ShaderNodeVectorMath")
    tinted.operation = "SCALE"
    tinted.inputs[0].default_value = color
    link(tone, tinted.inputs[3])
    link(tinted.outputs[0], bsdf.inputs["Base Color"])
    bsdf.inputs["Roughness"].default_value, bsdf.inputs["Metallic"].default_value = rough, metal
    bevel = new("ShaderNodeBevel")
    bevel.samples, bevel.inputs[0].default_value = 4, 0.03
    link(bevel.outputs[0], bsdf.inputs["Normal"])
    if haze:  # the far city melts into the glow of the horizon
        far = new("ShaderNodeVectorMath")
        far.operation = "LENGTH"
        link(position, far.inputs[0])
        air, mix = new("ShaderNodeEmission"), new("ShaderNodeMixShader")
        air.inputs[0].default_value = (0.33, 0.185, 0.235, 1)
        link(span(far.outputs["Value"], 55, 180, 0.0, 0.82), mix.inputs[0])
        link(bsdf.outputs[0], mix.inputs[1]), link(air.outputs[0], mix.inputs[2])
        link(mix.outputs[0], tree.nodes["Material Output"].inputs[0])
    materials[name] = mat


def light(name: str, color, power: float) -> None:
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (0, 0, 0, 1)
    bsdf.inputs["Emission Color"].default_value = (*color, 1)
    bsdf.inputs["Emission Strength"].default_value = power
    materials[name] = mat


# ---------------------------------------------------------------- shapes

def keep(bm: bmesh.types.BMesh, mat: str, group: str) -> bpy.types.Object:
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    for face in bm.faces:
        face.smooth = True
    for edge in bm.edges:
        edge.smooth = len(edge.link_faces) == 2 and edge.calc_face_angle(0) < math.radians(38)
    mesh = bpy.data.meshes.new(mat)
    bm.to_mesh(mesh)
    bm.free()
    mesh.materials.append(materials[mat])
    ob = bpy.data.objects.new(group, mesh)
    bpy.context.scene.collection.objects.link(ob)
    groups.setdefault(group, []).append(ob)
    return ob


def block(x, y, z, mat="wall", group="near", bevel=0.03, cell=0.0):
    """Box between two values on each axis. `cell` cuts its top in squares, so near and far parts get their own share of texture."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts:
        v.co = Vector([a + (b - a) * (c + 0.5) for (a, b), c in zip((x, y, z), v.co)])
    if bevel:
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bevel, segments=1, affect="EDGES")
    return keep(bm, mat, group)


def slope(p, q, width, mat="way", group="near", thick=0.32):
    p, q = Vector(p), Vector(q)
    way = q - p
    side = Vector((way.y, -way.x, 0)).normalized() * width / 2
    bm = bmesh.new()
    vs = [bm.verts.new(v + Vector((0, 0, z))) for z in (0, -thick) for v in (p - side, p + side, q + side, q - side)]
    for f in ((0, 1, 2, 3), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)):
        bm.faces.new([vs[i] for i in f])
    return keep(bm, mat, group)


def turned(profile, at, mat, group, turn=(0, 0, 0), seg=32):
    """Turns (radius, height) points around Z and then the whole piece, in degrees."""
    bm = bmesh.new()
    rows = [[bm.verts.new((r * math.cos(2 * math.pi * j / seg), r * math.sin(2 * math.pi * j / seg), z)) for j in range(seg)] if r > 1e-6 else [bm.verts.new((0, 0, z))] for r, z in profile]
    for a, b in zip(rows, rows[1:]):
        for j in range(seg):
            face = list(dict.fromkeys([a[j % len(a)], a[(j + 1) % len(a)], b[(j + 1) % len(b)], b[j % len(b)]]))
            if len(face) > 2:
                bm.faces.new(face)
    bm.transform(Matrix.LocRotScale(Vector(at), Euler([math.radians(a) for a in turn]), None))
    return keep(bm, mat, group)


def disc(r, h, at, mat, group, turn=(0, 0, 0), edge=0.012, seg=32):
    return turned([(0, -h / 2), (r - edge, -h / 2), (r, -h / 2 + edge), (r, h / 2 - edge), (r - edge, h / 2), (0, h / 2)], at, mat, group, turn, seg)


def lamp(at, power, color=(1, 0.62, 0.3), r=0.15) -> None:
    data = bpy.data.lights.new("lamp", "POINT")
    data.energy, data.color, data.shadow_soft_size = power, color, r
    ob = bpy.data.objects.new("lamp", data)
    ob.location = at
    bpy.context.scene.collection.objects.link(ob)


# ---------------------------------------------------------------- the yard

def yard() -> None:
    y0 = YARD
    for x, y in (((-14, -8.6), (1.05, 19)), ((-8.6, -5.9), (1.05, 14.8)), ((-5.9, 8.2), (1.05, 19)), ((8.2, 10.4), (8.4, 12.6))):
        block(x, y, (UNDER, y0), "floor", bevel=0)
    block((-13.6, -10.5), (3, 6.5), (y0, y0 + 0.8))
    # Corner of the player and the wall to the gate
    block((-2.1, 2.1), (-2.6, 1.05), (UNDER, 0), "floor")
    block((-2.1, 2.1), (0.78, 1.05), (0, 0.6))
    for x in ((-2.1, -1.8), (1.8, 2.1)):
        block(x, (-2.6, 0.78), (0, 0.6))
    block((2.1, 8.4), (-0.9, 0.75), (UNDER, -0.75))
    for y in ((-1.5, 8.4), (12.6, 14.8)):
        block((8.2, 10.4), y, (UNDER, -0.75))
        block((8.2, 8.45), y, (-0.75, 0.05))
    block((8.2, 10.4), (8.4, 12.6), (-0.95, 0.35))
    block((9.0, 9.4), (8.4, 12.6), (y0, -0.95), "metal")
    block((7.7, 11.2), (14.6, 18.6), (UNDER, 2.4))
    block((7.45, 11.45), (14.35, 18.85), (2.4, 2.9))
    # Canal and terraces
    block((-14, 22), (19, 25), (UNDER - 2, CANAL), "floor", "wide", 0)
    block((-6, 22), (25, 32), (UNDER, -2.6), group="wide")
    block((-24, -6), (25, 40), (UNDER, -0.4), group="wide")
    block((-24, -14), (1, 25), (UNDER, -2.1), group="wide")
    block((-6, -3), (32, 40), (UNDER, -0.4), group="wide")
    block((-3, 3), (31.5, 44), (UNDER, -1), group="wide")
    block((3, 20), (32, 44), (UNDER, 0.4), group="wide")
    # Slopes and the worn bands that show the three ways
    slope((-10.6, 25.6, -0.38), (-11.4, 14.4, y0), 2.6, group="wide")
    slope((0.2, 31.6, -0.98), (0.2, 25, DECK), 2.6, group="wide")
    slope((0.2, 17.7, DECK), (1.6, 12.6, y0), 2.5)
    slope((-7.25, 21.4, CANAL), (-7.25, 14.8, y0), 2.7, group="wide", thick=0.6)
    block((-1.4, 1.8), (17.6, 19), (y0, -2.6), group="wide")
    bands([[(-11.4, 14.5), (-10.4, 10.5), (-8.4, 7.9), (-5, 6.9), (0.2, 6.5), (4.5, 7.8), (8.15, 10.5)], [(1.5, 12.9), (4, 11.2), (8.15, 10.5)], [(-7.2, 14.9), (-7.1, 10.5), (-6.2, 8.4), (-3, 6.8)]])
    # Pillars, crane, posts, lamps
    for x in ((2.3, 3.0), (-2.6, -1.9)):
        block(x, (18.2, 18.9), (y0, 0.6), group="wide")
    for x in (-1.16, 1.56):
        for y in (19.05, 22, 24.95):
            block((x - 0.03, x + 0.03), (y - 0.03, y + 0.03), (DECK - 0.1, DECK + 1.0), "metal", "wide", 0)
        block((x - 0.03, x + 0.03), (19.0, 25.0), (DECK + 0.98, DECK + 1.04), "metal", "wide", 0)
        block((x - 0.05, x + 0.05), (19.0, 25.0), (DECK - 0.3, DECK - 0.05), "metal", "wide", 0)
    block((-13.2, -12), (9.6, 10.8), (y0, 2.6), group="wide")
    block((-12.8, -7.2), (10.05, 10.35), (2.03, 2.37), "metal", "wide", 0.02)
    block((-3.27, -3.13), (7.78, 7.92), (y0, 2.75), "metal", bevel=0.015)
    block((-3.27, -3.13), (7.4, 7.92), (2.61, 2.75), "metal", bevel=0.015)
    for x, y, z in ((-10.2, 7.6, y0), (-2.2, 9.6, y0), (5.6, 13.6, y0), (-1.6, 31, -1), (-13.2, 21, -2.1)):
        group = "wide" if y > 15 else "near"
        disc(0.045, 1.1, (x, y, z + 0.55), "metal", group, seg=10)
        disc(0.13, 0.09, (x, y, z + 1.14), "lamp", group, seg=20)
        lamp((x, y, z + 1.45), 60)
    # Bowl of the plasma
    disc(0.05, 0.16, (0.62, 0.92, 0.66), "metal", "near", seg=16)
    turned([(0, 0.0), (0.07, 0.0), (0.15, 0.05), (0.18, 0.12), (0.165, 0.12), (0.13, 0.06), (0, 0.04)], (0.62, 0.92, 0.72), "metal", "near", seg=28)


def bands(ways, width=2.3) -> None:
    """The lighter strips on the floor, a hair over it, joined in one sheet: two sheets at the same height would shade each other."""
    sheet = unary_union([LineString(way).buffer(width / 2, quad_segs=6, cap_style="flat") for way in ways]).simplify(0.01)
    bm = bmesh.new()
    for tri in constrained_delaunay_triangles(sheet).geoms:
        corners = [bm.verts.new((x, y, YARD + 0.012)) for x, y in tri.exterior.coords[:3]]
        face = bm.faces.new(corners)
        face.normal_update()
        if face.normal.z < 0:
            face.normal_flip()
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=1e-4)
    mesh = bpy.data.meshes.new("way")
    bm.to_mesh(mesh)
    bm.free()
    mesh.materials.append(materials["way"])
    ob = bpy.data.objects.new("near", mesh)
    bpy.context.scene.collection.objects.link(ob)
    groups.setdefault("near", []).append(ob)


def parts() -> None:
    mid = (19 + 25) / 2
    for name, a, b in (("deck_b", 19.03, mid - 0.02), ("deck_a", mid + 0.02, 24.97)):
        n = 4
        for i in range(n):
            y = [a + (b - a) * (i + t) / n for t in (0.03, 0.97)]
            block((-1.08, 1.48), y, (DECK - 0.12, DECK), "metal", name, 0.012)
    block((-9.25, -7.55), (9.35, 11.05), (-0.9, 0.6), "weight", "block", 0.05)
    block((-8.415, -8.385), (10.185, 10.215), (0.6, 2.1), "metal", "rope", 0)
    for name, y in (("door_l", (10.51, 12.58)), ("door_r", (8.42, 10.49))):
        block((8.6, 8.85), y, (YARD, -0.95), "door", name, 0.03)
        block((8.57, 8.62), (y[0] + 0.25, y[1] - 0.25), (YARD + 1.35, YARD + 1.65), "metal", name, 0.015)
    for name, at in (("target_bridge", Vector((2.65, 18.1, 0.05))), ("target_block", Vector((-11.7, 9.55, 1.4)))):
        way = (Vector((0, 0, 1.5)) - at).normalized()
        turn = [math.degrees(a) for a in way.to_track_quat("Z", "Y").to_euler()]
        disc(0.55, 0.1, at, "plate", name, turn, seg=36)
        for r0, r1 in ((0.36, 0.43), (0, 0.15)):
            z = 0.058
            turned([(r0, 0.045), (r0, z), (r1, z), (r1, 0.045)], at, "ring", name, turn, 36)


def city() -> None:
    rnd = random.Random(5)
    for _ in range(150):
        a, d = rnd.uniform(-2.0, 2.0), rnd.uniform(52, 150)
        x, y, w = d * math.sin(a), d * math.cos(a), rnd.uniform(6, 14)
        h = rnd.uniform(-1, 15) * (d / 80) ** 0.75
        block((x - w / 2, x + w / 2), (y - w / 2, y + w / 2), (-30, h), "far", "city", 0)
        if rnd.random() < 0.5:
            for _ in range(rnd.randint(1, 3)):
                z = rnd.uniform(-4, h - 1)
                side = -1 if x > 0 else 1
                block((x - w * 0.35, x + w * 0.35), (y - w / 2 - 0.08, y - w / 2), (z, z + 0.22), "window", "city", 0)
                block((x + side * w / 2, x + side * (w / 2 + 0.08)), (y - w * 0.35, y + w * 0.1), (z, z + 0.22), "window", "city", 0)


# ---------------------------------------------------------------- light, bake, export

def dusk() -> None:
    scene = bpy.context.scene
    world = scene.world = bpy.data.worlds.new("dusk")
    world.use_nodes = True
    tree = world.node_tree
    way, axes, ramp = (tree.nodes.new(f"ShaderNode{n}") for n in ("TexCoord", "SeparateXYZ", "ValToRGB"))
    tree.links.new(way.outputs["Generated"], axes.inputs[0])
    tree.links.new(axes.outputs[2], ramp.inputs[0])
    stops = ramp.color_ramp.elements
    stops[0].position, stops[0].color = 0, (0.95, 0.36, 0.20, 1)
    stops[1].position, stops[1].color = 0.75, (0.045, 0.065, 0.14, 1)
    for at, color in ((0.06, (0.62, 0.26, 0.30, 1)), (0.18, (0.22, 0.18, 0.36, 1)), (0.38, (0.095, 0.120, 0.235, 1))):
        stops.new(at).color = color
    back = tree.nodes["Background"]
    tree.links.new(ramp.outputs[0], back.inputs[0])
    back.inputs[1].default_value = 1.1
    sun = bpy.data.lights.new("sun", "SUN")
    sun.energy, sun.color, sun.angle = 3.6, (1, 0.62, 0.40), 0.04
    ob = bpy.data.objects.new("sun", sun)
    ob.rotation_euler = SUN_WAY.to_track_quat("-Z", "Y").to_euler()
    scene.collection.objects.link(ob)
    lamp((7.7, 10.5, -1.1), 60, (0.35, 0.85, 1), 0.6)
    for x in (-5, 7):
        lamp((x, 22, CANAL + 1.8), 55, (0.2, 0.8, 1), 0.4)


def join(name: str) -> bpy.types.Object:
    obs = groups[name]
    bpy.ops.object.select_all(action="DESELECT")
    for ob in obs:
        ob.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]
    if len(obs) > 1:
        bpy.ops.object.join()
    obs[0].name = obs[0].data.name = name
    return obs[0]


def drop_unseen(ob: bpy.types.Object, top_only_below=None) -> None:
    """Takes away the faces that show their back to every place where the player's eyes can be."""
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    gone = [f for f in bm.faces if all((eye - f.calc_center_median()).dot(f.normal) < 0 for eye in EYES)]
    bmesh.ops.delete(bm, geom=gone, context="FACES")
    # What is under the floors
    for z, name in ((-6.25, ("near", "wide")), (-16, ("city",))):
        if ob.name in name:
            bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, z), plane_no=(0, 0, -1), clear_outer=True)
    bm.to_mesh(ob.data)
    bm.free()


def unwrap(obs: list, margin: float) -> None:
    for ob in obs:
        ob.data.uv_layers.new(name="lit")
        meters = ob.data.uv_layers.new(name="meters")
        for poly in ob.data.polygons:
            axis = max(range(3), key=lambda i: abs(poly.normal[i]))
            u, v = ((1, 2), (0, 2), (0, 1))[axis]
            for li in poly.loop_indices:
                co = ob.data.vertices[ob.data.loops[li].vertex_index].co
                meters.data[li].uv = (co[u], co[v])
        ob.data.uv_layers.active_index = 0
        ob.data.uv_layers["lit"].active_render = True
    bpy.ops.object.select_all(action="DESELECT")
    for ob in obs:
        ob.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(50), island_margin=margin, area_weight=0, scale_to_bounds=False)
    bpy.ops.object.mode_set(mode="OBJECT")


def bake(obs: list, name: str, size: int) -> bpy.types.Material:
    """Color and light apart: the light is soft and can be cleaned of its noise without touching the grain."""
    scene = bpy.context.scene
    passes = {}
    for kind, samples in (("color", 4), ("light", SAMPLES), ("emit", 2)):
        image = bpy.data.images.new(f"{name}-{kind}", size, size, alpha=False, float_buffer=True)
        image.colorspace_settings.name = "Non-Color"
        for mat in {slot.material for ob in obs for slot in ob.material_slots}:
            nodes = mat.node_tree.nodes
            target = nodes.get("bake") or nodes.new("ShaderNodeTexImage")
            target.name, target.image = "bake", image
            nodes.active = target
        scene.cycles.samples = samples
        scene.render.bake.margin = 8
        filters = {"color": {"COLOR"}, "light": {"DIRECT", "INDIRECT"}}.get(kind)
        bpy.ops.object.select_all(action="DESELECT")
        for ob in obs:
            ob.select_set(True)
        bpy.context.view_layer.objects.active = obs[0]
        if filters:
            bpy.ops.object.bake(type="DIFFUSE", pass_filter=filters)
        else:
            bpy.ops.object.bake(type="EMIT")
        px = np.empty(size * size * 4, np.float32)
        image.pixels.foreach_get(px)
        passes[kind] = px.reshape(size, size, 4)[..., :3]
    lit = passes["color"] * clean(passes["light"]) + np.minimum(passes["emit"], 1.4)
    return shown(name, film(lit * EXPOSURE), size)


EXPOSURE = 1.55


def clean(light: np.ndarray) -> np.ndarray:
    """Softens the noise of the light but keeps the edges of the shadows."""
    import cv2
    log = np.log1p(np.clip(light, 0, 40) * 4).astype(np.float32)
    for _ in range(2):
        log = cv2.bilateralFilter(log, 7, 0.22, 2.6)
    return np.expm1(log) / 4


def film(x: np.ndarray) -> np.ndarray:
    """Soft shoulder for the lights, linear in and out."""
    return np.clip((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0, 1) ** 1.12


def shown(name: str, linear: np.ndarray, size: int) -> bpy.types.Material:
    srgb = np.where(linear <= 0.0031308, linear * 12.92, 1.055 * linear ** (1 / 2.4) - 0.055)
    image = bpy.data.images.new(name, size, size, alpha=False)
    px = np.ones((size, size, 4), np.float32)
    px[..., :3] = srgb
    image.pixels.foreach_set(px.ravel())
    image.pack()
    mat = bpy.data.materials.new(f"lit-{name}")
    mat.use_nodes = True
    tree = mat.node_tree
    tex = tree.nodes.new("ShaderNodeTexImage")
    tex.image = image
    bsdf = tree.nodes["Principled BSDF"]
    tree.links.new(tex.outputs[0], bsdf.inputs["Base Color"])
    mat.use_backface_culling = True
    return mat


def export(name: str, obs: list, quality: int) -> None:
    bpy.ops.object.select_all(action="DESELECT")
    for ob in obs:
        ob.select_set(True)
    path = OUT / f"{name}.glb"
    bpy.ops.export_scene.gltf(filepath=str(path), use_selection=True, export_format="GLB", export_yup=True, export_image_format="WEBP", export_image_quality=quality, export_animations=False, export_normals=False)
    print(f"{path.name}: {sum(len(p.vertices) - 2 for ob in obs for p in ob.data.polygons)} triangles, {path.stat().st_size // 1024} KB")


PIVOTS = {
    "deck_a": (0.2, 25, DECK), "deck_b": (0.2, 19, DECK), "block": (-8.4, 10.2, -0.9), "rope": (-8.4, 10.2, 2.1), "door_l": (8.7, 12.58, YARD), "door_r": (8.7, 8.42, YARD),
    "target_bridge": (2.65, 18.1, 0.05), "target_block": (-11.7, 9.55, 1.4),
}


def main() -> None:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.max_bounces, scene.cycles.diffuse_bounces = 4, 3
    stone("wall", (0.36, 0.365, 0.38), 2.4)
    stone("floor", (0.29, 0.29, 0.30), 2.4)
    stone("way", (0.50, 0.47, 0.42), 0)
    stone("far", (0.10, 0.115, 0.16), 6, haze=True)
    stone("metal", (0.10, 0.105, 0.115), 0, 0.5)
    stone("door", (0.26, 0.27, 0.29), 0, 0.5)
    stone("weight", (0.20, 0.19, 0.18), 0)
    stone("plate", (0.55, 0.54, 0.52), 0)
    light("lamp", (1, 0.72, 0.42), 1.3), light("ring", (1, 0.10, 0.32), 1.2), light("window", (1, 0.62, 0.32), 0.9)
    yard(), parts(), city(), dusk()
    joined = {name: join(name) for name in list(groups)}
    for ob in joined.values():
        if ob.name not in PIVOTS:
            drop_unseen(ob)
    small = [joined[name] for name in PIVOTS]
    finals = []
    for name, obs, size, margin in (("near", [joined["near"]], 2048, 0.002), ("wide", [joined["wide"]], 2048, 0.002), ("city", [joined["city"]], 1024, 0.002), ("parts", small, 1024, 0.004)):
        unwrap(obs, margin)
        finals.append((obs, bake(obs, name, size)))
        print("baked", name, flush=True)
    for obs, mat in finals:
        for ob in obs:
            ob.data.materials.clear()
            ob.data.materials.append(mat)
            for poly in ob.data.polygons:
                poly.material_index = 0
    for name, at in PIVOTS.items():
        joined[name].data.transform(Matrix.Translation(-Vector(at)))
        joined[name].location = at
    export("yard", [joined[n] for n in ("near", "wide", "city")], 84)
    export("yard-parts", small, 84)


main()
