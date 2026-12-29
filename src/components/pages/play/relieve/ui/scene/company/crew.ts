import type { Texture } from 'three';
import type { Neighbour, Pose, Presence } from '../../../domain/company/company.types';
import { SNACK_FRAGMENT, SNACK_VERTEX } from '../snacks/snack-shader';
import { THREE } from '../three';
import { Avatar } from './avatar';

/** Names are read when looking at somebody, and otherwise leave the film alone. Cosines of the angle. */
const NAMED = { from: 0.88, whole: 0.95 };
/** The mirror has a light of its own: during the film there is hardly any. */
const MIRROR_LIGHT = 4;

/** Everybody else in the cinema, and the viewer in a mirror. */
export class Crew {
  readonly group = new THREE.Group();
  private readonly uniforms;
  private readonly material;
  private readonly mirrorMaterial;
  private readonly avatars = new Map<number, Avatar>();
  private mirror: Avatar | null = null;
  private fade = 1;
  private readonly gaze = new THREE.Vector3();
  private readonly turn = new THREE.Quaternion();
  private readonly way = new THREE.Vector3();

  constructor(screenLight: Texture) {
    this.uniforms = { screenLight: { value: screenLight }, lamps: { value: 1 }, fade: { value: 1 }, glow: { value: 0 } };
    const look = { glslVersion: THREE.GLSL3, vertexShader: SNACK_VERTEX, fragmentShader: SNACK_FRAGMENT, side: THREE.DoubleSide };
    this.material = new THREE.RawShaderMaterial({ ...look, uniforms: this.uniforms });
    this.mirrorMaterial = new THREE.RawShaderMaterial({ ...look, uniforms: { ...this.uniforms, glow: { value: MIRROR_LIGHT } } });
  }

  setLight(lamps: number, fade: number): void {
    this.uniforms.lamps.value = lamps;
    this.uniforms.fade.value = fade;
    this.fade = fade;
  }

  show(others: ReadonlyMap<number, Neighbour>, viewer: Pose, seconds: number): void {
    for (const [id, avatar] of this.avatars) if (!others.has(id)) this.remove(avatar);
    this.gaze.set(0, 0, -1).applyQuaternion(this.turn.set(...viewer.turn));
    for (const [id, { name, here, loudness }] of others) {
      let avatar = this.avatars.get(id);
      if (!avatar) {
        avatar = new Avatar(id, this.material);
        this.avatars.set(id, avatar);
        this.group.add(avatar.group);
      }
      const at = here.head?.at ?? avatar.group.children[0].position;
      const near = this.way.set(at.x - viewer.at.x, at.y - viewer.at.y, at.z - viewer.at.z).normalize().dot(this.gaze);
      const opacity = Math.min(1, Math.max(0, (near - NAMED.from) / (NAMED.whole - NAMED.from))) * this.fade;
      avatar.show(here, { text: name, opacity }, loudness, seconds);
    }
  }

  /** How the viewer looks to the others, at `head`, or null to put the mirror away. */
  reflect(me: Presence, id: number, head: Pose | null, seconds: number): void {
    if (this.mirror && (!head || this.mirror.id !== id)) {
      this.group.remove(this.mirror.group);
      this.mirror.dispose();
      this.mirror = null;
    }
    if (!head) return;
    if (!this.mirror) {
      this.mirror = new Avatar(id, this.mirrorMaterial);
      // Only the head: the body would be on top of the panel.
      this.mirror.group.children[1].visible = false;
      this.group.add(this.mirror.group);
    }
    this.mirror.show({ ...me, head, hands: [null, null] }, { text: '', opacity: 0 }, 0, seconds);
  }

  dispose(): void {
    for (const avatar of this.avatars.values()) avatar.dispose();
    this.mirror?.dispose();
    this.material.dispose();
    this.mirrorMaterial.dispose();
  }

  private remove(avatar: Avatar): void {
    this.avatars.delete(avatar.id);
    this.group.remove(avatar.group);
    avatar.dispose();
  }
}
