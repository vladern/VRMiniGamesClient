import { describe, expect, it } from 'vitest';
import { PocketAceEngine } from '../../domain/pocket-ace.engine';
import { menuFor } from './menu-for';
import type { MenuContext } from './menu.types';

const engine = new PocketAceEngine();
const menu = (over: Partial<MenuContext> = {}) =>
  menuFor({ state: engine.getState(), isPaused: false, isMusicOn: true, isSoundOn: false, isInVr: false, ...over });
const actions = (over?: Partial<MenuContext>) => menu(over)?.options.map(({ action }) => action);

describe('menuFor', () => {
  it('offers both modes before playing', () => {
    expect(actions()).toEqual(['campaign', 'arcade', 'music', 'sound']);
    expect(menu()?.options[3].label).toBe('Sounds: off');
  });

  it('only shows up during a run when it is paused', () => {
    engine.startGame('campaign', 1);
    expect(menu()).toBeNull();
    expect(actions({ isPaused: true })).not.toContain('leave-vr');
    expect(actions({ isPaused: true, isInVr: true })).toContain('leave-vr');
  });

  it('offers the sector again after losing the campaign', () => {
    engine.startGame('campaign', 1);
    engine.getState().status = 'gameover';
    expect(menu()?.options[0]).toEqual({ action: 'retry', label: 'Retry sector 2' });
  });
});
