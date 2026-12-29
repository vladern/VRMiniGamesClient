import type { GamePageCopy, GameQuestion } from './game-pages.types';

const NO_INSTALL: GameQuestion = {
  question: 'Do I need to install anything or sign up?',
  answer: 'No. The game runs in your web browser, for free, and you can play as a guest. An account is optional.',
};
const IN_VR: GameQuestion = {
  question: 'How do I play it in VR?',
  answer: "Open this page in your headset's browser, such as the one in Meta Quest, start the game and press the VR button on it.",
};

/** Presentation text of each game in the hub catalog, by game ID. */
export const GAME_PAGES: Readonly<Record<string, GamePageCopy>> = {
  'neon-tetris': {
    genre: 'neon block puzzle for VR and browser',
    metaDescription:
      'Free block-stacking puzzle in your browser. Play inside a neon well in VR, or in 3D on PC and mobile. Solo or 1v1 online with a room code.',
    intro:
      'Glowing blocks fall into a well and you decide where they land. In VR the well surrounds you; on a computer or a phone you play the same 3D well with a fixed camera.',
    howToPlay: [
      'Move and rotate each block, then drop it to fill complete rows.',
      'Full rows disappear. The more you clear at once, the more points you get.',
      'Every ten rows you go up a level: blocks fall faster and rows are worth more.',
      "In a 1v1 match, clearing two or more rows at once drops loose crystals into your rival's well.",
    ],
    questions: [
      NO_INSTALL,
      IN_VR,
      {
        question: 'How do I play against a friend?',
        answer: 'Create a room and send your friend the invite link or the room code. The match starts when they join.',
      },
    ],
  },
  'cyber-pong': {
    genre: 'neon paddle duel for one or two players',
    metaDescription:
      'Free neon paddle game in your browser, in VR, on PC or on mobile. Beat the AI, share a screen or challenge a friend online with a room code.',
    intro:
      'Return the ball across a neon table and get it past your rival. Curve it, smash it, and be the first to score seven.',
    howToPlay: [
      'Move your paddle to return the ball. In VR, your controller is the racket.',
      'Hit the ball off-centre, or while sweeping sideways, to change its angle and curve it.',
      'Push forward as you hit to smash. Long rallies get faster on their own.',
      'The first player to reach 7 points wins the match.',
    ],
    questions: [
      NO_INSTALL,
      IN_VR,
      {
        question: 'Can two people play?',
        answer: 'Yes. Play on the same screen, or create a room and send your friend the invite link or the room code.',
      },
      {
        question: 'How hard is the AI?',
        answer: 'You choose between three levels of difficulty before or during the match.',
      },
    ],
  },
  'a-blast': {
    genre: 'VR wave shooter in your browser',
    metaDescription:
      'Free VR wave shooter that runs in your browser. Grab two blasters, dodge enemy fire and beat three bosses, in a headset, on PC or on mobile.',
    intro:
      'Drones close in and you have a blaster in each hand. Fight through three sectors, each with its own scenery, enemies and boss.',
    howToPlay: [
      'Aim and shoot the drones before they fire. In VR, each hand holds a blaster.',
      'Dodge incoming shots, or shoot them out of the air.',
      'Grab the weapons that appear during the fight: spread, rapid and rail. Each lasts a few seconds.',
      'Clear nine waves. Every third one is a boss that asks for a different way to move.',
    ],
    questions: [
      NO_INSTALL,
      IN_VR,
      {
        question: 'Can I play without a headset?',
        answer: 'Yes. On a computer you aim and shoot with the mouse and dodge with WASD. On a phone, drag to aim and dodge with the on-screen pad.',
      },
    ],
  },
  'pocket-ace': {
    genre: 'VR bullet hell in the palm of your hand',
    metaDescription:
      'Free VR bullet hell in your browser. Fly a tiny gunship with your hand, weave through enemy fire and beat three bosses. Also on PC and mobile.',
    intro:
      'You hold a pocket-sized gunship and the fight happens all around you. It fires by itself, so your job is to weave it through the bullets.',
    howToPlay: [
      'Move your hand, the mouse or your finger to fly. The ship shoots on its own.',
      'Only the red core of the ship can be hit. Skim past bullets to score extra points.',
      'In the campaign, collect charges to fire a powerful beam, and beat the boss of each of the three sectors.',
      'In Arcade, one hit ends the run. Build up your multiplier, or spend it on a bomb that clears the space around you.',
    ],
    questions: [
      NO_INSTALL,
      IN_VR,
      { question: 'Do I need much room?', answer: 'No. You can play standing or seated.' },
      {
        question: 'Can I play without a headset?',
        answer: 'Yes. On a computer the mouse flies the ship, and a click or the space bar fires the special attack. On a phone, drag it with a finger or use the on-screen pad.',
      },
    ],
  },
  'volt-bow': {
    genre: 'VR archery defense for one or two players',
    metaDescription:
      'Free VR archery game in your browser. Draw your bow, hold the gate against endless waves of machines and team up with a friend. Also on PC and mobile.',
    intro:
      'Machines come through the ruins and only your bow stands between them and the gate. How many waves can you hold, alone or with a friend at your side?',
    howToPlay: [
      'In VR, hold the bow in one hand, put the arrow on the string with the other, pull back and let go. On PC or mobile, hold to draw and let go to shoot.',
      'Shoot the gong to start the first wave. The run ends when the machines break the gate.',
      'Hit the glowing eye for double points, and keep a streak going to raise your multiplier.',
      'Dip an arrow in the fire to make it burst (right click, or B on a phone), and shoot the targets of the bridge and the hanging block to drop them on the machines.',
    ],
    questions: [
      NO_INSTALL,
      IN_VR,
      {
        question: 'How does co-op work?',
        answer:
          'Create a room and send your friend the invite link or the room code. You defend the same gate, more machines come, and the score goes to the ranking under both names.',
      },
      {
        question: 'Can I play without a headset?',
        answer: 'Yes. You aim and shoot with the mouse on a computer or with a finger on a phone, and you can team up with a friend in VR.',
      },
    ],
  },
  relieve: {
    genre: '2D to 3D video cinema for VR',
    metaDescription:
      'Turn your own 2D videos into 3D while you watch them, in a VR cinema that runs in your browser. Free, and your videos are never uploaded.',
    intro:
      'Open a video from your headset or computer and take a seat. An AI works out how far everything in the picture is, and each eye gets its own view.',
    howToPlay: [
      'Open a video or a photo from this device, or connect your own Jellyfin server.',
      'The first time, the AI model has to download. After that it also works without a connection.',
      'Press Enter the cinema to take a seat with your headset, or watch it on this screen with coloured glasses.',
      'In the cinema, pull the trigger or pinch to see the controls: depth, screen size, subtitles and seat.',
    ],
    questions: [
      {
        question: 'Do you upload my videos?',
        answer: 'No. The file is read and converted on your own device, and nothing of it is sent anywhere. With Jellyfin, your browser talks straight to your server.',
      },
      {
        question: 'What do I need?',
        answer: 'A browser with WebGPU, such as the one in Meta Quest 3 or a recent Chrome or Edge on a computer.',
      },
      {
        question: 'Can I watch Netflix or other streaming services?',
        answer: 'No. Their protection keeps the browser from reading the picture, so it only works with your own files and your own Jellyfin server.',
      },
    ],
  },
};
