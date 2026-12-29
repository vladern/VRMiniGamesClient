/** A headset or a phone, whose graphics chip can take less than that of a computer. */
export const isLightDevice = (): boolean => /Android|iPhone|iPad|Quest|OculusBrowser/i.test(navigator.userAgent);
