/** How each file format names the soundtracks browsers can't play. */
const TRACKS: readonly [string, string][] = [
  ['ac-3', 'Dolby Digital (AC3)'],
  ['A_AC3', 'Dolby Digital (AC3)'],
  ['ec-3', 'Dolby Digital Plus (E-AC3)'],
  ['A_EAC3', 'Dolby Digital Plus (E-AC3)'],
  ['dtsc', 'DTS'],
  ['A_DTS', 'DTS'],
  ['A_TRUEHD', 'Dolby TrueHD'],
];
const PLAYABLE = ['mp4a', 'Opus', 'A_AAC', 'A_OPUS', 'A_VORBIS', '.mp3', 'A_MPEG/L3', 'fLaC', 'A_FLAC'];

/** Looks in the index of a file for a soundtrack that will stay silent. Null if there is none, or there is another one. */
export function unplayableAudio(bytes: Uint8Array): string | null {
  const text = new TextDecoder('latin1').decode(bytes);
  if (PLAYABLE.some((name) => text.includes(name))) return null;
  return TRACKS.find(([name]) => text.includes(name))?.[1] ?? null;
}
