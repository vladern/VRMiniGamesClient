import { describe, expect, it } from 'vitest';
import { LED_COLUMNS, LED_ROWS, paintLeds } from './led-text';

const lit = (leds: Uint8Array, ink: number) => leds.filter((v) => v === ink).length;

describe('paintLeds', () => {
  it('draws a letter with its dots the right way up', () => {
    const leds = new Uint8Array(LED_COLUMNS * LED_ROWS);
    paintLeds(leds, 'T', '');
    const row = (fromTop: number) => {
      const start = (LED_ROWS - 1 - fromTop) * LED_COLUMNS;
      return lit(leds.slice(start, start + LED_COLUMNS), 128);
    };
    expect([0, 1, 2, 3, 4, 5, 6, 7].map(row)).toEqual([5, 1, 1, 1, 1, 1, 1, 0]);
  });

  it('erases the old text and keeps long or unknown text inside the wall', () => {
    const leds = new Uint8Array(LED_COLUMNS * LED_ROWS);
    paintLeds(leds, 'SCORE', 'A\nB\nC\nD\nE\nF\nG');
    expect(lit(leds, 255)).toBeGreaterThan(0);
    paintLeds(leds, '~'.repeat(80), '');
    expect(lit(leds, 0)).toBe(leds.length);
  });
});
