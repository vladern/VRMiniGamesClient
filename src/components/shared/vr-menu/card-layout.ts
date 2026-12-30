import type { Card, CardLayout, PlacedButton } from './vr-menu.types';

/** Pixels of the design. The card is 0.9 m wide, so a button is about four degrees tall: easy to hit. */
export const CARD_W = 800;
export const CARD_MAX_H = 1000;
export const LINE_H = 42;
export const PICTURE_H = 330;
const EDGE = 40;
const TITLE_H = 78;
const NOTE_H = 44;
const BIG_H = 92;
const BUTTON_H = 74;
const GAP = 12;

/** Where everything is on a card, from top to bottom. */
export function cardLayout({ big, lines, picture, rows }: Card): CardLayout {
  const noteY = 26 + TITLE_H;
  const bigY = noteY + NOTE_H;
  const linesY = bigY + (big ? BIG_H : 0) + 10;
  const pictureY = linesY + (lines?.length ?? 0) * LINE_H;
  let y = pictureY + (picture ? PICTURE_H : 0) + 16;
  const buttons: PlacedButton[] = [];
  for (const row of rows) {
    const columns = row.reduce((sum, { span = 1 }) => sum + span, 0);
    const column = (CARD_W - EDGE * 2 - GAP * (columns - 1)) / columns;
    let x = EDGE;
    for (const button of row) {
      const span = button.span ?? 1;
      const width = column * span + GAP * (span - 1);
      buttons.push({ ...button, x, y, width, height: BUTTON_H });
      x += width + GAP;
    }
    y += BUTTON_H + GAP;
  }
  return { height: y - GAP + 34, noteY, bigY, linesY, pictureY, buttons };
}

/** The button at that point, or -1. The ones that are off don't count. */
export function buttonAt({ buttons }: CardLayout, x: number, y: number): number {
  return buttons.findIndex((one) => !one.isOff && x >= one.x && x <= one.x + one.width && y >= one.y && y <= one.y + one.height);
}
