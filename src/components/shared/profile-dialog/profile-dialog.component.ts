import { ChangeDetectionStrategy, Component, inject, input, output, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { PlayerAuthenticator } from '../../../shared/application/account/player-authenticator';
import { PlayerRegistrar } from '../../../shared/application/account/player-registrar';
import { PlayerSession } from '../../../shared/application/account/player-session';
import { ArcadeState } from '../../../shared/application/arcade-state';
import { isNamedPlayer } from '../../../shared/domain/player/player';
import { formatScore } from '../../../shared/domain/score/score';
import { IconComponent } from '../icon/icon.component';
import { ModalDialogComponent } from '../modal-dialog/modal-dialog.component';
import { authErrorMessage } from './auth-error-message';

@Component({
  selector: 'vrmg-profile-dialog',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, IconComponent, ModalDialogComponent],
  template: `
    <vrmg-modal-dialog labelledBy="profile-title" (closed)="closed.emit()">
      <div class="body">
        <div class="head">
          <div class="who">
            @if (state.currentUser(); as user) {
              <span class="vm-avatar vm-avatar--lg avatar" aria-hidden="true">{{ user.username.charAt(0).toUpperCase() }}</span>
              <div>
                <h1 id="profile-title">{{ user.username }}</h1>
                <p>
                  @if (bestScore() !== null) { Your best: <strong>{{ formatScore(bestScore()!) }}</strong> } @else { No scores yet. Play a round! }
                </p>
              </div>
            } @else {
              <span class="vm-avatar vm-avatar--lg vm-avatar--empty avatar" aria-hidden="true">?</span>
              <div>
                <h1 id="profile-title">Who's playing?</h1>
                <p>Pick a name. That's all you need to play.</p>
              </div>
            }
          </div>
          <button type="button" class="vm-btn vm-btn--secondary vm-btn--icon" aria-label="Close" (click)="dialog().close()">
            <vrmg-icon name="close" />
          </button>
        </div>

        @if (state.currentUser()) {
          <button type="button" class="vm-btn vm-btn--secondary" (click)="signOut()">Sign out</button>
        } @else {
          <form class="vm-field" [class.vm-field--error]="nameError()" (ngSubmit)="saveName()">
            <label for="guest-name">Player name</label>
            <div class="row">
              <input
                id="guest-name"
                name="guestName"
                class="vm-input"
                maxlength="20"
                autocomplete="nickname"
                data-autofocus
                [(ngModel)]="guestName"
                [attr.aria-invalid]="nameError() ? true : null"
                [attr.aria-describedby]="nameError() ? 'guest-name-error' : null"
              />
              <button type="submit" class="vm-btn vm-btn--primary">Save</button>
            </div>
            @if (nameError()) {
              <span id="guest-name-error" class="vm-field__msg" role="alert">Type a name first, then save it.</span>
            }
          </form>

          <div class="divider">Keep your scores on every device</div>

          <div class="vm-seg" role="radiogroup" aria-label="Account">
            <label><input type="radio" name="account-tab" [checked]="tab() === 'sign-in'" (change)="pickTab('sign-in')" />Sign in</label>
            <label><input type="radio" name="account-tab" [checked]="tab() === 'create'" (change)="pickTab('create')" />Create account</label>
          </div>

          <form class="account" (ngSubmit)="submitAccount()">
            <div class="vm-field" [class.vm-field--error]="authError()">
              <label for="account-username">Username</label>
              <input
                id="account-username"
                name="username"
                class="vm-input"
                autocomplete="username"
                autocapitalize="none"
                spellcheck="false"
                [(ngModel)]="username"
                [attr.aria-describedby]="authError() ? 'account-error' : null"
              />
            </div>
            <div class="vm-field" [class.vm-field--error]="authError()">
              <label for="account-password">Password</label>
              <input
                id="account-password"
                name="password"
                type="password"
                class="vm-input"
                [attr.autocomplete]="tab() === 'create' ? 'new-password' : 'current-password'"
                [(ngModel)]="password"
                [attr.aria-describedby]="authError() ? 'account-error' : null"
              />
            </div>
            @if (authError(); as message) {
              <span id="account-error" class="vm-field__msg" role="alert">{{ message }}</span>
            }
            <button type="submit" class="vm-btn vm-btn--primary vm-btn--lg" [disabled]="busy()">
              {{ busy() ? 'One moment…' : tab() === 'create' ? 'Create account' : 'Sign in' }}
            </button>
          </form>
          <p class="note">No email needed. Guests can play everything.</p>
        }
      </div>
    </vrmg-modal-dialog>
  `,
  styles: [`
    .body { display: flex; flex-direction: column; gap: 24px; padding: 32px; }
    .head { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; }
    .who { display: flex; gap: 16px; align-items: center; min-width: 0; }
    .who > div { min-width: 0; }
    .avatar { flex: none; width: 56px; height: 56px; font-size: 24px; }
    h1 { margin: 0; font: 700 28px/32px var(--font-display); overflow-wrap: anywhere; }
    p { margin: 4px 0 0; color: var(--text-muted); font-size: 14px; line-height: 20px; }
    p strong { color: var(--text-primary); font-family: var(--font-mono); }
    .row { display: flex; gap: 8px; }
    .row input { flex: 1; min-width: 0; }
    .divider { display: flex; align-items: center; gap: 12px; color: var(--text-muted); font-size: 13px; }
    .divider::before, .divider::after { content: ''; flex: 1; height: 1px; background: var(--border-subtle); }
    .vm-seg { display: flex; }
    .vm-seg label { flex: 1; justify-content: center; }
    .account { display: flex; flex-direction: column; gap: 14px; }
    .account .vm-btn { margin-top: 10px; }
    .note { margin: -8px 0 0; text-align: center; font-size: 13px; }
    @media (max-width: 680px) { .body { padding: 16px; gap: 20px; } h1 { font-size: 24px; line-height: 28px; } }
  `],
})
export class ProfileDialogComponent {
  protected readonly state = inject(ArcadeState);
  private readonly playerRegistrar = inject(PlayerRegistrar);
  private readonly playerAuthenticator = inject(PlayerAuthenticator);
  private readonly playerSession = inject(PlayerSession);

  readonly bestScore = input<number | null>(null);
  readonly closed = output<void>();

  protected readonly dialog = viewChild.required(ModalDialogComponent);
  protected readonly formatScore = formatScore;
  protected readonly guestName = signal(isNamedPlayer(this.state.playerName()) ? this.state.playerName() : '');
  protected readonly nameError = signal(false);
  protected readonly tab = signal<'sign-in' | 'create'>('sign-in');
  protected readonly username = signal('');
  protected readonly password = signal('');
  protected readonly authError = signal<string | null>(null);
  protected readonly busy = signal(false);

  protected saveName(): void {
    const name = this.guestName().trim();
    this.nameError.set(!name);
    if (!name) return;
    this.state.playerName.set(name);
    this.dialog().close();
  }

  protected pickTab(tab: 'sign-in' | 'create'): void {
    this.tab.set(tab);
    this.authError.set(null);
  }

  protected async submitAccount(): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    this.authError.set(null);
    try {
      const error =
        this.tab() === 'create'
          ? await this.playerRegistrar.run(this.username(), this.password())
          : await this.playerAuthenticator.run(this.username(), this.password());
      if (error) {
        this.authError.set(authErrorMessage(error));
      } else {
        this.dialog().close();
      }
    } finally {
      this.busy.set(false);
    }
  }

  protected signOut(): void {
    this.playerSession.end();
    this.dialog().close();
  }
}
