import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** Panel over the game screen for pause, waiting and results. The projected buttons go at the bottom. */
@Component({
  selector: 'vrmg-stage-overlay',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './stage-overlay.component.html',
  styleUrl: './stage-overlay.component.scss',
  host: { '[class.pink-result]': "accent() === 'pink'" },
})
export class StageOverlayComponent {
  /** Color of the result; the small title takes the other one. */
  readonly accent = input<'cyan' | 'pink'>('cyan');
  readonly eyebrow = input.required<string>();
  readonly heading = input.required<string>();
  readonly roomCode = input<string | null>(null);
  readonly note = input('');
  readonly result = input('');
  readonly isAlert = input(false);
}
