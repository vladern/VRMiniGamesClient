import { PANEL_WIDTH } from './panel-layout';
import type { IconName, PanelControl, PanelLayout, PanelText } from './panel.types';

const COLORS = { panel: '#121420', raised: '#1a1d2e', hover: '#2a2f49', line: 'rgba(255, 255, 255, 0.22)', text: '#f4f5f9', muted: '#98a0b8', accent: '#00f5d4', taken: '#5b3fa8', ink: '#061214' } as const;
const SANS = 'Inter, system-ui, sans-serif';

const ICONS: Record<IconName, string> = {
  play: 'M8 5v14l11-7z',
  pause: 'M6 5h4v14H6zM14 5h4v14h-4z',
  back: 'M12 5V1L6 6l6 5V7a6 6 0 1 1-6 6H4a8 8 0 1 0 8-8z',
  forward: 'M12 5V1l6 5-6 5V7a6 6 0 1 0 6 6h2a8 8 0 1 1-8-8z',
  minus: 'M5 10.8h14v2.4H5z',
  plus: 'M10.8 5h2.4v5.8H19v2.4h-5.8V19h-2.4v-5.8H5v-2.4h5.8z',
};

/** Draws the panel. `hovered` is the control somebody points at. */
export function paintPanel(context: CanvasRenderingContext2D, { controls, texts, height }: PanelLayout, hovered: number): void {
  context.clearRect(0, 0, PANEL_WIDTH, PANEL_WIDTH);
  block(context, 1, 1, PANEL_WIDTH - 2, height - 2, 24, COLORS.panel, COLORS.line);
  context.textBaseline = 'middle';
  for (const text of texts) paintText(context, text);
  controls.forEach((control, index) => (control.kind === 'slider' ? paintSlider(context, control, index === hovered) : paintButton(context, control, index === hovered)));
}

function block(context: CanvasRenderingContext2D, x: number, y: number, width: number, height: number, radius: number, fill: string, stroke = ''): void {
  context.beginPath();
  context.roundRect(x, y, width, height, radius);
  context.fillStyle = fill;
  context.fill();
  if (!stroke) return;
  context.strokeStyle = stroke;
  context.lineWidth = 2;
  context.stroke();
}

function paintText(context: CanvasRenderingContext2D, { text, x, y, align, isMuted, isTitle, width }: PanelText): void {
  context.font = isTitle ? `600 26px 'Chakra Petch', ${SANS}` : `600 20px ${SANS}`;
  context.textAlign = align;
  context.fillStyle = isMuted ? COLORS.muted : COLORS.text;
  let shown = text;
  while (width && shown.length > 1 && context.measureText(shown).width > width) shown = `${shown.slice(0, -2).trimEnd()}…`;
  context.fillText(shown, x, y);
}

function paintSlider(context: CanvasRenderingContext2D, { x, y, width, height, value = 0 }: PanelControl, isHovered: boolean): void {
  const middle = y + height / 2;
  const share = Math.min(1, Math.max(0, value));
  block(context, x, middle - 4, width, 8, 4, 'rgba(255, 255, 255, 0.25)');
  block(context, x, middle - 4, width * share, 8, 4, COLORS.accent);
  context.beginPath();
  context.arc(x + width * share, middle, isHovered ? 17 : 13, 0, Math.PI * 2);
  context.fillStyle = COLORS.accent;
  context.fill();
}

function paintButton(context: CanvasRenderingContext2D, { kind, x, y, width, height, label, icon, isOn, isMain, isTaken }: PanelControl, isHovered: boolean): void {
  const isBright = isMain || isOn;
  const inset = kind === 'seat' ? 5 : 0;
  block(context, x + inset, y + inset, width - inset * 2, height - inset * 2, icon ? height / 2 : 14, isBright ? COLORS.accent : isTaken ? COLORS.taken : isHovered ? COLORS.hover : COLORS.raised, isHovered ? COLORS.text : isBright ? '' : COLORS.line);
  context.fillStyle = isBright ? COLORS.ink : COLORS.text;
  const [middleX, middleY] = [x + width / 2, y + height / 2];
  if (icon) {
    const size = label ? 40 : 30;
    context.save();
    context.translate(middleX - size / 2, middleY - size / 2 - (label ? 2 : 0));
    context.scale(size / 24, size / 24);
    context.fill(new Path2D(ICONS[icon]));
    context.restore();
  }
  context.textAlign = 'center';
  context.font = icon ? `700 13px ${SANS}` : `600 ${isTaken ? 14 : kind === 'seat' ? 17 : 20}px ${SANS}`;
  // The tick tells it is on also to those who can't tell the colours apart.
  if (label) context.fillText(isOn && kind !== 'seat' ? `✓ ${label}` : label, middleX, middleY + (icon ? 3 : 1), width - 12);
}
