import { inject, isDevMode, type Provider } from '@angular/core';
import { ROOM_REPOSITORY } from '../../../../../shared/di/room-repository.token';
import { BenchReportsSender } from '../infrastructure/bench-reports.sender';
import { BenchReportsStorage } from '../infrastructure/bench-reports.storage';
import { DepthWorkerClient } from '../infrastructure/depth/depth-worker.client';
import { sendModelTrace } from '../infrastructure/depth/model-trace';
import { JellyfinServer } from '../infrastructure/jellyfin/jellyfin-server';
import { KeptDepthStorage } from '../infrastructure/kept-depth.storage';
import { BrowserMicrophone } from '../infrastructure/together/browser-microphone';
import { ServerFilmRooms } from '../infrastructure/together/server-film-rooms';
import { WebRtcLine } from '../infrastructure/together/webrtc-line';
import { PreferencesStorage } from '../infrastructure/preferences.storage';
import { WatchedFilmsStorage } from '../infrastructure/watched-films.storage';
import { isLightDevice } from './session/is-light-device';
import { LibrarySession } from './session/library-session';
import { RelieveSession } from './session/relieve-session';
import { WatchParty } from './session/watch-party';
import { BENCH_REPORTS, FILM_ROOMS, KEPT_DEPTH, MEDIA_SERVER, MICROPHONE, NEW_DEPTH_ESTIMATOR, PREFERENCES, WATCHED_FILMS } from './tokens';

/** What the page of the cinema needs from outside its section. */
export function provideRelieve(): Provider[] {
  return [
    { provide: NEW_DEPTH_ESTIMATOR, useValue: () => new DepthWorkerClient((ready, isPersistent) => void (isDevMode() && sendModelTrace(ready, isPersistent).catch(() => undefined))) },
    { provide: BENCH_REPORTS, useFactory: () => (isDevMode() ? new BenchReportsSender(new BenchReportsStorage()) : new BenchReportsStorage()) },
    { provide: FILM_ROOMS, useFactory: () => new ServerFilmRooms(inject(ROOM_REPOSITORY), () => new WebRtcLine()) },
    { provide: KEPT_DEPTH, useFactory: () => new KeptDepthStorage() },
    { provide: MEDIA_SERVER, useFactory: () => new JellyfinServer(isLightDevice()) },
    { provide: MICROPHONE, useFactory: () => new BrowserMicrophone() },
    { provide: PREFERENCES, useFactory: () => new PreferencesStorage() },
    { provide: WATCHED_FILMS, useFactory: () => new WatchedFilmsStorage() },
    RelieveSession,
    LibrarySession,
    WatchParty,
  ];
}
