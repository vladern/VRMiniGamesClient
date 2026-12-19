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
