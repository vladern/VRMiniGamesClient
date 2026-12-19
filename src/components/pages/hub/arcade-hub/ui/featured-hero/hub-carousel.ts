import type { CarouselState } from './hub-carousel.types';

export const CAROUSEL_INTERVAL_MS = 5000;

export function shouldAutoAdvance(state: CarouselState): boolean {
  return (
    state.playing && !state.hovered && !state.focused && !state.tabHidden && !state.suspended && state.slideCount > 1
  );
}

/** Next id in order, looping back to the first. An unknown id also starts over. */
export function nextSlideId(ids: readonly string[], currentId: string): string {
  return ids[(ids.indexOf(currentId) + 1) % ids.length] ?? currentId;
}
