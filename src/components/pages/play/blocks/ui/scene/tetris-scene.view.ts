import { signal } from '@angular/core';
import { FlashSignal } from '../../../../../shared/flash-signal/flash-signal';
import { BOARD_COLS, BOARD_ROWS } from '../../domain/tetris.constants';
import type { TetrisEngine } from '../../domain/tetris.engine';
import { lineClearEffect } from './line-clear-effect';
import { guideBeam } from './tetris-beams';
import { HARD_DROP_BEAM_MS, LINE_CLEAR_MS, NO_GUIDE_BEAM, NO_LINE_CLEAR, VR_CELL } from './tetris-scene.constants';
import type { GuideBeam, HardDropBeam, LandingMark, LineClearEffect, VrCube } from './tetris-scene.types';
import { boardCubes, landingMarks } from './tetris-vr-cubes';
import { buildActivePieceModel, buildNextPieceModel } from './tetris-vr-model.helper';
import type { VrPieceTransform } from './tetris-vr-model.types';

/** What the VR scene draws of the local board. */
export class TetrisSceneView {
  readonly boardCubes = signal<VrCube[]>([]);
  readonly landingMarks = signal<LandingMark[]>([]);
  readonly activeModel = signal<VrPieceTransform | null>(null);
  readonly nextModel = signal<VrPieceTransform | null>(null);
  readonly guideBeam = signal<GuideBeam>(NO_GUIDE_BEAM);
  private readonly dropFlash = new FlashSignal<HardDropBeam | null>(null);
  private readonly clearFlash = new FlashSignal<LineClearEffect>(NO_LINE_CLEAR);
  readonly hardDropBeam = this.dropFlash.value;
  readonly lineClear = this.clearFlash.value;

  sync(engine: TetrisEngine): void {
    const { board, active, nextType, gameOver } = engine.getState();
    const landingY = engine.getLandingY();
    this.boardCubes.set(boardCubes(board, 'b'));
    this.landingMarks.set(gameOver ? [] : landingMarks(active, landingY));
    this.guideBeam.set(guideBeam(active, landingY, gameOver));
    this.activeModel.set(gameOver ? null : buildActivePieceModel(active, VR_CELL, BOARD_COLS, BOARD_ROWS, 0.08));
    this.nextModel.set(buildNextPieceModel(nextType));
  }

  showHardDrop(beam: HardDropBeam): void {
    this.dropFlash.show(beam, HARD_DROP_BEAM_MS);
  }

  showLineClear(rows: number[]): void {
    this.clearFlash.show(lineClearEffect(rows), LINE_CLEAR_MS);
  }

  clearEffects(): void {
    this.dropFlash.clear();
    this.clearFlash.clear();
  }
}
