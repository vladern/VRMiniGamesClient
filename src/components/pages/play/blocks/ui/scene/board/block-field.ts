import type { Three, ThreeObject } from '../../../../../../shared/aframe/three.types';
import { BlastField } from '../../../../../../shared/effects/blast-field';
import { InstancePool } from '../../../../../../shared/effects/instance-pool';
import { BOARD_COLS, BOARD_ROWS, CRYSTAL_COLOR } from '../../../domain/tetris.constants';
import type { ActivePiece, TetrisState } from '../../../domain/tetris.types';
import { VR_CELL } from '../tetris-scene.constants';
import { columnX, rowY } from '../tetris-vr-cubes';
import { burstFlash } from './burst-flash';
import { CUBE_FRAGMENT, CUBE_VERTEX } from './cube-shader.constants';
import { CubeShards, MAX_SHARDS } from './cube-shards';
import { PieceGlide } from './piece-glide';
import { fallLeft, rowDrops } from './row-fall';

const SIDE = VR_CELL * 0.955;
const PIECE_Z = 0.03;
const LOCK_FLASH_S = 0.28;
const SHAKE_M = 0.012;
const SPARK_COLORS = ['#ffd38a', '#ffb03b', '#ffe9c4'];

/** The cubes of the board in one draw call, with what happens to them: glides, locks, bursts and falls. */
export class BlockField {
  readonly group: ThreeObject;
  private readonly cubes: InstancePool;
  private readonly sparks: BlastField;
  private readonly shards = new CubeShards();
  private readonly glide: PieceGlide;
  private board: TetrisState['board'] | null = null;
  private piece: ActivePiece | null = null;
  private clearing: readonly number[] = [];
  private clearingS = 0;
  private drops: number[] = [];
  private fallS = 0;
  /** White left on the cells that were just locked. */
  private readonly heat = new Float32Array(BOARD_COLS * BOARD_ROWS);

  constructor(T: Three, private readonly isCalm: boolean) {
    this.glide = new PieceGlide(isCalm);
    const material = new T.ShaderMaterial({ vertexShader: CUBE_VERTEX, fragmentShader: CUBE_FRAGMENT });
    this.cubes = new InstancePool(T, new T.BoxGeometry(1, 1, 1), material, BOARD_COLS * BOARD_ROWS + 5 + MAX_SHARDS);
    this.sparks = new BlastField(T);
    this.group = new T.Group();
    this.group.add(this.cubes.mesh, this.sparks.group);
  }

  update(state: TetrisState, dt: number): void {
    this.notice(state);
    this.clearingS += dt;
    this.fallS += dt;
    for (let i = 0; i < this.heat.length; i++) this.heat[i] = Math.max(0, this.heat[i] - dt / LOCK_FLASH_S);
    this.cubes.begin();
    this.drawBoard(state);
    if (!state.gameOver && state.clearing.length === 0) this.drawPiece(state.active, dt);
    this.shards.draw(this.cubes, dt);
    this.cubes.end();
    this.sparks.update(dt);
  }

  dispose(): void {
    this.group.removeFromParent();
    this.cubes.dispose();
    this.sparks.dispose();
  }

  /** Finds out what the engine did since the last frame. */
  private notice({ board, active, clearing }: TetrisState): void {
    if (this.piece && active !== this.piece && board === this.board) this.lock(this.piece);
    if (clearing.length > 0 && this.clearing.length === 0) {
      this.lock(active);
      this.clearingS = 0;
    }
    if (this.clearing.length > 0 && clearing.length === 0 && this.board && board !== this.board) this.burst(this.board, this.clearing);
    this.board = board;
    this.piece = active;
    this.clearing = clearing;
  }

  private lock({ matrix, x, y }: ActivePiece): void {
    matrix.forEach((row, r) =>
      row.forEach((cell, c) => {
        if (cell && y + r >= 0) this.heat[(y + r) * BOARD_COLS + x + c] = 0.85;
      })
    );
  }

  private burst(old: TetrisState['board'], rows: readonly number[]): void {
    this.heat.fill(0);
    if (this.isCalm) return;
    this.drops = rowDrops(rows);
    this.fallS = 0;
    for (const row of rows) {
      old[row].forEach((color, col) => color && this.shards.burst(columnX(col), rowY(row), 0, color));
      for (let i = 0; i < 3; i++) {
        const x = ((i + 0.5) / 3 - 0.5) * BOARD_COLS * VR_CELL;
        this.sparks.add({ x, y: rowY(row), z: 0.16, color: SPARK_COLORS[(i + row) % SPARK_COLORS.length], size: 0.3 + rows.length * 0.04, chunks: 0, sparks: 22 });
      }
    }
  }

  private drawBoard({ board, clearing }: TetrisState): void {
    for (let row = 0; row < BOARD_ROWS; row++) {
      const isFull = clearing.includes(row);
      const lift = this.isCalm ? 0 : fallLeft(this.drops[row] ?? 0, this.fallS) * VR_CELL;
      for (let col = 0; col < BOARD_COLS; col++) {
        const color = board[row][col];
        if (!color) continue;
        const flash = isFull ? burstFlash(col, this.clearingS) : this.heat[row * BOARD_COLS + col];
        const shake = isFull && !this.isCalm ? flash * SHAKE_M * Math.min(1, this.clearingS * 2) : 0;
        const { next } = this.cubes;
        next.position.set(
          columnX(col) + Math.sin(this.clearingS * 71 + col * 3) * shake,
          rowY(row) + lift + Math.cos(this.clearingS * 83 + col * 5) * shake,
          0
        );
        next.rotation.set(0, 0, 0);
        next.scale.setScalar(SIDE * (isFull ? 1 + flash * 0.035 : 1));
        this.cubes.push(color, 1, [flash, col * 1.7 + row, color === CRYSTAL_COLOR ? 1 : 0, 1]);
      }
    }
  }

  private drawPiece(piece: ActivePiece, dt: number): void {
    this.glide.follow(piece, dt);
    const { x, y, turn } = this.glide;
    const half = (piece.matrix.length - 1) / 2;
    const c = Math.cos(turn), s = Math.sin(turn);
    piece.matrix.forEach((cells, r) =>
      cells.forEach((cell, col) => {
        if (!cell) return;
        const dx = (col - half) * VR_CELL, dy = (half - r) * VR_CELL;
        const { next } = this.cubes;
        next.position.set(columnX(x + half) + dx * c - dy * s, rowY(y + half) + dx * s + dy * c, PIECE_Z);
        next.rotation.set(0, 0, turn);
        next.scale.setScalar(SIDE);
        this.cubes.push(piece.color, 1.1, [0.05, col, 0, 1]);
      })
    );
  }
}
