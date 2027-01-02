import type { AblastBossAttack, AblastBossSpec, AblastBossStep, AblastBossType } from './ablast-bosses.types';

export const a = (attack: AblastBossAttack, n: number, gap: number): AblastBossStep => ({ attack, n, gap });

const OPEN = a('open', 0, 2);

export const BOSSES: Record<AblastBossType, AblastBossSpec> = {
  brute: {
    name: 'BRUTE',
    thresholds: [0.5],
    guard: 'attacks',
    nodes: 0,
    openS: 3.5,
    openings: 4,
    closedTip: 'DODGE UNTIL IT OPENS',
    phases: [
      [a('burst', 3, 1.7), a('divers', 2, 1.6), a('fan', 3, 1.6), OPEN],
      [a('burst', 4, 1.6), a('divers', 3, 1.5), a('fan', 5, 1.4), a('burst', 4, 1.6), OPEN],
    ],
  },
  warden: {
    name: 'WARDEN',
    thresholds: [2 / 3, 1 / 3],
    guard: 'nodes',
    nodes: 3,
    openS: 5,
    openings: 6,
    openAttack: a('fan', 3, 2.2),
    closedTip: 'BREAK THE NODES',
    phases: [
      [a('wall', 9, 2), a('burst', 3, 1.8), a('fan', 3, 1.7)],
      [a('wall', 9, 1.8), a('fan', 5, 1.6), a('burst', 4, 1.6)],
      [a('wall', 9, 1.5), a('burst', 5, 1.6), a('wall', 9, 1.5), a('fan', 7, 1.6)],
    ],
  },
  hive: {
    name: 'HIVE MOTHER',
    thresholds: [2 / 3, 1 / 3],
    guard: 'brood',
    nodes: 0,
    openS: 5,
    openings: 6,
    openAttack: a('burst', 3, 1.9),
    closedTip: 'KILL THE SPIDERLINGS',
    phases: [
      // Each phase brings new spiders: leaps, then threads and webs, then everything.
      [a('hoppers', 5, 1.6), a('fan', 5, 1.4), a('bombs', 1, 1.2), a('burst', 4, 1.5), a('hoppers', 5, 1.6), a('ring', 12, 1.4), OPEN],
      [a('weavers', 2, 1), a('hoppers', 3, 1.5), a('burst', 4, 1.3), a('net', 1, 1.2), a('spitters', 2, 1), a('fan', 5, 1.4), a('bombs', 1, 1.2), a('weavers', 2, 1.2), a('ring', 14, 1.4), OPEN],
      [a('nurses', 1, 0.6), a('hoppers', 5, 1.5), a('burst', 5, 1.3), a('weavers', 2, 1), a('net', 1, 1), a('fan', 7, 1.3), a('bombs', 2, 1), a('spitters', 2, 1), a('burst', 5, 1.3), a('hoppers', 3, 1.4), a('ring', 14, 1.3), OPEN],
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
  bombs: 'BLOW IT UP NEAR HER TO OPEN HER',
  spitters: 'WEB SPITTER',
  nurses: 'KILL THE GREEN NURSE',
  net: 'SHOOT THE WEB DOWN',
  open: null,
};
