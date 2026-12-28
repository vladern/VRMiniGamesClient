import { InjectionToken, type Provider } from '@angular/core';
import type { BenchReports } from '../domain/ports/bench-reports.port';
import type { DepthEstimator } from '../domain/ports/depth-estimator.port';
import { BenchReportsStorage } from '../infrastructure/bench-reports.storage';
import { DepthWorkerClient } from '../infrastructure/depth/depth-worker.client';

/** Each test starts with a new estimator, disposed with it. */
export const NEW_DEPTH_ESTIMATOR = new InjectionToken<() => DepthEstimator>('NEW_DEPTH_ESTIMATOR');
export const BENCH_REPORTS = new InjectionToken<BenchReports>('BENCH_REPORTS');

/** What the Relieve page needs from outside its section. */
export function provideRelieve(): Provider[] {
  return [
    { provide: NEW_DEPTH_ESTIMATOR, useValue: () => new DepthWorkerClient() },
    { provide: BENCH_REPORTS, useFactory: () => new BenchReportsStorage() },
  ];
}
