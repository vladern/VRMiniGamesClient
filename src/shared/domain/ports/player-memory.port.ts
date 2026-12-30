/** What this device remembers of a player who has no account. */
export interface PlayerMemory {
  /** Name typed for the scores; null when there is none yet. */
  name(): string | null;
  keepName(name: string): void;
  /** The player has already learnt the buttons of the headset. */
  hasLearnt(): boolean;
  keepLearnt(): void;
}
