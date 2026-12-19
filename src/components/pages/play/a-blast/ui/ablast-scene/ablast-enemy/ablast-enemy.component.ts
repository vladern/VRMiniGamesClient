import {
  CUSTOM_ELEMENTS_SCHEMA,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  input,
  viewChild,
} from '@angular/core';
import { prefersReducedMotion } from '../../../../../../../shared/utils/prefers-reduced-motion';
import type { AframeEntity } from '../../../../../../shared/aframe/aframe.types';
import type { AblastEnemy } from '../../../domain/ablast.types';
import { droneMotion } from '../../scene/ablast-motion';
import { enemyHaloMaterial, enemyLook } from '../../scene/ablast-visuals';

const DEG = Math.PI / 180;
const HEAD_HEIGHT = 1.55;
/** Ring of the drones; it grows with the bosses so it is not hidden inside them. */
const MIN_HALO_RADIUS = 0.62;

/** An enemy with its thruster, its shield and the ring that warns of a shot. */
@Component({
  selector: 'a-entity[vrmgAblastEnemy]',
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './ablast-enemy.component.html',
  host: { '[attr.position]': "enemy().x + ' ' + enemy().y + ' ' + enemy().z" },
})
export class AblastEnemyComponent {
  readonly enemy = input.required<AblastEnemy>();

  protected readonly look = computed(() => enemyLook(this.enemy().type));
  protected readonly haloRadius = computed(() => Math.max(MIN_HALO_RADIUS, this.enemy().radius * 1.1));
  protected readonly haloMaterial = computed(() => enemyHaloMaterial(this.enemy()));
  protected readonly flamePosition = computed(() => {
    const { radius } = this.enemy();
    return `0 ${radius > 1 ? -radius * 0.95 : -0.42} -0.12`;
  });

  private readonly element = inject<ElementRef<AframeEntity>>(ElementRef);
  private readonly pivot = viewChild.required<ElementRef<AframeEntity>>('pivot');
  private readonly flame = viewChild.required<ElementRef<AframeEntity>>('flame');
  private readonly reducedMotion = prefersReducedMotion();
  private spawnedS: number | null = null;

  /** Follows the live enemy, facing the player. */
  sync(enemy: AblastEnemy, playerX: number, playerZ: number, nowS: number): void {
    const body = this.element.nativeElement.object3D;
    body?.position.set(enemy.x, enemy.y, enemy.z);
    body?.lookAt(playerX, HEAD_HEIGHT, playerZ);
    this.animate(enemy, nowS);
  }

  private animate(enemy: AblastEnemy, nowS: number): void {
    this.spawnedS ??= nowS;
    const pivot = this.pivot().nativeElement.object3D;
    if (!pivot) return;
    const motion = droneMotion({
      id: enemy.id,
      timeS: nowS,
      spawnAgeS: nowS - this.spawnedS,
      vx: enemy.vx,
      vy: enemy.vy,
      hitFlash: enemy.hitFlash,
      isCharging: enemy.isCharging,
      reducedMotion: this.reducedMotion,
    });
    const scale = Math.max(0.001, motion.scale);
    pivot.position.set(motion.shakeX, motion.bobY, 0);
    pivot.rotation.set(motion.pitchDeg * DEG, 0, motion.rollDeg * DEG);
    pivot.scale.set(scale, scale, scale);
    this.flame().nativeElement.object3D?.scale.set(1, motion.flameScale, 1);
  }
}
