import type { SongBar, SongLayer } from './blocks-song.types';

export const STEPS_PER_BEAT = 4;
export const STEPS_PER_BAR = 16;

/** Intensity at which each layer starts to sound and at which it is at full volume. */
export const LAYER_RANGE: Record<SongLayer, readonly [from: number, full: number]> = {
  base: [-1, 0],
  drums: [0.08, 0.22],
  arp: [0.22, 0.45],
  lead: [0.42, 0.7],
};

/** Chords, in D minor. */
const D_MINOR = { bass: 38, chord: [57, 62, 65] };
const B_FLAT = { bass: 34, chord: [58, 62, 65] };
const F_MAJOR = { bass: 41, chord: [57, 60, 65] };
const C_MAJOR = { bass: 36, chord: [55, 60, 64] };
const G_MINOR = { bass: 31, chord: [55, 58, 62] };
const A_MAJOR = { bass: 33, chord: [57, 61, 64] };

/** Original song of sixteen bars, written for this project. The second half answers the first with more space. */
export const SONG: readonly SongBar[] = [
  {
    ...D_MINOR,
    lead: [
      { step: 0, pitch: 69, steps: 3 },
      { step: 6, pitch: 74, steps: 5 },
      { step: 12, pitch: 76, steps: 4 },
    ],
  },
  {
    ...B_FLAT,
    lead: [
      { step: 0, pitch: 77, steps: 9 },
      { step: 10, pitch: 74, steps: 5 },
    ],
  },
  {
    ...F_MAJOR,
    lead: [
      { step: 0, pitch: 72, steps: 3 },
      { step: 6, pitch: 77, steps: 5 },
      { step: 12, pitch: 79, steps: 4 },
    ],
  },
  { ...C_MAJOR, lead: [{ step: 0, pitch: 76, steps: 12 }] },
  {
    ...G_MINOR,
    lead: [
      { step: 0, pitch: 74, steps: 3 },
      { step: 6, pitch: 79, steps: 5 },
      { step: 12, pitch: 77, steps: 4 },
    ],
  },
  {
    ...D_MINOR,
    lead: [
      { step: 0, pitch: 81, steps: 9 },
      { step: 10, pitch: 77, steps: 5 },
    ],
  },
  {
    ...B_FLAT,
    lead: [
      { step: 0, pitch: 79, steps: 3 },
      { step: 4, pitch: 77, steps: 3 },
      { step: 8, pitch: 74, steps: 7 },
    ],
  },
  {
    ...A_MAJOR,
    lead: [
      { step: 0, pitch: 76, steps: 6 },
      { step: 8, pitch: 73, steps: 8 },
    ],
  },
  {
    ...D_MINOR,
    lead: [
      { step: 2, pitch: 74, steps: 2 },
      { step: 6, pitch: 77, steps: 8 },
    ],
  },
  {
    ...C_MAJOR,
    lead: [
      { step: 2, pitch: 76, steps: 2 },
      { step: 6, pitch: 72, steps: 8 },
    ],
  },
  {
    ...B_FLAT,
    lead: [
      { step: 2, pitch: 74, steps: 2 },
      { step: 6, pitch: 70, steps: 8 },
    ],
  },
  {
    ...F_MAJOR,
    lead: [
      { step: 2, pitch: 72, steps: 2 },
      { step: 6, pitch: 69, steps: 8 },
    ],
  },
  {
    ...G_MINOR,
    lead: [
      { step: 0, pitch: 70, steps: 3 },
      { step: 4, pitch: 74, steps: 3 },
      { step: 8, pitch: 79, steps: 7 },
    ],
  },
  {
    ...D_MINOR,
    lead: [
      { step: 0, pitch: 77, steps: 3 },
      { step: 4, pitch: 76, steps: 3 },
      { step: 8, pitch: 74, steps: 7 },
    ],
  },
  {
    ...A_MAJOR,
    lead: [
      { step: 0, pitch: 73, steps: 3 },
      { step: 4, pitch: 76, steps: 3 },
      { step: 8, pitch: 81, steps: 8 },
    ],
  },
  { ...A_MAJOR, lead: [] },
];

/** Sixteenths where the bass plays: it pushes between the kicks. */
export const BASS_STEPS: readonly number[] = [2, 3, 6, 7, 10, 11, 14, 15];
/** Note of the chord, counted over two octaves, that the arpeggio plays in each sixteenth. */
export const ARP_ORDER: readonly number[] = [0, 2, 4, 1, 3, 5, 2, 4, 0, 3, 5, 4, 2, 3, 1, 2];
