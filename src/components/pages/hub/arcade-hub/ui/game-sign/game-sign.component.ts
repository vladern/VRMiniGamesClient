import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/**
 * Vertical shop sign with the Japanese name of a game, lit in the `--accent` of the element around it.
 * Its size is the font size. Screen readers skip it, because the title is always next to it.
 */
@Component({
  selector: 'vrmg-game-sign',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './game-sign.component.html',
  styleUrl: './game-sign.component.scss',
  host: { 'aria-hidden': 'true', '[class.spine]': "shape() === 'spine'" },
})
export class GameSignComponent {
  readonly text = input.required<string>();
  /** `box` hangs on its own; `spine` fills the edge of a cover. */
  readonly shape = input<'box' | 'spine'>('box');
}
