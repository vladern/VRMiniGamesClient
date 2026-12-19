import { describe, expect, it, vi } from 'vitest';
import { angularReactivity } from '../reactivity/angular-reactivity';
import { WebAudioSoundPlayer } from './web-audio-sound-player';
import { clampStereoPan } from './stereo-pan';

describe('WebAudioSoundPlayer', () => {
  it('clamps stereo pan values into [-1, 1]', () => {
    expect(clampStereoPan(-4)).toBe(-1);
    expect(clampStereoPan(0.35)).toBeCloseTo(0.35);
    expect(clampStereoPan(2.5)).toBe(1);
  });

  it('toggles SFX and Music signals cleanly without throwing in headless test environment', () => {
    const service = new WebAudioSoundPlayer(angularReactivity);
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
      const service = new WebAudioSoundPlayer(angularReactivity);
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
    const service = new WebAudioSoundPlayer(angularReactivity);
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

  it('plays a crowd cheer through Web Audio, louder and busier for a bigger cheer', () => {
    const param = () => ({
      value: 0,
      setValueAtTime: vi.fn(),
      linearRampToValueAtTime: vi.fn(),
      exponentialRampToValueAtTime: vi.fn(),
    });
    let started = 0;
    const node = () => ({
      connect: vi.fn(),
      start: vi.fn(() => started++),
      stop: vi.fn(),
      frequency: param(),
      Q: param(),
      gain: param(),
      pan: param(),
      type: '',
      buffer: null,
      loop: false,
    });
    class FakeAudioContext {
      state = 'running';
      currentTime = 0;
      sampleRate = 8000;
      destination = {};
      resume = vi.fn();
      createOscillator = node;
      createGain = node;
      createBiquadFilter = node;
      createStereoPanner = node;
      createBufferSource = node;
      createBuffer(_channels: number, length: number) {
        const data = new Float32Array(length);
        return { sampleRate: this.sampleRate, getChannelData: () => data };
      }
    }
    const g = globalThis as unknown as { AudioContext?: unknown };
    const previous = g.AudioContext;
    g.AudioContext = FakeAudioContext;
    try {
      const service = new WebAudioSoundPlayer(angularReactivity);
      service.sfxEnabled.set(true);
      service.playCrowdCheer(0.2);
      const small = started;
      started = 0;
      service.playCrowdCheer(1);
      expect(small).toBeGreaterThan(5);
      expect(started).toBeGreaterThan(small);

      started = 0;
      service.sfxEnabled.set(false);
      service.playCrowdCheer(1);
      expect(started).toBe(0);
    } finally {
      g.AudioContext = previous;
    }
  });
});
