import { describe, expect, it } from 'vitest';
import { isCapturedKey, tetrisActionFor } from './tetris-keymap';

describe('tetris keymap', () => {
  it('maps arrows and WASD, in any case', () => {
    expect(tetrisActionFor({ key: 'ArrowLeft', repeat: false })).toBe('moveLeft');
    expect(tetrisActionFor({ key: 'D', repeat: false })).toBe('moveRight');
    expect(tetrisActionFor({ key: ' ', repeat: false })).toBe('hardDrop');
    expect(tetrisActionFor({ key: 'x', repeat: false })).toBeNull();
  });

  it('turns the block both ways', () => {
    expect(tetrisActionFor({ key: 'e', repeat: false })).toBe('rotate');
    for (const key of ['q', 'Z']) expect(tetrisActionFor({ key, repeat: false })).toBe('rotateBack');
  });

  it('repeats movement but not rotation, hard drop or pause', () => {
    expect(tetrisActionFor({ key: 's', repeat: true })).toBe('softDrop');
    for (const key of ['w', ' ', 'p']) expect(tetrisActionFor({ key, repeat: true })).toBeNull();
  });

  it('captures the keys that scroll or press buttons', () => {
    expect(isCapturedKey(' ')).toBe(true);
    expect(isCapturedKey('a')).toBe(false);
  });
});
