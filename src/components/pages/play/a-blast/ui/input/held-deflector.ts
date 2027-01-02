import { signal } from '@angular/core';
import type { AblastDeflectorPose } from '../../domain/ablast.types';
import { deflectorPose } from '../scene/ablast-deflector-pose';
import type { DeflectorHand } from './ablast-controls.types';
import type { AimRay } from './aim.types';

/** The deflector of the player: which hand has it, and where it is now. */
export class HeldDeflector {
  readonly hand = signal<DeflectorHand | null>(null);
  private pose: AblastDeflectorPose | null = null;

  /** Places the disc where the hand, or the pointer on a flat screen, aims. */
  hold(hand: DeflectorHand | null, rayOf: (hand: DeflectorHand) => AimRay | null): AblastDeflectorPose | null {
    const ray = hand && rayOf(hand);
    this.hand.set(hand);
    this.pose = ray && deflectorPose(ray, hand!);
    return this.pose;
  }

  /** In a headset the disc hangs from the hand instead. */
  onFlatScreen(): AblastDeflectorPose | null {
    return this.hand() === 'desktop' ? this.pose : null;
  }
}
