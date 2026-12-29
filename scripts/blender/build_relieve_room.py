"""Builds the Relieve cinema and bakes its light. No third-party input.

blender -b -P scripts/blender/build_relieve_room.py -- [preview PNG [views]]

Writes `public/relieve/room.bin` (hall, near seat, far seat and the light on each seat) and
`public/relieve/room-light.png`, a light map whose red is the lamps, green the step lights and blue a white
picture on the screen. Every channel keeps the square root of the light, and `room.bin` says what 1 stands for.
The game loads it as WebP: `ffmpeg -i room-light.png -c:v libwebp -quality 96 -preset picture room-light.webp`.
"""
import json
import math
import struct
import sys
from pathlib import Path

import bpy
import bmesh
import numpy as np
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).parent))
from relieve_hall import CEILING, PLAN, hall, seat_places  # noqa: E402
from relieve_seat import seat  # noqa: E402
from relieve_shapes import MATERIALS  # noqa: E402

OUT = Path(__file__).resolve().parents[2] / 'public' / 'relieve'
MAP_SIDE = 2048
#: Steps per metre of the stored positions and texture coordinates.
POSITION_STEPS, UV_STEPS = 2048, 1024
ALBEDO = {
    'leather': (0.105, 0.013, 0.018), 'carpet': (0.024, 0.011, 0.014), 'walnut': (0.15, 0.055, 0.019), 'fabric': (0.034, 0.03, 0.038),
    'brass': (0.5, 0.3, 0.11), 'velvet': (0.004, 0.004, 0.004), 'black': (0.008, 0.008, 0.009), 'plastic': (0.02, 0.02, 0.022),
    'lamp': (0.8, 0.7, 0.6), 'step': (0.8, 0.7, 0.6), 'curtain': (0.16, 0.008, 0.012),
}
WARM = (1.0, 0.72, 0.46)


def to_blender(p):
    return (p[0], -p[2], p[1])


def material(name):
    found = bpy.data.materials.get(name)
    if found:
        return found
    made = bpy.data.materials.new(name)
    made.use_nodes = True
    shader = made.node_tree.nodes['Principled BSDF']
    shader.inputs['Base Color'].default_value = (*ALBEDO[name], 1)
    shader.inputs['Roughness'].default_value = {'leather': 0.42, 'walnut': 0.4, 'brass': 0.3}.get(name, 0.95)
    # Brass counts as matte here, so it gives back light like the rest.
    return made


def add_mesh(shape, name):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata([to_blender(p) for p in shape.vertices], [], shape.faces)
    for index in MATERIALS:
        mesh.materials.append(material(index))
    mesh.polygons.foreach_set('material_index', shape.materials)
    mesh.polygons.foreach_set('use_smooth', shape.smooth)
    layer = mesh.uv_layers.new(name='metres')
    layer.data.foreach_set('uv', np.array([uv for face in shape.uvs for uv in face], dtype=np.float32).ravel())
    work = bmesh.new()
    work.from_mesh(mesh)
    bmesh.ops.remove_doubles(work, verts=work.verts, dist=1e-4)
    bmesh.ops.triangulate(work, faces=[f for f in work.faces if len(f.verts) > 4])
    work.to_mesh(mesh)
    work.free()
    thing = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(thing)
    return thing


def corners(mesh, light_uv=None):
    """The mesh as the graphics chip wants it: every different corner once, and the triangles over them."""
    mesh.calc_loop_triangles()
    count = len(mesh.loops)
    vertex = np.empty(count, np.int32)
    mesh.loops.foreach_get('vertex_index', vertex)
    points = np.empty(len(mesh.vertices) * 3, np.float32)
    mesh.vertices.foreach_get('co', points)
    points = points.reshape(-1, 3)[vertex]
    normals = np.empty(count * 3, np.float32)
    mesh.corner_normals.foreach_get('vector', normals)
    normals = normals.reshape(-1, 3)
    uv = np.empty(count * 2, np.float32)
    mesh.uv_layers['metres'].data.foreach_get('uv', uv)
    kind = np.empty(len(mesh.polygons), np.int32)
    mesh.polygons.foreach_get('material_index', kind)
    owner = np.empty(len(mesh.polygons), np.int32)
    mesh.polygons.foreach_get('loop_total', owner)
    web = lambda v: np.stack([v[:, 0], v[:, 2], -v[:, 1]], 1)
    columns = [
        np.round(web(points) * POSITION_STEPS), np.round(web(normals) * 127), np.repeat(kind, owner)[:, None],
        np.round(uv.reshape(-1, 2) * UV_STEPS),
    ]
    if light_uv is not None:
        columns.append(np.round(np.clip(light_uv, 0, 1) * 65535))
    table = np.concatenate(columns, 1).astype(np.int32)
    unique, back = np.unique(table, axis=0, return_inverse=True)
    triangles = np.empty(len(mesh.loop_triangles) * 3, np.int32)
    mesh.loop_triangles.foreach_get('loops', triangles)
    index = back.ravel()[triangles]
    print(mesh.name, len(unique), 'corners', len(index) // 3, 'triangles')
    return unique, index


def lamp(name, kind, position, energy, group, direction=(0, -1, 0), **options):
    data = bpy.data.lights.new(name, kind)
    data.energy = energy
    data.color = WARM if group != 'film' else (1, 1, 1)
    for key, value in options.items():
        setattr(data, key, value)
    thing = bpy.data.objects.new(name, data)
    thing.location = to_blender(position)
    thing.rotation_euler = Vector(to_blender(direction)).to_track_quat('-Z', 'Y').to_euler()
    bpy.context.collection.objects.link(thing)
    GROUPS[group].append(thing)
    return thing


ONLY = []
GROUPS = {'house': [], 'steps': [], 'film': []}


def add_lights(lamps):
    for position, up in lamps['sconces']:
        lamp('sconce', 'SPOT', position, 60, 'house', (0, up, 0), spot_size=math.radians(125), spot_blend=0.9, shadow_soft_size=0.05)
    for position in lamps['spots']:
        lamp('spot', 'SPOT', position, 85, 'house', spot_size=math.radians(95), spot_blend=1.0, shadow_soft_size=0.06)
    for position, turn in lamps['steps']:
        strip = lamp('step', 'AREA', position, 1.6, 'steps', (0, -1, -0.5), shape='RECTANGLE', size=0.95, size_y=0.02)
        strip.rotation_euler.z += turn
    # A white picture.
    mesh = bpy.data.meshes.new('picture')
    points, faces = [], []
    for i in range(25):
        angle = (i / 24 - 0.5) * 10 / 20
        for y in (1.15, 1.15 + 10 / 1.85):
            points.append(to_blender((20 * math.sin(angle), y, 20 - 20 * math.cos(angle) + 0.02)))
        if i:
            faces.append((i * 2 - 2, i * 2, i * 2 + 1, i * 2 - 1))
    mesh.from_pydata(points, [], faces)
    glow = bpy.data.materials.new('picture')
    glow.use_nodes = True
    nodes, links = glow.node_tree.nodes, glow.node_tree.links
    nodes.clear()
    emission, output = nodes.new('ShaderNodeEmission'), nodes.new('ShaderNodeOutputMaterial')
    links.new(emission.outputs[0], output.inputs[0])
    mesh.materials.append(glow)
    picture = bpy.data.objects.new('picture', mesh)
    bpy.context.collection.objects.link(picture)
    GROUPS['film'].append(picture)


def show_only(group):
    for name, things in GROUPS.items():
        for thing in things:
            thing.hide_render = group is not None and name != group


def prepare_cycles(samples):
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    preferences = bpy.context.preferences.addons['cycles'].preferences
    preferences.compute_device_type = 'OPTIX'
    preferences.get_devices()
    for device in preferences.devices:
        device.use = device.type == 'OPTIX'
    scene.cycles.device = 'GPU'
    scene.cycles.samples = samples
    scene.cycles.use_adaptive_sampling = False
    scene.cycles.max_bounces = 5
    scene.cycles.sample_clamp_indirect = 4
    scene.world = scene.world or bpy.data.worlds.new('none')
    scene.world.use_nodes = True
    scene.world.node_tree.nodes['Background'].inputs[1].default_value = 0


def preview(path, samples=96):
    scene = bpy.context.scene
    prepare_cycles(samples)
    show_only(None)
    scene.cycles.use_denoising = True
    scene.render.resolution_x, scene.render.resolution_y = 1100, 800
    scene.view_settings.exposure = 1.5
    views = {'seat': ((0, 2.45, 10.2), (0, 2.4, 0), 88), 'back': ((-4.6, 3.4, 13.4), (2, 1.6, 3), 80), 'wall': ((1, 2.8, 8), (-6.8, 2.6, 6.5), 75), 'chair': ((0.95, 2.35, 9.35), (0, 1.75, 10.2), 75), 'down': ((0, 2.45, 10.2), (0, 1.2, 9.2), 95)}
    for name, (eye, target, angle) in views.items():
        if ONLY and name not in ONLY:
            continue
        data = bpy.data.cameras.new(name)
        data.angle = math.radians(angle)
        data.clip_start = 0.02
        camera = bpy.data.objects.new(name, data)
        camera.location = to_blender(eye)
        camera.rotation_euler = (Vector(to_blender(target)) - camera.location).to_track_quat('-Z', 'Y').to_euler()
        bpy.context.collection.objects.link(camera)
        scene.camera = camera
        scene.render.filepath = f'{path}-{name}.png'
        bpy.ops.render.render(write_still=True)


def unwrap(thing):
    mesh = thing.data
    layer = mesh.uv_layers.new(name='light')
    mesh.uv_layers.active = layer
    bpy.context.view_layer.objects.active = thing
    thing.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(80), island_margin=0.0012, area_weight=0, correct_aspect=False)
    bpy.ops.object.mode_set(mode='OBJECT')
    values = np.empty(len(mesh.loops) * 2, np.float32)
    mesh.uv_layers['light'].data.foreach_get('uv', values)
    return values.reshape(-1, 2)


def bake_hall(thing, samples):
    """One picture with the three lights."""
    prepare_cycles(samples)
    scene = bpy.context.scene
    result = np.zeros((MAP_SIDE, MAP_SIDE, 3), np.float32)
    image = bpy.data.images.new('light', MAP_SIDE, MAP_SIDE, float_buffer=True, is_data=True)
    for slot in thing.data.materials:
        node = slot.node_tree.nodes.new('ShaderNodeTexImage')
        node.image = image
        slot.node_tree.nodes.active = node
    bpy.ops.object.select_all(action='DESELECT')
    thing.select_set(True)
    bpy.context.view_layer.objects.active = thing
    for channel, group in enumerate(GROUPS):
        show_only(group)
        bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, margin=6, use_clear=True)
        smooth = denoise(image, scene)
        result[:, :, channel] = smooth.mean(axis=2)
        print('baked', group, flush=True)
    return result


def denoise(image, scene):
    """Cleans the noise with the denoiser that comes with Blender (Open Image Denoise)."""
    folder = Path(bpy.app.tempdir)
    scene.use_nodes = True
    tree = scene.node_tree
    tree.nodes.clear()
    source = tree.nodes.new('CompositorNodeImage')
    source.image = image
    clean = tree.nodes.new('CompositorNodeDenoise')
    clean.prefilter = 'NONE'
    output = tree.nodes.new('CompositorNodeOutputFile')
    output.base_path = str(folder)
    output.format.file_format = 'OPEN_EXR'
    output.format.color_depth = '32'
    output.file_slots[0].path = 'clean'
    tree.links.new(source.outputs[0], clean.inputs[0])
    tree.links.new(clean.outputs[0], output.inputs[0])
    before = (scene.render.engine, scene.render.resolution_x, scene.render.resolution_y, scene.render.resolution_percentage)
    scene.render.engine = 'BLENDER_WORKBENCH'
    scene.render.resolution_x = scene.render.resolution_y = MAP_SIDE
    scene.render.resolution_percentage = 100
    if not scene.camera:
        scene.camera = bpy.data.objects.new('none', bpy.data.cameras.new('none'))
        bpy.context.collection.objects.link(scene.camera)
    bpy.ops.render.render()
    scene.render.engine, scene.render.resolution_x, scene.render.resolution_y, scene.render.resolution_percentage = before
    scene.use_nodes = False
    made = bpy.data.images.load(str(next(folder.glob('clean*.exr'))))
    made.colorspace_settings.name = 'Non-Color'
    values = np.empty(MAP_SIDE * MAP_SIDE * 4, np.float32)
    made.pixels.foreach_get(values)
    bpy.data.images.remove(made)
    return values.reshape(MAP_SIDE, MAP_SIDE, 4)[:, :, :3]


def bake_seats(table, index, places, samples):
    """The light on every corner of every seat."""
    prepare_cycles(samples)
    points = table[:, :3] / POSITION_STEPS
    count = len(points)
    everything = []
    for x, y, z, turn in places:
        c, s = math.cos(turn), math.sin(turn)
        everything.append(np.stack([points[:, 0] * c + points[:, 2] * s + x, points[:, 1] + y, points[:, 2] * c - points[:, 0] * s + z], 1))
    web = np.concatenate(everything)
    mesh = bpy.data.meshes.new('seats to bake')
    triangles = np.concatenate([index.reshape(-1, 3) + count * i for i in range(len(places))])
    mesh.from_pydata(np.stack([web[:, 0], -web[:, 2], web[:, 1]], 1).tolist(), [], triangles.tolist())
    mesh.polygons.foreach_set('use_smooth', [True] * len(mesh.polygons))
    for name in MATERIALS:
        mesh.materials.append(material(name))
    mesh.polygons.foreach_set('material_index', np.tile(table[index.reshape(-1, 3)[:, 0], 6], len(places)))
    colors = mesh.color_attributes.new('light', 'FLOAT_COLOR', 'POINT')
    mesh.color_attributes.active_color = colors
    thing = bpy.data.objects.new('seats to bake', mesh)
    bpy.context.collection.objects.link(thing)
    bpy.ops.object.select_all(action='DESELECT')
    thing.select_set(True)
    bpy.context.view_layer.objects.active = thing
    result = np.zeros((len(places), count, 3), np.float32)
    for channel, group in enumerate(GROUPS):
        show_only(group)
        bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, target='VERTEX_COLORS')
        values = np.empty(len(places) * count * 4, np.float32)
        colors.data.foreach_get('color', values)
        result[:, :, channel] = values.reshape(len(places), count, 4)[:, :, :3].mean(axis=2)
        print('baked seats', group, flush=True)
    bpy.data.objects.remove(thing)
    return result


def write(parts, header):
    """A line of JSON that says where each array is, padded to 4 bytes, and the arrays."""
    body = b''
    header['arrays'] = {}
    for name, array in parts.items():
        body += b'\0' * (-len(body) % 4)
        header['arrays'][name] = {'type': array.dtype.name, 'start': len(body), 'length': int(array.size)}
        body += array.tobytes()
    text = json.dumps(header, separators=(',', ':')).encode()
    text += b' ' * (-len(text) % 4)
    (OUT / 'room.bin').write_bytes(struct.pack('<I', len(text)) + text + body)


def arrays(name, table, index):
    kind = np.uint16 if len(table) < 65536 else np.uint32
    # Four values each, as graphics chips like them. The material goes with the normal.
    position = np.concatenate([table[:, :3], np.zeros((len(table), 1), np.int32)], 1).astype(np.int16)
    parts = {f'{name}Position': position, f'{name}Normal': table[:, 3:7].astype(np.int8), f'{name}Uv': table[:, 7:9].astype(np.int16), f'{name}Index': index.astype(kind)}
    if table.shape[1] > 9:
        parts[f'{name}LightUv'] = table[:, 9:11].astype(np.uint16)
    return parts


def main():
    args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    bpy.ops.wm.read_factory_settings(use_empty=True)
    shape, lamps = hall()
    room = add_mesh(shape, 'hall')
    places = seat_places()
    near, far = add_mesh(seat(True), 'near seat'), add_mesh(seat(False), 'far seat')
    near.hide_render = far.hide_render = True
    seats = []
    for x, y, z, turn in places:
        copy = bpy.data.objects.new('seat', near.data)
        copy.location = to_blender((x, y, z))
        copy.rotation_euler.z = turn
        bpy.context.collection.objects.link(copy)
        seats.append(copy)
    add_lights(lamps)
    if args:
        ONLY.extend(args[1:])
        preview(args[0])
        return
    OUT.mkdir(exist_ok=True)
    light_uv = unwrap(room)
    print('unwrapped', flush=True)
    hall_table, hall_index = corners(room.data, light_uv)
    light = bake_hall(room, 512)
    parts = arrays('hall', hall_table, hall_index)
    shades = {}
    for copy in seats:
        copy.hide_render = True
    for name, thing in (('near', near), ('far', far)):
        table, index = corners(thing.data)
        parts |= arrays(name, table, index)
        shades[name] = bake_seats(table, index, places, 512)
    # Lamps would leave the rest of the picture too dark if 1 stood for the brightest spot.
    most = [float(np.percentile(light[:, :, c][light[:, :, c] > 0], 99.5)) for c in range(3)]
    pack = lambda values: np.round(np.sqrt(np.clip(values / np.array(most, np.float32), 0, 1)) * 255).astype(np.uint8)
    for name, values in shades.items():
        packed = pack(values)
        parts[f'{name}Light'] = np.concatenate([packed, np.full((*packed.shape[:2], 1), 255, np.uint8)], 2)
    picture = bpy.data.images.new('out', MAP_SIDE, MAP_SIDE, is_data=True)
    pixels = np.ones((MAP_SIDE, MAP_SIDE, 4), np.float32)
    pixels[:, :, :3] = pack(light) / 255
    picture.pixels.foreach_set(pixels.ravel())
    picture.filepath_raw = str(OUT / 'room-light.png')
    picture.file_format = 'PNG'
    picture.save()
    seats_at = np.array(places, np.float32)
    parts['seatPlaces'] = seats_at
    write(parts, {'plan': PLAN, 'ceiling': CEILING, 'positionSteps': POSITION_STEPS, 'uvSteps': UV_STEPS, 'materials': MATERIALS, 'lightMost': most, 'seats': len(places)})
    print('done', most)


main()
