/** Sixteenths in the two beats that the pattern of falls takes. */
const PATTERN_STEPS = 8;
const FIRST_BPM = 96;
const BPM_PER_LEVEL = 6;
const TOP_BPM = 152;
const LINES_PER_LEVEL = 6;
/** Letting go this close to a fall is on the beat: seconds, and share of the time between falls. */
const ON_BEAT_S = 0.1;
const ON_BEAT_SHARE = 0.22;

/** One fall per beat, then three every two beats, then two per beat. */
const FALLS: readonly { from: number; steps: readonly number[] }[] = [
  { from: 7, steps: [0, 2, 4, 6] },
  { from: 4, steps: [0, 3, 6] },
  { from: 1, steps: [0, 4] },
];

export function levelOf(lines: number): number {
  return 1 + Math.floor(lines / LINES_PER_LEVEL);
}

export function bpmOf(level: number): number {
  return Math.min(TOP_BPM, FIRST_BPM + (level - 1) * BPM_PER_LEVEL);
}

export function stepSeconds(level: number): number {
  return 15 / bpmOf(level);
}

/** Whether the piece falls, and the kick drum sounds, in this sixteenth of the run. */
export function fallsOn(step: number, level: number): boolean {
  return stepsOf(level).includes(step % PATTERN_STEPS);
}

/** `position` counts sixteenths since the start of the run, with decimals. */
export function isOnBeat(position: number, level: number): boolean {
  let away = 0;
  while (!fallsOn(Math.floor(position) - away, level) && away < PATTERN_STEPS) away += 1;
  const before = position - (Math.floor(position) - away);
  let ahead = 1;
  while (!fallsOn(Math.floor(position) + ahead, level)) ahead += 1;
  const after = Math.floor(position) + ahead - position;
  const windowS = Math.min(ON_BEAT_S, ((PATTERN_STEPS * stepSeconds(level)) / stepsOf(level).length) * ON_BEAT_SHARE);
  return Math.min(before, after) * stepSeconds(level) <= windowS;
}

function stepsOf(level: number): readonly number[] {
  return (FALLS.find(({ from }) => level >= from) ?? FALLS[FALLS.length - 1]).steps;
}
