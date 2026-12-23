import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { AblastEnemyType } from '../../../domain/ablast.types';
import { LOOKS } from '../ablast-visuals.constants';
import { BODIES } from './bodies.constants';
import type { EnemyMood } from './enemy-pose.types';

const CALM: EnemyMood = { timeS: 0, seed: 1, charge: 0, recoil: 0, hurt: 0, vx: 0, vy: 0, rushS: 0, walkedM: 0, dive: 0 };
const TYPES = Object.keys(BODIES) as AblastEnemyType[];

/** Names of the nodes of a .glb file, from its JSON chunk. */
function partsOf(type: AblastEnemyType): string[] {
  const file = readFileSync(`public${LOOKS[type].model.slice(4, -1)}`);
  const json = file.subarray(20, 20 + file.readUInt32LE(12)).toString('utf8');
  return (JSON.parse(json) as { nodes: { name: string }[] }).nodes.map(({ name }) => name);
}

function anglesOf(type: AblastEnemyType, mood: EnemyMood): Map<string, number[]> {
  const angles = new Map<string, number[]>();
  BODIES[type](mood, (part, x, y, z) => angles.set(part, [x, y, z]));
  return angles;
}

describe('enemy bodies', () => {
  it.each(TYPES)('moves only parts that the model of %s has', (type) => {
    expect(partsOf(type)).toEqual(expect.arrayContaining([...anglesOf(type, CALM).keys()]));
  });

  it.each(TYPES)('never leaves %s frozen', (type) => {
    expect(anglesOf(type, { ...CALM, timeS: 0.4 })).not.toEqual(anglesOf(type, CALM));
  });

  it.each(TYPES)('keeps the move of %s smooth when it starts to charge late in a game', (type) => {
    const before = anglesOf(type, { ...CALM, timeS: 900 });
    const after = anglesOf(type, { ...CALM, timeS: 900.01, charge: 0.05, rushS: 0.0005 });
    for (const [part, angles] of after) angles.forEach((angle, i) => expect(Math.abs(angle - before.get(part)![i])).toBeLessThan(0.15));
  });
});
