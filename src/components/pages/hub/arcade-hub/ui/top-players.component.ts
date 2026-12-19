import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { IconComponent } from '../../../../shared/icon/icon.component';
import { isNamedPlayer } from '../../../../../shared/domain/player/player';
import { type ScoreEntry, formatScore } from '../../../../../shared/domain/score/score';
import { HUB_CATALOG, type HubGameMeta } from '../domain/hub-catalog';
import { showEmptySpot } from '../domain/hub-rules';

@Component({
  selector: 'vrmg-top-players',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent],
  template: `
    <div class="head">
      <div>
        <span class="vm-label gold">Rankings</span>
        <h2>Top players</h2>
      </div>
      <div class="vm-seg" role="radiogroup" aria-label="Game">
        @for (game of games; track game.id) {
          <label>
            <input type="radio" name="board-game" [value]="game.id" [checked]="game.id === meta().id" (change)="gameChange.emit(game.id)" />
            {{ game.shortName }}
          </label>
        }
      </div>
    </div>

    <ol [attr.aria-busy]="loading()">
      @for (row of rows(); track row.id; let i = $index) {
        <li class="vm-rank" [class.vm-rank--gold]="i === 0" [class.vm-rank--you]="isYou(row)">
          <span class="vm-rank__pos">{{ i + 1 }}</span>
          <span class="vm-avatar" aria-hidden="true" [style.--accent]="avatarAccent(i)">{{ row.playerName.charAt(0).toUpperCase() }}</span>
          <span class="vm-rank__name">
            {{ row.playerName }}
            @if (isYou(row)) {
              (you)
            }
          </span>
          <span class="vm-rank__score">
            {{ formatScore(row.score) }}
            <small>{{ meta().levelUnit }} {{ row.level }}</small>
          </span>
        </li>
      }

      @if (emptySpot()) {
        <li class="vm-rank">
          <span class="vm-rank__pos">{{ rows().length + 1 }}</span>
          <span class="vm-avatar vm-avatar--empty" aria-hidden="true">?</span>
          <span class="empty">Your spot? Play a round to get on the board.</span>
        </li>
      }
    </ol>

    @if (loading()) {
      <p class="muted" role="status">Loading scores…</p>
    }

    <button type="button" class="vm-btn vm-btn--secondary" (click)="play.emit()">
      <vrmg-icon name="trophy" />
      @if (rows()[0]; as top) {
        Beat {{ formatScore(top.score) }}
      } @else {
        Play a round
      }
    </button>
  `,
  styles: [
    ':host { display: flex; flex-direction: column; gap: 20px; }',
    '.head { display: flex; justify-content: space-between; align-items: flex-end; gap: 12px; flex-wrap: wrap; }',
    '.gold { color: var(--neon-amber); }',
    'h2 { margin: 6px 0 0; font: 700 26px/30px var(--font-display); }',
    'ol { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 4px; }',
    '.empty { grid-column: 3 / -1; color: var(--text-muted); font-size: 15px; padding: 8px 0; }',
    '.muted { margin: 0; color: var(--text-muted); font-size: 14px; }',
    '.vm-btn { align-self: flex-start; }',
    '@media (max-width: 680px) { .vm-seg { display: flex; width: 100%; } .vm-seg label { flex: 1; justify-content: center; } .vm-rank { padding: 0 8px; } }'
  ]
})
export class TopPlayersComponent {
  readonly rows = input.required<ScoreEntry[]>();
  readonly meta = input.required<HubGameMeta>();
  readonly handle = input.required<string>();
  readonly loading = input(false);

  readonly gameChange = output<string>();
  readonly play = output<void>();

  protected readonly games = HUB_CATALOG;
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
