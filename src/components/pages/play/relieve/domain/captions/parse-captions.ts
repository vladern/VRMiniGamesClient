import type { Caption } from './caption.types';

const TIME = /(?:(\d+):)?(\d{1,2}):(\d{1,2})[.,](\d{1,3})/;
const ENTITIES: Record<string, string> = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&nbsp;': ' ', '&lrm;': '', '&rlm;': '' };

/** Reads SRT and WebVTT, which only differ in details that don't matter here. */
export function parseCaptions(source: string): Caption[] {
  const captions: Caption[] = [];
  for (const block of source.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').split(/\n[ \t]*\n+/)) {
    const lines = block.split('\n');
    const at = lines.findIndex((line) => line.includes('-->'));
    if (at < 0) continue;
    const [start, end] = lines[at].split('-->').map(seconds);
    const text = lines.slice(at + 1).map(plain).filter(Boolean).join('\n');
    if (start !== null && end !== null && end > start && text) captions.push({ start, end, text });
  }
  return captions.sort((a, b) => a.start - b.start);
}

function seconds(text: string): number | null {
  const parts = TIME.exec(text);
  if (!parts) return null;
  const [, hours = '0', minutes, whole, fraction] = parts;
  return Number(hours) * 3600 + Number(minutes) * 60 + Number(whole) + Number(fraction.padEnd(3, '0')) / 1000;
}

/** Without styles: neither <i> nor the {\an8} some SRT files borrow from other formats. */
const plain = (line: string): string =>
  line
    .replace(/<[^>]*>|\{\\[^}]*\}/g, '')
    .replace(/&[a-z]+;/g, (entity) => ENTITIES[entity] ?? entity)
    .trim();
