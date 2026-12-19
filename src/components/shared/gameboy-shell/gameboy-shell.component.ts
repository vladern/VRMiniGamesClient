import { Component, EventEmitter, HostListener, Input, OnDestroy, Output, signal, ChangeDetectionStrategy } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  DpadStateTracker,
  createInitialDirectionState,
  type DirectionState,
  type GameboyDirection,
  type GameboyDpadEvent,
} from './dpad-tracker';

export type { GameboyDirection, GameboyDpadEvent };

export type GameboyViewMode = 'vr' | '2d';

/** True when the viewport uses the handheld (GameBoy) layout. */
export function prefersHandheldLayout(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(max-width: 680px)').matches
  );
}

/**
 * Wraps the game viewport and projects a tactile Cyberpunk GameBoy handheld
 * console around it on mobile viewports (<= 680px), while staying invisible
 * on desktop/tablet screens.
 */
@Component({
  selector: 'vrmg-gameboy-shell',
  standalone: true,
  imports: [RouterLink],
  template: `
    <div class="gb-view-switch mono" [class.accent-pink]="accent === 'pink'" role="group" aria-label="View mode">
      <button
        type="button"
        [class.active]="viewMode === 'vr'"
        [attr.aria-pressed]="viewMode === 'vr'"
        (click)="selectView('vr', $event)"
      >
        3D VR
      </button>
      <button
        type="button"
        [class.active]="viewMode === '2d'"
        [attr.aria-pressed]="viewMode === '2d'"
        (click)="selectView('2d', $event)"
      >
        2D CLASSIC
      </button>
    </div>

    <div class="gb-frame" [class.accent-pink]="accent === 'pink'">
      <div class="gb-top-ridge">
        <a routerLink="/" class="gb-hub-link mono">← HUB</a>
        <span class="gb-title mono">{{ gameTitle }}</span>
        <div class="gb-pills mono">
          <span class="gb-pill">{{ modeTag }}</span>
          @if (subTag) {
            <span class="gb-pill sub">{{ subTag }}</span>
          }
        </div>
      </div>

      <div class="gb-bezel">
        <div class="gb-bezel-top mono" aria-hidden="true">
          <span class="gb-battery">
            <span class="gb-led" [class.paused]="paused"></span>
            PWR
          </span>
          <span class="gb-matrix-line"></span>
          <span class="gb-matrix-label">DOT MATRIX · WEBXR</span>
        </div>

        <div class="gb-screen-well">
          <ng-content select="[gbScreen]"></ng-content>
        </div>

        <div class="gb-hud-slot">
          <ng-content select="[gbHud]"></ng-content>
        </div>

        <div class="gb-bezel-brand mono" aria-hidden="true">
          <span>VRMG</span>
          <span class="gb-pocket-tag">POCKET</span>
        </div>
      </div>

      <div class="gb-deck" role="group" aria-label="GameBoy handheld controls">
        <div class="gb-main-row">
          <div class="gb-dpad" role="group" aria-label="Directional pad">
            <button
              type="button"
              class="dpad-btn dpad-up"
              [class.active]="activeDirs().up"
              aria-label="D-Pad Up"
              (pointerdown)="onDirDown('up', $event)"
              (pointerup)="onDirUp('up')"
              (pointercancel)="onDirUp('up')"
              (pointerleave)="onDirUp('up')"
              (keydown.enter)="triggerTap('up', $event)"
              (keydown.space)="triggerTap('up', $event)"
            >
              ▲
            </button>
            <button
              type="button"
              class="dpad-btn dpad-left"
              [class.active]="activeDirs().left"
              [class.dimmed]="!horizontalEnabled"
              aria-label="D-Pad Left"
              (pointerdown)="onDirDown('left', $event)"
              (pointerup)="onDirUp('left')"
              (pointercancel)="onDirUp('left')"
              (pointerleave)="onDirUp('left')"
              (keydown.enter)="triggerTap('left', $event)"
              (keydown.space)="triggerTap('left', $event)"
            >
              ◀
            </button>
            <div class="dpad-center" aria-hidden="true">
              <span class="dpad-dimple"></span>
            </div>
            <button
              type="button"
              class="dpad-btn dpad-right"
              [class.active]="activeDirs().right"
              [class.dimmed]="!horizontalEnabled"
              aria-label="D-Pad Right"
              (pointerdown)="onDirDown('right', $event)"
              (pointerup)="onDirUp('right')"
              (pointercancel)="onDirUp('right')"
              (pointerleave)="onDirUp('right')"
              (keydown.enter)="triggerTap('right', $event)"
              (keydown.space)="triggerTap('right', $event)"
            >
              ▶
            </button>
            <button
              type="button"
              class="dpad-btn dpad-down"
              [class.active]="activeDirs().down"
              aria-label="D-Pad Down"
              (pointerdown)="onDirDown('down', $event)"
              (pointerup)="onDirUp('down')"
              (pointercancel)="onDirUp('down')"
              (pointerleave)="onDirUp('down')"
              (keydown.enter)="triggerTap('down', $event)"
              (keydown.space)="triggerTap('down', $event)"
            >
              ▼
            </button>
          </div>

          <div class="gb-ab-well">
            <div class="gb-ab-trough">
              <div class="gb-action-unit">
                <button
                  type="button"
                  class="gb-round-btn btn-b mono"
                  [attr.aria-label]="'Button B: ' + bLabel"
                  (click)="emitAction('b', $event)"
                >
                  B
                </button>
                <span class="gb-btn-cap mono">{{ bLabel }}</span>
              </div>
              <div class="gb-action-unit">
                <button
                  type="button"
                  class="gb-round-btn btn-a mono"
                  [attr.aria-label]="'Button A: ' + aLabel"
                  (click)="emitAction('a', $event)"
                >
                  A
                </button>
                <span class="gb-btn-cap mono">{{ aLabel }}</span>
              </div>
            </div>
          </div>
        </div>

        <div class="gb-bottom-row">
          <div class="gb-meta-pills">
            <button
              type="button"
              class="gb-pill-hit"
              [attr.aria-label]="'Select: ' + selectLabel"
              (click)="emitAction('select', $event)"
            >
              <span class="gb-rubber-pill"></span>
              <span class="gb-pill-cap mono">{{ selectLabel }}</span>
            </button>
            <button
              type="button"
              class="gb-pill-hit"
              [class.is-paused]="paused"
              [attr.aria-label]="'Start: ' + startLabel"
              (click)="emitAction('start', $event)"
            >
              <span class="gb-rubber-pill"></span>
              <span class="gb-pill-cap mono">{{ startLabel }}</span>
            </button>
          </div>

          <div class="gb-speaker" aria-hidden="true">
            <span></span><span></span><span></span><span></span><span></span><span></span>
          </div>
        </div>
      </div>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.Eager,
  styles: [`
    :host { display: block; }
    .gb-frame, .gb-bezel, .gb-screen-well { display: contents; }
    .gb-top-ridge, .gb-bezel-top, .gb-hud-slot, .gb-bezel-brand, .gb-deck, .gb-view-switch { display: none; }

    @media (max-width: 680px) {
      .gb-view-switch {
        display: flex;
        gap: 0.35rem;
        max-width: 390px;
        margin: 0 auto 0.5rem;
        padding: 0.3rem;
        border-radius: 999px;
        background: rgba(12, 14, 26, 0.9);
        border: 1px solid rgba(255, 255, 255, 0.1);
      }
      .gb-view-switch button {
        flex: 1;
        min-height: 44px;
        border: none;
        border-radius: 999px;
        background: transparent;
        color: var(--text-muted);
        font-size: 0.8rem;
        font-weight: 700;
        letter-spacing: 0.06em;
        touch-action: manipulation;
      }
      .gb-view-switch button.active { background: var(--neon-cyan); color: #051314; }
      .gb-view-switch.accent-pink button.active { background: var(--neon-pink); color: #fff; }
      .gb-frame {
        display: flex;
        flex-direction: column;
        gap: 0.6rem;
        max-width: 390px;
        width: 100%;
        margin: 0 auto 0.75rem;
        padding: 0.65rem 0.7rem calc(0.8rem + env(safe-area-inset-bottom, 0px));
        background: linear-gradient(165deg, #1b2034 0%, #101322 55%, #0c0e1a 100%);
        border: 1px solid rgba(0, 245, 212, 0.28);
        border-radius: 18px 18px 46px 18px;
        box-shadow: 0 18px 40px rgba(0, 0, 0, 0.65), inset 0 1px 0 rgba(255, 255, 255, 0.08);
      }
      .gb-frame.accent-pink {
        border-color: rgba(255, 46, 151, 0.34);
      }
      .gb-top-ridge {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 0.4rem;
        padding: 0 0.2rem 0.25rem;
        border-bottom: 1px solid rgba(255, 255, 255, 0.06);
      }
      .gb-hub-link {
        display: inline-flex;
        align-items: center;
        min-height: 28px;
        font-size: 0.7rem;
        color: var(--neon-cyan);
        font-weight: 700;
      }
      .accent-pink .gb-hub-link { color: var(--neon-pink); }
      .gb-title { font-size: 0.72rem; font-weight: 700; letter-spacing: 0.08em; color: var(--text-primary); }
      .gb-pills { display: flex; gap: 0.3rem; }
      .gb-pill {
        font-size: 0.62rem;
        padding: 0.14rem 0.42rem;
        border-radius: 999px;
        background: rgba(0, 245, 212, 0.14);
        color: var(--neon-cyan);
        border: 1px solid rgba(0, 245, 212, 0.38);
      }
      .gb-pill.sub {
        background: rgba(255, 46, 151, 0.15);
        color: var(--neon-pink);
        border-color: rgba(255, 46, 151, 0.4);
      }
      .gb-bezel {
        display: flex;
        flex-direction: column;
        gap: 0.35rem;
        padding: 0.48rem 0.52rem 0.42rem;
        background: #080b14;
        border: 1px solid rgba(255, 255, 255, 0.1);
        border-radius: 12px 12px 26px 12px;
        box-shadow: inset 0 2px 10px rgba(0, 0, 0, 0.85);
      }
      .gb-bezel-top {
        display: flex;
        align-items: center;
        gap: 0.45rem;
        font-size: 0.56rem;
        color: var(--text-muted);
        letter-spacing: 0.08em;
      }
      .gb-battery { display: inline-flex; align-items: center; gap: 0.25rem; }
      .gb-led {
        width: 7px;
        height: 7px;
        border-radius: 50%;
        background: #06d6a0;
        box-shadow: 0 0 8px #06d6a0;
      }
      .gb-led.paused {
        background: var(--neon-amber);
        box-shadow: 0 0 8px var(--neon-amber);
      }
      .gb-matrix-line {
        flex: 1;
        height: 3px;
        border-top: 1px solid rgba(255, 46, 151, 0.55);
        border-bottom: 1px solid rgba(0, 245, 212, 0.55);
      }
      .gb-screen-well {
        display: block;
        border-radius: 6px;
        overflow: hidden;
        background: #040610;
        border: 1px solid rgba(0, 245, 212, 0.22);
      }
      .gb-hud-slot { display: block; }
      .gb-bezel-brand {
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding: 0 0.2rem;
        font-size: 0.62rem;
        color: var(--text-muted);
        letter-spacing: 0.14em;
      }
      .gb-pocket-tag {
        font-style: italic;
        color: var(--neon-cyan);
        font-weight: 700;
      }
      .accent-pink .gb-pocket-tag { color: var(--neon-pink); }

      .gb-deck {
        display: flex;
        flex-direction: column;
        gap: 0.55rem;
        padding: 0.3rem 0.25rem 0;
      }
      .gb-main-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 0.5rem;
      }
      .gb-dpad {
        display: grid;
        grid-template-columns: repeat(3, 51px);
        grid-template-rows: repeat(3, 51px);
        flex-shrink: 0;
        touch-action: none;
        user-select: none;
      }
      .dpad-btn {
        min-width: 51px;
        min-height: 51px;
        border: 1px solid rgba(255, 255, 255, 0.14);
        background: linear-gradient(180deg, #272d44 0%, #171b2b 100%);
        color: var(--text-primary);
        font-size: 1rem;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 0;
        touch-action: none;
        user-select: none;
        box-shadow: 0 3px 0 #090b14;
        transition: transform 0.06s ease, background 0.1s ease, border-color 0.1s ease;
      }
      .dpad-up { grid-column: 2; grid-row: 1; border-radius: 8px 8px 0 0; }
      .dpad-left { grid-column: 1; grid-row: 2; border-radius: 8px 0 0 8px; }
      .dpad-center {
        grid-column: 2;
        grid-row: 2;
        background: #1a1f31;
        display: flex;
        align-items: center;
        justify-content: center;
      }
      .dpad-dimple {
        width: 21px;
        height: 21px;
        border-radius: 50%;
        background: radial-gradient(circle, #0e111d 0%, #1d2236 100%);
        border: 1px solid rgba(255, 255, 255, 0.08);
      }
      .dpad-right { grid-column: 3; grid-row: 2; border-radius: 0 8px 8px 0; }
      .dpad-down { grid-column: 2; grid-row: 3; border-radius: 0 0 8px 8px; }
      .dpad-btn.active {
        transform: translateY(2px);
        border-color: var(--neon-cyan);
        color: var(--neon-cyan);
        background: #102a36;
        box-shadow: 0 0 12px rgba(0, 245, 212, 0.45);
      }
      .dpad-btn.dimmed { opacity: 0.48; }

      .gb-ab-well {
        display: flex;
        align-items: center;
        justify-content: center;
        flex: 1;
      }
      .gb-ab-trough {
        display: flex;
        gap: 0.85rem;
        padding: 0.45rem 0.65rem;
        border-radius: 999px;
        background: rgba(8, 10, 18, 0.72);
        border: 1px solid rgba(255, 255, 255, 0.07);
        transform: rotate(-20deg);
      }
      .gb-action-unit {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 0.2rem;
        transform: rotate(20deg);
      }
      .gb-round-btn {
        width: 58px;
        height: 58px;
        border-radius: 50%;
        border: 2px solid rgba(255, 255, 255, 0.22);
        font-size: 1.15rem;
        font-weight: 800;
        color: #fff;
        touch-action: manipulation;
        user-select: none;
        box-shadow: 0 4px 0 #090b14, 0 6px 14px rgba(0, 0, 0, 0.5);
        transition: transform 0.06s ease;
      }
      .gb-round-btn:active { transform: translateY(2px); box-shadow: 0 1px 0 #090b14; }
      .btn-b { background: radial-gradient(circle at 30% 30%, #26f7de, #008c7a); color: #051314; border-color: rgba(0, 245, 212, 0.75); }
      .btn-a { background: radial-gradient(circle at 30% 30%, #ff58ae, #b51264); border-color: rgba(255, 46, 151, 0.75); }
      .gb-btn-cap { font-size: 0.7rem; color: var(--text-muted); font-weight: 700; letter-spacing: 0.05em; }

      .gb-bottom-row {
        display: flex;
        align-items: flex-end;
        justify-content: space-between;
        gap: 0.5rem;
        padding: 0 0.25rem;
      }
      .gb-meta-pills {
        display: flex;
        gap: 0.85rem;
        margin: 0 auto;
        padding-left: 1.5rem;
      }
      .gb-pill-hit {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 0.24rem;
        min-width: 64px;
        min-height: 51px;
        background: transparent;
        border: none;
        padding: 0.2rem;
        color: var(--text-muted);
        transform: rotate(-18deg);
        touch-action: manipulation;
      }
      .gb-rubber-pill {
        width: 55px;
        height: 14px;
        border-radius: 999px;
        background: linear-gradient(180deg, #3a425e 0%, #202538 100%);
        border: 1px solid rgba(255, 255, 255, 0.16);
        box-shadow: 0 2px 0 #070910;
      }
      .gb-pill-hit:active .gb-rubber-pill { transform: translateY(1px); }
      .gb-pill-hit.is-paused .gb-rubber-pill {
        background: var(--neon-amber);
        border-color: var(--neon-amber);
        box-shadow: 0 0 10px rgba(255, 183, 3, 0.55);
      }
      .gb-pill-cap { font-size: 0.66rem; letter-spacing: 0.06em; font-weight: 700; }

      .gb-speaker {
        display: flex;
        gap: 4px;
        transform: rotate(-28deg);
        padding-bottom: 0.35rem;
      }
      .gb-speaker span {
        width: 4px;
        height: 28px;
        border-radius: 999px;
        background: #070910;
        border: 1px solid rgba(255, 255, 255, 0.07);
      }
    }

    @media (prefers-reduced-motion: reduce) {
      .dpad-btn, .gb-round-btn { transition: none; }
    }
  `],
})
export class GameboyShellComponent implements OnDestroy {
  @Input() gameTitle = 'ARCADE';
  @Input() accent: 'cyan' | 'pink' = 'cyan';
  @Input() modeTag = 'VR 3D';
  @Input() subTag = '';
  @Input() aLabel = 'DROP';
  @Input() bLabel = 'ROT';
  @Input() selectLabel = 'VR / 2D';
  @Input() startLabel = 'PAUSE';
  @Input() paused = false;
  @Input() horizontalEnabled = true;
  @Input() viewMode: GameboyViewMode = 'vr';

  @Output() viewChange = new EventEmitter<GameboyViewMode>();
  @Output() dpadChange = new EventEmitter<GameboyDpadEvent>();
  @Output() dpadTap = new EventEmitter<GameboyDirection>();
  @Output() pressA = new EventEmitter<void>();
  @Output() pressB = new EventEmitter<void>();
  @Output() pressSelect = new EventEmitter<void>();
  @Output() pressStart = new EventEmitter<void>();

  private readonly dpad = new DpadStateTracker();
  readonly activeDirs = signal<DirectionState>(createInitialDirectionState());

  ngOnDestroy(): void {
    this.releaseAll();
  }

  @HostListener('window:pointerup')
  @HostListener('window:pointercancel')
  onGlobalPointerRelease(): void {
    this.releaseAll();
  }

  onDirDown(direction: GameboyDirection, event?: Event): void {
    if (event?.cancelable) {
      event.preventDefault();
    }
    this.dpadTap.emit(direction);
    const res = this.dpad.press(direction);
    if (res.changed) {
      this.activeDirs.set(res.state);
      this.dpadChange.emit({ direction, active: true });
    }
  }

  onDirUp(direction: GameboyDirection): void {
    const res = this.dpad.release(direction);
    if (res.changed) {
      this.activeDirs.set(res.state);
      this.dpadChange.emit({ direction, active: false });
    }
  }

  triggerTap(direction: GameboyDirection, event?: Event): void {
    if (event?.cancelable) {
      event.preventDefault();
    }
    this.dpadTap.emit(direction);
  }

  releaseAll(): void {
    const released = this.dpad.releaseAll();
    if (released.length === 0) return;
    for (const dir of released) {
      this.dpadChange.emit({ direction: dir, active: false });
    }
    this.activeDirs.set(this.dpad.snapshot());
  }

  selectView(mode: GameboyViewMode, event?: Event): void {
    (event?.currentTarget as HTMLElement | null)?.blur();
    if (mode !== this.viewMode) {
      this.viewChange.emit(mode);
    }
  }

  emitAction(btn: 'a' | 'b' | 'select' | 'start', event?: Event): void {
    (event?.currentTarget as HTMLElement | null)?.blur();
    if (btn === 'a') this.pressA.emit();
    else if (btn === 'b') this.pressB.emit();
    else if (btn === 'select') this.pressSelect.emit();
    else this.pressStart.emit();
  }
}
