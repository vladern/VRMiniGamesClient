import { HATS } from '../../../domain/company/hats';
import { PEOPLE } from '../../../domain/company/people';
import { ROOM_PLAN } from '../../../domain/room/room-plan';
import { clock } from '../../../domain/watched/clock';
import type { PanelAction, PanelControl, PanelLayout, PanelState, PanelText } from './panel.types';

export const PANEL_WIDTH = 940;
const EDGE = 32;
/** Everything that can be pressed is at least this big: about four degrees, easy to hit with a hand. */
export const TARGET = 64;
const GAP = 12;
const START_WIDTH = 140;
const SEAT_WIDTH = 116;
const LOOK_WIDTH = 124;
const MIC_WIDTH = 104;
const CAPTIONS_WIDTH = 136;

const button = (x: number, y: number, width: number, label: string, id: 'relief' | 'swap' | 'captions' | 'captions-on' | 'leave' | 'snacks' | 'mic' | 'recentre' | 'start', isOn?: boolean, isMain = false): PanelControl => ({
  kind: 'button', x, y, width, height: TARGET, label, isOn, isMain, act: () => ({ id }),
});

const round = (x: number, y: number, label: string, icon: NonNullable<PanelControl['icon']>, id: 'play' | 'back' | 'forward' | 'smaller' | 'larger' | 'farther' | 'nearer', isMain = false): PanelControl => ({
  kind: 'button', x, y, width: TARGET, height: TARGET, label, icon, isMain, act: () => ({ id }),
});

const door = (x: number, y: number, width: number, label: string, view: PanelState['view']): PanelControl => ({
  kind: 'button', x, y, width, height: TARGET, label, act: () => ({ id: 'view', view }),
});

/** Where everything is on the panel of the headset. */
export function panelLayout(state: PanelState): PanelLayout {
  if (state.view === 'screen') return screenView(state);
  if (state.view === 'seats') return seatView(state);
  if (state.view === 'look') return lookView(state);

  const isFilm = state.duration > 0;
  // From the right edge to the left.
  let edge = PANEL_WIDTH - EDGE;
  const next = (width: number): number => (edge -= width + GAP) + GAP;
  const controls: PanelControl[] = [door(next(SEAT_WIDTH), 4, SEAT_WIDTH, 'My seat', 'seats'), door(next(LOOK_WIDTH), 4, LOOK_WIDTH, 'My look', 'look')];
  if (state.captions) controls.push(button(next(CAPTIONS_WIDTH), 4, CAPTIONS_WIDTH, 'Subtitles', 'captions-on', state.hasCaptionsOn));
  if (state.hasMic !== null) controls.push(button(next(MIC_WIDTH), 4, MIC_WIDTH, 'Mic', 'mic', state.hasMic));
  if (state.canStart) controls.push(button(next(START_WIDTH), 4, START_WIDTH, 'Start now', 'start', undefined, true));
  const texts: PanelText[] = [{ text: state.message || state.title, x: EDGE, y: 40, align: 'left', isTitle: true, width: edge - EDGE }];
  let y = 68;
  if (isFilm) {
    texts.push(
      { text: clock(state.position), x: EDGE, y: y + 32, align: 'left' },
      { text: clock(state.duration), x: PANEL_WIDTH - EDGE, y: y + 32, align: 'right', isMuted: true },
    );
    controls.push({ kind: 'slider', x: 124, y, width: PANEL_WIDTH - 248, height: TARGET, label: '', value: state.position / state.duration, act: (value) => ({ id: 'seek', value }) });
    y += TARGET + 4;
    controls.push(
      round(EDGE, y, '10', 'back', 'back'),
      round(EDGE + TARGET + GAP, y, '', state.wantsPlay ? 'pause' : 'play', 'play', true),
      round(EDGE + (TARGET + GAP) * 2, y, '10', 'forward', 'forward'),
    );
  }
  const left = isFilm ? EDGE + (TARGET + GAP) * 3 + 12 : EDGE;
  const right = PANEL_WIDTH - EDGE;
  controls.push(
    { kind: 'slider', x: left + 78, y, width: right - left - 78 - 76 - 324, height: TARGET, label: '', value: state.intensity, act: (value) => ({ id: 'intensity', value }) },
    button(right - 308, y, 84, '3D', 'relief', state.isRelief),
    door(right - 212, y, 104, 'Screen', 'screen'),
    button(right - 96, y, 96, 'Leave', 'leave'),
  );
  texts.push({ text: 'Depth', x: left, y: y + 32, align: 'left' }, { text: `${Math.round(state.intensity * 100)} %`, x: right - 324, y: y + 32, align: 'right', isMuted: true });
  return { height: y + TARGET + 24, controls, texts };
}

function screenView(state: PanelState): PanelLayout {
  const rows = [68, 68 + TARGET + GAP];
  const half = PANEL_WIDTH / 2 + 8;
  const right = PANEL_WIDTH - EDGE;
  return {
    height: rows[1] + TARGET + 24,
    texts: [
      { text: 'Screen', x: EDGE, y: 40, align: 'left', isTitle: true },
      { text: 'Size', x: EDGE, y: rows[0] + 32, align: 'left' },
      { text: 'Distance', x: EDGE, y: rows[1] + 32, align: 'left' },
    ],
    controls: [
      round(half - 24 - TARGET * 2 - GAP, rows[0], '', 'minus', 'smaller'),
      round(half - 24 - TARGET, rows[0], '', 'plus', 'larger'),
      round(half - 24 - TARGET * 2 - GAP, rows[1], '', 'minus', 'nearer'),
      round(half - 24 - TARGET, rows[1], '', 'plus', 'farther'),
      button(half, rows[0], 140, 'Centre', 'recentre'),
      button(half, rows[1], 140, 'Swap eyes', 'swap', state.swapEyes),
      ...(state.captions ? [button(half + 140 + GAP, rows[1], 156, state.captions, 'captions')] : []),
      door(right - 110, rows[1], 110, 'Back', 'main'),
    ],
  };
}

function lookView({ person, hat }: PanelState): PanelLayout {
  const hatsFrom = 84 + TARGET + 28;
  return {
    height: hatsFrom + Math.ceil(HATS.length / 4) * (TARGET + GAP) + 16,
    texts: [{ text: 'How will the others see you?', x: EDGE, y: 44, align: 'left', isTitle: true }],
    controls: [
      door(PANEL_WIDTH - EDGE - 110, 8, 110, 'Back', 'main'),
      ...PEOPLE.map(({ name, label }, i) => choice(PEOPLE.length, i, 84, label, name === person, { id: 'person', person: name })),
      ...HATS.map(({ name, label }, i) => choice(4, i, hatsFrom, label, name === hat, { id: 'hat', hat: name })),
    ],
  };
}

/** One of several to choose from, in rows of `columns` that start at `top`. */
function choice(columns: number, i: number, top: number, label: string, isOn: boolean, action: PanelAction): PanelControl {
  const width = (PANEL_WIDTH - EDGE * 2 - GAP * (columns - 1)) / columns;
  return { kind: 'button', x: EDGE + (i % columns) * (width + GAP), y: top + Math.floor(i / columns) * (TARGET + GAP), width, height: TARGET, label, isOn, act: () => action };
}

function seatView({ seat, hasSnacks, others }: PanelState): PanelLayout {
  const { rows, seatsPerRow } = ROOM_PLAN;
  const left = (PANEL_WIDTH - seatsPerRow * (TARGET + 4)) / 2;
  const seats: PanelControl[] = [];
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < seatsPerRow; column++) {
      const isOn = row === seat.row && column === seat.column;
      const other = others.find((person) => person.seat.row === row && person.seat.column === column);
      seats.push({
        kind: 'seat', x: left + column * (TARGET + 4), y: 112 + row * (TARGET + 4), width: TARGET, height: TARGET, isOn, isTaken: other !== undefined,
        label: other ? other.name.slice(0, 6) : `${String.fromCharCode(65 + row)}${column + 1}`,
        act: () => (other ? { id: 'view', view: 'seats' } : { id: 'seat', seat: { row, column } }),
      });
    }
  }
  return {
    height: 112 + rows * (TARGET + 4) + 56,
    texts: [
      { text: 'Choose your seat', x: EDGE, y: 44, align: 'left', isTitle: true },
      { text: 'The screen is on this side', x: PANEL_WIDTH / 2, y: 92, align: 'center', isMuted: true },
      { text: hasSnacks ? 'Reach for the popcorn or the drink, and pull the trigger or pinch' : '', x: PANEL_WIDTH / 2, y: 112 + rows * (TARGET + 4) + 26, align: 'center', isMuted: true },
    ],
    controls: [door(PANEL_WIDTH - EDGE - 110, 8, 110, 'Back', 'main'), button(PANEL_WIDTH - EDGE - 110 - GAP - 130, 8, 130, 'Snacks', 'snacks', hasSnacks), ...seats],
  };
}
