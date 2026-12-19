import type { IconName } from '../../../../shared/icon/icon.component';

export type DeviceTag = 'vr' | 'pc' | 'mobile';
export type DeviceFilter = 'all' | 'vr' | 'mobile';
export type PlayModeId = 'solo' | 'online' | 'local';

export interface PlayMode {
  id: PlayModeId;
  title: string;
  description: string;
  icon: IconName;
}

export interface HubGameMeta {
  id: string;
  path: string;
  shortName: string;
  /** CSS value for the component-level `--accent` property. */
  accent: string;
  devices: DeviceTag[];
  supportsRooms: boolean;
  /** What the `level` of a score entry means in this game. */
  levelUnit: 'Level' | 'Rally' | 'Wave';
  eyebrow: string;
  heroBlurb: string;
  sheetBlurb: string;
  modes: PlayMode[];
  controls: { icon: IconName; text: string }[];
}

const ONLINE_MODE: PlayMode = {
  id: 'online',
  title: 'Online with a friend',
  description: "We'll give you a room code to share.",
  icon: 'globe',
};

/** Player-facing facts about each game that has a page in this client. */
export const HUB_CATALOG: readonly HubGameMeta[] = [
  {
    id: 'neon-tetris',
    path: '/play/blocks',
    shortName: 'Blocks',
    accent: 'var(--neon-cyan)',
    devices: ['vr', 'pc', 'mobile'],
    supportsRooms: true,
    levelUnit: 'Level',
    eyebrow: 'Featured · 1v1 online',
    heroBlurb: 'Stack glowing blocks in a well that surrounds you. Clear lines to bury your rival.',
    sheetBlurb: 'Clear lines to level up and speed up. Against a friend, clearing two or more at once sends garbage to their well.',
    modes: [
      { id: 'solo', title: 'Solo', description: 'Chase your best score.', icon: 'user' },
      ONLINE_MODE,
    ],
    controls: [
      { icon: 'screen', text: 'Arrows or WASD, space to drop' },
      { icon: 'vr', text: 'Thumbstick to move and rotate' },
      { icon: 'phone', text: 'On-screen D-pad and buttons' },
    ],
  },
  {
    id: 'cyber-pong',
    path: '/play/volley',
    shortName: 'Volley',
    accent: 'var(--neon-pink)',
    devices: ['vr', 'pc', 'mobile'],
    supportsRooms: true,
    levelUnit: 'Rally',
    eyebrow: 'Featured · Versus',
    heroBlurb: 'Curve shots and power smashes down a 10-metre neon court. First to 7 wins.',
    sheetBlurb: 'First to 7 wins. Hit the ball off-centre to curve it past your rival.',
    modes: [
      {
        id: 'solo',
        title: 'Solo vs AI',
        description: 'Warm up against the machine.',
        icon: 'bot',
      },
      ONLINE_MODE,
      { id: 'local', title: '2 players, same screen', description: 'Player 2 uses the arrow keys.', icon: 'gamepad' },
    ],
    controls: [
      { icon: 'screen', text: 'Mouse or WASD' },
      { icon: 'vr', text: 'Swing your controller like a racket' },
      { icon: 'phone', text: 'Drag on screen, or the D-pad' },
    ],
  },
  {
    id: 'a-blast',
    path: '/play/a-blast',
    shortName: 'A-Blast',
    accent: 'var(--neon-orange)',
    devices: ['vr', 'pc'],
    supportsRooms: false,
    levelUnit: 'Wave',
    eyebrow: 'Featured · Solo',
    heroBlurb: 'Grab two blasters, dodge incoming fire and clear three sectors of drones.',
    sheetBlurb: 'Fight through three sectors, each with its own boss. Shoot enemy fire out of the air, or dodge it.',
    modes: [{ id: 'solo', title: 'Solo', description: 'Take on the full campaign.', icon: 'user' }],
    controls: [
      { icon: 'screen', text: 'Mouse to aim and shoot, WASD to dodge' },
      { icon: 'vr', text: 'A blaster in each hand, triggers to fire' },
    ],
  },
];
