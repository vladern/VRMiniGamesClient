import type { Card, CardButton, MenuAction } from './vr-menu.types';

const STEPS = ['trigger', 'menu', 'stick', 'recap'] as const;
const SKIP: CardButton = { action: 'skip', label: 'Skip tutorial' };

/** Teaches the buttons that are the same in every game. The player goes on by doing each thing. */
export class Tutorial {
  private step = 0;
  isOver = false;

  /** `gripUse`: what the grip does, for a game that has its own use for it. */
  constructor(private readonly gripUse = 'Fit the game to your body') {}

  /** `held`: how much of the long press is done, 0 to 1. */
  card(held: number): Card {
    const note = `Tutorial · ${this.step + 1} of ${STEPS.length}`;
    switch (STEPS[this.step]) {
      case 'trigger':
        return { title: 'Point and pull the trigger', note, picture: 'trigger', rows: [[{ action: 'next', label: 'Pull the trigger here', isMain: true }], [SKIP]] };
      case 'menu':
        return { title: 'X or Y opens the menu', note, picture: 'menu', lines: [['NOW YOU', 'Press X or Y, on your left hand']], rows: [[SKIP]] };
      case 'stick':
        return { title: 'Hold the left stick: portals', note, picture: 'stick', progress: held, lines: [['NOW YOU', 'Press the stick in and hold it']], rows: [[SKIP]] };
      case 'recap':
        return {
          title: 'The same in every game',
          note,
          lines: [['TRIGGER', 'Play, and choose in the menus'], ['X OR Y', 'Menu: pause, restart, leave'], ['HOLD STICK', 'Portals to the other games'], ['GRIP', this.gripUse]],
          rows: [[{ action: 'next', label: 'Got it', isMain: true }]],
        };
    }
  }

  act(action: MenuAction): void {
    if (action === 'skip') this.isOver = true;
    else if (action === 'next') this.advance();
  }

  /** The menu button went down. */
  pressMenu(): void {
    if (STEPS[this.step] === 'menu') this.advance();
  }

  /** The left stick was held long enough. */
  holdStick(): void {
    if (STEPS[this.step] === 'stick') this.advance();
  }

  private advance(): void {
    this.step += 1;
    if (this.step < STEPS.length) return;
    this.step = STEPS.length - 1;
    this.isOver = true;
  }
}
