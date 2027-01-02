import type { KeptMap } from '../ports/kept-depth.port';

/** The AI makes at least one map per second, but a busy device skips pictures. A longer hole is a jump of the viewer. */
export const MOST_GAP_SECONDS = 4;

/** The kept maps that cover the film from `from` on without a hole. Where another run of the AI begins, a shot begins too, so that nobody compares them. */
export function unbrokenRun(maps: readonly KeptMap[], from: number): KeptMap[] {
  const next = maps.findIndex(({ note }) => note.time > from);
  const start = Math.max(0, (next < 0 ? maps.length : next) - 1);
  if (!maps[start] || Math.abs(maps[start].note.time - from) > MOST_GAP_SECONDS) return [];
  const run = [maps[start]];
  for (const map of maps.slice(start + 1)) {
    const before = run[run.length - 1];
    if (map.note.time - before.note.time > MOST_GAP_SECONDS) break;
    const isAnother = map.run !== before.run && !map.note.shot;
    run.push(isAnother ? { ...map, note: { ...map.note, shot: { after: before.note.time, from: map.note.time } } } : map);
  }
  return run;
}
