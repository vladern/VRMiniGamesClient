export type GameboyDirection = 'up' | 'down' | 'left' | 'right';

export interface GameboyDpadEvent {
  direction: GameboyDirection;
  active: boolean;
}

export type DirectionState = Record<GameboyDirection, boolean>;
