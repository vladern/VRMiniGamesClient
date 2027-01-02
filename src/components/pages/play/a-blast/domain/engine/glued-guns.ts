import { GLUE_S, GLUE_SINGLE_S } from '../ablast.constants';
import type { AblastEvent, AblastGun, Vec3 } from '../ablast.types';
import type { AblastWorld } from './ablast-world';

const GUNS: readonly AblastGun[] = ['left', 'right', 'desktop'];
/** How close to the glued gun the other one has to point. */
const CUT_REACH = 0.25;

/** A web reached the player: the nearest gun gets stuck. Never both, so there is always a way out. */
export function glueGun(world: AblastWorld, at: Vec3, events: AblastEvent[]): void {
  const { webbed } = world.state;
  if (GUNS.some((gun) => webbed[gun] > 0)) return;
  const gun = world.hands ? nearestHand(world.hands, at) : 'desktop';
  webbed[gun] = gun === 'desktop' ? GLUE_SINGLE_S : GLUE_S;
  events.push({ type: 'gun-webbed', gun });
}

export function updateGluedGuns(world: AblastWorld, dt: number, events: AblastEvent[]): void {
  const { webbed } = world.state;
  for (const gun of GUNS) {
    if (webbed[gun] <= 0) continue;
    webbed[gun] = Math.max(0, webbed[gun] - dt);
    if (webbed[gun] === 0) events.push({ type: 'gun-freed', gun });
  }
}

/** Shooting at the glued gun with the other one frees it. */
export function cutWeb(world: AblastWorld, origin: Vec3, dir: Vec3, by: AblastGun): AblastEvent[] {
  if (!world.hands || by === 'desktop') return [];
  const gun = by === 'left' ? 'right' : 'left';
  if (world.state.webbed[gun] <= 0) return [];
  const hand = world.hands[gun];
  const length = Math.hypot(dir.x, dir.y, dir.z) || 1;
  const to = { x: hand.x - origin.x, y: hand.y - origin.y, z: hand.z - origin.z };
  const along = (to.x * dir.x + to.y * dir.y + to.z * dir.z) / length;
  const aside = Math.sqrt(Math.max(0, to.x ** 2 + to.y ** 2 + to.z ** 2 - along ** 2));
  if (along <= 0 || aside > CUT_REACH) return [];
  world.state.webbed[gun] = 0;
  return [{ type: 'gun-freed', gun }];
}

function nearestHand(hands: Record<'left' | 'right', Vec3>, at: Vec3): 'left' | 'right' {
  const far = ({ x, y, z }: Vec3): number => Math.hypot(x - at.x, y - at.y, z - at.z);
  return far(hands.left) < far(hands.right) ? 'left' : 'right';
}
