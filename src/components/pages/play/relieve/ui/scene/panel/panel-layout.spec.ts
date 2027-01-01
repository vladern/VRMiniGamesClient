import { describe, expect, it } from 'vitest';
import { PANEL_WIDTH, TARGET, panelLayout } from './panel-layout';
import type { PanelState } from './panel.types';

const state: PanelState = {
  view: 'main', title: 'A film', message: '', position: 30, duration: 120, wantsPlay: true, isRelief: true, intensity: 0.4, swapEyes: false, captions: 'English', hasCaptionsOn: true, canStart: false,
  seat: { row: 3, column: 5 }, hasSnacks: true, person: 'cat', hat: 'none', hasMic: null, others: [],
};

describe('panelLayout', () => {
  it.each([state, { ...state, canStart: true, hasMic: false }, { ...state, view: 'look' as const }, { ...state, duration: 0 }, { ...state, view: 'screen' as const }, { ...state, view: 'seats' as const }])('has big controls inside the panel that don’t overlap ($view, $duration s)', (shown) => {
    const { controls, height } = panelLayout(shown);
    for (const control of controls) {
      expect(control.width).toBeGreaterThanOrEqual(TARGET);
      expect(control.height).toBeGreaterThanOrEqual(TARGET);
      expect(control.x).toBeGreaterThanOrEqual(0);
      expect(control.x + control.width).toBeLessThanOrEqual(PANEL_WIDTH);
      expect(control.y + control.height).toBeLessThanOrEqual(height);
      for (const other of controls) {
        const isApart = other === control || other.x >= control.x + control.width || control.x >= other.x + other.width || other.y >= control.y + control.height || control.y >= other.y + other.height;
        expect(isApart, `${control.label || control.kind} and ${other.label || other.kind}`).toBe(true);
      }
    }
  });

  it('has nothing to play in a photo', () => {
    const ids = panelLayout({ ...state, duration: 0 }).controls.map((control) => control.act(0).id);
    expect(ids).not.toContain('play');
    expect(ids).toContain('intensity');
  });

  it('lets the film start without the rest of its depth', () => {
    expect(panelLayout({ ...state, canStart: true }).controls.map((control) => control.act(0))).toContainEqual({ id: 'start' });
  });

  it('takes the subtitles off from the main view, if the film has any', () => {
    const captions = (shown: PanelState) => panelLayout(shown).controls.find((control) => control.act(0).id === 'captions-on');
    expect(captions(state)!.isOn).toBe(true);
    expect(captions({ ...state, hasCaptionsOn: false })!.isOn).toBe(false);
    expect(captions({ ...state, captions: '' })).toBeUndefined();
  });

  it('doesn’t let anybody sit on somebody else', () => {
    const { controls } = panelLayout({ ...state, view: 'seats', others: [{ seat: { row: 3, column: 4 }, name: 'Leo' }] });
    expect(controls.find(({ label }) => label === 'Leo')!.act(0)).toEqual({ id: 'view', view: 'seats' });
  });

  it('offers every seat', () => {
    const seats = panelLayout({ ...state, view: 'seats' }).controls.filter(({ kind }) => kind === 'seat');
    expect(seats).toHaveLength(66);
    expect(seats.filter(({ isOn }) => isOn).map(({ label }) => label)).toEqual(['D6']);
  });
});
