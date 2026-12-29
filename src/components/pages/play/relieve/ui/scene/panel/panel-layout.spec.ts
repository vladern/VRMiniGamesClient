import { describe, expect, it } from 'vitest';
import { PANEL_WIDTH, TARGET, panelLayout } from './panel-layout';
import type { PanelState } from './panel.types';

const state: PanelState = {
  view: 'main', title: 'A film', message: '', position: 30, duration: 120, wantsPlay: true, isRelief: true, intensity: 0.4, swapEyes: false, isClose: true, captions: 'English',
  seat: { row: 3, column: 5 },
};

describe('panelLayout', () => {
  it.each([state, { ...state, duration: 0 }, { ...state, view: 'screen' as const }, { ...state, view: 'seats' as const }])('has big controls inside the panel that don’t overlap ($view, $duration s)', (shown) => {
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

  it('offers every seat', () => {
    const seats = panelLayout({ ...state, view: 'seats' }).controls.filter(({ kind }) => kind === 'seat');
    expect(seats).toHaveLength(66);
    expect(seats.filter(({ isOn }) => isOn).map(({ label }) => label)).toEqual(['D6']);
  });
});
