import { LED_FONT } from './led-font.constants';

export const LED_COLUMNS = 160;
export const LED_ROWS = 48;
/** Longest line that fits the wall. */
export const LED_LINE = 26;

const LETTER_W = 6;
const LINE_H = 9;
/** Dots between the score line and the big text. */
const TITLE_ROW = 13;
/** Brightness that tells the shader which color a dot takes. */
const HUD_INK = 128;
const TITLE_INK = 255;

/** Writes the score line on top and the big text below, both centered, one byte per LED with row 0 at the bottom. */
export function paintLeds(leds: Uint8Array, hud: string, title: string): void {
  leds.fill(0);
  paintLine(leds, hud, 0, HUD_INK);
  const lines = title.split('\n').filter((line) => line !== '');
  // Short texts are written twice as big.
  const size = lines.length <= 2 && lines.every((line) => line.length <= LED_LINE / 2) ? 2 : 1;
  lines.forEach((line, i) => paintLine(leds, line, TITLE_ROW + i * LINE_H * size, TITLE_INK, size));
}

function paintLine(leds: Uint8Array, text: string, top: number, ink: number, size = 1): void {
  const letters = [...text.toUpperCase().slice(0, LED_LINE)];
  const left = Math.floor((LED_COLUMNS - letters.length * LETTER_W * size) / 2);
  letters.forEach((letter, n) => {
    const columns = LED_FONT[letter] ?? LED_FONT[' '];
    columns.forEach((bits, x) => {
      for (let y = 0; y < 7 * size; y++) {
        const row = LED_ROWS - 1 - top - y;
        if (!(bits & (1 << Math.floor(y / size))) || row < 0) continue;
        const at = row * LED_COLUMNS + left + (n * LETTER_W + x) * size;
        leds.fill(ink, at, at + size);
      }
    });
  });
}
