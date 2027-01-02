import {
  CUSTOM_ELEMENTS_SCHEMA,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  type OnDestroy,
  computed,
  inject,
  input,
  viewChild,
} from '@angular/core';
import { prefersReducedMotion } from '../../../../../../../shared/utils/prefers-reduced-motion';
import type { AframeEntity } from '../../../../../../shared/aframe/aframe.types';
import { getThree } from '../../../../../../shared/aframe/three-global';
import type { ThreeObject } from '../../../../../../shared/aframe/three.types';
import { isBossType } from '../../../domain/ablast-bosses';
import type { AblastEnemy, Vec3 } from '../../../domain/ablast.types';
import { droneMotion } from '../../scene/ablast-motion';
import { enemyHaloMaterial } from '../../scene/ablast-visuals';
import { BossShell } from '../../scene/enemies/boss-shell';
import type { EnemyRig } from '../../scene/enemies/enemy-rig';
import type { EnemyStock } from '../../scene/enemies/enemy-stock';

const DEG = Math.PI / 180;
const HEAD_HEIGHT = 1.55;
/** Ring of the drones; it grows with the bosses so it is not hidden inside them. */
const MIN_HALO_RADIUS = 0.62;

/** An enemy with its moving body, its shield and the ring that warns of a shot. */
@Component({
  selector: 'a-entity[vrmgAblastEnemy]',
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './ablast-enemy.component.html',
  host: { '[attr.position]': "enemy().x + ' ' + enemy().y + ' ' + enemy().z" },
})
export class AblastEnemyComponent implements OnDestroy {
  readonly enemy = input.required<AblastEnemy>();

  protected readonly haloRadius = computed(() => Math.max(MIN_HALO_RADIUS, this.enemy().radius * 1.1));
  protected readonly haloMaterial = computed(() => enemyHaloMaterial(this.enemy()));

  private readonly element = inject<ElementRef<AframeEntity>>(ElementRef);
  private readonly pivot = viewChild.required<ElementRef<AframeEntity>>('pivot');
  private readonly reducedMotion = prefersReducedMotion();
  private spawnedS: number | null = null;
  private rig: EnemyRig | null = null;
  private shell: BossShell | null = null;

  /** Follows the live enemy, facing the player. */
  sync(enemy: AblastEnemy, playerX: number, playerZ: number, nowS: number, stock: EnemyStock): void {
    this.rig ??= this.wear(stock);
    const body = this.element.nativeElement.object3D;
    body?.position.set(enemy.x, enemy.y, enemy.z);
    body?.lookAt(playerX, HEAD_HEIGHT, playerZ);
    this.animate(enemy, nowS);
    if (!isBossType(enemy.type)) return;
    this.shell ??= this.wrap(body);
    this.shell?.update(Boolean(enemy.invulnerable), nowS, this.reducedMotion);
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
    this.rig?.update(enemy, nowS, this.reducedMotion);
  }

  /** Where it was last drawn. */
  enemyPosition(): Vec3 {
    const { x, y, z } = this.element.nativeElement.object3D?.position ?? this.enemy();
    return { x, y, z };
  }

  /** Gives the body away, for the wreck of a destroyed enemy. */
  release(): EnemyRig | null {
    const { rig } = this;
    this.rig = null;
    return rig;
  }

  ngOnDestroy(): void {
    this.release()?.dispose();
    this.shell?.dispose();
  }

  private wrap(body: ThreeObject): BossShell | null {
    const three = getThree();
    if (!three || !body) return null;
    const { radius, color } = this.enemy();
    const shell = new BossShell(three, radius, color);
    body.add(shell.mesh);
    return shell;
  }

  private wear(stock: EnemyStock): EnemyRig | null {
    const pivot: ThreeObject = this.pivot().nativeElement.object3D;
    const rig = pivot ? stock.build(this.enemy()) : null;
    if (rig) pivot.add(rig.model);
    return rig;
  }
}
