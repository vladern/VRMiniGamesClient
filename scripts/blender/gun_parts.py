"""Shapes that the guns and the hands of Volt Akimbo share: lofts, the grip, the trigger and a skinned export.

A gun is drawn as seen from its right side: `f` goes forward along the barrel and `u` up. In Blender that is -Y and +Z.
Every `part(...)` of a model becomes a bone, so the game moves the pieces but draws a single mesh.
"""
from __future__ import annotations

import math
from pathlib import Path

import bpy
import bmesh
from mathutils import Matrix, Vector

import hard_surface_kit as k

BORE = 0.047  # height of the barrel
GRIP_LEAN = 0.26  # the grip leans back as it goes down
# Turns the build axes to the tilted frame of the controllers: -Y becomes BARREL_AXIS of ablast-guns.constants.ts.
TO_CONTROLLER = Matrix(((-1, 0, 0), (0, -0.4472, 0.8944), (0, 0.8944, 0.4472))).to_4x4()

k.SURFACES |= {
    "gun-body": ((0.075, 0.084, 0.118), 0.85, 0.42, None, 0, 0.22),
    "gun-plate": ((0.300, 0.322, 0.395), 0.88, 0.36, None, 0, 0.16),
    "hand-plate": ((0.330, 0.350, 0.420), 0.88, 0.34, None, 0, 0.0),
    "gun-steel": ((0.40, 0.42, 0.48), 0.95, 0.28, None, 0, 0.0),
    "gun-black": ((0.014, 0.016, 0.022), 0.5, 0.50, None, 0, 0.0),
    "gun-grip": ((0.016, 0.017, 0.021), 0.0, 0.78, None, 0, 0.0),
}


def at_grip(x: float, y: float, z: float) -> Vector:
    """From the frame of the grip, straight up, to the build frame."""
    return Matrix.Rotation(GRIP_LEAN, 4, "X") @ Vector((x, y, z)) + Vector((0, 0.030, -0.012))


def _bridge(rings: list, mat: str, smooth: float, round_loop: bool = False):
    bm = bmesh.new()
    loops = [[bm.verts.new(p) for p in ring] for ring in rings]
    n = len(loops[0])
    pairs = list(zip(loops, loops[1:]))
    if round_loop:
        pairs.append((loops[-1], loops[0]))
    for a, b in pairs:
        for i in range(n):
            j = (i + 1) % n
            bm.faces.new((a[i], a[j], b[j], b[i]))
    if not round_loop:
        bm.faces.new(loops[0])
        bm.faces.new(loops[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return k._add(bm, mat, None, smooth)


def loft(stations, mat="gun-body", x=0.0, smooth=30):
    """Faceted body along the barrel. Station: (f, half width, bottom, top, top chamfer, bottom chamfer)."""
    rings = []
    for f, w, low, high, ct, cb in stations:
        outline = [(w, low + cb), (w, high - ct), (w - ct, high), (-w + ct, high), (-w, high - ct), (-w, low + cb), (-w + cb, low), (w - cb, low)]
        rings.append([(x + px, -f, u) for px, u in outline])
    return _bridge(rings, mat, smooth)


def rounded(stations, mat, power=0.6, seg=16, smooth=50):
    """Soft body through superellipses. Station: (center, half vector A, half vector B)."""
    def bend(v):
        return math.copysign(abs(v) ** power, v)

    rings = []
    for center, a, b in stations:
        c, a, b = Vector(center), Vector(a), Vector(b)
        rings.append([c + a * bend(math.cos(t)) + b * bend(math.sin(t)) for t in (2 * math.pi * i / seg for i in range(seg))])
    return _bridge(rings, mat, smooth)


def slab(outline, thick, x=0.0, mat="gun-plate", bevel=0.0015):
    """Plate cut from an (f, u) outline, `thick` wide and centered on `x`."""
    return k.prism(outline, thick, (x, 0, 0), (0, 0, -90), mat, bevel)


def bar(points, r, mat, seg=6, flat=1.0):
    """Tube through (x, f, u) points."""
    return k.tube([(x, -f, u) for x, f, u in points], r, mat, seg, True, flat)


def round_part(profile, mat, seg=20, u=BORE, x=0.0):
    """Turned piece around the barrel. Profile: (radius, f)."""
    return k.lathe(profile, (x, 0, u), (90, 0, 0), mat, seg)


def screw(x, f, u, r=0.0032):
    k.cyl(r, 0.0022, (x, -f, u), (0, 90, 0), "gun-steel", 10, chamfer=0.0006)
    k.cyl(r * 0.45, 0.0026, (x, -f, u), (0, 90, 0), "gun-black", 6)


def grip(glow: str) -> None:
    """The same in every gun, so that one hand fits them all."""
    rows = [(0.024, 0.0130, 0.0235), (0.004, 0.0145, 0.0230), (-0.022, 0.0150, 0.0220), (-0.052, 0.0142, 0.0220), (-0.078, 0.0146, 0.0235)]
    rounded([(at_grip(0, 0, z), (hx, 0, 0), at_grip(0, hy, 0) - at_grip(0, 0, 0)) for z, hx, hy in rows], "gun-grip", 0.62, 20)
    # Metal spine at the back and strap at the front
    for y, half in ((0.0225, 0.0065), (-0.0225, 0.0055)):
        rounded([(at_grip(0, y, z), (half, 0, 0), at_grip(0, 0.0028, 0) - at_grip(0, 0, 0)) for z in (0.018, -0.030, -0.080)], "gun-plate", 0.4, 12)
    # Side inserts with a small lamp
    def cheek(s: int) -> None:
        for i in range(5):
            z = -0.062 + i * 0.011
            k.box((0.0022, 0.024, 0.0035), at_grip(s * 0.0147, 0.001, z), (math.degrees(GRIP_LEAN), 0, 0), "gun-black", 0.0008)

    k.mirror_x(cheek)
    # Battery at the bottom
    for z, hx, hy, mat in ((-0.0805, 0.0150, 0.0245, "gun-black"), (-0.0850, 0.0152, 0.0250, f"glow-{glow}"), (-0.0930, 0.0170, 0.0275, "gun-plate")):
        thick = 0.0055 if mat == "gun-plate" else 0.0022
        y_half = at_grip(0, hy, 0) - at_grip(0, 0, 0)
        rounded([(at_grip(0, 0, z - thick), (hx * 0.94, 0, 0), y_half * 0.94), (at_grip(0, 0, z), (hx, 0, 0), y_half), (at_grip(0, 0, z + thick), (hx * 0.96, 0, 0), y_half * 0.96)], mat, 0.45, 20)


def frame(front: float = 0.100) -> None:
    """Below the slide: what holds the trigger, with its guard and the tail over the hand."""
    loft([(-0.060, 0.0125, 0.012, 0.022, 0.002, 0.004), (-0.035, 0.0150, 0.004, 0.022, 0.002, 0.004), (0.030, 0.0150, -0.002, 0.022, 0.002, 0.004),
          (front - 0.012, 0.0150, 0.000, 0.022, 0.002, 0.004), (front, 0.0130, 0.006, 0.022, 0.002, 0.004)])
    loft([(-0.082, 0.0085, 0.016, 0.021, 0.002, 0.002), (-0.066, 0.0120, 0.008, 0.021, 0.002, 0.003), (-0.040, 0.0130, 0.002, 0.020, 0.002, 0.003)], "gun-plate")
    bar([(0, 0.004, -0.010), (0, 0.010, -0.032), (0, 0.020, -0.0385), (0, 0.044, -0.0385), (0, 0.0555, -0.030), (0, 0.0610, 0.000)], 0.0036, "gun-plate", 8)
    k.mirror_x(lambda s: screw(s * 0.0152, -0.020, 0.012))
    k.mirror_x(lambda s: screw(s * 0.0152, 0.052, 0.008))


def trigger() -> None:
    with k.part("trigger", (0, -0.026, -0.002), "frame"):
        bar([(0, 0.026, 0.000), (0, 0.0225, -0.012), (0, 0.0235, -0.022), (0, 0.0285, -0.030)], 0.0030, "gun-steel", 8)


def window(x, f, u, glow, bars=3, step=0.0085, long=0.013) -> None:
    """Charge meter: bars of light in a dark recess, leaning like the back of the slide."""
    s = 1 if x > 0 else -1
    half = bars * step / 2
    slab([(f - long, u - half), (f + long - 0.004, u - half), (f + long, u + half), (f - long + 0.004, u + half)], 0.003, x, "gun-black", 0.0008)
    for i in range(bars):
        c = u + (i - (bars - 1) / 2) * step
        lean = (i - (bars - 1) / 2) * 0.0013
        slab([(f - long + 0.0045 + lean, c - 0.0024), (f + long - 0.0055 + lean, c - 0.0024), (f + long - 0.0045 + lean, c + 0.0024), (f - long + 0.0055 + lean, c + 0.0024)], 0.003, x + s * 0.0008, f"glow-{glow}", 0.0006)


def slots(x, f, u, n=4, gap=0.0075, tall=0.022, lean=0.007) -> None:
    """Dark cuts that lean, as on the slide of a pistol."""
    for i in range(n):
        g = f + i * gap
        slab([(g, u - tall / 2), (g + 0.0032, u - tall / 2), (g + 0.0032 + lean, u + tall / 2), (g + lean, u + tall / 2)], 0.0022, x, "gun-black", 0.0004)


# ---------------------------------------------------------------- one mesh with bones

def finish_rigged(out: Path, size: int = 1024, root: str = "frame", quality: int = 84) -> None:
    """Joins every part in one mesh, bakes its textures and gives each part a bone at its pivot.

    The bones keep the axes of the build frame, so the game turns them around plain axes.
    """
    order = list(k._parts)
    for name in order:
        for ob in k._parts[name]["objects"]:
            group = ob.vertex_groups.new(name=name)
            group.add(range(len(ob.data.vertices)), 1.0, "REPLACE")
    merged = {"objects": [ob for name in order for ob in k._parts[name]["objects"]], "pivot": Vector(), "parent": None}
    bones = {name: (k._parts[name]["pivot"], k._parts[name]["parent"]) for name in order}
    k._parts.clear()
    k._parts["body"] = merged

    def rig(path: Path, image_quality: int) -> None:
        mesh = bpy.data.objects["body"]
        data = bpy.data.armatures.new("rig")
        armature = bpy.data.objects.new("rig", data)
        bpy.context.scene.collection.objects.link(armature)
        bpy.ops.object.select_all(action="DESELECT")
        bpy.context.view_layer.objects.active = armature
        bpy.ops.object.mode_set(mode="EDIT")
        for name, (pivot, _) in bones.items():
            bone = data.edit_bones.new(name)
            bone.head, bone.tail = pivot, pivot + Vector((0, 0.01, 0))
        for name, (_, parent) in bones.items():
            if name != root:
                data.edit_bones[name].parent = data.edit_bones[parent or root]
        bpy.ops.object.mode_set(mode="OBJECT")
        mesh.parent = armature
        mesh.modifiers.new("rig", "ARMATURE").object = armature
        armature.matrix_world = TO_CONTROLLER
        plain_export(path, image_quality)

    plain_export, k.export = k.export, rig
    try:
        k.finish(out, size)
    finally:
        k.export = plain_export
