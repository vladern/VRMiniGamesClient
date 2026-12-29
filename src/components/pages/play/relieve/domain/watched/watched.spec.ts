import { describe, expect, it } from 'vitest';
import { clock } from './clock';
import { filmTitle } from './film-title';
import { resumePoint } from './resume-point';
import { timeLeft } from './time-left';

describe('films left halfway', () => {
  it('goes on where it was, unless it had just begun or was over', () => {
    expect(resumePoint(1800, 6000)).toBe(1800);
    expect(resumePoint(5, 6000)).toBe(0);
    expect(resumePoint(5900, 6000)).toBe(0);
    expect(resumePoint(20, NaN)).toBe(0);
  });

  it('tells what is left', () => {
    expect(timeLeft(3672, 6540)).toBe('48 min left');
    expect(timeLeft(0, 4320)).toBe('1 h 12 min left');
    expect(timeLeft(59, 60)).toBe('1 min left');
  });

  it('writes times like a player', () => {
    expect(clock(3672.9)).toBe('1:01:12');
    expect(clock(247)).toBe('4:07');
    expect(clock(NaN)).toBe('0:00');
  });

  it('makes titles out of file names', () => {
    expect(filmTitle('El_ultimo.faro.2024.mp4')).toBe('El ultimo faro 2024');
    expect(filmTitle('Camping 2025.webm')).toBe('Camping 2025');
    expect(filmTitle('.mp4')).toBe('.mp4');
  });
});
