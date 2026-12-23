import type { Three, ThreeObject } from '../../../../../../shared/aframe/three.types';
import { BARRIER_MAX, BARRIER_Z, STREET_Y } from '../../../domain/volt-bow.constants';
import { BARRIER_FRAGMENT, BARRIER_VERTEX, MAX_RIPPLES } from './barrier-shader.constants';

const WIDTH = 6.1;
const HEIGHT = 2.9;
const RIPPLE_S = 0.6;
const OLD = 9;

/** The curtain of plasma that the robots beat and the arrows go through. */
export class Barrier {
  readonly mesh: ThreeObject;
  private readonly uniforms: { time: { value: number }; health: { value: number }; ripples: { value: ThreeObject[] } };
  private lastRipple = 0;
  private health = 1;

  constructor(T: Three) {
    const ripples = Array.from({ length: MAX_RIPPLES }, () => new T.Vector4(0, 0, OLD, 0));
    this.uniforms = { time: { value: 0 }, health: { value: 1 }, ripples: { value: ripples } };
    const material = new T.ShaderMaterial({
      vertexShader: BARRIER_VERTEX,
      fragmentShader: BARRIER_FRAGMENT,
      uniforms: this.uniforms,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      side: T.DoubleSide,
    });
    this.mesh = new T.Mesh(new T.PlaneGeometry(WIDTH, HEIGHT), material);
    this.mesh.position.set(0, STREET_Y + HEIGHT / 2, BARRIER_Z);
  }

  /** Strength 1 is a blow of a robot; the arrows leave a weaker one. */
  ripple(x: number, y: number, strength: number): void {
    const { ripples } = this.uniforms;
    this.lastRipple = (this.lastRipple + 1) % MAX_RIPPLES;
    ripples.value[this.lastRipple].set(x, y - this.mesh.position.y, 0, strength);
  }

  draw(barrier: number, dt: number): void {
    this.health += (barrier / BARRIER_MAX - this.health) * Math.min(1, dt * 6);
    this.uniforms.time.value += dt;
    this.uniforms.health.value = this.health;
    for (const ripple of this.uniforms.ripples.value) ripple.z += dt / RIPPLE_S;
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
