import { segmentsForDigit } from '../volley-scoreboard';
import type { Digit } from './arena.types';

export function light(digit: Digit, value: number | null): void {
  const lit: readonly string[] = value === null ? [] : segmentsForDigit(value);
  for (const [segment, box] of digit) box.visible = lit.includes(segment);
}
