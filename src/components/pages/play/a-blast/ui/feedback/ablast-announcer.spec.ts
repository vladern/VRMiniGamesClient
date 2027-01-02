import { describe, expect, it } from 'vitest';
import type { AblastState } from '../../domain/ablast.types';
import { AblastAnnouncer } from './ablast-announcer';

const state = (wave: number, sector = 0) => ({ wave, maxWaves: 10, sector }) as AblastState;

describe('AblastAnnouncer', () => {
  it('shows a title for a while', () => {
    const announcer = new AblastAnnouncer();
    announcer.startRun();
    expect(announcer.message?.sub).toBe('SECTOR 1');
    announcer.step(2.9);
    expect(announcer.message).not.toBeNull();
    announcer.step(0.2);
    expect(announcer.message).toBeNull();
  });

  it('lets the sector jump win over the cleared wave', () => {
    const announcer = new AblastAnnouncer();
    announcer.react([{ type: 'sector-change' }, { type: 'wave-clear' }], state(4, 1));
    expect(announcer.message?.sub).toBe('JUMPING TO SECTOR 2');
    announcer.react([{ type: 'wave-clear' }], state(2));
    expect(announcer.message?.title).toBe('WAVE 2');
  });

  it('presents the bosses', () => {
    const announcer = new AblastAnnouncer();
    announcer.react([{ type: 'boss-intro', enemyType: 'warden' }], state(6));
    expect(announcer.message?.sub).toBe('WARNING: BOSS INCOMING');
    announcer.react([{ type: 'boss-phase', enemyType: 'warden' }], state(6));
    expect(announcer.message?.sub).toBe('SHIELD UP: BREAK THE NODES');
    announcer.react([{ type: 'enemy-shoot', enemyType: 'warden' }], state(6));
    expect(announcer.message?.sub).toBe('SHIELD UP: BREAK THE NODES');
  });

  it('keeps the hint on screen when a diver comes', () => {
    const announcer = new AblastAnnouncer();
    announcer.react([{ type: 'dive' }], state(1));
    expect(announcer.hint).toBe('DIVER!');
    announcer.react([{ type: 'boss-attack', attack: 'wall' }, { type: 'dive' }], state(1));
    expect(announcer.hint).not.toBe('DIVER!');
  });

  it('says how to free a gun, which only needs the other hand in a headset', () => {
    const announcer = new AblastAnnouncer();
    announcer.react([{ type: 'gun-webbed', gun: 'desktop' }], state(9));
    expect(announcer.hint).toBe('GUN STUCK');
    announcer.react([{ type: 'gun-webbed', gun: 'left' }], state(9));
    expect(announcer.hint).toBe('GUN STUCK: SHOOT THE WEB OFF IT');
  });
});
