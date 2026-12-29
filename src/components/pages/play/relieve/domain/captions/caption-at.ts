import type { Caption } from './caption.types';

/** What has to be read at a moment of the film, or empty. */
export function captionAt(captions: readonly Caption[], time: number): string {
  const lines: string[] = [];
  for (const { start, end, text } of captions) {
    if (start > time) break;
    if (time < end) lines.push(text);
  }
  return lines.join('\n');
}
