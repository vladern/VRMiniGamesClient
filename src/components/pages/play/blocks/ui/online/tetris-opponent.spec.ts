import { describe, expect, it } from 'vitest';
import { TetrisEngine } from '../../domain/tetris.engine';
import { TetrisOpponent } from './tetris-opponent';

describe('TetrisOpponent', () => {
  it('shows what the rival sent', () => {
    const engine = new TetrisEngine('corner', 'cross');
    engine.hardDrop();
    const sender = new TetrisOpponent();
    const receiver = new TetrisOpponent();
    receiver.receive(sender.packet(engine));
    expect(receiver.score()).toBe(engine.getState().score);
    expect(receiver.cubes().length).toBe(3 + 5);
  });

  it('returns only the crystals that are new', () => {
    const sender = new TetrisOpponent();
    const receiver = new TetrisOpponent();
    const engine = new TetrisEngine();
    sender.attack(2, true);
    expect(sender.attackFlash()).toEqual({ dir: 'out', count: 2 });
    expect(receiver.receive(sender.packet(engine))).toBe(2);
    expect(receiver.receive(sender.packet(engine))).toBe(0);
    sender.attack(4, true);
    expect(receiver.receive(sender.packet(engine))).toBe(4);
    expect(receiver.attackFlash()).toEqual({ dir: 'in', count: 4 });
    sender.dispose();
    receiver.dispose();
  });

  it('forgets the last match on reset', () => {
    const rival = new TetrisOpponent();
    rival.receive({ score: 900, crystalsSent: 3 });
    rival.reset();
    expect([rival.score(), rival.attackFlash()]).toEqual([0, null]);
    expect(rival.receive({ crystalsSent: 1 })).toBe(1);
    rival.dispose();
  });
});
