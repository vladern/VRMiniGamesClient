import type { AblastBossAttack, AblastBossSpec, AblastBossStep, AblastBossType } from './ablast-bosses.types';

export const a = (attack: AblastBossAttack, n: number, gap: number): AblastBossStep => ({ attack, n, gap });

export const BOSSES: Record<AblastBossType, AblastBossSpec> = {
  brute: {
    name: 'BRUTE',
    thresholds: [0.5],
    nodes: 0,
    phases: [
      [a('burst', 3, 1.9), a('fan', 3, 1.9)],
      [a('burst', 4, 1.6), a('divers', 2, 1.8), a('fan', 5, 1.7)],
    ],
  },
  warden: {
    name: 'WARDEN',
    thresholds: [0.66, 0.33],
    nodes: 3,
    phases: [
      [a('fan', 3, 1.9), a('wall', 9, 2.3), a('burst', 3, 1.8)],
      [a('wall', 9, 2), a('fan', 5, 1.7), a('burst', 4, 1.6)],
      [a('wall', 9, 1.5), a('burst', 5, 1.6), a('wall', 9, 1.5), a('fan', 7, 1.6)],
    ],
  },
  hive: {
    name: 'HIVE MOTHER',
    thresholds: [0.66, 0.33],
    nodes: 0,
    phases: [
      // Each phase brings new spiders: leaps, then threads and webs, then everything.
      [a('hoppers', 3, 3), a('ring', 12, 2), a('burst', 3, 1.8), a('bombs', 1, 2.6)],
      [a('weavers', 2, 3.2), a('burst', 4, 1.8), a('net', 1, 2.6), a('bombs', 1, 2.2), a('spitters', 1, 2), a('ring', 14, 1.8)],
      [a('nurses', 1, 1.6), a('bombs', 2, 2.2), a('net', 1, 2), a('burst', 5, 1.6), a('weavers', 2, 2.6), a('ring', 14, 1.5), a('spitters', 1, 1.6), a('hoppers', 3, 2.2), a('fan', 7, 1.6)],
    ],
  },
};

/** What the visor tells the player to do about an attack (null: nothing special). */
export const ATTACK_HINT: Record<AblastBossAttack, string | null> = {
  burst: 'KEEP MOVING',
  fan: null,
  wall: 'SIDESTEP OR DUCK',
  ring: 'HOLD STILL',
  scouts: 'REINFORCEMENTS',
  divers: 'DIVERS INCOMING',
  hoppers: 'SPIDERLINGS ABOVE',
  weavers: 'DUCK OR BREAK THE PAIR',
  bombs: 'BLOW IT UP NEAR HER',
  spitters: 'WEB SPITTER',
  nurses: 'KILL THE GREEN NURSE',
  net: 'SHOOT THE WEB DOWN',
};
