"""Build the Cyber Blocks piece models and the next-piece pedestal. No third-party input. Run with Blender 4.5:

    blender -b -P scripts/generate_tetris_pieces.py [-- OUT_DIR]

Pieces lie on the XZ plane, 2 units wide in X, with their thickness along Y (glTF axes).
"""
import math
import sys
from pathlib import Path

import bmesh
import bpy
import numpy as np
from mathutils import Matrix

ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
OUT = Path(ARGS[0]) if ARGS else Path(__file__).resolve().parent.parent / "public" / "models" / "tetris"
OUT.mkdir(parents=True, exist_ok=True)
# Cells seen from +Y, top row at the far side (-Z). Z and J are flipped by the game (flipY).
LAYOUT = {
    "pieza-I": ["####"],
    "pieza-j": ["..#", "###"],
    "pieza-L": ["..#", "###"],
    "pieza-o": ["##", "##"],
    "pieza-s": [".##", "##."],
    "pieza-t": [".#.", "###"],
    "pieza-x": [".#.", "###", ".#."],
    "pieza-z": [".##", "##."],
}
COLOR = {"pieza-I": "00f5d4", "pieza-j": "3a86ff", "pieza-L": "fb5607", "pieza-o": "ffb703",
         "pieza-s": "06d6a0", "pieza-t": "9b5de5", "pieza-x": "c77dff", "pieza-z": "ff2e97"}


def cells_of(rows, cell):
    """Centers of the filled cells, column by column, in Blender X and Y."""
    height = len(rows) * cell
    return [((c + 0.5) * cell - 1, (r + 0.5) * cell - height / 2)
            for c in range(len(rows[0])) for r in range(len(rows)) if rows[-1 - r][c] == "#"]


def texture(colors):
    """One small palette image: one 8x8 patch per color, so every part shares a single material."""
    img = bpy.data.images.new("palette", 8 * len(colors), 8, alpha=False)
    px = np.ones((8, 8 * len(colors), 4), np.float32)
    for i, c in enumerate(colors):
        px[:, i * 8:(i + 1) * 8, :3] = c
    img.pixels.foreach_set(px.ravel())
    img.pack()
    return img


def rgb(code, k=1.0, add=0.0):
    return tuple(min(1.0, int(code[i:i + 2], 16) / 255 * k + add) for i in (0, 2, 4))


def finish(bm, name, colors, emissive, emit_strength, smooth=False):
    uv = bm.loops.layers.uv.verify()
    for f in bm.faces:
        for loop in f.loops:
            loop[uv].uv = ((f.material_index + 0.5) / len(colors), 0.5)
        f.material_index = 0
        f.smooth = smooth
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    bsdf.inputs["Roughness"].default_value = 0.3
    bsdf.inputs["Metallic"].default_value = 0.1
    for socket, cols in (("Base Color", colors), ("Emission Color", emissive)):
        node = nt.nodes.new("ShaderNodeTexImage")
        node.image = texture(cols)
        nt.links.new(node.outputs["Color"], bsdf.inputs[socket])
    bsdf.inputs["Emission Strength"].default_value = emit_strength
    mesh.materials.append(mat)
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    if smooth:
        bpy.ops.object.shade_smooth_by_angle(angle=0.6)
    out = OUT / f"{name}.glb"
    bpy.ops.export_scene.gltf(filepath=str(out), export_format="GLB", use_selection=True)
    d = obj.dimensions
    print(f"STATS {name} {out.stat().st_size} bytes, {sum(len(p.vertices) - 2 for p in mesh.polygons)} tris, "
          f"size x {d.x:.3f} y {d.z:.3f} z {d.y:.3f}")


def cube_module(cell):
    """The in-game neon shader lights whatever is near the top of the piece (|y| > 76-89 % of its
    half height), so the recess goes below that band and the gem sits inside it.

    Beveled block: framed, recessed panel with a raised gem on every side. Slots: 0 body, 1 rim, 2 panel, 3 gem."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=cell * 0.975)
    bmesh.ops.bevel(bm, geom=bm.edges[:], offset=cell * 0.07, segments=2, profile=0.6, affect="EDGES")
    sides = sorted(bm.faces, key=lambda f: -f.calc_area())[:6]
    for f in sides:
        bmesh.ops.inset_region(bm, faces=[f], thickness=cell * 0.09)
        rim = bmesh.ops.inset_region(bm, faces=[f], thickness=cell * 0.035)["faces"]
        for r in rim:
            r.material_index = 1
        bmesh.ops.inset_region(bm, faces=[f], thickness=cell * 0.03, depth=-cell * 0.14)
        f.material_index = 2
        bmesh.ops.inset_region(bm, faces=[f], thickness=cell * 0.11)
        gem = bmesh.ops.inset_region(bm, faces=[f], thickness=cell * 0.05, depth=cell * 0.055)["faces"]
        for g in gem + [f]:
            g.material_index = 3
    mesh = bpy.data.meshes.new("module")
    bm.to_mesh(mesh)
    bm.free()
    return mesh


def piece(name):
    rows = LAYOUT[name]
    bpy.ops.wm.read_factory_settings(use_empty=True)
    cell = 2.0 / len(rows[0])
    cells = cells_of(rows, cell)
    module = cube_module(cell)
    bm = bmesh.new()
    for x, y in cells:
        start = len(bm.verts)
        bm.from_mesh(module)
        bm.verts.ensure_lookup_table()
        bmesh.ops.translate(bm, verts=bm.verts[start:], vec=(x, y, 0))
    code = COLOR[name]
    colors = [rgb(code, 0.75), rgb(code, 0.7, 0.35), rgb(code, 0.3), rgb(code, 1.0, 0.08)]
    glow = [(0, 0, 0), rgb(code), (0, 0, 0), rgb(code, 0.7)]
    finish(bm, name, colors, glow, 1.0)


def ring(bm, profile, steps, slot_of, keep=lambda s: True):
    """Revolve (radius, height) points around Z."""
    rows = [[bm.verts.new((r * math.cos(2 * math.pi * s / steps), r * math.sin(2 * math.pi * s / steps), z))
             for s in range(steps)] for r, z in profile]
    for i in range(len(rows) - 1):
        for s in range(steps):
            if keep(s):
                n = (s + 1) % steps
                f = bm.faces.new((rows[i][s], rows[i][n], rows[i + 1][n], rows[i + 1][s]))
                f.material_index = slot_of(i)
    return rows


def pedestal(name="next-hologram"):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bm = bmesh.new()
    # slots: 0 hull, 1 trim, 2 cyan light, 3 lens, 4 magenta light
    profile = [(0.0, -0.256), (0.62, -0.256), (0.70, -0.22), (0.88, -0.13), (0.93, -0.06), (0.93, -0.03), (0.93, 0.03),
               (0.93, 0.06), (0.86, 0.13), (0.70, 0.22), (0.66, 0.25), (0.60, 0.25), (0.585, 0.235), (0.55, 0.235),
               (0.535, 0.21), (0.30, 0.222), (0.0, 0.226)]
    slots = [0, 0, 1, 0, 1, 4, 1, 0, 0, 1, 1, 1, 2, 2, 3, 3]
    ring(bm, profile, 48, lambda i: slots[i])
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=1e-5)
    for k in range(8):
        before = set(bm.verts)
        bmesh.ops.create_cube(bm, size=1)
        new = [v for v in bm.verts if v not in before]
        faces = {f for v in new for f in v.link_faces}
        bmesh.ops.scale(bm, verts=new, vec=(0.16, 0.26, 0.28))
        for v in new:
            if v.co.x > 0:
                v.co.y *= 0.8
                v.co.z *= 0.62
        bmesh.ops.bevel(bm, geom=list({e for f in faces for e in f.edges}), offset=0.018, segments=1, affect="EDGES")
        new = [v for v in bm.verts if v not in before]
        for f in {f for v in new for f in v.link_faces}:
            f.material_index = 1
            if f.normal.x > 0.95 or f.calc_center_median().x > 0.079:
                f.material_index = 0
        a = math.radians(45 * k)
        bmesh.ops.transform(bm, verts=new, matrix=Matrix.Rotation(a, 4, "Z") @ Matrix.Translation((0.915, 0, 0)))
    colors = [(0.10, 0.12, 0.20), (0.26, 0.30, 0.44), (0.55, 1.0, 0.95), (0.20, 0.62, 0.78), (1.0, 0.35, 0.72)]
    glow = [(0, 0, 0), (0, 0, 0), (0.0, 0.96, 0.83), (0.05, 0.35, 0.45), (1.0, 0.18, 0.59)]
    finish(bm, name, colors, glow, 1.0, smooth=True)


for piece_name in LAYOUT:
    piece(piece_name)
pedestal()
