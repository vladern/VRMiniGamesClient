import type { Card, CardButton, ControlLine, MenuContext } from './vr-menu.types';

export const NAME_MIN = 3;
export const NAME_MAX = 12;
const LETTERS = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'];
const KEYS_IN_ROW = 7;

/** Before the first run: how to play it. */
export function startCard(context: MenuContext): Card {
  const lines: readonly ControlLine[] = [...context.controls, ['X', 'Menu']];
  const row: CardButton[] = [{ action: 'tutorial', label: 'Tutorial' }];
  if (context.option) row.unshift({ action: 'option', label: context.option, span: 2 });
  return {
    title: context.title,
    note: 'You can play standing or seated',
    lines,
    rows: [[{ action: 'play', label: 'Play', isMain: true }], row, ...common(context)],
  };
}

export function pauseCard(context: MenuContext): Card {
  const restart: CardButton = context.isRoom
    ? { action: 'leave-room', label: context.isAsking ? 'Leave the room? Press again' : 'Leave room' }
    : { action: 'restart', label: context.isAsking ? 'Restart? Press again' : 'Restart' };
  return {
    title: 'Paused',
    note: context.title,
    rows: [[{ action: 'resume', label: 'Resume', isMain: true }], [restart], ...own(context), ...common(context)],
  };
}

export function endCard(context: MenuContext): Card {
  const { end, save, isRoom, again } = context;
  const rows: CardButton[][] = [[{ action: 'play', label: isRoom ? again : 'Play again', isMain: true }]];
  if (save) rows.push([{ action: 'save', ...save }]);
  if (isRoom) rows.push([{ action: 'leave-room', label: 'Leave room' }]);
  return { title: end?.title ?? 'Game over', note: end?.note ?? '', big: end?.score, rows: [...rows, ...own(context), ...common(context)] };
}

/** A keyboard to point at. */
export function nameCard(name: string): Card {
  const keys: CardButton[] = LETTERS.map((letter) => ({ action: `key-${letter}`, label: letter }));
  keys.push({ action: 'erase', label: 'Delete', span: 2 });
  const rows: CardButton[][] = [];
  for (let i = 0; i < keys.length; i += KEYS_IN_ROW) rows.push(keys.slice(i, i + KEYS_IN_ROW));
  const isLong = name.length >= NAME_MIN;
  return {
    title: 'Your name',
    note: 'It is asked only once',
    big: name || '_',
    rows: [...rows, [{ action: 'name-back', label: 'Back' }, { action: 'name-done', label: 'Save score', isMain: isLong, isOff: !isLong, span: 2 }]],
  };
}

function own({ option, isRoom }: MenuContext): CardButton[][] {
  return option && !isRoom ? [[{ action: 'option', label: option }]] : [];
}

function common({ isMusicOn, isSoundOn }: MenuContext): CardButton[][] {
  return [
    [
      { action: 'music', label: `Music: ${isMusicOn ? 'on' : 'off'}` },
      { action: 'sound', label: `Sounds: ${isSoundOn ? 'on' : 'off'}` },
    ],
    [
      { action: 'portals', label: 'Change game' },
      { action: 'leave-vr', label: 'Leave VR' },
    ],
  ];
}
