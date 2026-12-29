import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import type { LibraryItem } from '../../domain/library/library.types';
import { resumePoint } from '../../domain/watched/resume-point';
import { timeLeft } from '../../domain/watched/time-left';

/** A film, a series or a folder of the server. */
@Component({
  selector: 'vrmg-relieve-library-card',
  templateUrl: './library-card.component.html',
  styleUrl: './library-card.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LibraryCardComponent {
  readonly item = input.required<LibraryItem>();
  readonly isWide = input(false);
  readonly isOpening = input(false);
  readonly chosen = output<void>();

  protected readonly share = computed(() => {
    const { position, duration } = this.item();
    return resumePoint(position, duration) / (duration || 1);
  });
  protected readonly detail = computed(() => {
    const { detail, position, duration, isWatched } = this.item();
    if (this.isOpening()) return 'Opening…';
    return [detail, this.share() ? timeLeft(position, duration) : isWatched ? 'Watched' : ''].filter(Boolean).join(' · ');
  });
}
