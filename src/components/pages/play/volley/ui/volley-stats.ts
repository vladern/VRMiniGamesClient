import { signal } from '@angular/core';
import type { PongState } from '../domain/pong.types';
import type { TablePongState } from '../domain/table-pong.types';

/** Score and state of the match on screen, as signals for the templates. */
export class VolleyStats {
  readonly p1Score = signal(0);
  readonly p2Score = signal(0);
  readonly rally = signal(0);
  readonly bestRally = signal(0);
  readonly paused = signal(false);
  readonly winner = signal<'P1' | 'P2' | null>(null);
  readonly shotTag = signal<'curve' | 'smash' | null>(null);
  readonly serving = signal(false);
  /** The ball comes towards the player; only the 3D table tells. */
  readonly approaching = signal(false);

  sync(state: PongState | TablePongState): void {
    this.p1Score.set(state.p1Score);
    this.p2Score.set(state.p2Score);
    this.rally.set(state.rally);
    this.bestRally.set(state.bestRally);
    this.paused.set(state.paused);
    this.winner.set(state.winner);
    this.shotTag.set(state.shotTag);
    this.serving.set(state.serveDelay > 0);
    this.approaching.set('approachingPlayer' in state && state.approachingPlayer);
  }
}
