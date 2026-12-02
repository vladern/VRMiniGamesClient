import { describe, expect, it, vi } from 'vitest';
import { SoundService, clampStereoPan } from './sound.service';

describe('SoundService', () => {
  it('clamps stereo pan values into [-1, 1]', () => {
    expect(clampStereoPan(-4)).toBe(-1);
    expect(clampStereoPan(0.35)).toBeCloseTo(0.35);
    expect(clampStereoPan(2.5)).toBe(1);
  });

  it('toggles SFX and Music signals cleanly without throwing in headless test environment', () => {
    const service = new SoundService();
    expect(service.sfxEnabled()).toBe(true);
    expect(service.musicEnabled()).toBe(true);

    service.toggleSfx();
    expect(service.sfxEnabled()).toBe(false);

    service.toggleMusic();
    expect(service.musicEnabled()).toBe(false);
    expect(service.musicPlaying()).toBe(false);
  });

  it('tracks scene music active state and stops cleanly when disabled or paused', () => {
    vi.useFakeTimers();
    try {
      const service = new SoundService();
      service.setSceneActive(true);
      expect(service.sceneActive()).toBe(true);

      service.setSceneActive(false);
      expect(service.sceneActive()).toBe(false);
      expect(service.musicPlaying()).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });

  it('executes spatial SFX methods safely when AudioContext is unavailable', () => {
    const service = new SoundService();
    expect(() => {
      service.playMove(-0.5);
      service.playRotate(0);
      service.playHardDrop(0.4);
      service.playLineClear(4);
      service.playPaddleHit(5, -0.8, true);
      service.playWallBounce(0.9);
      service.playScore(true);
      service.playGameOver();
    }).not.toThrow();
  });
});
