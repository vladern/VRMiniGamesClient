import type { BufferGeometry } from 'three';
import { joined, painted } from '../snacks/shape-parts';
import type { Colour } from '../snacks/shape-parts.types';
import { THREE } from '../three';

const PAPER = [0.8, 0.8, 0.78] as const;
const RED = [0.75, 0.02, 0.03] as const;
const CYAN = [0.02, 0.5, 0.7] as const;
const SHIRT = [0.045, 0.05, 0.085] as const;
const DARK = [0.012, 0.008, 0.012] as const;

export function ball(sizes: Colour, at: Colour, colour: Colour, faces = 24): BufferGeometry {
  return painted(new THREE.SphereGeometry(1, faces, Math.round(faces * 0.7)).scale(...sizes).translate(...at), colour);
}

const box = (sizes: Colour, at: Colour, colour: Colour): BufferGeometry => painted(new THREE.BoxGeometry(...sizes).translate(...at), colour);

const darker = ([r, g, b]: Colour): Colour => [r * 0.45, g * 0.45, b * 0.45];

/** A round head with paper 3D glasses. The eyes are at the origin and look to -z. */
export function headShape(colour: Colour): BufferGeometry {
  return joined([
    ball([0.1, 0.125, 0.112], [0, 0.005, 0.085], colour, 32),
    ball([0.022, 0.03, 0.014], [-0.1, -0.005, 0.09], colour, 12),
    ball([0.022, 0.03, 0.014], [0.1, -0.005, 0.09], colour, 12),
    ball([0.016, 0.015, 0.018], [0, -0.034, -0.026], colour, 12),
    // The frame, its two lenses and its arms.
    box([0.158, 0.054, 0.004], [0, 0.002, -0.03], PAPER),
    box([0.058, 0.036, 0.004], [-0.039, 0.002, -0.0335], RED),
    box([0.058, 0.036, 0.004], [0.039, 0.002, -0.0335], CYAN),
    box([0.004, 0.02, 0.13], [-0.0995, 0.008, 0.032], PAPER),
    box([0.004, 0.02, 0.13], [0.0995, 0.008, 0.032], PAPER),
    box([0.042, 0.054, 0.004], [-0.0795, 0.002, -0.03], PAPER),
    box([0.042, 0.054, 0.004], [0.0795, 0.002, -0.03], PAPER),
  ]);
}

/** It gets taller as they talk louder. */
export function mouthShape(): BufferGeometry {
  return ball([0.028, 0.02, 0.012], [0, 0, 0], DARK, 16);
}

/** Neck, shoulders and chest. The eyes are at the origin. */
export function bodyShape(colour: Colour): BufferGeometry {
  const outline = [[0.0, -0.13], [0.05, -0.135], [0.062, -0.15], [0.13, -0.17], [0.19, -0.205], [0.222, -0.27], [0.225, -0.38], [0.21, -0.55], [0.2, -0.72], [0.0, -0.72]].map(([x, y]) => new THREE.Vector2(x, y)).reverse();
  return joined([
    painted(new THREE.CylinderGeometry(0.045, 0.055, 0.1, 16, 1, true).translate(0, -0.12, 0.09), colour),
    painted(new THREE.LatheGeometry(outline, 28).scale(1, 1, 0.62).translate(0, 0, 0.1), SHIRT),
    // A stripe of their own colour across the chest.
    painted(new THREE.CylinderGeometry(0.2275, 0.2275, 0.035, 28, 1, true).scale(1, 1, 0.62).translate(0, -0.34, 0.1), colour),
  ]);
}

/** A mitten. `side` is -1 for the left one. */
export function handShape(colour: Colour, side: number): BufferGeometry {
  return joined([
    ball([0.036, 0.024, 0.055], [0, 0, -0.02], colour, 16),
    ball([0.014, 0.014, 0.03], [-side * 0.034, 0.008, -0.03], colour, 10),
    painted(new THREE.CylinderGeometry(0.032, 0.036, 0.045, 16).rotateX(Math.PI / 2).translate(0, 0, 0.05), darker(colour)),
  ]);
}
