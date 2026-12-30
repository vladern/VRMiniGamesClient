import { isPlatformBrowser } from '@angular/common';
import { DestroyRef, Injectable, NgZone, PLATFORM_ID, inject, signal } from '@angular/core';
import { type Route, Router } from '@angular/router';
import { MatchSession } from '../../../shared/application/match/match-session';
import { playPathOf } from '../../../shared/domain/game/play-path-of';
import type { AframeScene } from '../aframe/aframe.types';
import { PortalGate } from './portal-gate';
import type { PortalHost, RelaySession, RelaySource } from './portals.types';
import { SessionRelay } from './session-relay';

/** The cinema needs a video, and the headset can only pick one on the page. */
const FLAT_START: readonly string[] = ['relieve'];
const ARRIVAL_LIMIT_MS = 20000;
/** Window frames stop while the headset presents, but timers don't. */
const LOOK_EVERY_MS = 30;

/** Takes the player from one game to another without leaving virtual reality. */
@Injectable({ providedIn: 'root' })
export class GamePortals {
  private readonly router = inject(Router);
  private readonly zone = inject(NgZone);
  private readonly match = inject(MatchSession);
  private readonly relay = this.connect();
  /** The page that opens now is for somebody who already wears the headset. */
  readonly isTravelling = signal(false);

  /** Call it from the constructor of the page. */
  gate(host: PortalHost): PortalGate {
    const gate = new PortalGate({
      host,
      note: () => (this.match.status() === 'idle' ? 'POINT AND PULL THE TRIGGER' : 'ANOTHER GAME = LEAVE THE ROOM'),
      prepare: (gameId) => this.prepare(gameId),
      travel: (gameId, scene) => this.zone.run(() => void this.travel(gameId, scene, gate)),
    });
    inject(DestroyRef).onDestroy(() => gate.dispose());
    return gate;
  }

  private connect(): SessionRelay | null {
    if (!isPlatformBrowser(inject(PLATFORM_ID))) return null;
    const { xr } = navigator as Navigator & { xr?: RelaySource };
    return xr ? new SessionRelay(xr) : null;
  }

  private async prepare(gameId: string): Promise<void> {
    const path = playPathOf(gameId).slice(1);
    const route: Route | undefined = this.router.config.find((one) => one.path === path);
    // If it can't be brought now, the router tries again and reports it.
    await Promise.resolve(route?.loadComponent?.()).catch(() => undefined);
  }

  private async travel(gameId: string, scene: AframeScene, gate: PortalGate): Promise<void> {
    const session = scene.renderer?.xr?.getSession?.() as unknown as RelaySession | null;
    const isCarried = Boolean(session && !FLAT_START.includes(gameId) && this.relay?.keep(session));
    gate.dispose();
    this.isTravelling.set(isCarried);
    await scene.exitVR?.();
    try {
      const isThere = await this.router.navigateByUrl(playPathOf(gameId));
      if (session && isCarried && isThere) await this.arrive(scene, session);
      if (this.relay?.isCarrying) await this.relay.drop();
    } catch (error) {
      // The player took the headset off on the way: the new game is there, on the page.
      console.warn('The trip between games ended outside virtual reality', error);
    } finally {
      this.isTravelling.set(false);
    }
  }

  /** The new game enters the headset as soon as its scene is ready. */
  private async arrive(last: AframeScene, session: RelaySession): Promise<void> {
    const limit = Date.now() + ARRIVAL_LIMIT_MS;
    while (this.relay?.isCarrying && Date.now() < limit) {
      const scene = document.querySelector<AframeScene>('a-scene');
      if (scene && scene !== last && scene.hasLoaded) {
        await scene.enterVR?.();
        this.relay.introduceHands(session);
        // The headset is short of memory, and the browser would only free the graphics of the last game some day.
        last.renderer?.forceContextLoss?.();
        return;
      }
      await new Promise((resolve) => setTimeout(resolve, LOOK_EVERY_MS));
    }
  }
}
