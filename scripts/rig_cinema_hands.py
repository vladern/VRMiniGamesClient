"""Gives the hands of Volt Cinema their bones and closes their wrists.

Run: python scripts/rig_cinema_hands.py FOLDER_WITH_THE_BARE_HANDS public/relieve/people   (needs numpy, scipy and Pillow)

The bare hands are the ones of commit 5e41cf9: one mesh each, open at the wrist. Each hand comes out as one skinned mesh
with the bones that ui/scene/company/hand-rig.ts moves: palm, and three for each finger from the knuckle to the tip, named
index1, index2, index3... Every bone has the finger along its -Z and the back of the hand along its +Y.
"""
import io
import json
import struct
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy.spatial.transform import Rotation

PEOPLE = ["alien", "bulldog", "cat", "chameleon", "robot", "wolf"]
# Joints and tip of each finger in x and z, in metres from the wrist. All the hands share them: they are where the robot has its hinges painted.
FINGERS = {
    "thumb": [(0.040, -0.018), (0.056, -0.044), (0.0655, -0.069), (0.072, -0.094)],
    "index": [(0.032, -0.080), (0.037, -0.111), (0.041, -0.133), (0.0425, -0.145)],
    "middle": [(0.0065, -0.082), (0.0065, -0.119), (0.0065, -0.143), (0.0065, -0.157)],
    "ring": [(-0.019, -0.0786), (-0.022, -0.112), (-0.023, -0.137), (-0.0235, -0.150)],
    "little": [(-0.044, -0.074), (-0.0485, -0.0987), (-0.051, -0.1175), (-0.0525, -0.128)],
}
BONES = ["palm"] + [f"{name}{i}" for name in FINGERS for i in (1, 2, 3)]
# Metres around a joint in which the skin passes from one bone to the next.
SOFT = {1: 0.011, 2: 0.0065, 3: 0.005}
# How sharp the border between two fingers is, in metres.
BORDER = 0.0035
# Longest edge of a finger. The bare hands have long triangles there, which would fold like paper.
EDGE = 0.008
# Free corner of every picture, in pixels, for what closes the wrist.
LINING = (392, 6, 176, 70)
# From the edge of the cuff inwards, in metres from it, and how far out of the wrist. First the cuff, rolled, and then the lining.
ROLL = [(0.0005, 0.0018), (0.0018, 0.0026), (0.0032, 0.0016)]
PLUG = [(0.0032, 0.0016), (0.0038, 0.0006), (0.0052, 0.0022), (0.0078, 0.0046), (0.0108, 0.0062)]
MIDDLE = 0.0066

COUNTS = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4, "MAT4": 16}


def read(path: Path):
    data = path.read_bytes()
    length = struct.unpack("<I", data[12:16])[0]
    gltf, body = json.loads(data[20:20 + length]), data[28 + length:]
    if gltf.get("skins"):
        sys.exit(f"{path} already has bones: start from the bare hand")
    (prim,) = gltf["meshes"][0]["primitives"]

    def values(index: int) -> np.ndarray:
        acc = gltf["accessors"][index]
        view = gltf["bufferViews"][acc["bufferView"]]
        kind = {5126: "<f4", 5123: "<u2", 5125: "<u4"}[acc["componentType"]]
        start = view.get("byteOffset", 0) + acc.get("byteOffset", 0)
        return np.frombuffer(body, kind, acc["count"] * COUNTS[acc["type"]], start).reshape(acc["count"], -1)

    view = gltf["bufferViews"][gltf["images"][0]["bufferView"]]
    picture = Image.open(io.BytesIO(body[view["byteOffset"]:view["byteOffset"] + view["byteLength"]])).convert("RGB")
    at = prim["attributes"]
    return [values(at[k]).astype(float) for k in ("POSITION", "NORMAL", "TEXCOORD_0")], values(prim["indices"]).reshape(-1, 3).astype(int), picture, gltf["materials"]


def split_long(points, normals, uvs, faces):
    """Halves the long edges of the fingers. It only looks at positions, so both sides of a seam split alike."""
    rows = [np.hstack([points, normals, uvs])]
    data = rows[0]
    for _ in range(6):
        pos = data[:, :3]
        knuckles = np.minimum(pos[:, 2] + 0.060, np.where(pos[:, 0] > 0.036, pos[:, 2] + 0.012, 1))
        middle, new, out = {}, [], []

        def halve(a, b):
            key = (min(a, b), max(a, b))
            if key not in middle:
                long = np.linalg.norm(pos[a] - pos[b]) > EDGE and min(knuckles[a], knuckles[b]) < 0
                middle[key] = len(data) + len(new) if long else None
                if long:
                    new.append((data[a] + data[b]) / 2)
            return middle[key]

        for a, b, c in faces:
            ab, bc, ca = halve(a, b), halve(b, c), halve(c, a)
            cut = [x is not None for x in (ab, bc, ca)]
            if not any(cut):
                out.append((a, b, c))
            elif all(cut):
                out += [(a, ab, ca), (ab, b, bc), (ca, bc, c), (ab, bc, ca)]
            else:
                while not (cut[0] and not cut[2]):
                    (a, b, c), (ab, bc, ca) = (b, c, a), (bc, ca, ab)
                    cut = [x is not None for x in (ab, bc, ca)]
                out += [(a, ab, c), (ab, b, bc), (ab, bc, c)] if cut[1] else [(a, ab, c), (ab, b, c)]
        if not new:
            break
        data, faces = np.vstack([data, new]), np.array(out)
    normals = data[:, 3:6] / np.linalg.norm(data[:, 3:6], axis=1, keepdims=True)
    return data[:, :3], normals, data[:, 6:], faces


def weld(points):
    _, same = np.unique(np.round(points, 5), axis=0, return_inverse=True)
    return same.ravel()


def rim_of(points, faces):
    """The open edge of the cuff, in order: the two points of each side, as its own triangle has them."""
    same = weld(points)
    sides = {(same[f[i]], same[f[(i + 1) % 3]]): (f[i], f[(i + 1) % 3]) for f in faces for i in range(3)}
    follow = {a: (b, pair) for (a, b), pair in sides.items() if a != b and (b, a) not in sides}
    start = spot = next(iter(follow))
    ring = []
    while True:
        spot, pair = follow.pop(spot)
        ring.append(pair)
        if spot == start:
            break
    assert not follow, "the hand has more than one hole"
    return ring


def close_wrist(points, normals, uvs, faces, size):
    """Rolls the edge of the cuff inwards and plugs it."""
    ring = rim_of(points, faces)
    edge = points[[i for i, _ in ring]]
    centre, half = (edge.max(0) + edge.min(0)) / 2, (edge.max(0) - edge.min(0)) / 2
    px, py, pw, ph = LINING
    new, spots, added = [], [], []

    def spot_at(i, inset, out):
        x, y = centre[:2] + (points[i, :2] - centre[:2]) * (half[:2] - inset) / half[:2]
        return np.array([x, y, centre[2] + out])

    def lining_at(place):
        across, up = (place[:2] - centre[:2]) / half[:2] * 0.49
        return np.array([(px + pw * (0.5 + across)) / size[0], (py + ph * (0.5 - up)) / size[1]])

    def strip(one, two, on_lining):
        # Each side has its own points: the picture jumps from the back of the hand to the palm somewhere.
        for a, b in ring:
            first = len(points) + len(new)
            for i, step in ((a, one), (b, one), (a, two), (b, two)):
                new.append(spot_at(i, *step))
                spots.append(lining_at(new[-1]) if on_lining else uvs[i])
            added.extend([(first + 1, first, first + 2), (first + 1, first + 2, first + 3)])

    for steps, on_lining in (([(0, 0), *ROLL], False), (PLUG, True)):
        for one, two in zip(steps, steps[1:]):
            strip(one, two, on_lining)
    middle = np.array([centre[0], centre[1], centre[2] + MIDDLE])
    for a, b in ring:
        first = len(points) + len(new)
        new.extend([spot_at(b, *PLUG[-1]), spot_at(a, *PLUG[-1]), middle])
        spots.extend(lining_at(place) for place in new[-3:])
        added.append((first, first + 1, first + 2))

    # Smooth normals for what is new.
    first_new = len(points)
    points, uvs, added = np.vstack([points, new]), np.vstack([uvs, spots]), np.array(added)
    same = weld(points)
    sums = np.zeros_like(points)
    flat = np.cross(points[added[:, 1]] - points[added[:, 0]], points[added[:, 2]] - points[added[:, 0]])
    for i in range(3):
        np.add.at(sums, same[added[:, i]], flat)
    fresh = sums[same[first_new:]]
    assert fresh[:, 2].sum() > 0, "the plug looks inwards"
    normals = np.vstack([normals, fresh / np.maximum(np.linalg.norm(fresh, axis=1, keepdims=True), 1e-12)])
    return points, normals, uvs, np.vstack([faces, added])


def smooth(x):
    x = np.clip(x, 0, 1)
    return x * x * (3 - 2 * x)


def weights_of(points, faces):
    """How much each bone moves each point."""
    flat = points[:, [0, 2]]
    near, along = [], []
    for joints in FINGERS.values():
        joints = np.array(joints)
        best, length = np.full(len(flat), np.inf), 0.0
        where = np.zeros(len(flat))
        for i, (a, b) in enumerate(zip(joints, joints[1:])):
            way = b - a
            size = np.linalg.norm(way)
            t = (flat - a) @ way / size
            inside = np.clip(t, -np.inf if i == 0 else 0, np.inf if i == 2 else size)
            far = np.linalg.norm(flat - a - np.outer(np.clip(t, 0, size), way / size), axis=1)
            closer = far < best
            best, where = np.where(closer, far, best), np.where(closer, length + inside, where)
            length += size
        near.append(best)
        along.append(where)
    near, along = np.array(near), np.array(along)
    share = np.exp(-(near - near.min(0)) / BORDER)
    share /= share.sum(0)
    weights = np.zeros((len(points), len(BONES)))
    for f, joints in enumerate(FINGERS.values()):
        joints = np.array(joints)
        ends = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(joints, axis=0), axis=1))])
        wide = 1.5 if f == 0 else 1
        past = [smooth((along[f] - ends[i]) / (2 * SOFT[i + 1] * wide) + 0.5) for i in range(3)]
        # The ball of the thumb goes with it, and the middle of the palm stays.
        past[0] = past[0] * (smooth((0.045 - near[f]) / 0.022) if f == 0 else 1)
        for i in range(3):
            weights[:, 1 + f * 3 + i] = share[f] * past[0] * (past[i] if i else 1) * (1 - (past[i + 1] if i < 2 else 0))
    # A little smoothing over the skin.
    same = weld(points)
    count = same.max() + 1
    welded = np.zeros((count, len(BONES)))
    welded[same] = weights
    pairs = np.unique(np.sort(np.vstack([same[faces[:, [0, 1]]], same[faces[:, [1, 2]]], same[faces[:, [2, 0]]]]), axis=1), axis=0)
    for _ in range(3):
        total, number = np.zeros_like(welded), np.zeros(count)
        for a, b in (pairs.T, pairs.T[::-1]):
            np.add.at(total, a, welded[b])
            np.add.at(number, a, 1)
        welded = 0.5 * welded + 0.5 * total / np.maximum(number, 1)[:, None]
    weights = welded[same]
    # The cuff is not skin.
    weights *= smooth((0.004 - points[:, 2]) / 0.012)[:, None]
    weights[:, 0] = 1 - weights[:, 1:].sum(1)
    chosen = np.argsort(-weights, axis=1)[:, :4]
    strong = np.take_along_axis(weights, chosen, 1)
    return chosen, strong / strong.sum(1, keepdims=True)


def paint_lining(picture: Image.Image, person: str) -> Image.Image:
    """What is seen from behind: the robot has a cover with bolts, and the others the lining of their sleeve."""
    x, y, w, h = LINING
    spot = np.asarray(picture)[y:y + h, x:x + w]
    assert spot.max() == 0, "that corner of the picture is not free"
    cuff = np.asarray(picture)[462:482, 190:290].reshape(-1, 3).mean(0)
    big = 4
    yy, xx = np.mgrid[0:h * big, 0:w * big]
    nx, ny = (xx / (w * big) - 0.5) * 2, (yy / (h * big) - 0.5) * 2
    out = np.hypot(nx, ny)
    rng = np.random.default_rng(3)
    if person == "robot":
        base = np.array([92, 94, 96.0])
        shade = 0.80 + 0.22 * (-ny) + 0.05 * np.sin(out * 120)
        shade = np.where(np.abs(out - 0.52) < 0.025, 0.35, shade)
        shade = np.where(np.abs(out - 0.49) < 0.012, 1.25, shade)
    else:
        base = cuff * 0.72 + 12
        weave = 0.07 * np.sin(xx * 0.8) * np.sin(yy * 0.8) + rng.normal(0, 0.03, out.shape)
        shade = 0.9 + weave
    # Darker where it goes into the cuff.
    edge = nx ** 2 / 0.79 + ny ** 2 / 0.53
    shade = shade * (1 - 0.55 * smooth((edge - 0.72) / 0.28))
    image = Image.fromarray(np.clip(base * shade[..., None], 0, 255).astype(np.uint8))
    if person == "robot":
        draw = ImageDraw.Draw(image)
        for k in range(8):
            angle = (k + 0.5) * np.pi / 4
            cx, cy = (0.5 + 0.335 * np.cos(angle)) * w * big, (0.5 + 0.335 * np.sin(angle)) * h * big
            # Round on the hand, where the cover is wider than in the picture.
            for r, tone in ((11, 38), (9, 150), (5, 105)):
                draw.ellipse((cx - r, cy - r, cx + r, cy + r), fill=(tone, tone + 1, tone + 3))
    picture = picture.copy()
    picture.paste(image.filter(ImageFilter.GaussianBlur(1)).resize((w, h), Image.LANCZOS), (x, y))
    return picture


def nodes_of():
    """The bones, each from its parent, and how to get back from where they rest."""
    nodes, backs = [{"name": "palm", "children": []}], [np.eye(4)]
    for name, joints in FINGERS.items():
        parent = np.eye(4)
        nodes[0]["children"].append(len(nodes))
        for i in range(3):
            (ax, az), (bx, bz) = joints[i], joints[i + 1]
            rest = np.eye(4)
            rest[:3, :3] = Rotation.from_rotvec([0, np.arctan2(-(bx - ax), -(bz - az)), 0]).as_matrix()
            rest[:3, 3] = [ax, 0, az]
            local = np.linalg.inv(parent) @ rest
            node = {"name": f"{name}{i + 1}", "translation": local[:3, 3].tolist(), "rotation": Rotation.from_matrix(local[:3, :3]).as_quat().tolist()}
            if i < 2:
                node["children"] = [len(nodes) + 1]
            nodes.append(node)
            backs.append(np.linalg.inv(rest))
            parent = rest
    return nodes, np.array(backs)


def bytes_of(strong):
    """The shares as bytes, which still have to add up to the whole."""
    rounded = np.round(strong * 255).astype(int)
    rounded[:, 0] += 255 - rounded.sum(1)
    return rounded.astype("u1")


def write(path: Path, person, points, normals, uvs, faces, chosen, strong, picture, materials):
    nodes, backs = nodes_of()
    body, views, accessors = bytearray(), [], []

    def view(data: bytes, **more) -> int:
        body.extend(b"\0" * (-len(body) % 4))
        views.append({"buffer": 0, "byteOffset": len(body), "byteLength": len(data), **more})
        body.extend(data)
        return len(views) - 1

    def add(values: np.ndarray, kind: str, component: int, target=None, **more) -> int:
        spot = view(values.tobytes(), **({"target": target} if target else {}))
        accessors.append({"bufferView": spot, "componentType": component, "count": len(values), "type": kind, **more})
        return len(accessors) - 1

    place = points.astype("<f4")
    attributes = {
        "POSITION": add(place, "VEC3", 5126, 34962, min=place.min(0).tolist(), max=place.max(0).tolist()),
        "NORMAL": add(normals.astype("<f4"), "VEC3", 5126, 34962),
        "TEXCOORD_0": add(uvs.astype("<f4"), "VEC2", 5126, 34962),
        "JOINTS_0": add(chosen.astype("u1"), "VEC4", 5121, 34962),
        "WEIGHTS_0": add(bytes_of(strong), "VEC4", 5121, 34962, normalized=True),
    }
    indices = add(faces.astype("<u2").reshape(-1), "SCALAR", 5123, 34963)
    back = add(backs.transpose(0, 2, 1).astype("<f4"), "MAT4", 5126)
    webp = io.BytesIO()
    picture.save(webp, "WEBP", quality=92, method=6)
    image = view(webp.getvalue())
    gltf = {
        "asset": {"version": "2.0", "generator": "rig_cinema_hands.py"},
        "extensionsUsed": ["EXT_texture_webp"],
        "extensionsRequired": ["EXT_texture_webp"],
        "scene": 0,
        "scenes": [{"nodes": [len(nodes), 0]}],
        "nodes": [*nodes, {"name": "hand", "mesh": 0, "skin": 0}],
        "skins": [{"joints": list(range(len(BONES))), "inverseBindMatrices": back, "skeleton": 0}],
        "meshes": [{"name": "hand", "primitives": [{"attributes": attributes, "indices": indices, "material": 0}]}],
        "materials": materials,
        "textures": [{"sampler": 0, "extensions": {"EXT_texture_webp": {"source": 0}}}],
        "samplers": [{"magFilter": 9729, "minFilter": 9987}],
        "images": [{"bufferView": image, "mimeType": "image/webp", "name": person}],
        "accessors": accessors,
        "bufferViews": views,
    }
    body.extend(b"\0" * (-len(body) % 4))
    gltf["buffers"] = [{"byteLength": len(body)}]
    text = json.dumps(gltf, separators=(",", ":")).encode()
    text += b" " * (-len(text) % 4)
    total = 28 + len(text) + len(body)
    path.write_bytes(struct.pack("<4sII", b"glTF", 2, total) + struct.pack("<I4s", len(text), b"JSON") + text + struct.pack("<I4s", len(body), b"BIN\0") + body)
    print(f"{path.name}: {len(points)} points, {len(faces)} triangles, {total // 1024} KB")


def main(source: Path, target: Path) -> None:
    for person in PEOPLE:
        (points, normals, uvs), faces, picture, materials = read(source / f"{person}-hand.glb")
        points, normals, uvs, faces = split_long(points, normals, uvs, faces)
        points, normals, uvs, faces = close_wrist(points, normals, uvs, faces, picture.size)
        chosen, strong = weights_of(points, faces)
        write(target / f"{person}-hand.glb", person, points, normals, uvs, faces, chosen, strong, paint_lining(picture, person), materials)


if __name__ == "__main__":
    main(Path(sys.argv[1]), Path(sys.argv[2]))
