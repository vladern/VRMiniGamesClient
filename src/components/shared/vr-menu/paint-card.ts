import { CARD_COLORS, TEXT_FONT, TITLE_FONT } from './card-colors.constants';
import { CARD_W, LINE_H } from './card-layout';
import { paintController } from './paint-controller';
import type { Card, CardLayout, PlacedButton } from './vr-menu.types';

const MIDDLE = CARD_W / 2;
const ROOM = CARD_W - 80;

/** Draws a card. `hovered` is the button under a beam, or -1; `accent` is the color of the game. */
export function paintCard(ink: CanvasRenderingContext2D, card: Card, layout: CardLayout, hovered: readonly number[], accent: string): void {
  const { height, noteY, bigY, linesY, pictureY, buttons } = layout;
  ink.fillStyle = CARD_COLORS.ground;
  ink.strokeStyle = accent;
  ink.lineWidth = 5;
  ink.beginPath();
  ink.roundRect(4, 4, CARD_W - 8, height - 8, 32);
  ink.fill();
  ink.stroke();
  ink.textBaseline = 'middle';
  ink.textAlign = 'center';
  write(ink, card.title, MIDDLE, 66, `400 56px ${TITLE_FONT}`, accent, ROOM);
  write(ink, card.note, MIDDLE, noteY + 16, `400 28px ${TEXT_FONT}`, CARD_COLORS.soft, ROOM);
  if (card.big) write(ink, card.big, MIDDLE, bigY + 46, `400 82px ${TITLE_FONT}`, CARD_COLORS.ink, ROOM);
  ink.textAlign = 'left';
  (card.lines ?? []).forEach(([control, does], i) => {
    const y = linesY + LINE_H * (i + 0.5);
    write(ink, control, 48, y, `700 26px ${TEXT_FONT}`, CARD_COLORS.key, 190);
    write(ink, does, 252, y, `400 27px ${TEXT_FONT}`, CARD_COLORS.ink, CARD_W - 292);
  });
  if (card.picture) paintController(ink, MIDDLE - 118, pictureY + 6, card.picture, card.progress);
  ink.textAlign = 'center';
  buttons.forEach((button, i) => paintButton(ink, button, hovered.includes(i)));
}

function paintButton(ink: CanvasRenderingContext2D, { x, y, width, height, label, isMain, isOff }: PlacedButton, isHovered: boolean): void {
  const isBright = isMain && !isOff;
  ink.fillStyle = isOff ? CARD_COLORS.off : isBright ? (isHovered ? CARD_COLORS.mainPointed : CARD_COLORS.main) : isHovered ? CARD_COLORS.pointed : CARD_COLORS.button;
  ink.beginPath();
  ink.roundRect(x, y, width, height, 16);
  ink.fill();
  if (isHovered) {
    ink.strokeStyle = CARD_COLORS.ink;
    ink.lineWidth = 5;
    ink.stroke();
    if (isBright) paintRing(ink, x, y, width, height);
  }
  write(ink, label, x + width / 2, y + height / 2 + 2, `600 31px ${TEXT_FONT}`, isOff ? CARD_COLORS.main : isBright ? CARD_COLORS.night : CARD_COLORS.ink, width - 20);
}

/** White on a light button can't be seen: a dark ring inside it can. */
function paintRing(ink: CanvasRenderingContext2D, x: number, y: number, width: number, height: number): void {
  ink.strokeStyle = CARD_COLORS.night;
  ink.lineWidth = 5;
  ink.beginPath();
  ink.roundRect(x + 7, y + 7, width - 14, height - 14, 10);
  ink.stroke();
}

function write(ink: CanvasRenderingContext2D, text: string, x: number, y: number, font: string, color: string, room: number): void {
  ink.font = font;
  ink.fillStyle = color;
  ink.fillText(text, x, y, room);
}
