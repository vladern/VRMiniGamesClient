import type { BenchReport } from '../../domain/bench.types';

/** The report as plain text, short enough to paste in a message. */
export function reportText({ engine, seconds, settings, device, checks }: BenchReport): string {
  const facts = { ...settings, ...device };
  return [
    `Relieve test: ${engine}, ${(seconds / 60).toFixed(1)} minutes`,
    ...checks.map((check) => `${check.passed ? 'OK' : 'FAIL'} ${check.name}: ${check.value} (goal ${check.target})`),
    ...Object.entries(facts).map(([name, value]) => `${name}: ${value}`),
  ].join('\n');
}
