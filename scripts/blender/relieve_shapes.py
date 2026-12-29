"""Mesh pieces for the Relieve cinema.

Everything is written in the coordinates of the web scene: metres, y up, the screen at z = 0 and the seats
towards +z. Each corner keeps a texture coordinate in metres, with u along the grain.
"""
import math

MATERIALS = ['leather', 'carpet', 'walnut', 'fabric', 'brass', 'velvet', 'black', 'plastic', 'lamp', 'step', 'curtain']
AXES = {'x': 0, 'y': 1, 'z': 2}


class Shape:
    """Faces with their material, their texture coordinates and whether they look round."""

    def __init__(self):
        self.vertices = []
        self.faces = []
        self.uvs = []
        self.materials = []
        self.smooth = []

    def add(self, points, uvs, material, smooth=False):
        first = len(self.vertices)
        self.vertices.extend(points)
        self.faces.append(tuple(range(first, first + len(points))))
        self.uvs.append(uvs)
        self.materials.append(MATERIALS.index(material))
        self.smooth.append(smooth)

    def extend(self, other, move=lambda p: p):
        first = len(self.vertices)
        self.vertices.extend(move(p) for p in other.vertices)
        self.faces.extend(tuple(first + i for i in face) for face in other.faces)
        self.uvs.extend(other.uvs)
        self.materials.extend(other.materials)
        self.smooth.extend(other.smooth)


def normal_of(points):
    n = [0.0, 0.0, 0.0]
    for a, b in zip(points, points[1:] + points[:1]):
        n[0] += (a[1] - b[1]) * (a[2] + b[2])
        n[1] += (a[2] - b[2]) * (a[0] + b[0])
        n[2] += (a[0] - b[0]) * (a[1] + b[1])
    return n


def flat_uvs(points, grain):
    """Seen from the side the face looks to, in metres, with u along the grain."""
    n = normal_of(points)
    main = max(range(3), key=lambda i: abs(n[i]))
    across = [i for i in range(3) if i != main]
    if AXES[grain] in across and across[0] != AXES[grain]:
        across.reverse()
    return [(p[across[0]], p[across[1]]) for p in points]


def quad(shape, points, material, toward, grain='x', smooth=False):
    """A flat face that looks towards the given direction."""
    points = list(points)
    if sum(a * b for a, b in zip(normal_of(points), toward)) < 0:
        points.reverse()
    shape.add(points, flat_uvs(points, grain), material, smooth)


def box(shape, size, center, material, grain='x', skip='', turn=0.0, lean=0.0):
    """`skip` lists the sides nobody sees: -x +x -y +y -z +z. `turn` is around y and `lean` around x, in radians."""
    half = [s / 2 for s in size]
    skipped = skip.split()

    def place(p):
        x, y, z = p
        y, z = y * math.cos(lean) - z * math.sin(lean), y * math.sin(lean) + z * math.cos(lean)
        x, z = x * math.cos(turn) + z * math.sin(turn), z * math.cos(turn) - x * math.sin(turn)
        return (x + center[0], y + center[1], z + center[2])

    for axis in range(3):
        for sign in (-1, 1):
            if ('-' if sign < 0 else '+') + 'xyz'[axis] in skipped:
                continue
            a, b = [i for i in range(3) if i != axis]
            corners = []
            for da, db in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
                p = [0, 0, 0]
                p[axis], p[a], p[b] = sign * half[axis], da * half[a], db * half[b]
                corners.append(p)
            toward = [0, 0, 0]
            toward[axis] = sign
            if sum(m * n for m, n in zip(normal_of(corners), toward)) < 0:
                corners.reverse()
            shape.add([place(p) for p in corners], flat_uvs(corners, grain), material)


def grid(shape, point, columns, rows, material, uv, toward=None, smooth=True):
    """A surface given by a function of (u, v), both from 0 to 1."""
    for i in range(columns):
        for j in range(rows):
            spots = [(i / columns, j / rows), ((i + 1) / columns, j / rows), ((i + 1) / columns, (j + 1) / rows), (i / columns, (j + 1) / rows)]
            points = [point(u, v) for u, v in spots]
            uvs = [uv(u, v) for u, v in spots]
            if toward and sum(a * b for a, b in zip(normal_of(points), toward)) < 0:
                points.reverse()
                uvs.reverse()
            shape.add(points, uvs, material, smooth)


def cushion(shape, size, center, material, roundness=0.05, steps=(6, 5, 4), lean=0.0, puff=0.02, power=2.0):
    """A stuffed block: rounded edges, and faces that swell a little in the middle."""
    half = [s / 2 for s in size]
    r = min(roundness, *half)

    def place(p):
        # Pull the point to the inner box, and push it out by the radius.
        inner = [max(-(h - r), min(h - r, c)) for h, c in zip(half, p)]
        d = [c - i for c, i in zip(p, inner)]
        length = math.sqrt(sum(c * c for c in d)) or 1
        q = [i + c / length * r if any(d) else i for i, c in zip(inner, d)]
        for axis in range(3):
            if abs(abs(p[axis]) - half[axis]) < 1e-6:
                others = [i for i in range(3) if i != axis]
                swell = math.prod(1 - abs(p[i] / half[i]) ** power for i in others)
                q[axis] += math.copysign(puff * swell, p[axis])
        x, y, z = q
        y, z = y * math.cos(lean) - z * math.sin(lean), y * math.sin(lean) + z * math.cos(lean)
        return (x + center[0], y + center[1], z + center[2])

    def spread(count, h):
        """More points near the edges, where it bends."""
        edge = [-h, -h + r]
        middle = [(-h + r) + (2 * (h - r)) * k / count for k in range(1, count)]
        return edge + middle + [-e for e in reversed(edge)]

    lines = [spread(n, h) for n, h in zip(steps, half)]
    for axis in range(3):
        a, b = [i for i in range(3) if i != axis]
        for sign in (-1, 1):
            for i in range(len(lines[a]) - 1):
                for j in range(len(lines[b]) - 1):
                    corners = []
                    for u, v in ((lines[a][i], lines[b][j]), (lines[a][i + 1], lines[b][j]), (lines[a][i + 1], lines[b][j + 1]), (lines[a][i], lines[b][j + 1])):
                        p = [0, 0, 0]
                        p[axis], p[a], p[b] = sign * half[axis], u, v
                        corners.append(p)
                    if normal_of(corners)[axis] * sign < 0:
                        corners.reverse()
                    shape.add([place(p) for p in corners], [(p[a], p[b]) for p in corners], material, True)


def ring(shape, radius, inner, height, center, material, sides=20):
    """An upright ring with its rim and its inside, like a cup holder, with its hole in black."""
    x0, y0, z0 = center

    def at(angle, r, y):
        return (x0 + math.cos(angle) * r, y0 + y, z0 + math.sin(angle) * r)

    for i in range(sides):
        a, b = 2 * math.pi * i / sides, 2 * math.pi * (i + 1) / sides
        middle = (a + b) / 2
        out = (math.cos(middle), 0, math.sin(middle))
        quad(shape, [at(a, radius, 0), at(b, radius, 0), at(b, radius, height), at(a, radius, height)], material, out, smooth=True)
        quad(shape, [at(a, inner, height), at(b, inner, height), at(b, radius, height), at(a, radius, height)], material, (0, 1, 0))
        quad(shape, [at(a, inner, height), at(b, inner, height), at(b, inner, 0.01), at(a, inner, 0.01)], 'black', (-out[0], 0, -out[2]), smooth=True)
        quad(shape, [at(a, inner, 0.01), at(b, inner, 0.01), (x0, y0 + 0.01, z0)], 'black', (0, 1, 0))
