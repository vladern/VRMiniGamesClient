import { describe, expect, it } from 'vitest';
import { captionAt } from './caption-at';
import { decodeText } from './decode-text';
import { parseCaptions } from './parse-captions';

const SRT = '\uFEFF1\r\n00:00:01,500 --> 00:00:03,000\r\n<i>Hola.</i>\r\n{\\an8}¿Qué tal?\r\n\r\n2\r\n01:02:03,004 --> 01:02:05,000\r\nAdiós\r\n';
const VTT = 'WEBVTT\n\nNOTE nothing\n\ncue-1\n00:05.000 --> 00:07.250 line:80%\nTom &amp; Ann\n\n00:06.000 --> 00:08.000\nBoth at once\n';

describe('parseCaptions', () => {
  it('reads SRT', () => {
    expect(parseCaptions(SRT)).toEqual([
      { start: 1.5, end: 3, text: 'Hola.\n¿Qué tal?' },
      { start: 3723.004, end: 3725, text: 'Adiós' },
    ]);
  });

  it('reads WebVTT', () => {
    expect(parseCaptions(VTT)).toEqual([
      { start: 5, end: 7.25, text: 'Tom & Ann' },
      { start: 6, end: 8, text: 'Both at once' },
    ]);
  });

  it('skips what it does not understand', () => {
    expect(parseCaptions('hello\n\n1\nnot a time --> neither\ntext')).toEqual([]);
  });
});

describe('captionAt', () => {
  it('gives what is on screen in each moment', () => {
    const captions = parseCaptions(VTT);
    expect(captionAt(captions, 4)).toBe('');
    expect(captionAt(captions, 5.5)).toBe('Tom & Ann');
    expect(captionAt(captions, 6.5)).toBe('Tom & Ann\nBoth at once');
    expect(captionAt(captions, 7.5)).toBe('Both at once');
    expect(captionAt(captions, 8)).toBe('');
  });
});

describe('decodeText', () => {
  it('reads the usual encodings', () => {
    expect(decodeText(new TextEncoder().encode('mañana').buffer as ArrayBuffer)).toBe('mañana');
    expect(decodeText(Uint8Array.from([0x6d, 0x61, 0xf1, 0x61, 0x6e, 0x61]).buffer)).toBe('mañana');
    expect(decodeText(Uint8Array.from([0xff, 0xfe, 0xf1, 0x00]).buffer)).toBe('ñ');
  });
});
