import { describe, expect, it, vi } from 'vitest';
import { CARD_MAX_H, buttonAt, cardLayout } from './card-layout';
import { endCard, nameCard, pauseCard, startCard } from './menu-cards';
import { ScoreKeeper } from './score-keeper';
import { Tutorial } from './tutorial';
import type { Card, MenuContext } from './vr-menu.types';

const context: MenuContext = {
  title: 'Volt Bow', controls: [['TRIGGER', 'Shoot'], ['GRIP', 'Hands'], ['GONG', 'Begin']], option: 'Bow in the left hand', isMusicOn: true, isSoundOn: false,
  isRoom: false, again: 'Accept the rematch', isAsking: false, end: { title: 'Over', note: 'Wave 3', score: '900' }, save: { label: 'Save score', isOff: false },
};
const actions = (card: Card) => card.rows.flat().map(({ action }) => action);

describe('the cards of the headset', () => {
  it('has the same options in the same order in every game', () => {
    expect(actions(pauseCard(context))).toEqual(['resume', 'restart', 'option', 'music', 'sound', 'portals', 'leave-vr']);
    expect(actions(pauseCard({ ...context, option: null }))).toEqual(['resume', 'restart', 'music', 'sound', 'portals', 'leave-vr']);
    expect(startCard(context).lines?.at(-1)).toEqual(['X', 'Menu']);
  });

  it('offers to save the score only when there is one to save', () => {
    expect(actions(endCard(context))).toContain('save');
    expect(actions(endCard({ ...context, save: null }))).not.toContain('save');
  });

  it('does not let anybody restart the run of a room', () => {
    expect(actions(pauseCard({ ...context, isRoom: true }))).not.toContain('restart');
    expect(endCard({ ...context, isRoom: true }).rows[0][0].label).toBe('Accept the rematch');
  });

  it('asks for a name of three letters', () => {
    const done = (name: string) => nameCard(name).rows.flat().find(({ action }) => action === 'name-done');
    expect(done('VL')?.isOff).toBe(true);
    expect(done('VLA')?.isOff).toBe(false);
  });

  it('fits every card on the plate, with no button over another', () => {
    const tutorial = new Tutorial();
    const lessons: Card[] = [tutorial.card(0)];
    tutorial.act('next');
    lessons.push(tutorial.card(0));
    tutorial.pressMenu();
    lessons.push(tutorial.card(0.5));
    tutorial.holdStick();
    lessons.push(tutorial.card(0));
    for (const card of [startCard(context), pauseCard(context), endCard({ ...context, isRoom: true }), nameCard('VLAD'), ...lessons]) {
      const layout = cardLayout(card);
      expect(layout.height).toBeLessThanOrEqual(CARD_MAX_H);
      layout.buttons.forEach((one, i) => expect(buttonAt({ ...layout, buttons: layout.buttons.map((b) => ({ ...b, isOff: false })) }, one.x + one.width / 2, one.y + one.height / 2)).toBe(i));
    }
  });

  it('does not press a button that is off', () => {
    const layout = cardLayout(nameCard(''));
    const off = layout.buttons.at(-1)!;
    expect(buttonAt(layout, off.x + 5, off.y + 5)).toBe(-1);
  });
});

describe('Tutorial', () => {
  it('goes on only by doing each thing', () => {
    const tutorial = new Tutorial();
    tutorial.pressMenu();
    expect(tutorial.card(0).picture).toBe('trigger');
    tutorial.act('next');
    tutorial.holdStick();
    expect(tutorial.card(0).picture).toBe('menu');
    tutorial.pressMenu();
    expect(tutorial.card(0.5)).toMatchObject({ picture: 'stick', progress: 0.5 });
    tutorial.holdStick();
    expect(tutorial.isOver).toBe(false);
    tutorial.act('next');
    expect(tutorial.isOver).toBe(true);
  });

  it('tells what the grip does in a game with its own use for it', () => {
    const recap = (tutorial: Tutorial) => {
      tutorial.act('next');
      tutorial.pressMenu();
      tutorial.holdStick();
      return tutorial.card(0).lines;
    };
    expect(recap(new Tutorial())).toContainEqual(['GRIP', 'Fit the game to your body']);
    expect(recap(new Tutorial('Deflect'))).toContainEqual(['GRIP', 'Deflect']);
  });

  it('can be skipped', () => {
    const tutorial = new Tutorial();
    tutorial.act('skip');
    expect(tutorial.isOver).toBe(true);
  });
});

describe('ScoreKeeper', () => {
  it('saves a run once and tells its place', async () => {
    const save = vi.fn().mockResolvedValue(4);
    const keeper = new ScoreKeeper({ save, canSave: () => save.mock.calls.length === 0 });
    expect(keeper.button('VLAD')).toEqual({ label: 'Save score as VLAD', isOff: false });
    await keeper.save();
    await keeper.save();
    expect(save).toHaveBeenCalledTimes(1);
    expect(keeper.button('VLAD')).toEqual({ label: 'Saved as VLAD · World #4', isOff: true });
  });

  it('can try again when it was not saved', async () => {
    const save = vi.fn().mockResolvedValueOnce(false).mockResolvedValueOnce(null);
    const keeper = new ScoreKeeper({ save });
    await keeper.save();
    expect(keeper.button(null)?.isOff).toBe(false);
    await keeper.save();
    expect(keeper.button('VLAD')?.label).toBe('Saved as VLAD');
  });

  it('forgets an answer of the run before', async () => {
    const keeper = new ScoreKeeper({ save: () => Promise.resolve(1) });
    const saving = keeper.save();
    keeper.reset();
    await saving;
    expect(keeper.button(null)?.label).toBe('Save score');
  });
});
