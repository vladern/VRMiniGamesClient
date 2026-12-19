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
  templateUrl: './profile-dialog.component.html',
  styleUrl: './profile-dialog.component.scss',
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
