import type { GameInfo } from './game.types';

/** Games this client can play, shown even when the server is unreachable or older. */
export const DEFAULT_GAMES: GameInfo[] = [
  {
    id: 'neon-tetris',
    slug: 'neon-tetris',
    title: 'Cyber Blocks',
    tagline: 'Stack blocks inside a glowing well. Send crystals to your rival.',
    description: '3D block stacker for VR, PC and mobile with live 1v1 multiplayer.',
    category: 'Puzzle & Spatial VR',
    players: 'Solo · 1v1 online',
    controls: 'Arrows / WASD · Space hard drop · VR & mobile D-Pad',
    accentColor: '#00f5d4',
    coverImage: '/games/cyber-blocks.jpg',
    coverAlt: 'Cyber Blocks: a robotic hand grabs a falling neon block with a beam of light while a full row bursts',
    modeBadge: 'WEBXR 3D · PC · GAMEBOY',
    highlights: ['3D & VR', '1v1 Online VS', 'Synthwave SFX'],
  },
  {
    id: 'cyber-pong',
    slug: 'cyber-pong',
    title: 'Cyber Volley',
    tagline: 'Curve shots and power smashes down a 10-metre neon court.',
    description: 'Fast 3D VR and 2D neon paddle duel against AI or online rivals.',
    category: 'Arcade Multiplayer VR',
    players: 'vs AI · 2 players',
    controls: 'Mouse / VR Laser / WASD · Arrows (P2) · Mobile D-Pad',
    accentColor: '#ff2e97',
    coverImage: '/games/cyber-volley.jpg',
    coverAlt: 'Cyber Volley: a friendly robot returns a glowing cube across a neon table in a rooftop arena',
    modeBadge: 'WEBXR 3D · PC · GAMEBOY',
    highlights: ['10m 3D Court', 'Curve & Smash', 'AI & 2P Online'],
  },
  {
    id: 'a-blast',
    slug: 'a-blast',
    title: 'Volt Akimbo',
    tagline: 'Dual-wield blasters and fight through three sectors of drones.',
    description: '3D WebXR wave shooter—dual-wield blasters and dodge incoming drone fire.',
    category: 'WebXR Shooter',
    players: 'Solo',
    controls: 'Mouse Aim + Click · WASD dodge · Dual VR Triggers · Mobile D-Pad',
    accentColor: '#ff9f1c',
    coverImage: '/games/a-blast-vr.jpg',
    coverAlt: 'Volt Akimbo: two blasters firing at hovering drones',
    modeBadge: 'WEBXR 3D · PC · GAMEBOY',
    highlights: ['5 Drone Waves', 'Bullet Intercept', 'Dual VR Blasters'],
  },
  {
    id: 'pocket-ace',
    slug: 'pocket-ace',
    title: 'Pocket Ace',
    tagline: 'Hold a tiny gunship in your hand and weave it through enemy fire.',
    description: 'VR bullet dodger—your hand flies a pocket-sized ship while enemy craft attack from all around.',
    category: 'WebXR Shooter',
    players: 'Solo',
    controls: 'Move your hand, the mouse or a finger to fly · Trigger, click, Space or A for the special attack',
    accentColor: '#9b5de5',
    coverImage: '/games/pocket-ace.jpg',
    coverAlt: 'Pocket Ace: a tiny white gunship hovers over a robotic palm and fires at a ring-shaped boss amid pink plasma balls',
    modeBadge: 'WEBXR 3D · PC · GAMEBOY',
    highlights: ['Ship in Your Hand', 'Three Bosses', 'Endless Arcade'],
  },
  {
    id: 'volt-bow',
    slug: 'volt-bow',
    title: 'Volt Bow',
    tagline: 'Hold the gate with a bow in your hands, alone or side by side with a friend.',
    description: 'VR archery defense—draw a real bow against endless waves of machines, solo or in two-player co-op.',
    category: 'WebXR Archery',
    players: '1-2 Co-op',
    controls: 'Draw the string with your other hand · Mouse or finger: hold to draw, release to shoot',
    accentColor: '#ffb43a',
    coverImage: '/games/volt-bow.jpg',
    coverAlt: 'Volt Bow: two hooded robot archers draw their bows on a ruined wall while machines close in',
    modeBadge: 'WEBXR 3D · PC · GAMEBOY',
    highlights: ['Real Bow Feel', 'Endless Waves', '2-Player Co-op'],
  },
  {
    id: 'relieve',
    slug: 'relieve',
    title: 'Volt Cinema',
    tagline: 'Watch your own 2D videos in 3D, sitting in a cinema.',
    description: 'A cinema for your headset that turns your 2D videos into 3D while they play.',
    category: 'WebXR Cinema',
    players: '1-4 Together',
    controls: 'Trigger or pinch: show the controls · Stick: jump 10 seconds',
    accentColor: '#9b5de5',
    coverImage: '/games/volt-cinema.jpg',
    coverAlt: 'Volt Cinema: a cat, a robot, a wolf and their friends watch a spaceship fly out of the screen, under a neon sign',
    modeBadge: 'WEBXR 3D · PC',
    highlights: ['Your Own Videos', '2D to 3D Live', 'Nothing Uploaded'],
  },
];

/** Adds local presentation data to the server catalog and keeps games it does not know yet. */
export function mergeGameMetadata(remoteGames: GameInfo[]): GameInfo[] {
  const localBySlug = new Map(DEFAULT_GAMES.map((game) => [game.slug, game]));
  const localById = new Map(DEFAULT_GAMES.map((game) => [game.id, game]));
  const seenIds = new Set<string>();

  const merged = remoteGames.map((remote) => {
    seenIds.add(remote.id);
    seenIds.add(remote.slug);
    const local = localBySlug.get(remote.slug) ?? localById.get(remote.id);
    if (!local) {
      return remote;
    }
    return {
      ...remote,
      // A backend that has not been redeployed yet may still send a game's old name.
      title: local.title,
      tagline: remote.tagline ?? local.tagline,
      description: local.description,
      players: local.players,
      coverImage: remote.coverImage ?? local.coverImage,
      coverAlt: remote.coverAlt ?? local.coverAlt,
      modeBadge: remote.modeBadge ?? local.modeBadge,
      highlights: remote.highlights?.length ? remote.highlights : local.highlights,
    };
  });

  for (const local of DEFAULT_GAMES) {
    if (!seenIds.has(local.id) && !seenIds.has(local.slug)) {
      merged.push(local);
    }
  }

  return merged;
}
