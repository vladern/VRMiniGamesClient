import {
  CUSTOM_ELEMENTS_SCHEMA,
  ChangeDetectionStrategy,
  Component,
  type ElementRef,
  viewChildren,
} from '@angular/core';
import type { AframeEntity } from '../../../../../../shared/aframe/aframe.types';
import { lightRails } from '../../scene/rail-light';
import { WELL_HEIGHT, WELL_WIDTH } from '../../scene/tetris-scene.constants';

/** Walls and neon rails of the board. */
@Component({
  selector: 'a-entity[vrmgTetrisWellFrame]',
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './tetris-well-frame.component.html',
})
export class TetrisWellFrameComponent {
  protected readonly width = WELL_WIDTH;
  protected readonly height = WELL_HEIGHT;
  private readonly rails = viewChildren<ElementRef<AframeEntity>>('rail');

  /** `glow` goes from 0 to 1. Called on every frame, so it goes straight to three.js. */
  light(level: number, glow: number): void {
    lightRails(
      this.rails().map(({ nativeElement }) => nativeElement.getObject3D?.('mesh')),
      level,
      glow
    );
  }
}
