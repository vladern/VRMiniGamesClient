// Makes .glb files lighter: fewer triangles where the player can't tell, and meshopt compression.
//   cd scripts/models && npm install
//   node lighten.mjs [--far] [--leaves] ../../public/models/volt-bow/yard.glb ...
// --far: for scenery that is only seen from where the players stand. Takes away the detail that is smaller than a pixel from there.
// --leaves: for yard-plants.glb. Far leaves and blades of grass get fewer triangles.
// Only for models that ModelLibrary loads, the one loader with the decoder. Positions stay as floats in the same nodes, so
// code that reads or moves the parts doesn't notice. Run it on a freshly exported model; packed ones are left alone.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { compactPrimitive, prune, quantize, reorder, weld } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import { statSync } from 'node:fs';

/** Heads of the two players, in meters. */
const EYES = [
  [0, 1.6, 0],
  [-1.35, 1.6, 0],
];
/** One pixel of a Quest 3 (25 per degree), in radians. */
const PIXEL_RAD = 0.0007;
/** Players lean and walk a bit: nothing counts as nearer than this. */
const NEAREST_M = 2;
/** From here on, leaves of ivy are flat and blades of grass are one triangle. */
const FLAT_IVY_M = 5;
const PLAIN_GRASS_M = 7;
/** One triangle covers less than the bent blade did. */
const GRASS_WIDER = 1.35;
/** Steps in the size of the model that a corner can be at. */
const GRID = 2 ** 14;
const KEEP = { keepAttributes: true, keepLeaves: true, keepExtras: true };

/** Position of every corner in the world, in meters. */
function worldCorners(node, position) {
  const m = node.getWorldMatrix();
  const p = [];
  const all = new Float32Array(position.getCount() * 3);
  for (let i = 0; i < position.getCount(); i++) {
    position.getElement(i, p);
    for (let k = 0; k < 3; k++) all[i * 3 + k] = m[k] * p[0] + m[4 + k] * p[1] + m[8 + k] * p[2] + m[12 + k];
  }
  return all;
}

const distance = (corners, i) => Math.min(...EYES.map((eye) => Math.hypot(...eye.map((v, k) => corners[i * 3 + k] - v))));

/** Simplifies in rings around the players, each with the error that a pixel has at its distance. */
function dropSubPixelDetail(node, primitive) {
  const position = primitive.getAttribute('POSITION');
  const count = position.getCount();
  const corners = worldCorners(node, position);
  const looks = [
    ['COLOR_0', 0.25],
    ['NORMAL', 0.1],
    ['TEXCOORD_0', 1],
  ].flatMap(([name, weight]) => (primitive.getAttribute(name) ? [{ data: primitive.getAttribute(name), weight }] : []));
  const stride = Math.max(1, looks.reduce((sum, { data }) => sum + data.getElementSize(), 0));
  const values = new Float32Array(count * stride);
  const weights = [];
  for (const { data, weight } of looks) {
    const value = [];
    for (let i = 0; i < count; i++) data.getElement(i, value).forEach((v, k) => (values[i * stride + weights.length + k] = v));
    weights.push(...Array(data.getElementSize()).fill(weight));
  }
  if (!weights.length) weights.push(0);

  const rings = new Map();
  const ringOf = new Map();
  const place = (i) => `${corners[i * 3]},${corners[i * 3 + 1]},${corners[i * 3 + 2]}`;
  const indices = primitive.getIndices().getArray();
  for (let i = 0; i < indices.length; i += 3) {
    const triangle = [...indices.slice(i, i + 3)];
    const far = Math.max(NEAREST_M, Math.min(...triangle.map((corner) => distance(corners, corner))));
    const ring = Math.floor(Math.log2(far / NEAREST_M) * 2);
    if (!rings.has(ring)) rings.set(ring, []);
    rings.get(ring).push(...triangle);
    for (const corner of triangle) ringOf.set(place(corner), ringOf.has(place(corner)) && ringOf.get(place(corner)) !== ring ? null : ring);
  }
  // What two rings share stays, or a crack would open between them.
  const locked = Uint8Array.from({ length: count }, (_, i) => (ringOf.get(place(i)) === null ? 1 : 0));

  const kept = [];
  for (const [ring, triangles] of rings) {
    const error = NEAREST_M * 2 ** (ring / 2) * PIXEL_RAD;
    const [simple] = MeshoptSimplifier.simplifyWithAttributes(new Uint32Array(triangles), corners, 3, values, stride, weights.map((w) => w * error * 8), locked, 0, error, ['ErrorAbsolute']);
    for (const corner of simple) kept.push(corner);
  }
  primitive.getIndices().setArray(new Uint32Array(kept));
}

/** Every leaf is a loose piece. Ivy: two folded squares, 4 triangles. Grass: a square and a tip, 3 triangles. */
function flattenFarLeaves(node, primitive) {
  const position = primitive.getAttribute('POSITION');
  const color = primitive.getAttribute('COLOR_0');
  const corners = worldCorners(node, position);
  const sway = (i) => color.getElement(i, [])[3];
  const first = new Map();
  const same = Array.from({ length: position.getCount() }, (_, i) => {
    const key = position.getElement(i, []).join();
    if (!first.has(key)) first.set(key, i);
    return first.get(key);
  });
  const parent = same.map((_, i) => i);
  const root = (i) => {
    while (parent[i] !== i) i = parent[i] = parent[parent[i]];
    return i;
  };
  const indices = primitive.getIndices().getArray();
  for (let i = 0; i < indices.length; i += 3) for (const j of [1, 2]) parent[root(same[indices[i + j]])] = root(same[indices[i]]);
  const leaves = new Map();
  for (let i = 0; i < indices.length; i += 3) {
    const leaf = root(same[indices[i]]);
    if (!leaves.has(leaf)) leaves.set(leaf, []);
    leaves.get(leaf).push([...indices.slice(i, i + 3)]);
  }

  const kept = [];
  const feet = [];
  for (const triangles of leaves.values()) {
    const points = [...new Set(triangles.flat().map((i) => same[i]))];
    const far = distance(corners, points[0]);
    const outline = triangles.length === 4 && far > FLAT_IVY_M ? outlineOf(triangles, same) : null;
    if (outline?.length === 4) {
      const [a, b, c, d] = outline;
      kept.push(a, b, c, a, c, d);
      continue;
    }
    const [left, right, low, high, tip] = points.sort((a, b) => sway(a) - sway(b));
    if (triangles.length === 3 && points.length === 5 && far > PLAIN_GRASS_M && sway(low) > sway(right) && sway(tip) > sway(high)) {
      kept.push(left, right, tip);
      feet.push([left, right]);
      continue;
    }
    kept.push(...triangles.flat());
  }
  const moved = position.getArray().slice();
  for (const [left, right] of feet) {
    for (let k = 0; k < 3; k++) {
      const middle = (moved[left * 3 + k] + moved[right * 3 + k]) / 2;
      for (const foot of [left, right]) moved[foot * 3 + k] = Math.round(middle + (moved[foot * 3 + k] - middle) * GRASS_WIDER);
    }
  }
  position.setArray(moved);
  primitive.getIndices().setArray(new Uint32Array(kept));
}

/** Corners around a piece, in order: the ends of the edges that only one triangle has. */
function outlineOf(triangles, same) {
  const edges = new Map();
  for (const t of triangles) {
    for (let k = 0; k < 3; k++) {
      const edge = [same[t[k]], same[t[(k + 1) % 3]]].sort((a, b) => a - b).join();
      edges.set(edge, (edges.get(edge) ?? 0) + 1);
    }
  }
  const next = new Map();
  for (const [edge, times] of edges) {
    if (times > 1) continue;
    const [a, b] = edge.split(',').map(Number);
    next.set(a, [...(next.get(a) ?? []), b]);
    next.set(b, [...(next.get(b) ?? []), a]);
  }
  if ([...next.values()].some((ends) => ends.length !== 2)) return null;
  const way = [next.keys().next().value];
  while (way.length < next.size) {
    const step = next.get(way.at(-1)).find((corner) => !way.includes(corner));
    if (step === undefined) return null;
    way.push(step);
  }
  return way;
}

/** Still floats, in the same place to a hair, but with repeated bytes that compress well. */
function snap(primitive) {
  const position = primitive.getAttribute('POSITION');
  const values = position.getArray();
  if (!(values instanceof Float32Array)) return;
  const reach = Math.max(...position.getMin([]).map(Math.abs), ...position.getMax([]).map(Math.abs));
  const step = 2 ** Math.ceil(Math.log2(reach)) / GRID;
  position.setArray(values.map((v) => Math.round(v / step) * step));
}

const triangleCount = (doc) => doc.getRoot().listMeshes().flatMap((mesh) => mesh.listPrimitives()).reduce((sum, p) => sum + p.getIndices().getCount() / 3, 0);

const args = process.argv.slice(2);
const has = (flag) => args.includes(flag);
const files = args.filter((arg) => !arg.startsWith('--'));
await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });

for (const file of files) {
  const doc = await io.read(file);
  if (doc.getRoot().listExtensionsUsed().some(({ extensionName }) => extensionName === EXTMeshoptCompression.EXTENSION_NAME)) {
    console.log(`${file}: already packed`);
    continue;
  }
  const before = { bytes: statSync(file).size, triangles: 0 };
  await doc.transform(prune(KEEP), weld());
  before.triangles = triangleCount(doc);
  for (const node of doc.getRoot().listNodes()) {
    for (const primitive of node.getMesh()?.listPrimitives() ?? []) {
      if (has('--leaves')) flattenFarLeaves(node, primitive);
      if (has('--far')) dropSubPixelDetail(node, primitive);
      compactPrimitive(primitive);
      snap(primitive);
    }
  }
  await doc.transform(prune(KEEP), quantize({ pattern: /^(NORMAL|TEXCOORD_\d|COLOR_0)$/, quantizeNormal: 8, quantizeTexcoord: 14 }), reorder({ encoder: MeshoptEncoder }));
  // Without filters: what the game gets is what was written here, to the last bit.
  doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
  await io.write(file, doc);
  console.log(`${file}: ${before.triangles} -> ${triangleCount(doc)} triangles, ${before.bytes} -> ${statSync(file).size} bytes`);
}
