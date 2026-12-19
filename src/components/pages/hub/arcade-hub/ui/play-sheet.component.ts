import { ChangeDetectionStrategy, Component, OnInit, computed, inject, input, output, signal, viewChild } from '@angular/core';
import type { GameInfo } from '../../../../../shared/domain/game/game';
import { LeaderboardFinder } from '../../../../../shared/application/scores/leaderboard-finder';
import { type ScoreEntry, formatScore } from '../../../../../shared/domain/score/score';
import { IconComponent } from '../../../../shared/icon/icon.component';
import { ModalDialogComponent } from '../../../../shared/modal-dialog/modal-dialog.component';
import type { HubGameMeta, PlayModeId } from '../domain/hub-catalog';
import { DeviceTagsComponent } from './game-card.component';

type XrNavigator = Navigator & { xr?: { isSessionSupported?(mode: string): Promise<boolean> } };

@Component({
  selector: 'vrmg-play-sheet',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent, ModalDialogComponent, DeviceTagsComponent],
  template: `
    <vrmg-modal-dialog labelledBy="play-sheet-title" width="1040px" (closed)="closed.emit()">
      <div class="sheet" [style.--accent]="meta().accent">
        <div class="info">
          <img [src]="game().coverImage" [alt]="game().coverAlt ?? game().title" width="1280" height="720" />
          <div class="info-body">
            <div class="tags"><vrmg-device-tags [devices]="meta().devices" /></div>
            <p>{{ meta().sheetBlurb }}</p>
            <div class="controls">
              <h2 class="vm-label">Controls</h2>
              @for (control of meta().controls; track control.icon) {
                <div class="control"><vrmg-icon [name]="control.icon" /><span>{{ control.text }}</span></div>
              }
            </div>
            @if (topScore(); as top) {
              <div class="best">
                <vrmg-icon name="trophy" />
                <span>Top score: <strong>{{ formatScore(top.score) }}</strong> by {{ top.playerName }}</span>
              </div>
            }
          </div>
        </div>

        <form class="main" (submit)="$event.preventDefault(); submit()">
          <div class="head">
            <div>
              <span class="vm-label accent">{{ game().title }}</span>
              <h1 id="play-sheet-title">Choose how to play</h1>
            </div>
            <button type="button" class="vm-btn vm-btn--secondary vm-btn--icon" aria-label="Close" (click)="dialog().close()">
              <vrmg-icon name="close" />
            </button>
          </div>

          <fieldset>
            <legend class="vm-label">Mode</legend>
            @for (option of meta().modes; track option.id; let first = $first) {
              <label class="vm-mode" [style.--accent]="meta().accent">
                <input
                  type="radio"
                  name="play-mode"
                  [value]="option.id"
                  [checked]="option.id === mode()"
                  [attr.data-autofocus]="first ? '' : null"
                  (change)="mode.set(option.id)"
                />
                <span class="vm-mode__icon"><vrmg-icon [name]="option.icon" /></span>
                <span>
                  <span class="vm-mode__title">{{ option.title }}</span>
                  <span class="vm-mode__desc">{{ option.description }}</span>
                </span>
              </label>
            }
          </fieldset>

          <div class="foot">
            <div class="view">
              <span class="vm-label" id="play-on-label">Play on</span>
              <div class="vm-seg" role="radiogroup" aria-labelledby="play-on-label" aria-describedby="play-on-hint">
                <label><input type="radio" name="play-on" [checked]="view() === 'screen'" (change)="pickView('screen')" /><vrmg-icon name="screen" /> Screen</label>
                <label><input type="radio" name="play-on" [checked]="view() === 'vr'" (change)="pickView('vr')" /><vrmg-icon name="vr" /> VR headset</label>
              </div>
            </div>
            <button type="submit" class="vm-btn vm-btn--primary vm-btn--lg play" [style.--accent]="meta().accent" [disabled]="busy()">
              <vrmg-icon name="play" /> {{ busy() ? 'Creating room…' : 'Play' }}
            </button>
            <p id="play-on-hint" class="hint" aria-live="polite">{{ viewHint() }}</p>
          </div>
        </form>
      </div>
    </vrmg-modal-dialog>
  `,
  styles: [`
    .sheet { display: grid; grid-template-columns: 420px 1fr; }
    .info { background: var(--bg-sunken); }
    .info > img { width: 100%; height: auto; aspect-ratio: 16 / 9; object-fit: cover; display: block; }
    .info-body { display: flex; flex-direction: column; gap: 16px; padding: 24px; }
    .info p { margin: 0; color: #d2d6e4; font-size: 15px; line-height: 22px; }
    .tags { display: flex; gap: 8px; flex-wrap: wrap; }
    .controls { display: flex; flex-direction: column; gap: 10px; color: var(--text-muted); }
    .controls h2 { margin: 0; }
    .control { display: grid; grid-template-columns: 24px 1fr; gap: 12px; align-items: center; font-size: 14px; }
    .control span { color: #d2d6e4; }
    .best { display: flex; align-items: center; gap: 10px; padding: 12px; border-radius: var(--radius-md); background: rgba(255, 255, 255, .03); color: var(--neon-amber); font-size: 14px; }
    .best span { color: var(--text-muted); }
    .best strong { color: var(--text-primary); font-family: var(--font-mono); }
    .main { display: flex; flex-direction: column; gap: 24px; padding: 32px; min-width: 0; }
    .head { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; }
    .accent { color: var(--accent); }
    h1 { margin: 6px 0 0; font: 700 40px/44px var(--font-display); }
    fieldset { border: 0; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 12px; min-width: 0; }
    legend { padding: 0; margin-bottom: 12px; }
    .foot { display: flex; justify-content: space-between; align-items: flex-end; gap: 16px; flex-wrap: wrap; margin-top: auto; padding-top: 20px; border-top: 1px solid var(--border-subtle); }
    .view { display: flex; flex-direction: column; gap: 8px; }
    .play { min-width: 200px; }
    .hint { flex-basis: 100%; min-height: 20px; margin: 0; color: var(--text-muted); font-size: 14px; line-height: 20px; }
    @media (max-width: 900px) {
      .sheet { grid-template-columns: 1fr; }
      .main { order: -1; }
      .info > img { display: none; }
    }
    @media (max-width: 680px) {
      .main { padding: 16px; gap: 16px; }
      h1 { font-size: 28px; line-height: 32px; }
      .info-body { padding: 16px; }
      .view, .view .vm-seg, .play { width: 100%; }
      .view .vm-seg label { flex: 1; justify-content: center; }
    }
  `],
})
export class PlaySheetComponent implements OnInit {
  private readonly leaderboardFinder = inject(LeaderboardFinder);

  readonly game = input.required<GameInfo>();
  readonly meta = input.required<HubGameMeta>();
  readonly busy = input(false);

  readonly closed = output<void>();
  readonly start = output<PlayModeId>();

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
    if (!this.busy()) this.start.emit(this.mode());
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
