import { distance, length, lerp, scale, sub, vec } from '../../domain/engine/vec';
import type { PocketAceEventType, Vec3 } from '../../domain/pocket-ace.types';
import { clamp } from '../scene/easing';
import {
  EVENT_HAPTICS,
  FLUTTER,
  FULL_SPEED,
  FULL_THRUST,
  IDLE_BEATS,
  IDLE_HUM,
  KNOCK_OVER_HUM,
  PULSE_EVERY_S,
  PULSE_MS,
  SPEED_BEATS,
  SPEED_HUM,
  SPEED_SMOOTHING_S,
  THRUST_HUM,
} from './pocket-ace-haptics.constants';
import type { HapticPulse } from './ship-haptics.types';

/** What the hand feels: engines that hum, push harder when the ship moves, and the knocks of the fight on top. */
export class ShipHaptics {
  private lastPos: Vec3 | null = null;
  private vel = vec(0, 0, 0);
  private thrust = 0;
  private beat = 0;
  private waitS = 0;
  private knock = 0;
  private knockS = 0;

  /** An event that is felt over the engines. A weak one never hides a strong one. */
  hit(type: PocketAceEventType): void {
    const pulse = EVENT_HAPTICS[type];
    if (!pulse || (this.knockS > 0 && this.knock > pulse.intensity)) return;
    this.knock = pulse.intensity;
    this.knockS = pulse.durationMs / 1000;
    this.waitS = 0;
  }

  /** Pulse to send in this frame, or null. The engines are off while `isFlying` is false. */
  next(pos: Vec3, isFlying: boolean, dt: number): HapticPulse | null {
    this.measure(pos, dt);
    const speed = clamp(length(this.vel) / FULL_SPEED, 0, 1);
    this.beat = (this.beat + (IDLE_BEATS + SPEED_BEATS * speed) * dt) % 1;
    const knock = this.knockS > 0 ? this.knock : 0;
    this.knockS = Math.max(0, this.knockS - dt);
    this.waitS -= dt;
    if (this.waitS > 0 || (!isFlying && knock === 0)) return null;
    this.waitS = PULSE_EVERY_S;
    const push = IDLE_HUM + SPEED_HUM * speed + THRUST_HUM * this.thrust;
    const hum = isFlying ? push * (1 + FLUTTER * Math.sin(this.beat * Math.PI * 2)) : 0;
    return { intensity: Math.min(1, knock > 0 ? Math.max(knock, hum + KNOCK_OVER_HUM) : hum), durationMs: PULSE_MS };
  }

  private measure(pos: Vec3, dt: number): void {
    const last = this.lastPos ?? pos;
    this.lastPos = { ...pos };
    const k = 1 - Math.exp(-dt / SPEED_SMOOTHING_S);
    const vel = lerp(this.vel, scale(sub(pos, last), 1 / dt), k);
    const thrust = clamp(distance(vel, this.vel) / dt / FULL_THRUST, 0, 1);
    this.thrust = Math.max(thrust, this.thrust * (1 - k));
    this.vel = vel;
  }
}
