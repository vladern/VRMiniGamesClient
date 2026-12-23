import type { Three, ThreeObject } from '../aframe/three.types';
import { EQUALIZER_FRAGMENT, EQUALIZER_VERTEX } from './equalizer-shader.constants';

/** A wall of LED bars standing on the floor, with its reflection below. */
export class Equalizer {
  readonly mesh: ThreeObject;
  private readonly uniforms: Record<string, { value: number }>;

  constructor(T: Three, width: number, height: number, bars: number, seed: number) {
    this.uniforms = { time: { value: 0 }, beat: { value: 0 }, bars: { value: bars }, seed: { value: seed } };
    this.mesh = new T.Mesh(
      new T.PlaneGeometry(width, height * 2),
      new T.ShaderMaterial({
        vertexShader: EQUALIZER_VERTEX,
        fragmentShader: EQUALIZER_FRAGMENT,
        uniforms: this.uniforms,
        transparent: true,
        blending: T.AdditiveBlending,
        depthWrite: false,
      })
    );
    // Before the half transparent floor, that goes over the reflection.
    this.mesh.renderOrder = -1;
  }

  /** `beat` goes from 1, on the beat, to 0. */
  update(timeS: number, beat: number): void {
    this.uniforms['time'].value = timeS;
    this.uniforms['beat'].value = beat;
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
