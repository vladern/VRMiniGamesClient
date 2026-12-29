import type { BufferGeometry } from 'three';
import type { HatName } from '../../../domain/company/company.types';
import { joined, painted, striped } from '../snacks/shape-parts';
import type { Colour } from '../snacks/shape-parts.types';
import { popcornShape } from '../snacks/snack-shapes';
import { THREE } from '../three';
import type { HatShape } from './hat-shapes.types';
import { ball } from './person-shapes';

const BLACK = [0.02, 0.018, 0.022] as const;
const RED = [0.6, 0.015, 0.025] as const;
const CREAM = [0.82, 0.72, 0.55] as const;
const WHITE = [0.8, 0.8, 0.82] as const;
const GOLD = [0.8, 0.45, 0.07] as const;
const STEEL = [0.28, 0.3, 0.34] as const;
const TAN = [0.36, 0.17, 0.06] as const;
const TEAL = [0.01, 0.38, 0.4] as const;
const PINK = [0.8, 0.09, 0.32] as const;
const YELLOW = [0.85, 0.6, 0.06] as const;
const BLUE = [0.03, 0.09, 0.5] as const;
const ORANGE = [0.85, 0.2, 0.02] as const;
const NIGHT = [0.05, 0.03, 0.22] as const;

/** Turned around the vertical axis: pairs of radius and height, from the bottom. */
const turned = (points: readonly (readonly [number, number])[], colour: Colour, faces = 32): BufferGeometry =>
  painted(new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), faces), colour);

const ring = (radius: number, thick: number, y: number, colour: Colour): BufferGeometry => painted(new THREE.TorusGeometry(radius, thick, 8, 32).rotateX(Math.PI / 2).translate(0, y, 0), colour);

const tube = (points: readonly Colour[], thick: number, colour: Colour): BufferGeometry =>
  painted(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((point) => new THREE.Vector3(...point))), 14, thick, 8), colour);

function headphones(): BufferGeometry {
  const parts = [painted(new THREE.TorusGeometry(0.112, 0.009, 8, 32, Math.PI).scale(1, 1.05, 1.6).translate(0, -0.04, 0), BLACK)];
  for (const side of [-1, 1]) {
    parts.push(
      painted(new THREE.CylinderGeometry(0.042, 0.042, 0.026, 24).rotateZ(Math.PI / 2).translate(side * 0.116, -0.065, 0), BLACK),
      painted(new THREE.TorusGeometry(0.034, 0.012, 8, 24).rotateY(Math.PI / 2).translate(side * 0.104, -0.065, 0), STEEL),
      painted(new THREE.CylinderGeometry(0.026, 0.026, 0.006, 24).rotateZ(Math.PI / 2).translate(side * 0.131, -0.065, 0), PINK),
    );
  }
  return joined(parts);
}

function viking(): BufferGeometry {
  const horn = (side: number): BufferGeometry[] =>
    // Thinner towards the tip.
    [0.024, 0.019, 0.013, 0.007].map((thick, i) => {
      const at = (t: number): Colour => [side * (0.095 + 0.1 * Math.sin(t * 1.5)), 0.02 + 0.15 * t * t + 0.02 * t, 0];
      return painted(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([i / 4, (i + 0.5) / 4, (i + 1.15) / 4].map((t) => new THREE.Vector3(...at(t)))), 6, thick, 12), i === 0 ? GOLD : CREAM);
    });
  return joined([
    turned([[0.112, -0.012], [0.112, 0.012], [0.104, 0.045], [0.078, 0.08], [0.04, 0.1], [0, 0.106]], STEEL),
    ring(0.112, 0.009, -0.006, GOLD),
    painted(new THREE.TorusGeometry(0.108, 0.007, 8, 32, Math.PI).translate(0, 0, 0), GOLD),
    ...horn(-1),
    ...horn(1),
  ]);
}

function space(): BufferGeometry {
  return joined([
    painted(new THREE.SphereGeometry(0.17, 36, 24, 0, Math.PI * 2, 0, Math.PI * 0.8).scale(1, 1, 1).translate(0, -0.06, 0), WHITE),
    // The visor, golden as the real ones.
    ball([0.135, 0.098, 0.07], [0, -0.058, -0.112], GOLD, 32),
    painted(new THREE.TorusGeometry(0.118, 0.012, 8, 40).scale(1.14, 0.84, 1).translate(0, -0.058, -0.118), STEEL),
    ring(0.108, 0.02, -0.196, STEEL),
    painted(new THREE.CylinderGeometry(0.03, 0.03, 0.03, 20).rotateZ(Math.PI / 2).translate(-0.172, -0.06, 0), RED),
    painted(new THREE.CylinderGeometry(0.03, 0.03, 0.03, 20).rotateZ(Math.PI / 2).translate(0.172, -0.06, 0), RED),
  ]);
}

function crown(): BufferGeometry {
  const parts = [painted(new THREE.CylinderGeometry(0.11, 0.104, 0.05, 32, 1, true).translate(0, 0.02, 0), GOLD), ring(0.105, 0.006, -0.004, GOLD)];
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2;
    const [x, z] = [Math.sin(angle) * 0.11, Math.cos(angle) * 0.11];
    parts.push(painted(new THREE.ConeGeometry(0.036, 0.06, 4, 1, true).scale(1, 1, 0.2).rotateY(angle).translate(x, 0.072, z), GOLD), ball([0.009, 0.009, 0.009], [x, 0.105, z], i % 2 ? WHITE : RED, 10));
    parts.push(ball([0.011, 0.011, 0.006], [Math.sin(angle) * 0.108, 0.02, Math.cos(angle) * 0.108], i % 2 ? TEAL : RED, 10));
  }
  return joined(parts);
}

function cowboy(): BufferGeometry {
  const brim = new THREE.CylinderGeometry(0.2, 0.2, 0.006, 40, 6);
  const place = brim.getAttribute('position');
  // The sides of the brim curl up.
  for (let i = 0; i < place.count; i++) place.setY(i, place.getY(i) + 1.6 * place.getX(i) ** 2 - 0.35 * place.getZ(i) ** 2);
  brim.computeVertexNormals();
  return joined([
    painted(brim, TAN),
    turned([[0.106, 0], [0.1, 0.05], [0.09, 0.1], [0.07, 0.122], [0.03, 0.112], [0, 0.104]], TAN),
    turned([[0.1075, 0.004], [0.1055, 0.026]], RED),
  ]);
}

function propeller(): HatShape {
  const wedge = (i: number, colour: Colour): BufferGeometry => painted(new THREE.SphereGeometry(0.112, 6, 12, (i * Math.PI) / 3, Math.PI / 3, 0, Math.PI / 2).scale(1, 0.85, 1), colour);
  const blade = (side: number, colour: Colour): BufferGeometry => painted(new THREE.BoxGeometry(0.095, 0.004, 0.028).rotateX(side * 0.5).translate(side * 0.052, 0.13, 0), colour);
  return {
    still: joined([
      ...[RED, YELLOW, BLUE, RED, YELLOW, BLUE].map((colour, i) => wedge(i, colour)),
      painted(new THREE.CylinderGeometry(0.075, 0.075, 0.006, 28).scale(1, 1, 1).translate(0, 0.002, -0.085), RED),
      painted(new THREE.CylinderGeometry(0.004, 0.004, 0.04, 8).translate(0, 0.112, 0), STEEL),
    ]),
    spinning: joined([blade(-1, YELLOW), blade(1, RED), ball([0.01, 0.01, 0.01], [0, 0.131, 0], STEEL, 10)]),
  };
}

function popcorn(): BufferGeometry {
  // The bucket upside down, with some that didn't fall.
  const parts = [striped(0.112, 0.078, -0.01, 0.15, 20, [RED, CREAM]), ring(0.112, 0.004, -0.01, CREAM), painted(new THREE.CircleGeometry(0.078, 28).rotateX(-Math.PI / 2).translate(0, 0.15, 0), CREAM)];
  for (const [x, y, z] of [[0.03, 0.158, 0.01], [-0.03, 0.157, -0.02], [0, 0.158, -0.04], [0.12, 0, -0.03], [-0.075, 0.0, -0.095], [0.05, 0.002, -0.11], [-0.01, 0.166, 0.0]]) parts.push(popcornShape().scale(1.3, 1.3, 1.3).rotateY(x * 40).translate(x, y, z));
  return joined(parts);
}

function wizard(): BufferGeometry {
  const parts = [
    turned([[0.19, -0.004], [0.11, 0.004], [0.1, 0.02], [0.075, 0.11], [0.045, 0.2]], NIGHT),
    // The tip bends back.
    tube([[0, 0.19, 0], [0, 0.235, 0.012], [0, 0.265, 0.045]], 0.03, NIGHT),
    ball([0.028, 0.03, 0.03], [0, 0.268, 0.05], NIGHT, 14),
    turned([[0.1125, 0.004], [0.104, 0.028]], GOLD),
  ];
  for (let i = 0; i < 9; i++) {
    const angle = i * 2.4;
    const y = 0.05 + i * 0.015;
    const radius = 0.099 - (y - 0.02) * 0.29;
    parts.push(painted(new THREE.OctahedronGeometry(0.0125).scale(1, 1, 0.35).rotateY(angle).translate(Math.sin(angle) * radius, y, Math.cos(angle) * radius), YELLOW));
  }
  return joined(parts);
}

const party = (): BufferGeometry =>
  joined([
    striped(0.085, 0.057, 0, 0.065, 16, [PINK, YELLOW]),
    striped(0.057, 0.029, 0.065, 0.13, 16, [YELLOW, TEAL]),
    striped(0.029, 0.002, 0.13, 0.195, 16, [TEAL, PINK]),
    ball([0.022, 0.022, 0.022], [0, 0.2, 0], YELLOW, 14),
    ring(0.085, 0.004, 0, WHITE),
  ]);

const topHat = (): BufferGeometry =>
  joined([
    turned([[0, -0.002], [0.165, -0.002], [0.17, 0.004], [0.165, 0.008], [0.105, 0.008], [0.102, 0.1], [0.112, 0.175], [0, 0.177]], BLACK),
    turned([[0.1075, 0.009], [0.1055, 0.045]], RED),
  ]);

const cone = (): BufferGeometry =>
  joined([
    painted(new THREE.BoxGeometry(0.26, 0.014, 0.26), ORANGE),
    striped(0.108, 0.086, 0.007, 0.07, 28, [ORANGE]),
    striped(0.086, 0.067, 0.07, 0.125, 28, [WHITE]),
    striped(0.067, 0.049, 0.125, 0.18, 28, [ORANGE]),
    striped(0.049, 0.034, 0.18, 0.225, 28, [WHITE]),
    striped(0.034, 0.018, 0.225, 0.275, 28, [ORANGE]),
    painted(new THREE.CircleGeometry(0.018, 20).rotateX(-Math.PI / 2).translate(0, 0.275, 0), ORANGE),
  ]);

const still = (make: () => BufferGeometry) => (): HatShape => ({ still: make(), spinning: null });

/** Every hat sits on the forehead: its origin is in the middle of the head, at that height. */
export const HAT_SHAPES: Record<Exclude<HatName, 'none'>, () => HatShape> = {
  headphones: still(headphones),
  viking: still(viking),
  space: still(space),
  'top-hat': still(topHat),
  party: still(party),
  crown: still(crown),
  cowboy: still(cowboy),
  propeller,
  popcorn: still(popcorn),
  cone: still(cone),
  wizard: still(wizard),
};
