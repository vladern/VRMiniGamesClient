import type { Player } from './paddle-pointers.types';

/**
 * Which player each pointer moves. With two people on one touch screen, a finger that starts on the side of
 * player 2 stays theirs until it is lifted. The mouse is always player 1's.
 */
export class PaddlePointers {
  private readonly second = new Set<number>();

  press({ pointerId, pointerType }: Pick<PointerEvent, 'pointerId' | 'pointerType'>, isSecondSide: boolean): void {
    if (isSecondSide && pointerType === 'touch') this.second.add(pointerId);
    else this.second.delete(pointerId);
  }

  playerOf({ pointerId }: Pick<PointerEvent, 'pointerId'>): Player {
    return this.second.has(pointerId) ? 'P2' : 'P1';
  }

  release(event: Pick<PointerEvent, 'pointerId'>): Player {
    const player = this.playerOf(event);
    this.second.delete(event.pointerId);
    return player;
  }
}
