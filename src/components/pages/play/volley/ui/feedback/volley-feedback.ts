import type { SoundPlayer } from '../../../../../../shared/domain/ports/sound-player.port';
import { FlashSignal } from '../../../../../shared/flash-signal/flash-signal';
import { TABLE_HALF_W, WIN_SCORE_TABLE } from '../../domain/table-pong.constants';
import type { TablePongEvent } from '../../domain/table-pong.types';
import type { VolleyXrHands } from '../input/volley-xr-hands';
import type { Callout, VolleyStage } from './volley-feedback.types';

const CYAN = '#00f5d4';
const PINK = '#ff2e97';
const AMBER = '#ffb703';
const CALLOUT_MS = 1100;
const QUIP_MS = 2200;
const PADDLE_FLASH_MS = 150;

/** Sounds, vibration, flashes and texts for what happens on the 3D table. */
export class VolleyFeedback {
  private readonly calloutFlash = new FlashSignal<Callout | null>(null);
  private readonly quipFlash = new FlashSignal<string | null>(null);
  private readonly p1PaddleFlash = new FlashSignal(false);
  private readonly p2PaddleFlash = new FlashSignal(false);
  readonly callout = this.calloutFlash.value;
  /** What the AI says after a point. */
  readonly quip = this.quipFlash.value;
  readonly p1Flash = this.p1PaddleFlash.value;
  readonly p2Flash = this.p2PaddleFlash.value;

  constructor(
    private readonly sound: SoundPlayer,
    private readonly hands: VolleyXrHands,
    private readonly stage: () => VolleyStage | undefined
  ) {}

  play(events: TablePongEvent[], p1Score: number, againstAi: boolean, now: number): void {
    for (const event of events) {
      const pan = event.x / TABLE_HALF_W;
      if (event.type === 'paddle-p1') this.ownHit(event, pan, now);
      else if (event.type === 'paddle-p2') this.rivalHit(event, pan, now);
      else if (event.type === 'wall') {
        this.sound.playWallBounce(pan);
        this.stage()?.showShockwave(event.x, event.z, AMBER, now);
      } else if (event.type === 'score-p1') this.ownPoint(event, p1Score, againstAi);
      else this.rivalPoint(againstAi);
    }
  }

  say(text: string, color = CYAN): void {
    this.calloutFlash.show({ text, color }, CALLOUT_MS);
  }

  cheer(ownPoint: boolean): void {
    const amount = ownPoint ? 1 : 0.6;
    this.sound.playCrowdCheer(amount);
    this.stage()?.cheer(amount, !ownPoint);
  }

  clear(): void {
    for (const flash of [this.calloutFlash, this.quipFlash, this.p1PaddleFlash, this.p2PaddleFlash]) flash.clear();
  }

  private ownHit(event: TablePongEvent, pan: number, now: number): void {
    this.sound.playPaddleHit(event.rally, pan, true);
    this.p1PaddleFlash.show(true, PADDLE_FLASH_MS);
    if (event.shotTag) this.hands.pulse(0.9, 60);
    else this.hands.pulse(0.55, 35);
    this.stage()?.showShockwave(event.x, event.z, event.shotTag === 'smash' ? PINK : CYAN, now);
    if (event.shotTag === 'curve') this.say('CURVE SHOT!');
    else if (event.shotTag === 'smash') this.say('POWER SMASH!', PINK);
  }

  private rivalHit(event: TablePongEvent, pan: number, now: number): void {
    this.sound.playPaddleHit(event.rally, pan, false);
    this.p2PaddleFlash.show(true, PADDLE_FLASH_MS);
    this.stage()?.showShockwave(event.x, event.z, PINK, now);
    if (event.shotTag === 'smash') this.say('RIVAL SMASH!', PINK);
    else if (event.shotTag === 'curve') this.say('RIVAL CURVE!', PINK);
  }

  private ownPoint(event: TablePongEvent, p1Score: number, againstAi: boolean): void {
    this.sound.playScore(true);
    this.cheer(true);
    this.say(p1Score === WIN_SCORE_TABLE - 1 ? 'MATCH POINT!' : 'POINT!');
    if (againstAi) this.quipFlash.show(Math.abs(event.x) > TABLE_HALF_W * 0.6 ? 'NICE CORNER!' : 'TOO FAST!', QUIP_MS);
  }

  private rivalPoint(againstAi: boolean): void {
    this.sound.playScore(false);
    this.cheer(false);
    this.hands.pulse(0.3, 120);
    this.say('RIVAL POINT', PINK);
    if (againstAi) this.quipFlash.show('GOTCHA!', QUIP_MS);
  }
}
