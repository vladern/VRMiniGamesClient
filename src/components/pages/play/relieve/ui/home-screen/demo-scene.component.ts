import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** The lighthouse of the design canvas, seen from one eye. */
@Component({
  selector: 'vrmg-relieve-demo-scene',
  templateUrl: './demo-scene.component.html',
  styleUrl: './demo-scene.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DemoSceneComponent {
  /** How far apart this eye sees the background. */
  readonly shift = input(0);

  protected moved(share: number): string {
    return `translate(${this.shift() * share} 0)`;
  }
}
