import { CARD_COLORS, TEXT_FONT, TITLE_FONT } from './card-colors.constants';
import type { StripData } from './vr-menu.types';

const LOW = 0.3;

/** The strip of data, the same in every game. `height` rules the size of the letters. */
export function paintStrip(ink: CanvasRenderingContext2D, data: StripData, accent: string, x: number, y: number, width: number, height: number): void {
  const { left, score, right, fill } = data;
  const middle = y + height / 2;
  const edge = height * 0.35;
  const small = `700 ${Math.round(height * 0.36)}px ${TEXT_FONT}`;
  ink.save();
  ink.fillStyle = 'rgba(7, 11, 31, 0.85)';
  ink.beginPath();
  ink.roundRect(x, y, width, height, height * 0.2);
  ink.fill();
  ink.fillStyle = accent;
  ink.fillRect(x + edge, y + height - 6, width - edge * 2, 6);
  ink.textBaseline = 'middle';
  ink.font = small;
  ink.fillStyle = CARD_COLORS.ink;
  ink.textAlign = 'left';
  ink.fillText(left, x + edge, middle, width * 0.34);
  ink.textAlign = 'center';
  ink.font = `400 ${Math.round(height * 0.68)}px ${TITLE_FONT}`;
  ink.fillText(score, x + width / 2, middle, width * 0.26);
  ink.font = small;
  ink.textAlign = 'right';
  const bar = fill === undefined ? 0 : width * 0.13;
  const color = fill !== undefined && fill <= LOW ? '#ff5a5a' : CARD_COLORS.main;
  if (fill !== undefined) {
    const top = middle - height * 0.13;
    ink.fillStyle = 'rgba(255, 255, 255, 0.2)';
    ink.fillRect(x + width - edge - bar, top, bar, height * 0.26);
    ink.fillStyle = color;
    ink.fillRect(x + width - edge - bar, top, bar * Math.max(0, Math.min(1, fill)), height * 0.26);
  }
  ink.fillStyle = fill !== undefined && fill <= LOW ? color : CARD_COLORS.ink;
  ink.fillText(right, x + width - edge - (bar ? bar + height * 0.2 : 0), middle, width * 0.34 - bar);
  ink.restore();
}
