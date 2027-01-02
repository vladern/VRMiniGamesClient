import type { ControllerTouch } from '../../../domain/company/fingers.types';

/** Buttons of a controller under the thumb: pad, stick, A or X, B or Y, and where it rests. */
const THUMB_BUTTONS = [2, 3, 4, 5, 6];

/** What the controllers feel. Some can't tell a finger on a button from no finger at all, until it presses. */
export class ControllerTouches {
  /** Those that have felt a finger that didn't press. */
  private readonly feeling = new Set<string>();

  of({ gamepad, handedness }: XRInputSource): ControllerTouch {
    const [trigger, squeeze] = [gamepad?.buttons[0], gamepad?.buttons[1]];
    const thumbs = THUMB_BUTTONS.flatMap((i) => gamepad?.buttons[i] ?? []);
    const key = `${handedness} ${gamepad?.id}`;
    if ([trigger, ...thumbs].some((button) => button?.touched && !button.pressed && button.value === 0)) this.feeling.add(key);
    const isFeeling = this.feeling.has(key);
    return {
      trigger: trigger?.value ?? 0,
      squeeze: squeeze?.value ?? 0,
      hasIndex: isFeeling ? trigger!.touched || trigger!.pressed : null,
      hasThumb: isFeeling ? thumbs.some(({ touched, pressed }) => touched || pressed) : null,
    };
  }
}
