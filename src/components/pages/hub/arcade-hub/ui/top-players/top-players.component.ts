import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { isNamedPlayer } from '../../../../../../shared/domain/player/player';
import { formatScore } from '../../../../../../shared/domain/score/score';
import { showEmptySpot } from '../../domain/hub-rules';
import type { HubGameMeta } from '../../domain/hub-catalog.types';
import type { ScoreEntry } from '../../../../../../shared/domain/score/score.types';

@Component({
  selector: 'vrmg-top-players',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './top-players.component.html',
  styleUrl: './top-players.component.scss'
})
export class TopPlayersComponent {
  readonly rows = input.required<ScoreEntry[]>();
  readonly meta = input.required<HubGameMeta>();
  readonly handle = input.required<string>();
  readonly loading = input(false);

  protected readonly formatScore = formatScore;
  protected readonly emptySpot = computed(() => !this.loading() && showEmptySpot(this.rows(), this.handle()));

  protected isYou(row: ScoreEntry): boolean {
    return isNamedPlayer(this.handle()) && row.playerName.toLowerCase() === this.handle().trim().toLowerCase();
  }

  protected avatarAccent(index: number): string {
    if (index === 0) return 'var(--neon-amber)';
    return index % 2 === 1 ? 'var(--neon-pink)' : 'var(--neon-cyan)';
  }
}
