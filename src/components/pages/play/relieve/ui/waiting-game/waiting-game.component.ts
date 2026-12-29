import { ChangeDetectionStrategy, Component, ElementRef, NgZone, type OnDestroy, afterNextRender, computed, inject, input, output, signal, viewChild } from '@angular/core';
import { LineUp } from '../../domain/waiting-game/line-up';
import type { Aim } from '../../domain/waiting-game/line-up.types';
import { PICTURES, REACH, WORDS } from './waiting-game.constants';

/** Something to do while the AI gets the depth ready. It is flat and light on purpose: the graphics chip is busy. */
@Component({
  selector: 'vrmg-relieve-waiting-game',
  templateUrl: './waiting-game.component.html',
  styleUrl: './waiting-game.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WaitingGameComponent implements OnDestroy {
  /** The best score of other times. */
  readonly record = input(0);
  readonly beaten = output<number>();
  private readonly left = viewChild.required<ElementRef<SVGPathElement>>('left');
  private readonly right = viewChild.required<ElementRef<SVGPathElement>>('right');
  private readonly zone = inject(NgZone);
  private readonly game = new LineUp();
  private frame = 0;

  protected readonly score = signal({ points: 0, streak: 0, best: 0, last: null as Aim | null, tries: 0 });
  protected readonly round = signal(0);
  protected readonly isTogether = signal(false);
  protected readonly picture = computed(() => PICTURES[this.round() % PICTURES.length]);
  protected readonly best = computed(() => Math.max(this.record(), this.score().best));
  protected readonly words = computed(() => {
    const { last } = this.score();
    return last ? WORDS[last] : 'Press when both pictures meet';
  });

  constructor() {
    afterNextRender(() => this.zone.runOutsideAngular(() => (this.frame = requestAnimationFrame((now) => this.draw(now)))));
  }

  ngOnDestroy(): void {
    cancelAnimationFrame(this.frame);
  }

  protected press(): void {
    const { game } = this;
    if (game.isTogether) return;
    game.press();
    const { points, streak, best, last } = game;
    this.score.update(({ tries }) => ({ points, streak, best, last, tries: tries + 1 }));
    if (points > this.record()) this.beaten.emit(points);
  }

  /** A finger or a trigger counts when it goes down; this is for keys, which only give a click. */
  protected onClick({ detail }: MouseEvent): void {
    if (detail === 0) this.press();
  }

  private draw(now: number): void {
    const { game } = this;
    game.look(now);
    const shift = (game.gap * REACH) / 2;
    this.left().nativeElement.setAttribute('transform', `translate(${-shift} 0)`);
    this.right().nativeElement.setAttribute('transform', `translate(${shift} 0)`);
    if (this.round() !== game.round) this.round.set(game.round);
    if (this.isTogether() !== game.isTogether) this.isTogether.set(game.isTogether);
    this.frame = requestAnimationFrame((next) => this.draw(next));
  }
}
