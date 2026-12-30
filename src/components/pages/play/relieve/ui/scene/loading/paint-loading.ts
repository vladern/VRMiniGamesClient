import type { LoadingCard } from '../../../domain/watched/loading-card.types';

export const SIGN_SIZE = { width: 1280, height: 640 } as const;

const COLORS = { card: '#121420', line: 'rgba(255, 255, 255, 0.22)', track: 'rgba(255, 255, 255, 0.18)', text: '#f4f5f9', muted: '#b9c0d4', accent: '#00f5d4' } as const;
const SANS = 'Inter, system-ui, sans-serif';
const TITLE = `'Chakra Petch', ${SANS}`;
const EDGE = 80;
const BAR = 36;

/** Draws the card that hangs on the cinema screen. The letters are big: it is read from ten metres away. */
export function paintLoading(context: CanvasRenderingContext2D, { title, percent, time, note, canStart }: LoadingCard): void {
  const { width, height } = SIGN_SIZE;
  const inside = width - EDGE * 2;
  const write = (text: string, x: number, y: number, font: string, color: string, align: CanvasTextAlign = 'left'): void => {
    context.font = font;
    context.fillStyle = color;
    context.textAlign = align;
    context.fillText(text, x, y, inside);
  };
  const block = (x: number, y: number, across: number, down: number, radius: number, color: string): void => {
    context.beginPath();
    context.roundRect(x, y, across, down, radius);
    context.fillStyle = color;
    context.fill();
  };
  context.clearRect(0, 0, width, height);
  block(4, 4, width - 8, height - 8, 48, COLORS.card);
  context.lineWidth = 4;
  context.strokeStyle = COLORS.line;
  context.stroke();
  context.textBaseline = 'alphabetic';

  if (percent === null) {
    write(title, width / 2, note ? 310 : 345, `600 84px ${TITLE}`, COLORS.text, 'center');
    write(note, width / 2, 400, `600 46px ${SANS}`, COLORS.muted, 'center');
  } else {
    write(title, EDGE, 140, `600 72px ${TITLE}`, COLORS.text);
    write(`${percent} %`, EDGE, 312, `700 150px ${TITLE}`, COLORS.accent);
    write(time, width - EDGE, 306, `600 46px ${SANS}`, COLORS.text, 'right');
    block(EDGE, 356, inside, BAR, BAR / 2, COLORS.track);
    if (percent > 0) block(EDGE, 356, Math.max(BAR, (inside * percent) / 100), BAR, BAR / 2, COLORS.accent);
    write(note, EDGE, 474, `600 46px ${SANS}`, COLORS.text);
  }
  if (canStart) write('In a hurry? Press “Start now” on your panel.', percent === null ? width / 2 : EDGE, 550, `600 42px ${SANS}`, COLORS.muted, percent === null ? 'center' : 'left');
}
