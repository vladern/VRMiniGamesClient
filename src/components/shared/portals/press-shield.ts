const PRESSES = ['triggerdown', 'gripdown', 'abuttondown', 'bbuttondown', 'xbuttondown', 'ybuttondown', 'thumbstickdown'];

/** Keeps the presses of the controllers away from the game. Releases go through, so nothing stays held. */
export class PressShield {
  private isUp = false;

  raise(): void {
    if (this.isUp) return;
    this.isUp = true;
    for (const type of PRESSES) document.addEventListener(type, this.stop, true);
  }

  lower(): void {
    this.isUp = false;
    for (const type of PRESSES) document.removeEventListener(type, this.stop, true);
  }

  private readonly stop = (event: Event): void => event.stopImmediatePropagation();
}
