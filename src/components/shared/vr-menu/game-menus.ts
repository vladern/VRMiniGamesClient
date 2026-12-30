import { DestroyRef, Injectable, NgZone, inject } from '@angular/core';
import { ArcadeState } from '../../../shared/application/arcade-state';
import { MatchSession } from '../../../shared/application/match/match-session';
import { PLAYER_MEMORY } from '../../../shared/di/player-memory.token';
import { SOUND_PLAYER } from '../../../shared/di/sound-player.token';
import { DEFAULT_GAMES } from '../../../shared/domain/game/game-catalog';
import { isNamedPlayer } from '../../../shared/domain/player/player';
import { GamePortals } from '../portals/game-portals';
import { MenuGate } from './menu-gate';
import type { MenuHost } from './vr-menu.types';

/** Gives each game the menu of the headset, with the portals inside. */
@Injectable({ providedIn: 'root' })
export class GameMenus {
  private readonly portals = inject(GamePortals);
  private readonly sound = inject(SOUND_PLAYER);
  private readonly memory = inject(PLAYER_MEMORY);
  private readonly state = inject(ArcadeState);
  private readonly match = inject(MatchSession);
  private readonly zone = inject(NgZone);

  /** The page opens now for somebody who already wears the headset. */
  readonly isTravelling = this.portals.isTravelling;

  /** Call it from the constructor of the page. */
  gate(host: MenuHost): MenuGate {
    const game = DEFAULT_GAMES.find(({ id }) => id === host.gameId);
    const gate = new MenuGate({
      host,
      title: game?.title ?? '',
      color: game?.accentColor ?? '#5ff3ff',
      portals: this.portals.gate(host),
      sound: this.sound,
      memory: this.memory,
      isRoom: () => this.match.status() !== 'idle',
      playerName: () => (isNamedPlayer(this.state.playerName()) ? this.state.playerName().trim() : null),
      setPlayerName: (name) => {
        this.state.playerName.set(name);
        this.memory.keepName(name);
      },
      run: (work) => this.zone.run(work),
    });
    inject(DestroyRef).onDestroy(() => gate.dispose());
    return gate;
  }

  /** What the button to play again says in a room where both have to agree. */
  rematchLabel(): string {
    const asked = this.match.rematchRequestedBy();
    if (!asked) return 'Ask for a rematch';
    return asked === this.match.role() ? 'Waiting for the other player' : 'Accept the rematch';
  }

  askRematch(): void {
    this.match.requestRematch();
  }
}
