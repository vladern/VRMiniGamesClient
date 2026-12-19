import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { weaponSpec } from '../../domain/ablast-weapons';
import type { AblastState } from '../../domain/ablast.types';

/** Wave, score, combo, weapon and shield over the game screen. */
@Component({
  selector: 'vrmg-ablast-hud',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './ablast-hud.component.html',
  styleUrl: './ablast-hud.component.scss',
  host: { class: 'mono', role: 'group', 'aria-label': 'Game status' },
})
export class AblastHudComponent {
  readonly state = input.required<AblastState>();
  readonly scoreScale = input(1);

  protected readonly weapon = computed(() => weaponSpec(this.state().weapon));
  protected readonly weaponSeconds = computed(() => Math.ceil(this.state().weaponTimer));
  protected readonly combo = computed(() => Math.max(1, this.state().combo));
  protected readonly shield = computed(() => {
    const { health, maxHealth } = this.state();
    return Array.from({ length: maxHealth }, (_, i) => i < health);
  });
}
