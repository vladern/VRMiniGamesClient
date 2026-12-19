import { signal } from '@angular/core';
import { FlashSignal } from '../../../../../shared/flash-signal/flash-signal';
import type { TetrisEngine } from '../../domain/tetris.engine';
import { deserializeBoard, serializeBoard } from '../../domain/tetris-board-codec';
import type { VrCube } from '../scene/tetris-scene.types';
import { boardCubes, isInDanger } from '../scene/tetris-vr-cubes';
import type { AttackFlash, TetrisPacket } from './tetris-opponent.types';

const ATTACK_FLASH_MS = 1200;

/** The rival of an online match: its board, its numbers and the garbage lines both sides sent. */
export class TetrisOpponent {
  readonly score = signal(0);
  readonly danger = signal(false);
  readonly cubes = signal<VrCube[]>([]);
  private readonly flash = new FlashSignal<AttackFlash | null>(null);
  readonly attackFlash = this.flash.value;
  board: (string | null)[][] = [];
  private garbageSent = 0;
  private garbageReceived = 0;

  reset(): void {
    this.resetGarbage();
    this.score.set(0);
    this.danger.set(false);
    this.cubes.set([]);
    this.flash.clear();
    this.board = [];
  }

  resetGarbage(): void {
    this.garbageSent = 0;
    this.garbageReceived = 0;
  }

  /** Reads a packet from the rival. Returns the garbage lines that just arrived. */
  receive(packet: Record<string, unknown>): number {
    if (typeof packet['score'] === 'number') this.score.set(packet['score']);
    if (typeof packet['board'] === 'string') {
      this.board = deserializeBoard(packet['board']);
      this.cubes.set(boardCubes(this.board, 'opp'));
      this.danger.set(isInDanger(this.board));
    }
    const total = packet['garbageSent'];
    if (typeof total !== 'number' || total <= this.garbageReceived) return 0;
    const lines = total - this.garbageReceived;
    this.garbageReceived = total;
    this.flash.show({ dir: 'in', count: lines }, ATTACK_FLASH_MS);
    return lines;
  }

  /** Counts garbage for the rival; the flash only makes sense in an online match. */
  attack(lines: number, online: boolean): void {
    this.garbageSent += lines;
    if (lines > 0 && online) this.flash.show({ dir: 'out', count: lines }, ATTACK_FLASH_MS);
  }

  /** The local game as the rival needs it. */
  packet(engine: TetrisEngine): TetrisPacket {
    const { board, active, score, lines, level, gameOver } = engine.getState();
    return {
      board: serializeBoard(board, gameOver ? undefined : active),
      score,
      lines,
      level,
      garbageSent: this.garbageSent,
      gameOver,
    };
  }

  dispose(): void {
    this.flash.clear();
  }
}
