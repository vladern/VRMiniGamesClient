import type { Texture } from 'three';
import type { Neighbour, Pose, Presence } from '../../../domain/company/company.types';
import { personFor } from '../../../domain/company/people';
import { THREE } from '../three';
import { Avatar } from './avatar';
import { mirrorAt } from './mirror-at';
import { OwnBody } from './own-body';
import { PersonHands } from './person-hands';
import { PersonModels } from './person-models';
import { PersonPaint } from './person-paint';

/** Names are read when looking at somebody, and otherwise leave the film alone. Cosines of the angle. */
const NAMED = { from: 0.88, whole: 0.95 };
/** The mirror has a light of its own: during the film there is hardly any. With the lamps on it needs less. */
const MIRROR_LIGHT = { film: 4, lamps: 1 };
/** And the hands and body of the viewer, a little, to find the popcorn. */
const OWN_LIGHT = 1;

/** Everybody else in the cinema, the hands and body of the viewer, and the viewer in a mirror. */
export class Crew {
  readonly group = new THREE.Group();
  private readonly uniforms;
  private readonly models = new PersonModels();
  private readonly mirrorLight = { value: MIRROR_LIGHT.lamps };
  private readonly paint: PersonPaint;
  private readonly mirrorPaint: PersonPaint;
  private readonly ownPaint: PersonPaint;
  private readonly avatars = new Map<number, Avatar>();
  /** Everything in it is the other way round. */
  private readonly glass = new THREE.Group();
  private mirror: Avatar | null = null;
  private hands: PersonHands | null = null;
  private body: OwnBody | null = null;
  private fade = 1;
  private readonly gaze = new THREE.Vector3();
  private readonly turn = new THREE.Quaternion();
  private readonly way = new THREE.Vector3();

  constructor(screenLight: Texture) {
    this.glass.matrixAutoUpdate = false;
    this.group.add(this.glass);
    this.uniforms = { screenLight: { value: screenLight }, lamps: { value: 1 }, fade: { value: 1 }, glow: { value: 0 } };
    this.paint = new PersonPaint(this.uniforms);
    this.mirrorPaint = new PersonPaint({ ...this.uniforms, glow: this.mirrorLight });
    this.ownPaint = new PersonPaint({ ...this.uniforms, glow: { value: OWN_LIGHT } });
  }

  setLight(lamps: number, fade: number): void {
    this.uniforms.lamps.value = lamps;
    this.uniforms.fade.value = fade;
    this.fade = fade;
    this.mirrorLight.value = MIRROR_LIGHT.film + (MIRROR_LIGHT.lamps - MIRROR_LIGHT.film) * Math.min(1, lamps);
  }

  show(others: ReadonlyMap<number, Neighbour>, viewer: Pose, seconds: number): void {
    for (const [id, avatar] of this.avatars) if (!others.has(id)) this.remove(avatar);
    this.gaze.set(0, 0, -1).applyQuaternion(this.turn.set(...viewer.turn));
    for (const [id, { name, here, loudness }] of others) {
      const person = personFor(here.person, id);
      let avatar = this.avatars.get(id);
      if (avatar && avatar.person !== person) {
        this.remove(avatar);
        avatar = undefined;
      }
      if (!avatar) {
        avatar = new Avatar(id, person, this.paint, this.models);
        this.avatars.set(id, avatar);
        this.group.add(avatar.group);
      }
      const at = here.head?.at ?? avatar.group.children[0].position;
      const near = this.way.set(at.x - viewer.at.x, at.y - viewer.at.y, at.z - viewer.at.z).normalize().dot(this.gaze);
      const opacity = Math.min(1, Math.max(0, (near - NAMED.from) / (NAMED.whole - NAMED.from))) * this.fade;
      avatar.show(here, { text: name, opacity }, loudness, seconds);
    }
  }

  /** The body of the viewer, and their hands where they are wanted. */
  reach(me: Presence, id: number, poses: Presence['hands'], seconds: number): void {
    const person = personFor(me.person, id);
    if (this.hands?.person !== person) {
      if (this.hands) this.group.remove(this.hands.group);
      this.hands?.dispose();
      this.hands = new PersonHands(person, this.ownPaint, this.models);
      this.group.add(this.hands.group);
    }
    this.hands.show(poses, me.grips, seconds, true);
    if (this.body?.person !== person) {
      if (this.body) this.group.remove(this.body.group);
      this.body?.dispose();
      this.body = new OwnBody(person, this.ownPaint, this.models);
      this.group.add(this.body.group);
    }
    this.body.show(me, seconds);
  }

  /** How the viewer looks to the others, moving as they do. */
  reflect(me: Presence, id: number, isWanted: boolean, loudness: number, seconds: number): void {
    const person = personFor(me.person, id);
    if (this.mirror && (!isWanted || this.mirror.person !== person)) {
      this.glass.remove(this.mirror.group);
      this.mirror.dispose();
      this.mirror = null;
    }
    if (!isWanted) return;
    if (!this.mirror) {
      this.mirror = new Avatar(id, person, this.mirrorPaint, this.models);
      this.glass.add(this.mirror.group);
    }
    this.glass.matrix.copy(mirrorAt(me.seat));
    this.glass.matrixWorldNeedsUpdate = true;
    this.mirror.show(me, { text: '', opacity: 0 }, loudness, seconds);
  }

  dispose(): void {
    for (const avatar of this.avatars.values()) avatar.dispose();
    this.mirror?.dispose();
    this.hands?.dispose();
    this.body?.dispose();
    for (const paint of [this.paint, this.mirrorPaint, this.ownPaint]) paint.dispose();
    this.models.dispose();
  }

  private remove(avatar: Avatar): void {
    this.avatars.delete(avatar.id);
    this.group.remove(avatar.group);
    avatar.dispose();
  }
}
