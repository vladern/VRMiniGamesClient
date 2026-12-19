import type { HubGameMeta, PlayMode } from './hub-catalog.types';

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
    hasRanking: true,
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
    hasRanking: true,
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
    hasRanking: true,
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
  {
    id: 'pocket-ace',
    path: '/play/pocket-ace',
    shortName: 'Pocket Ace',
    accent: 'var(--neon-violet)',
    devices: ['vr', 'pc'],
    supportsRooms: false,
    hasRanking: false,
    levelUnit: 'Wave',
    eyebrow: 'Featured · New',
    heroBlurb: 'Hold a tiny gunship in your hand, weave through enemy fire and take down three bosses.',
    sheetBlurb: 'Only the red core of your ship can be hit. Play it standing or seated.',
    modes: [{ id: 'solo', title: 'Solo', description: 'A campaign of three sectors, or endless Arcade with one hit.', icon: 'user' }],
    controls: [
      { icon: 'screen', text: 'Mouse to fly, click or Space for the special attack, P to pause' },
      { icon: 'vr', text: 'The ship sits in your right hand, trigger for the special attack' },
    ],
  },
];
