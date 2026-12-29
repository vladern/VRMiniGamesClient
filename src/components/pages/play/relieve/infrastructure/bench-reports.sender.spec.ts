import { afterEach, expect, it, vi } from 'vitest';
import type { BenchReport } from '../domain/bench.types';
import { BenchReportsSender } from './bench-reports.sender';

const report = { id: '2026-12-29T10-28-36' } as BenchReport;
afterEach(() => vi.unstubAllGlobals());

it('keeps the report and sends it, and nothing breaks without a server', async () => {
  const send = vi.fn(() => Promise.reject(new Error('no server')));
  vi.stubGlobal('fetch', send);
  const kept = { save: vi.fn(), last: () => report };
  const reports = new BenchReportsSender(kept);
  reports.save(report);
  await Promise.resolve();
  expect(kept.save).toHaveBeenCalledWith(report);
  expect(send).toHaveBeenCalledWith('/graphql/relieve-report', expect.objectContaining({ method: 'POST', body: JSON.stringify(report) }));
  expect(reports.last()).toBe(report);
});
