import { describe, expect, it } from 'vitest';
import { CARD_COLORS } from './card-colors.constants';

/** WCAG relative luminance of a #rrggbb color. */
function luminance(color: string): number {
  const [red, green, blue] = [1, 3, 5].map((at) => {
    const part = parseInt(color.slice(at, at + 2), 16) / 255;
    return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function contrast(one: string, other: string): number {
  const [dark, light] = [luminance(one), luminance(other)].sort((a, b) => a - b);
  return (light + 0.05) / (dark + 0.05);
}

describe('the button under a beam', () => {
  it('has a ring that can be seen on the main button', () => {
    expect(contrast(CARD_COLORS.night, CARD_COLORS.mainPointed)).toBeGreaterThan(3);
  });

  it('has an edge that can be seen on the other buttons', () => {
    expect(contrast(CARD_COLORS.ink, CARD_COLORS.pointed)).toBeGreaterThan(3);
  });
});
