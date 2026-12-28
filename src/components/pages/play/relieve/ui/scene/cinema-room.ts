import type { Mesh, Texture } from 'three';
import { mergeBoxes } from './merge-boxes';
import type { Box } from './merge-boxes.types';
import { SCREEN } from './screen-shape';
import { THREE } from './three';

const ROW_DEPTH = 1.25;
const STEP = 0.32;
const ROWS_AHEAD = 5;
const ROWS_BEHIND = 3;
const SEATS_PER_SIDE = 6;
const SEAT_WIDTH = 0.66;
const HALF_WIDTH = 6.6;
const CEILING = 5.6;
const LEATHER = 0x6b2028;

const VERTEX = /* glsl */ `
in vec3 tint;
out vec3 vTint;
out vec3 vPosition;
out vec3 vNormal;
void main() {
  vTint = tint;
  vPosition = position;
  vNormal = normal;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const FRAGMENT = /* glsl */ `
precision highp float;
uniform sampler2D screenLight;
uniform vec3 screenCenter;
uniform vec2 screenSize;
in vec3 vTint;
in vec3 vPosition;
in vec3 vNormal;
out vec4 color;
void main() {
  vec3 normal = normalize(vNormal);
  vec2 facing = clamp((vPosition.xy - screenCenter.xy) / screenSize + 0.5, 0.0, 1.0);
  vec3 film = textureLod(screenLight, facing, 0.0).rgb;
  vec3 ray = screenCenter + vec3((facing - 0.5) * screenSize * 0.6, 0.0) - vPosition;
  float distance2 = dot(ray, ray);
  float received = max(0.0, dot(normal, ray) / sqrt(distance2) * 0.8 + 0.2) * screenSize.x * screenSize.y / (3.14 * distance2 + screenSize.x * screenSize.y);
  float warm = 0.012 + 0.012 * max(0.0, normal.y);
  vec3 light = vTint * (film * received * 1.5 + vec3(1.0, 0.75, 0.5) * warm);
  color = vec4(pow(light, vec3(1.0 / 2.2)), 1.0);
}`;

const seat = (x: number, y: number, z: number): Box[] => [
  { size: [0.52, 0.16, 0.5], center: [x, y + 0.4, z], tint: LEATHER },
  { size: [0.52, 0.72, 0.13], center: [x, y + 0.76, z + 0.3], tint: LEATHER },
  { size: [0.08, 0.1, 0.46], center: [x + SEAT_WIDTH / 2, y + 0.6, z + 0.02], tint: 0x2a1a14 },
];

/** Phase 0 room: real measurements and the light of the film, in a single draw call. Not the final look. */
export function createCinemaRoom(screenLight: Texture, aspect: number): Mesh {
  const front = -SCREEN.distance - 0.6;
  const back = (ROWS_BEHIND + 1) * ROW_DEPTH;
  const floor = -ROWS_AHEAD * STEP;
  const depth = back - front;
  const middle = (back + front) / 2;
  const height = CEILING - floor;
  const wall = 0x4a3a33;
  const parts: Box[] = [
    { size: [HALF_WIDTH * 2, 0.2, depth], center: [0, floor - 0.1, middle], tint: 0x3a2c30 },
    { size: [HALF_WIDTH * 2, 0.2, depth], center: [0, CEILING + 0.1, middle], tint: 0x2a2a2e },
    { size: [0.2, height, depth], center: [-HALF_WIDTH - 0.1, floor + height / 2, middle], tint: wall },
    { size: [0.2, height, depth], center: [HALF_WIDTH + 0.1, floor + height / 2, middle], tint: wall },
    { size: [HALF_WIDTH * 2, height, 0.2], center: [0, floor + height / 2, back + 0.1], tint: wall },
    { size: [HALF_WIDTH * 2, height, 0.2], center: [0, floor + height / 2, front - 0.1], tint: 0x101012 },
  ];
  for (let row = -ROWS_AHEAD + 1; row <= ROWS_BEHIND; row++) {
    const y = row * STEP;
    const z = row * ROW_DEPTH;
    parts.push({ size: [HALF_WIDTH * 2, y - floor, ROW_DEPTH], center: [0, (y + floor) / 2, z], tint: 0x3a2c30 });
    for (let i = -SEATS_PER_SIDE; i <= SEATS_PER_SIDE; i++) parts.push(...seat(i * SEAT_WIDTH, y, z));
  }
  const geometry = mergeBoxes(parts);
  const material = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    uniforms: {
      screenLight: { value: screenLight },
      screenCenter: { value: new THREE.Vector3(0, SCREEN.centerY, -SCREEN.distance) },
      screenSize: { value: [SCREEN.width, SCREEN.width / aspect] },
    },
  });
  return new THREE.Mesh(geometry, material);
}
