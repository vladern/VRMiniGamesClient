import type { Stance } from './seat-transform.types';

/**
 * The origin of the cinema as the headset has to see it, so that a head at `head` in the real room is at `eyes` in
 * the cinema, looking the same way. Height counts too: everybody sees over the row in front, however they sit.
 */
export function seatTransform(head: Stance, eyes: Stance): Stance {
  const turn = head.turn - eyes.turn;
  const [sin, cos] = [Math.sin(turn), Math.cos(turn)];
  return {
    x: head.x - (eyes.x * cos + eyes.z * sin),
    y: head.y - eyes.y,
    z: head.z - (eyes.z * cos - eyes.x * sin),
    turn,
  };
}
