"""Materials, broken blocks, ropes and plants of the overgrown ruins of Volt Bow (build_bow_yard.py, build_bow_backdrop.py).

Everything is kept in `groups` by the mesh it will belong to. Blender axes, in meters: x = game x, y = -game z, z = game y.
"""
import math
import random

import bpy
import bmesh
from mathutils import Euler, Matrix, Vector, noise

groups: dict[str, list] = {}
materials: dict[str, bpy.types.Material] = {}
rnd = random.Random(4)


# ---------------------------------------------------------------- materials

class Look:
    """A material written as sums and products of its nodes."""

    def __init__(self, name: str):
        self.mat = materials[name] = bpy.data.materials.new(name)
        self.mat.use_nodes = True
        self.tree = self.mat.node_tree
        self.bsdf = self.tree.nodes["Principled BSDF"]
        self.bsdf.inputs["Roughness"].default_value = 0.85
        place = self.node("NewGeometry")
        self.at, self.normal = place.outputs["Position"], place.outputs["Normal"]
        self.up = self.split(self.normal, 2)
        self.high = self.split(self.at, 2)

    def node(self, kind: str):
        return self.tree.nodes.new(f"ShaderNode{kind}")

    def wire(self, value, socket) -> None:
        if isinstance(value, bpy.types.NodeSocket):
            self.tree.links.new(value, socket)
        else:
            socket.default_value = (*value, 1) if isinstance(value, tuple) and len(value) == 3 and socket.type == "RGBA" else value

    def split(self, vector, axis: int):
        node = self.node("SeparateXYZ")
        self.wire(vector, node.inputs[0])
        return node.outputs[axis]

    def math(self, kind: str, a, b=0.0):
        node = self.node("Math")
        node.operation = kind
        self.wire(a, node.inputs[0]), self.wire(b, node.inputs[1])
        return node.outputs[0]

    def times(self, a, b):
        return self.math("MULTIPLY", a, b)

    def span(self, value, a, b, c=0.0, d=1.0):
        node = self.node("MapRange")
        node.interpolation_type = "SMOOTHSTEP"
        self.wire(value, node.inputs[0])
        for i, v in enumerate((a, b, c, d)):
            node.inputs[i + 1].default_value = v
        return node.outputs[0]

    def noise(self, size: float, detail: float = 5, stretch=(1, 1, 1), rough: float = 0.55):
        grow = self.node("VectorMath")
        grow.operation = "MULTIPLY"
        grow.inputs[1].default_value = stretch
        self.wire(self.at, grow.inputs[0])
        node = self.node("TexNoise")
        self.wire(grow.outputs[0], node.inputs["Vector"])
        node.inputs["Scale"].default_value, node.inputs["Detail"].default_value, node.inputs["Roughness"].default_value = size, detail, rough
        return node.outputs[0]

    def cracks(self, size: float, wide: float, bend: float = 0.35):
        """0 in the cracks, 1 out of them."""
        warp = self.node("TexNoise")
        self.wire(self.at, warp.inputs["Vector"])
        warp.inputs["Scale"].default_value, warp.inputs["Detail"].default_value = 1.6, 5
        off = self.node("VectorMath")
        off.operation = "MULTIPLY_ADD"
        self.wire(warp.outputs["Color"], off.inputs[0])
        off.inputs[1].default_value = (bend,) * 3
        self.wire(self.at, off.inputs[2])
        node = self.node("TexVoronoi")
        node.feature = "DISTANCE_TO_EDGE"
        node.inputs["Scale"].default_value = size
        self.wire(off.outputs[0], node.inputs["Vector"])
        return self.span(node.outputs[0], 0.0, wide)

    def mix(self, share, a, b):
        node = self.node("Mix")
        node.data_type = "RGBA"
        self.wire(share, node.inputs[0]), self.wire(a, node.inputs[6]), self.wire(b, node.inputs[7])
        return node.outputs[2]

    def shade(self, color, tone):
        node = self.node("VectorMath")
        node.operation = "SCALE"
        self.wire(color, node.inputs[0]), self.wire(tone, node.inputs[3])
        return node.outputs[0]

    def attribute(self, name: str, output: str = "Fac"):
        node = self.node("Attribute")
        node.attribute_name = name
        return node.outputs[output]

    def paint(self, color, rough: float = 0.85, metal: float = 0.0) -> "Look":
        self.wire(color, self.bsdf.inputs["Base Color"])
        self.bsdf.inputs["Roughness"].default_value, self.bsdf.inputs["Metallic"].default_value = rough, metal
        return self

    def relief(self, height, depth: float) -> "Look":
        node = self.node("Bump")
        node.inputs["Distance"].default_value = depth
        self.wire(height, node.inputs["Height"])
        self.wire(node.outputs[0], self.bsdf.inputs["Normal"])
        return self

    def haze(self, near: float, far: float, most: float) -> "Look":
        """The air of the evening between the eyes and what is far."""
        away = self.node("VectorMath")
        away.operation = "LENGTH"
        self.wire(self.at, away.inputs[0])
        air, mix = self.node("Emission"), self.node("MixShader")
        self.wire(self.mix(self.span(self.split(self.at, 0), -90, 60), (0.98, 0.50, 0.24), (0.52, 0.285, 0.215)), air.inputs[0])
        thin = self.span(self.high, 40, -6, 0.55, 1.0)
        self.wire(self.times(self.span(away.outputs["Value"], near, far, 0, most), thin), mix.inputs[0])
        self.wire(self.bsdf.outputs[0], mix.inputs[1]), self.wire(air.outputs[0], mix.inputs[2])
        self.wire(mix.outputs[0], self.tree.nodes["Material Output"].inputs[0])
        return self


MOSS, MOSS_DRY = (0.070, 0.092, 0.018), (0.155, 0.150, 0.036)


def concrete(name: str, color=(0.40, 0.345, 0.275), moss: float = 1.0, haze=None) -> None:
    """Old concrete: stains, rain marks, cracks, broken skin, and moss wherever water stays."""
    k = Look(name)
    big, fine = k.noise(0.45, 5), k.noise(7, 8, rough=0.65)
    tone = k.times(k.span(big, 0.3, 0.72, 0.62, 1.12), k.span(fine, 0.28, 0.72, 0.72, 1.16))
    rain = k.span(k.noise(1.5, 7, (1, 1, 0.09)), 0.50, 0.72)
    wall = k.span(k.up, 0.6, 0.2)
    tone = k.times(tone, k.math("SUBTRACT", 1.0, k.times(k.times(rain, wall), 0.52)))
    splits = k.cracks(0.55, 0.018)
    hair = k.cracks(1.9, 0.010, 0.5)
    tone = k.times(k.times(tone, k.span(splits, 0, 1, 0.22, 1)), k.span(hair, 0, 1, 0.66, 1))
    flaked = k.span(k.noise(1.1, 9, rough=0.62), 0.56, 0.60)
    base = k.shade(k.mix(flaked, color, tuple(c * f for c, f in zip(color, (0.72, 0.68, 0.64)))), tone)
    base = k.mix(k.times(k.span(k.noise(2.2, 6, (1, 1, 0.12)), 0.60, 0.74), k.times(wall, 0.5)), base, (0.20, 0.085, 0.030))
    wet = k.noise(0.8, 8, rough=0.66)
    lies = k.times(k.span(k.up, 0.35, 0.85), k.span(wet, 0.47, 0.56))
    hangs = k.times(k.span(k.noise(1.3, 8, (1, 1, 0.35), 0.66), 0.55, 0.64), 0.85)
    green = k.math("MAXIMUM", k.math("MAXIMUM", lies, hangs), k.times(k.math("SUBTRACT", 1.0, splits), 0.7))
    base = k.mix(k.times(green, moss), base, k.shade(k.mix(k.span(k.noise(3.1, 5), 0.35, 0.68), MOSS, MOSS_DRY), k.span(fine, 0.3, 0.7, 0.55, 1.45)))
    height = k.math("ADD", k.times(fine, 0.5), k.math("ADD", k.times(splits, 0.8), k.math("ADD", k.times(flaked, -0.35), k.times(green, 0.5))))
    k.paint(base, 0.9).relief(height, 0.035)
    if haze:
        k.haze(*haze)


def ground(name: str) -> None:
    """Earth, broken slabs and short grass. The attribute `path` says where the feet of the machines have left it bare."""
    k = Look(name)
    path = k.math("ADD", k.attribute("path"), k.span(k.noise(1.4, 6), 0.25, 0.75, -0.34, 0.34))
    fine = k.noise(9, 8, rough=0.7)
    earth = k.shade(k.mix(k.span(k.noise(0.7, 6), 0.35, 0.68), (0.235, 0.145, 0.078), (0.335, 0.230, 0.135)), k.span(fine, 0.25, 0.75, 0.62, 1.3))
    pebbles = k.cracks(7.5, 0.10, 0.1)
    earth = k.shade(earth, k.span(pebbles, 0, 1, 0.70, 1.06))
    joint = k.cracks(0.62, 0.05, 0.6)
    slab = k.shade((0.395, 0.330, 0.250), k.times(k.span(k.noise(3.2, 8, rough=0.65), 0.3, 0.7, 0.70, 1.16), k.span(k.cracks(1.7, 0.012, 0.5), 0, 1, 0.45, 1)))
    whole = k.times(k.span(k.noise(0.33, 3), 0.46, 0.53), joint)
    bare = k.mix(whole, earth, slab)
    grass = k.shade(k.mix(k.span(k.noise(1.1, 7, rough=0.65), 0.36, 0.64), (0.050, 0.068, 0.016), (0.135, 0.128, 0.036)), k.span(k.noise(22, 5, rough=0.7), 0.25, 0.75, 0.45, 1.5))
    k.paint(k.mix(k.span(path, 0.36, 0.60), grass, bare), 0.95)
    k.relief(k.math("ADD", k.times(fine, 0.6), k.math("ADD", k.times(whole, 0.7), k.times(pebbles, 0.25))), 0.04)


def timber(name: str, axis: int, color=(0.205, 0.130, 0.075)) -> None:
    """Old wood with its grain along one axis."""
    k = Look(name)
    along = [9.0] * 3
    along[axis] = 0.5
    grain = k.noise(1.6, 8, tuple(along), 0.65)
    tone = k.times(k.span(grain, 0.3, 0.7, 0.42, 1.35), k.span(k.noise(0.9, 4), 0.3, 0.7, 0.75, 1.15))
    grey = k.mix(k.span(k.noise(1.3, 5), 0.4, 0.7), color, (0.230, 0.185, 0.140))
    mossy = k.times(k.span(k.up, 0.4, 0.9), k.span(k.noise(1.7, 6), 0.52, 0.62, 0, 0.8))
    k.paint(k.mix(mossy, k.shade(grey, tone), MOSS), 0.85).relief(grain, 0.02)


def rusty(name: str, paint=(0.135, 0.150, 0.135), much: float = 0.5) -> None:
    k = Look(name)
    eaten = k.span(k.noise(1.2, 9, (1, 1, 0.6), 0.66), 0.60 - much * 0.3, 0.66 - much * 0.3)
    drip = k.span(k.noise(3.0, 6, (1, 1, 0.07)), 0.50, 0.70, 0, 0.75)
    fine = k.noise(11, 8, rough=0.7)
    rust = k.shade(k.mix(k.span(k.noise(2.6, 7), 0.35, 0.66), (0.070, 0.036, 0.024), (0.165, 0.072, 0.036)), k.span(fine, 0.25, 0.75, 0.55, 1.4))
    skin = k.shade(paint, k.span(fine, 0.3, 0.7, 0.8, 1.15))
    k.paint(k.mix(k.math("MAXIMUM", eaten, drip), skin, rust), 0.75).relief(k.math("ADD", k.times(eaten, -0.6), k.times(fine, 0.4)), 0.02)


def plain(name: str, color, rough: float = 0.85, metal: float = 0.0, vary: float = 0.3, size: float = 6.0) -> None:
    k = Look(name)
    k.paint(k.shade(color, k.span(k.noise(size, 6), 0.28, 0.72, 1 - vary, 1 + vary)), rough, metal)


def shining(name: str, color, power: float) -> None:
    k = Look(name)
    k.paint((0.0, 0.0, 0.0))
    k.bsdf.inputs["Emission Color"].default_value = (*color, 1)
    k.bsdf.inputs["Emission Strength"].default_value = power


def leafy(name: str, haze=None) -> None:
    """Leaves with the color of their attribute `tint`: the sun comes through them."""
    k = Look(name)
    tint = k.attribute("tint", "Color")
    front, through, mix = k.node("BsdfDiffuse"), k.node("BsdfTranslucent"), k.node("MixShader")
    k.wire(tint, front.inputs[0])
    k.wire(k.shade(k.mix(0.25, tint, (0.20, 0.34, 0.04)), 1.7), through.inputs[0])
    mix.inputs[0].default_value = 0.36
    k.wire(front.outputs[0], mix.inputs[1]), k.wire(through.outputs[0], mix.inputs[2])
    if haze:
        k.haze(*haze)
        last = k.tree.nodes["Material Output"].inputs[0].links[0].from_node
        k.wire(mix.outputs[0], last.inputs[1])
    else:
        k.wire(mix.outputs[0], k.tree.nodes["Material Output"].inputs[0])


# ---------------------------------------------------------------- shapes

def keep(bm: bmesh.types.BMesh, mat: str, group: str, flat: float = 38, recalc: bool = True) -> bpy.types.Object:
    if recalc:
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    for face in bm.faces:
        face.smooth = True
    for edge in bm.edges:
        edge.smooth = len(edge.link_faces) == 2 and edge.calc_face_angle(0) < math.radians(flat)
    mesh = bpy.data.meshes.new(mat)
    bm.to_mesh(mesh)
    bm.free()
    mesh.materials.append(materials[mat])
    ob = bpy.data.objects.new(group, mesh)
    bpy.context.scene.collection.objects.link(ob)
    groups.setdefault(group, []).append(ob)
    return ob


def block(x, y, z, mat="wall", group="near", bite: float = 0.09, cell: float = 0.55, only=None):
    """Broken box between two values on each axis. `bite` is how deep time has eaten its edges; `cell`, the size of its pieces."""
    lo, hi = Vector((x[0], y[0], z[0])), Vector((x[1], y[1], z[1]))
    bm = bmesh.new()
    counts = [max(1, min(26, round((hi[i] - lo[i]) / cell))) for i in range(3)]
    made: dict[tuple, bmesh.types.BMVert] = {}

    def corner(ids):
        if ids not in made:
            made[ids] = bm.verts.new([lo[i] + (hi[i] - lo[i]) * share(ids[i], counts[i], hi[i] - lo[i]) for i in range(3)])
        return made[ids]

    def share(i: int, n: int, long: float) -> float:
        # The first and the last piece are narrow, so the edges can be round.
        thin = min(0.12 / long, 0.35 / n) if bite else 1 / n
        return 0 if i == 0 else 1 if i == n + 2 else thin + (1 - 2 * thin) * (i - 1) / n if bite else i / n

    top = [c + 2 for c in counts] if bite else counts
    for axis in range(3):
        a, b = [i for i in range(3) if i != axis]
        for end in (0, top[axis]):
            if only and (axis, bool(end)) not in only:
                continue
            for i in range(top[a]):
                for j in range(top[b]):
                    ids = []
                    for di, dj in ((0, 0), (1, 0), (1, 1), (0, 1)):
                        at = [0, 0, 0]
                        at[axis], at[a], at[b] = end, i + di, j + dj
                        ids.append(corner(tuple(at)))
                    bm.faces.new(ids)
    if bite:
        for v in bm.verts:
            ends = sum(abs(v.co[i] - lo[i]) < 1e-5 or abs(v.co[i] - hi[i]) < 1e-5 for i in range(3))
            pull = Vector([(-1 if abs(v.co[i] - hi[i]) < 1e-5 else 1 if abs(v.co[i] - lo[i]) < 1e-5 else 0) for i in range(3)])
            rough = noise.fractal(v.co * 0.9, 1.0, 2.0, 4)
            deep = bite * (0.45 + 1.5 * max(0, rough + 0.25)) if ends >= 2 else bite * 0.22 * (rough + 0.5)
            v.co += pull * deep
    return keep(bm, mat, group)


def slope(p, q, width, mat="way", group="near", thick=0.32, bite: float = 0.07, cell: float = 0.5):
    """A fallen slab from one point to another: its top stays flat for the feet."""
    p, q = Vector(p), Vector(q)
    way = q - p
    side = Vector((way.y, -way.x, 0)).normalized()
    n, m = max(2, round(way.length / cell)), max(2, round(width / cell))
    bm = bmesh.new()
    rows = []
    for i in range(n + 1):
        row = []
        for j in range(m + 1):
            edge = 1 if j in (0, m) else 0
            at = p + way * i / n + side * width * (j / m - 0.5)
            eaten = edge * bite * (0.3 + 1.8 * max(0, noise.fractal(at * 1.1, 1.0, 2.0, 4) + 0.3))
            row.append(bm.verts.new(at - side * eaten * (1 if j else -1) - Vector((0, 0, eaten * 0.35))))
        rows.append(row)
    for i in range(n):
        for j in range(m):
            bm.faces.new((rows[i][j], rows[i + 1][j], rows[i + 1][j + 1], rows[i][j + 1]))
        for j, flip in ((0, 1), (m, -1)):
            a, b = rows[i][j], rows[i + 1][j]
            c, d = (bm.verts.new(v.co - Vector((0, 0, thick)) + side * 0.05 * flip) for v in (b, a))
            bm.faces.new((a, b, c, d))
    for i in (0, n):
        ends = [rows[i][0], rows[i][m]]
        low = [bm.verts.new(v.co - Vector((0, 0, thick))) for v in ends]
        bm.faces.new([*rows[i], low[1], low[0]])
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=1e-4)
    return keep(bm, mat, group)


def turned(profile, at, mat, group, turn=(0, 0, 0), seg=24):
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


def disc(r, h, at, mat, group, turn=(0, 0, 0), edge=0.012, seg=24):
    return turned([(0, -h / 2), (r - edge, -h / 2), (r, -h / 2 + edge), (r, h / 2 - edge), (r - edge, h / 2), (0, h / 2)], at, mat, group, turn, seg)


def bar(points, radii, mat, group, seg=6, rough: float = 0.0):
    """Round bar through the points: ropes, trunks, posts, roots."""
    points = [Vector(p) for p in points]
    radii = radii if isinstance(radii, (list, tuple)) else [radii] * len(points)
    bm = bmesh.new()
    rows, side = [], None
    for i, p in enumerate(points):
        way = (points[min(i + 1, len(points) - 1)] - points[max(i - 1, 0)]).normalized()
        side = (side - way * side.dot(way)).normalized() if side else way.orthogonal().normalized()
        over = way.cross(side)
        row = []
        for j in range(seg):
            a = 2 * math.pi * j / seg
            out = side * math.cos(a) + over * math.sin(a)
            row.append(bm.verts.new(p + out * radii[i] * (1 + rough * noise.noise((p + out * radii[i]) * 3.1))))
        rows.append(row)
    for a, b in zip(rows, rows[1:]):
        for j in range(seg):
            bm.faces.new((a[j], a[(j + 1) % seg], b[(j + 1) % seg], b[j]))
    for row in (rows[0], rows[-1]):
        bm.faces.new(row)
    return keep(bm, mat, group, 60)


def rope(a, b, sag: float, mat="rope", group="near", r: float = 0.022, n: int = 10, seg: int = 5):
    a, b = Vector(a), Vector(b)
    points = [a.lerp(b, i / n) - Vector((0, 0, sag * 4 * (i / n) * (1 - i / n))) for i in range(n + 1)]
    bar(points, r, mat, group, seg)
    return points


def wound(at, r: float, turns: int, group="near", mat="rope", thick: float = 0.02, turn=(0, 0, 0)) -> None:
    """Rope tied around a post."""
    frame = Matrix.LocRotScale(Vector(at), Euler([math.radians(a) for a in turn]), None)
    points = [frame @ Vector((r * math.cos(a * 0.7), r * math.sin(a * 0.7), a * 0.7 / (2 * math.pi) * thick * 1.9)) for a in range(int(turns * 9) + 1)]
    bar(points, thick, mat, group, 4)


def rock(at, size: float, mat="wall", group="near"):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=1 if size < 0.3 else 2, radius=size)
    seed = Vector((rnd.uniform(0, 50),) * 3)
    squash = Vector((rnd.uniform(0.7, 1.2), rnd.uniform(0.7, 1.2), rnd.uniform(0.45, 0.8)))
    for v in bm.verts:
        v.co *= 1 + 0.55 * noise.noise(v.co / size * 0.9 + seed)
        v.co = Vector([c * s for c, s in zip(v.co, squash)])
    bm.transform(Matrix.LocRotScale(Vector(at), Euler((0, 0, rnd.uniform(0, 6))), None))
    return keep(bm, mat, group, 25)


# ---------------------------------------------------------------- plants

class Bush:
    """Loose leaves in one mesh: each corner has its color (`tint`) and how much the wind moves it (`sway`)."""

    def __init__(self):
        self.points: list[Vector] = []
        self.faces: list[tuple[int, ...]] = []
        self.tints: list[tuple] = []
        self.sways: list[float] = []

    def leaf(self, corners, colors, sways) -> None:
        first = len(self.points)
        self.points += corners
        self.tints += colors if isinstance(colors, list) else [colors] * len(corners)
        self.sways += sways if isinstance(sways, list) else [sways] * len(corners)
        self.faces.append(tuple(range(first, first + len(corners))))

    def tuft(self, at, high: float, blades: int, dry: float = 0.3) -> None:
        """Grass: narrow blades that bend outwards."""
        at = Vector(at)
        for _ in range(blades):
            a, long = rnd.uniform(0, 2 * math.pi), high * rnd.uniform(0.55, 1.1)
            out, side = Vector((math.cos(a), math.sin(a), 0)), Vector((-math.sin(a), math.cos(a), 0))
            foot = at + out * rnd.uniform(0, high * 0.35)
            wide, bend = high * rnd.uniform(0.045, 0.085), rnd.uniform(0.15, 0.6)
            mid = foot + out * long * bend * 0.35 + Vector((0, 0, long * 0.6))
            tip = foot + out * long * bend + Vector((0, 0, long * (1 - bend * 0.35)))
            hue = mixed((0.058, 0.108, 0.018), (0.235, 0.180, 0.060), min(1, max(0, rnd.gauss(dry, 0.25))))
            root = tuple(c * 0.45 for c in hue)
            first = len(self.points)
            self.points += [foot - side * wide, foot + side * wide, mid + side * wide * 0.8, mid - side * wide * 0.8, tip]
            self.tints += [root, root, hue, hue, tuple(c * 1.35 for c in hue)]
            self.sways += [0, 0, 0.35, 0.35, 1]
            self.faces += [(first, first + 1, first + 2, first + 3), (first + 3, first + 2, first + 4)]

    def fern(self, at, size: float) -> None:
        at = Vector(at)
        for i in range(rnd.randint(7, 10)):
            a, long = i * 2.4 + rnd.uniform(-0.2, 0.2), size * rnd.uniform(0.75, 1.1)
            out, side = Vector((math.cos(a), math.sin(a), 0)), Vector((-math.sin(a), math.cos(a), 0))
            hue = tuple(c * rnd.uniform(0.75, 1.25) for c in (0.062, 0.118, 0.022))
            n = 7
            spine = [at + out * long * (t / n) + Vector((0, 0, long * (1.35 * (t / n) - 1.25 * (t / n) ** 2))) for t in range(n + 1)]
            for t in range(1, n + 1):
                wide = long * 0.26 * math.sin(math.pi * (0.12 + 0.88 * t / (n + 0.6)))
                for s in (-1, 1):
                    root, ahead = spine[t - 1], spine[t]
                    tip = root.lerp(ahead, 1.15) + side * s * wide - Vector((0, 0, wide * 0.25))
                    self.leaf([root, tip, ahead], [hue, tuple(c * 1.3 for c in hue), hue], [0.6 * (t - 1) / n, 0.7 * t / n, 0.6 * t / n])

    def ivy(self, at, normal, size: float, sway: float = 0.12) -> None:
        """One leaf of three points that lies on a wall and hangs."""
        at, normal = Vector(at), Vector(normal)
        down = Vector((0, 0, -1)) if abs(normal.z) < 0.8 else Vector((rnd.uniform(-1, 1), rnd.uniform(-1, 1), 0))
        down = (down - normal * down.dot(normal)).normalized()
        side = normal.cross(down)
        a = rnd.gauss(0, 0.6)
        down, side = down * math.cos(a) + side * math.sin(a), side * math.cos(a) - down * math.sin(a)
        lift = normal * size * rnd.uniform(0.25, 0.7)
        hue = mixed((0.026, 0.066, 0.014), (0.090, 0.150, 0.030), rnd.random() ** 1.6)
        if rnd.random() < 0.025:
            hue = (0.23, 0.105, 0.030)
        root, mid, tip = at + normal * 0.015, at + down * size * 0.45 + lift, at + down * size + lift * 0.55
        edge = tuple(c * 1.25 for c in hue)
        self.leaf([root, root + down * size * 0.30 + side * size * 0.48 + lift * 0.6, tip, mid], [hue, edge, edge, hue], sway)
        self.leaf([root, mid, tip, root + down * size * 0.30 - side * size * 0.48 + lift * 0.6], [hue, hue, edge, edge], sway)

    def flower(self, at, high: float, color) -> None:
        at = Vector(at)
        lean = Vector((rnd.uniform(-0.15, 0.15), rnd.uniform(-0.15, 0.15), 1)) * high
        self.leaf([at, at + Vector((0.006, 0, 0)), at + lean], (0.07, 0.10, 0.02), [0, 0, 0.8])
        for i in range(4):
            a = i * math.pi / 2 + rnd.random()
            r = rnd.uniform(0.016, 0.030)
            c, s = math.cos(a) * r, math.sin(a) * r
            self.leaf([at + lean, at + lean + Vector((c - s * 0.6, s + c * 0.6, r * 0.6)), at + lean + Vector((c + s * 0.6, s - c * 0.6, r * 0.6))], color, 0.8)

    def cloth(self, a, b, drop: float, stripes, torn: float = 0.35, folds: float = 0.05, nx: int = 6, nz: int = 7) -> None:
        """Rag that hangs between two points, with a torn foot. `stripes` are its colors from the top to the foot."""
        a, b = Vector(a), Vector(b)
        out = (b - a).cross(Vector((0, 0, 1))).normalized()
        seed = rnd.uniform(0, 99)
        first = len(self.points)
        for j in range(nz + 1):
            for i in range(nx + 1):
                s, t = i / nx, j / nz
                long = drop * (1 - torn * (0.5 + 0.5 * noise.noise(Vector((s * 5, seed, 0)))) - torn * 0.6 * abs(s - 0.5))
                at = a.lerp(b, 0.5 + (s - 0.5) * (1 - 0.22 * t)) - Vector((0, 0, long * t + 0.05 * math.sin(math.pi * s)))
                self.points.append(at + out * folds * math.sin(s * 9 + seed) * (0.3 + t))
                worn = 0.75 + 0.5 * noise.noise(at * 6)
                self.tints.append(tuple(c * worn for c in stripes[min(len(stripes) - 1, int(t * len(stripes)))]))
                self.sways.append(0.75 * t)
        for j in range(nz):
            for i in range(nx):
                p = first + j * (nx + 1) + i
                self.faces.append((p, p + nx + 1, p + nx + 2, p + 1))

    def crown(self, at, size, leaves: int, leaf: float, color=((0.045, 0.090, 0.018), (0.170, 0.190, 0.040))) -> None:
        """Leaves in the skin of a cloud: treetops and bushes."""
        at, size = Vector(at), Vector(size)
        for _ in range(leaves):
            way = Vector((rnd.gauss(0, 1), rnd.gauss(0, 1), rnd.gauss(0.15, 1))).normalized()
            r = (0.72 + 0.28 * rnd.random()) * (1 + 0.45 * noise.noise(way * 1.7 + at))
            p = at + Vector([w * s * r for w, s in zip(way, size)])
            side = way.orthogonal().normalized()
            side = Matrix.Rotation(rnd.uniform(0, 6.28), 3, way) @ side
            face = (way + Vector((rnd.gauss(0, 0.5), rnd.gauss(0, 0.5), rnd.gauss(0, 0.5)))).normalized()
            over = face.cross(side).normalized()
            hue = mixed(color[0], color[1], rnd.random())
            s = leaf * rnd.uniform(0.6, 1.3)
            self.leaf([p - side * s, p + over * s * 0.55, p + side * s, p - over * s * 0.55], hue, 0.25)

    def build(self, name: str, mat: str = "leaf") -> bpy.types.Object:
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(self.points, [], self.faces)
        tint = mesh.color_attributes.new("tint", "FLOAT_COLOR", "POINT")
        tint.data.foreach_set("color", [v for color in self.tints for v in (*color, 1)])
        sway = mesh.attributes.new("sway", "FLOAT", "POINT")
        sway.data.foreach_set("value", self.sways)
        mesh.materials.append(materials[mat])
        ob = bpy.data.objects.new(name, mesh)
        bpy.context.scene.collection.objects.link(ob)
        return ob


def mixed(a, b, t: float) -> tuple:
    return tuple(x + (y - x) * t for x, y in zip(a, b))


# ---------------------------------------------------------------- evening

# The same way as SUN_AT in ui/scene/palette.constants.ts
SUN_WAY = Vector((0.62, -0.50, -0.30))


def evening(clouds: bool = False) -> None:
    """Low golden sun on the left and a warm sky."""
    scene = bpy.context.scene
    world = scene.world = bpy.data.worlds.new("evening")
    world.use_nodes = True
    tree = world.node_tree
    new, link = tree.nodes.new, tree.links.new
    way = new("ShaderNodeTexCoord").outputs["Generated"]

    def maths(kind, a, b):
        node = new("ShaderNodeMath")
        node.operation = kind
        for value, socket in ((a, node.inputs[0]), (b, node.inputs[1])):
            if isinstance(value, bpy.types.NodeSocket):
                link(value, socket)
            else:
                socket.default_value = value
        return node.outputs[0]

    def blend(share, a, b, kind="MIX"):
        node = new("ShaderNodeMix")
        node.data_type, node.blend_type, node.clamp_result = "RGBA", kind, False
        for value, socket in ((share, node.inputs[0]), (a, node.inputs[6]), (b, node.inputs[7])):
            if isinstance(value, bpy.types.NodeSocket):
                link(value, socket)
            else:
                socket.default_value = (*value, 1) if isinstance(value, tuple) else value
        return node.outputs[2]

    axes, ramp = new("ShaderNodeSeparateXYZ"), new("ShaderNodeValToRGB")
    link(way, axes.inputs[0]), link(axes.outputs[2], ramp.inputs[0])
    stops = ramp.color_ramp.elements
    stops[0].position, stops[0].color = 0, (0.95, 0.56, 0.32, 1)
    stops[1].position, stops[1].color = 0.80, (0.24, 0.215, 0.28, 1)
    for at, color in ((0.10, (0.88, 0.50, 0.32, 1)), (0.25, (0.62, 0.38, 0.32, 1)), (0.45, (0.38, 0.285, 0.315, 1))):
        stops.new(at).color = color
    dot = new("ShaderNodeVectorMath")
    dot.operation = "DOT_PRODUCT"
    link(way, dot.inputs[0])
    dot.inputs[1].default_value = -SUN_WAY.normalized()
    to_sun = maths("MAXIMUM", dot.outputs["Value"], 0.0)
    color = blend(maths("MULTIPLY", maths("POWER", to_sun, 5.0), 0.85), ramp.outputs[0], (1.55, 0.86, 0.40))
    if clouds:
        # Banks of clouds in layers: flat below, lit from the side of the sun.
        plane = new("ShaderNodeCombineXYZ")
        up = maths("ADD", maths("MAXIMUM", axes.outputs[2], 0.0), 0.22)
        link(maths("DIVIDE", axes.outputs[0], up), plane.inputs[0]), link(maths("MULTIPLY", maths("DIVIDE", axes.outputs[1], up), 1.5), plane.inputs[1])

        def cloud(move):
            shift = new("ShaderNodeVectorMath")
            link(plane.outputs[0], shift.inputs[0])
            shift.inputs[1].default_value = move
            node = new("ShaderNodeTexNoise")
            link(shift.outputs[0], node.inputs["Vector"])
            node.inputs["Scale"].default_value, node.inputs["Detail"].default_value, node.inputs["Roughness"].default_value, node.inputs["Distortion"].default_value = 1.15, 9, 0.56, 0.35
            return node.outputs[0]

        here, there = cloud((3.1, 0.7, 0)), cloud((3.1 - 0.10, 0.7 + 0.10, 0))
        body = new("ShaderNodeMapRange")
        body.interpolation_type = "SMOOTHSTEP"
        link(here, body.inputs[0])
        body.inputs[1].default_value, body.inputs[2].default_value = 0.45, 0.57
        lit = new("ShaderNodeMapRange")
        link(maths("SUBTRACT", here, there), lit.inputs[0])
        lit.inputs[1].default_value, lit.inputs[2].default_value = -0.05, 0.06
        fluffy = blend(lit.outputs[0], (0.30, 0.170, 0.180), (1.50, 0.76, 0.46))
        fluffy = blend(maths("MULTIPLY", maths("POWER", to_sun, 3.0), 0.6), fluffy, (1.75, 1.05, 0.55))
        low = new("ShaderNodeMapRange")
        link(axes.outputs[2], low.inputs[0])
        low.inputs[1].default_value, low.inputs[2].default_value = 0.0, 0.10
        color = blend(maths("MULTIPLY", maths("MULTIPLY", body.outputs[0], low.outputs[0]), 0.88), color, fluffy)
        # Seen from the yard the sky is deeper than the light it gives, as in any photo of a sunset.
        color = blend(1.0, color, (0.80, 0.56, 0.47), "MULTIPLY")
    back = tree.nodes["Background"]
    link(color, back.inputs[0])
    back.inputs[1].default_value = 1.0
    sun = bpy.data.lights.new("sun", "SUN")
    sun.energy, sun.color, sun.angle = 5.2, (1, 0.68, 0.38), 0.03
    ob = bpy.data.objects.new("sun", sun)
    ob.rotation_euler = SUN_WAY.to_track_quat("-Z", "Y").to_euler()
    scene.collection.objects.link(ob)


def lamp(at, power, color=(1, 0.55, 0.22), r=0.15) -> None:
    data = bpy.data.lights.new("lamp", "POINT")
    data.energy, data.color, data.shadow_soft_size = power, color, r
    ob = bpy.data.objects.new("lamp", data)
    ob.location = at
    bpy.context.scene.collection.objects.link(ob)
