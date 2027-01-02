import { beforeEach, describe, expect, it } from 'vitest';
import { AblastWeaponAnimator } from './ablast-weapon-anim.helper';

describe('AblastWeaponAnimator', () => {
  let animator: AblastWeaponAnimator;

  beforeEach(() => {
    animator = new AblastWeaponAnimator();
  });

  describe('At rest', () => {
    it('should have no flash and pitchDeg 0', () => {
      const pose = animator.getPose('right');
      expect(pose.flashAge).toBe(1);
      expect(pose.pitchDeg).toBe(0);
    });
  });

  describe('triggerFire', () => {
    it('should activate right slot flash and kickback while left remains un-fired', () => {
      animator.triggerFire('right');
      const rightPose = animator.getPose('right');
      const leftPose = animator.getPose('left');

      expect(rightPose.flashAge).toBe(0);
      expect(rightPose.offsetZ).toBeGreaterThan(0.04);
      expect(rightPose.pitchDeg).toBeGreaterThan(10);

      expect(leftPose.flashAge).toBe(1);
    });
  });

  describe('step', () => {
    it('should hide the flash after ~0.14s of frames', () => {
      animator.triggerFire('right');
      for (let i = 0; i < 4; i++) animator.step(0.035);
      const pose = animator.getPose('right');
      expect(pose.flashAge).toBe(1);
    });

    it('should settle pitchDeg and offsetZ near 0 after ~0.6s of frames', () => {
      animator.triggerFire('right');
      for (let i = 0; i < 20; i++) animator.step(0.03);
      const pose = animator.getPose('right');
      expect(Math.abs(pose.pitchDeg)).toBeLessThan(0.1);
      expect(Math.abs(pose.offsetZ)).toBeLessThan(0.005);
    });
  });

  describe('equip', () => {
    it('should drop the flash of the old weapon', () => {
      animator.triggerFire('right');
      animator.equip('rail');
      expect(animator.getPose('right').flashAge).toBe(1);
    });
  });

  describe('shots', () => {
    it('should count each shot, so that every flash is different', () => {
      animator.triggerFire('left');
      const firstPose = animator.getPose('left');
      animator.step(0.01);
      animator.triggerFire('left');
      const secondPose = animator.getPose('left');

      expect(secondPose.shots).toBe(firstPose.shots + 1);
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

      expect(rightPose.flashAge).toBe(1);
      expect(leftPose.flashAge).toBe(1);
      expect(desktopPose.flashAge).toBe(1);
    });
  });
});
