export const CAROUSEL_INTERVAL_MS = 5000;

export interface CarouselState {
  /** The player's choice on the pause/play button; starts off under reduced motion. */
  playing: boolean;
  hovered: boolean;
  focused: boolean;
  tabHidden: boolean;
  /** Something sits on top of the page, such as an open dialog. */
  suspended: boolean;
  slideCount: number;
}

export function shouldAutoAdvance(state: CarouselState): boolean {
  return (
    state.playing && !state.hovered && !state.focused && !state.tabHidden && !state.suspended && state.slideCount > 1
  );
}

/** Next id in order, looping back to the first. An unknown id also starts over. */
export function nextSlideId(ids: readonly string[], currentId: string): string {
  return ids[(ids.indexOf(currentId) + 1) % ids.length] ?? currentId;
}
