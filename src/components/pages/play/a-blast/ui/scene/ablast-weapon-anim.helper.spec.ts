import { beforeEach, describe, expect, it } from 'vitest';
import { AblastWeaponAnimator } from './ablast-weapon-anim.helper';

describe('AblastWeaponAnimator', () => {
  let animator: AblastWeaponAnimator;

  beforeEach(() => {
    animator = new AblastWeaponAnimator();
  });

  describe('At rest', () => {
    it('should have flashVisible false, lightIntensity 0, and pitchDeg 0', () => {
      const pose = animator.getPose('right');
      expect(pose.flashVisible).toBe(false);
      expect(pose.lightIntensity).toBe(0);
      expect(pose.pitchDeg).toBe(0);
    });
  });

  describe('triggerFire', () => {
    it('should activate right slot flash and kickback while left remains un-fired', () => {
      animator.triggerFire('right');
      const rightPose = animator.getPose('right');
      const leftPose = animator.getPose('left');

      expect(rightPose.flashVisible).toBe(true);
      expect(rightPose.lightIntensity).toBeGreaterThan(2);
      expect(rightPose.offsetZ).toBeGreaterThan(0.04);
      expect(rightPose.pitchDeg).toBeGreaterThan(10);

      expect(leftPose.flashVisible).toBe(false);
    });
  });

  describe('step', () => {
    it('should hide flash and decay lightIntensity after ~0.14s of frames', () => {
      animator.triggerFire('right');
      for (let i = 0; i < 4; i++) animator.step(0.035);
      const pose = animator.getPose('right');
      expect(pose.flashVisible).toBe(false);
      expect(pose.lightIntensity).toBe(0);
    });

    it('should settle pitchDeg and offsetZ near 0 after ~0.6s of frames', () => {
      animator.triggerFire('right');
      for (let i = 0; i < 20; i++) animator.step(0.03);
      const pose = animator.getPose('right');
      expect(Math.abs(pose.pitchDeg)).toBeLessThan(0.1);
      expect(Math.abs(pose.offsetZ)).toBeLessThan(0.005);
    });
  });

  describe('flashSpinRad', () => {
    it('should rotate flashSpinRad to distinct angles on consecutive fires', () => {
      animator.triggerFire('left');
      const firstPose = animator.getPose('left');
      animator.step(0.01);
      animator.triggerFire('left');
      const secondPose = animator.getPose('left');

      expect(firstPose.flashSpinRad).not.toBe(secondPose.flashSpinRad);
    });
  });

  describe('idle', () => {
    it('should produce non-zero subtle breathing sway on offsetY and rollDeg', () => {
      animator.step(0.1);
      const pose = animator.getPose('right');
      expect(Math.abs(pose.offsetY)).toBeGreaterThan(0);
      expect(Math.abs(pose.rollDeg)).toBeGreaterThan(0);
    });
  });

  describe('reset', () => {
    it('should clear active recoil and flash on all slots', () => {
      animator.triggerFire('right');
      animator.triggerFire('left');
      animator.reset();

      const rightPose = animator.getPose('right');
      const leftPose = animator.getPose('left');
      const desktopPose = animator.getPose('desktop');

      expect(rightPose.pitchDeg).toBe(0);
      expect(leftPose.pitchDeg).toBe(0);
      expect(desktopPose.pitchDeg).toBe(0);

      expect(rightPose.flashVisible).toBe(false);
      expect(leftPose.flashVisible).toBe(false);
      expect(desktopPose.flashVisible).toBe(false);
    });
  });
});
