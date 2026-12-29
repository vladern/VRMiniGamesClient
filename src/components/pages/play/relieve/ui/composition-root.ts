import type { Provider } from '@angular/core';
import { BenchReportsStorage } from '../infrastructure/bench-reports.storage';
import { DepthWorkerClient } from '../infrastructure/depth/depth-worker.client';
import { PreferencesStorage } from '../infrastructure/preferences.storage';
import { WatchedFilmsStorage } from '../infrastructure/watched-films.storage';
import { RelieveSession } from './session/relieve-session';
import { BENCH_REPORTS, NEW_DEPTH_ESTIMATOR, PREFERENCES, WATCHED_FILMS } from './tokens';

/** What the Relieve page needs from outside its section. */
export function provideRelieve(): Provider[] {
  return [
    { provide: NEW_DEPTH_ESTIMATOR, useValue: () => new DepthWorkerClient() },
    { provide: BENCH_REPORTS, useFactory: () => new BenchReportsStorage() },
    { provide: PREFERENCES, useFactory: () => new PreferencesStorage() },
    { provide: WATCHED_FILMS, useFactory: () => new WatchedFilmsStorage() },
    RelieveSession,
  ];
}
