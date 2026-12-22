import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { LeaderboardFinder } from '../../../../../../shared/application/scores/leaderboard-finder';
import { formatScore } from '../../../../../../shared/domain/score/score';
import { IconComponent } from '../../../../../shared/icon/icon.component';
import { ModalDialogComponent } from '../../../../../shared/modal-dialog/modal-dialog.component';
import { DeviceTagsComponent } from '../device-tags/device-tags.component';
import { GameLauncher } from '../game-launcher/game-launcher';
import type { HubGameMeta, PlayModeId } from '../../domain/hub-catalog.types';
import type { GameInfo } from '../../../../../../shared/domain/game/game.types';
import type { ScoreEntry } from '../../../../../../shared/domain/score/score.types';
import type { XrNavigator } from './play-sheet.types';

@Component({
  selector: 'vrmg-play-sheet',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent, ModalDialogComponent, DeviceTagsComponent],
  templateUrl: './play-sheet.component.html',
  styleUrl: './play-sheet.component.scss',
})
export class PlaySheetComponent implements OnInit {
  /** Provided by the page, so a room being created survives closing the sheet. */
  protected readonly launcher = inject(GameLauncher);
  private readonly leaderboardFinder = inject(LeaderboardFinder);

  readonly game = input.required<GameInfo>();
  readonly meta = input.required<HubGameMeta>();

  readonly closed = output<void>();

  protected readonly dialog = viewChild.required(ModalDialogComponent);
  protected readonly formatScore = formatScore;
  protected readonly mode = signal<PlayModeId>('solo');
  protected readonly view = signal<'screen' | 'vr'>('screen');
  protected readonly vrReady = signal(false);
  protected readonly topScore = signal<ScoreEntry | null>(null);
  /** The game pages have no "start in VR" option, so this tells the player how to get there. */
  protected readonly viewHint = computed(() => {
    if (this.view() === 'screen') return '';
    return this.vrReady()
      ? 'Once the game opens, press the VR button on it to step inside.'
      : "We can't see a headset here. Open this page in your headset's browser to play in VR.";
  });
  private viewPicked = false;

  ngOnInit(): void {
    void this.detectHeadset();
    void this.leaderboardFinder.run(this.game().id, 1).then((rows) => this.topScore.set(rows[0] ?? null));
  }

  protected pickView(view: 'screen' | 'vr'): void {
    this.viewPicked = true;
    this.view.set(view);
  }

  protected submit(): void {
    if (!this.launcher.creatingRoom()) void this.launcher.start(this.game().id, this.mode());
  }

  private async detectHeadset(): Promise<void> {
    try {
      const supported = await (navigator as XrNavigator).xr?.isSessionSupported?.('immersive-vr');
      if (!supported) return;
      this.vrReady.set(true);
      if (!this.viewPicked) this.view.set('vr');
    } catch {
      // Blocked or unavailable: keep "Screen" selected.
    }
  }
}
