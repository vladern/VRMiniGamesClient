import { CARD_COLORS } from './card-colors.constants';
import type { PictureOf } from './vr-menu.types';

const BODY = 'M86 150q-4 84 20 142q12 26 38 18q22-8 18-36l-12-84z';
const SHADE = 'M86 150q-4 84 20 142q8 18 24 20q-28-70-22-166z';
const TRIGGER = 'M44 74q12 30 26 34l12-46q-30-6-38 12z';
const GRIP = 'M168 206q24 8 16 40l-20 12z';
const LIT: Record<PictureOf, { x: number; y: number; r: number }> = {
  trigger: { x: 58, y: 84, r: 34 },
  menu: { x: 151, y: 94, r: 36 },
  stick: { x: 104, y: 94, r: 34 },
};

/** The left controller, with the button of the lesson lit. `progress` fills the ring around it. */
export function paintController(ink: CanvasRenderingContext2D, x: number, y: number, lit: PictureOf, progress = 1): void {
  const { key } = CARD_COLORS;
  ink.save();
  ink.translate(x, y);
  fill(ink, '#c9d0ec', new Path2D(BODY));
  fill(ink, '#8e98c4', new Path2D(SHADE));
  fill(ink, lit === 'trigger' ? key : '#7681b3', new Path2D(TRIGGER));
  fill(ink, '#7681b3', new Path2D(GRIP));
  fill(ink, '#e8ecfb', oval(124, 104, 68, 60));
  fill(ink, '#283263', oval(124, 98, 57, 48));
  fill(ink, '#131a3a', oval(104, 96, 24, 24));
  fill(ink, lit === 'stick' ? key : '#aab4de', oval(104, 93, 17, 17));
  ink.font = '700 15px Inter, "Segoe UI", sans-serif';
  ink.textAlign = 'center';
  ink.textBaseline = 'middle';
  for (const [letter, cx, cy] of [['Y', 149, 78], ['X', 153, 110]] as const) {
    fill(ink, lit === 'menu' ? key : '#aab4de', oval(cx, cy, 12, 12));
    ink.fillStyle = '#131a3a';
    ink.fillText(letter, cx, cy + 1);
  }
  const { x: cx, y: cy, r } = LIT[lit];
  ink.lineWidth = 6;
  ink.strokeStyle = 'rgba(255, 225, 77, 0.3)';
  ink.beginPath();
  ink.arc(cx, cy, r, 0, Math.PI * 2);
  ink.stroke();
  ink.strokeStyle = key;
  ink.beginPath();
  ink.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * progress);
  ink.stroke();
  ink.restore();
}

function oval(x: number, y: number, rx: number, ry: number): Path2D {
  const path = new Path2D();
  path.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  return path;
}

function fill(ink: CanvasRenderingContext2D, color: string, path: Path2D): void {
  ink.fillStyle = color;
  ink.fill(path);
}
