/** Cinemas are padded, so what is left of a sound dies in about half a second, and the high notes sooner. */
const SECONDS = 0.7;
const FIRST = 0.022;

/** The echo of the hall, made here: noise that fades, different for each ear. */
export function hallEcho(context: BaseAudioContext): AudioBuffer {
  const { sampleRate } = context;
  const length = Math.round(SECONDS * sampleRate);
  const echo = context.createBuffer(2, length, sampleRate);
  for (let ear = 0; ear < 2; ear++) {
    const samples = echo.getChannelData(ear);
    let soft = 0;
    for (let i = Math.round(FIRST * sampleRate); i < length; i++) {
      const time = i / sampleRate;
      // The filter closes with time, as the padding eats the high notes first.
      const open = 0.55 * Math.exp(-time * 5) + 0.05;
      soft += (Math.random() * 2 - 1 - soft) * open;
      samples[i] = soft * Math.exp(-time * 11);
    }
  }
  return echo;
}
