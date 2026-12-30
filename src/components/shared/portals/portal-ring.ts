import { TextPlate } from '../aframe/text-plate';
import type { Three, ThreeObject } from '../aframe/three.types';
import { PORTAL_FRAGMENT, PORTAL_VERTEX } from './portal-shader.constants';
import type { PortalSpot, Ray } from './portals.types';

const RADIUS_M = 2;
const SIZE_M = 1.1;
/** Under the eyes, so the neck rests. */
const DROP_M = 0.05;
const NAME_DROP_M = 0.66;
const VEIL_DARK = 0.62;
const OPENING_S = 0.35;
/** The chosen portal comes to the player and wraps them: the player never moves. */
const TRIP_S = 0.8;
/** Over everything the games draw. */
const ORDER = 900;
const KEEP_COLOR = '#ffe14d';
const KEEP_DROP_M = 0.98;

/** The portals around the player, over the game that stands still. */
export class PortalRing {
  readonly group: ThreeObject;
  private readonly veil: ThreeObject;
  private readonly portals: ThreeObject[] = [];
  private readonly plates: TextPlate[] = [];
  private readonly beams: ThreeObject[] = [];
  /** Goes back to the game. It stands after the portals in the numbers of `target`. */
  private readonly keep: TextPlate;
  private readonly caster: ThreeObject;
  private readonly up: ThreeObject;
  private age = 0;
  private trip = 0;
  private chosen = -1;
  /** Portal under the beam of each hand, or -1. */
  private pointed: number[] = [];

  constructor(
    private readonly T: Three,
    private readonly spots: readonly PortalSpot[],
    note: string
  ) {
    this.group = new T.Group();
    this.caster = new T.Raycaster();
    this.up = new T.Vector3(0, 1, 0);
    this.veil = new T.Mesh(
      new T.SphereGeometry(1, 16, 12),
      new T.MeshBasicMaterial({ color: '#05071a', transparent: true, opacity: 0, side: T.BackSide, depthTest: false, depthWrite: false, fog: false })
    );
    this.veil.renderOrder = ORDER;
    // Beyond the portals: they are drawn after it anyway.
    this.veil.scale.setScalar(RADIUS_M * 2);
    this.group.add(this.veil);
    const plane = new T.PlaneGeometry(SIZE_M, SIZE_M);
    const loader = new T.TextureLoader();
    for (const spot of spots) this.group.add(...this.portal(spot, plane, loader));
    const { mesh: line } = this.plate(note, '#ffffff', 1.3, 0.07, 1300, 70);
    line.position.set(0, -NAME_DROP_M - 0.14, -RADIUS_M * 0.97);
    this.keep = this.plate('[ KEEP PLAYING ]', KEEP_COLOR, 1, 0.16, 640, 102);
    this.keep.mesh.name = 'portal-keep';
    this.keep.mesh.position.set(0, -KEEP_DROP_M, -RADIUS_M * 0.95);
    this.group.add(line, this.keep.mesh);
    for (let i = 0; i < 2; i++) this.beams.push(this.beam());
    this.group.add(...this.beams);
  }

  /** `heading`: where the player looks, in radians around the vertical. */
  place(head: ThreeObject, heading: number): void {
    this.group.position.copy(head);
    this.group.position.y -= DROP_M;
    this.group.rotation.set(0, heading, 0);
    this.group.updateMatrixWorld(true);
  }

  /** Portal that the hand points at, the number after the last one for the way back to the game, or -1. */
  target(hand: number): number {
    return this.pointed[hand] ?? -1;
  }

  choose(index: number): void {
    this.chosen = index;
  }

  /** `load`: how much of the next game is here, 0 to 1. True once the portal has wrapped the player. */
  update(dt: number, timeS: number, rays: readonly Ray[], load: number): boolean {
    this.age += dt;
    const open = Math.min(1, this.age / OPENING_S);
    if (this.chosen >= 0 && load >= 1) this.trip = Math.min(1, this.trip + dt / TRIP_S);
    const near = this.trip * this.trip * (3 - 2 * this.trip);
    this.point(this.chosen < 0 ? rays : []);
    this.veil.material.opacity = VEIL_DARK * open + (1 - VEIL_DARK) * near;
    this.portals.forEach((portal, i) => {
      const { uniforms } = portal.material;
      const isChosen = i === this.chosen;
      const isLit = isChosen || this.pointed.includes(i);
      uniforms.time.value = timeS + i * 3;
      uniforms.lit.value += (Number(isLit) - uniforms.lit.value) * Math.min(1, dt * 12);
      uniforms.load.value = isChosen ? Math.max(0.02, load) : 0;
      uniforms.fade.value = isChosen ? open : open * (1 - near);
      const reach = isChosen ? 1 - near * 0.8 : 1;
      this.stand(portal, this.spots[i].angle, RADIUS_M * reach, near * DROP_M);
      portal.scale.setScalar(open * (1 + uniforms.lit.value * 0.06) * (isChosen ? 1 + near * 2.5 : 1));
    });
    const words = open * (1 - near);
    this.keep.mesh.scale.setScalar(this.pointed.includes(this.portals.length) ? 1.12 : 1);
    for (const { mesh } of this.plates) mesh.material.opacity = words;
    // The last thing the headset keeps on screen until the next game draws: the night, not a frozen picture.
    if (this.chosen >= 0) this.portals[this.chosen].material.uniforms.fade.value *= 1 - Math.max(0, near - 0.85) / 0.15;
    return this.trip >= 1;
  }

  dispose(): void {
    this.group.removeFromParent();
    for (const portal of this.portals) {
      portal.material.uniforms.cover.value?.dispose();
      portal.material.dispose();
      portal.geometry.dispose();
    }
    for (const plate of this.plates) {
      plate.mesh.geometry.dispose();
      plate.mesh.material.dispose();
      plate.dispose();
    }
    for (const mesh of [this.veil, ...this.beams]) {
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
  }

  private portal(spot: PortalSpot, plane: ThreeObject, loader: ThreeObject): ThreeObject[] {
    const { T } = this;
    const color = new T.Color(spot.color);
    const uniforms = {
      cover: { value: null as ThreeObject },
      color: { value: color },
      time: { value: 0 },
      lit: { value: 0 },
      load: { value: 0 },
      isReady: { value: 0 },
      fade: { value: 0 },
    };
    const mesh = new T.Mesh(
      plane,
      new T.ShaderMaterial({ uniforms, vertexShader: PORTAL_VERTEX, fragmentShader: PORTAL_FRAGMENT, transparent: true, depthTest: false, depthWrite: false })
    );
    loader.load(spot.cover, (cover: ThreeObject) => {
      cover.colorSpace = T.SRGBColorSpace;
      uniforms.cover.value = cover;
      uniforms.isReady.value = 1;
    });
    mesh.renderOrder = ORDER + 1;
    mesh.name = `portal-${spot.gameId}`;
    this.stand(mesh, spot.angle, RADIUS_M, 0);
    this.portals.push(mesh);
    const name = this.plate(spot.title.toUpperCase(), spot.color, 1, 0.13, 640, 84);
    this.stand(name.mesh, spot.angle, RADIUS_M * 0.97, -NAME_DROP_M);
    return [mesh, name.mesh];
  }

  private plate(text: string, color: string, widthM: number, heightM: number, width: number, height: number): TextPlate {
    const plate = new TextPlate(this.T, widthM, heightM, width, height);
    plate.write([text], color);
    plate.mesh.renderOrder = ORDER + 2;
    plate.mesh.material.depthTest = false;
    plate.mesh.material.fog = false;
    this.plates.push(plate);
    return plate;
  }

  private beam(): ThreeObject {
    const { T } = this;
    const shape = new T.CylinderGeometry(0.002, 0.002, 1, 6);
    shape.translate(0, 0.5, 0);
    const light = new T.MeshBasicMaterial({ color: '#d8f6ff', transparent: true, opacity: 0.7, depthTest: false, depthWrite: false, fog: false });
    const beam = new T.Mesh(shape, light);
    beam.renderOrder = ORDER + 3;
    beam.visible = false;
    return beam;
  }

  private stand(mesh: ThreeObject, angle: number, radius: number, height: number): void {
    mesh.position.set(Math.sin(angle) * radius, height, -Math.cos(angle) * radius);
    mesh.rotation.set(0, -angle, 0);
  }

  private point(rays: readonly Ray[]): void {
    const targets = [...this.portals, this.keep.mesh];
    this.pointed = rays.map(({ origin, direction }, hand) => {
      const from = new this.T.Vector3(origin.x, origin.y, origin.z);
      const along = new this.T.Vector3(direction.x, direction.y, direction.z).normalize();
      this.caster.set(from, along);
      const [hit] = this.caster.intersectObjects(targets, false);
      const beam = this.beams[hand];
      if (beam) {
        const inside = this.group.worldToLocal(from.clone());
        const way = along.clone().transformDirection(this.group.matrixWorld.clone().invert());
        beam.position.copy(inside);
        beam.quaternion.setFromUnitVectors(this.up, way);
        beam.scale.set(1, hit?.distance ?? 1.2, 1);
      }
      return hit ? targets.indexOf(hit.object) : -1;
    });
    this.beams.forEach((beam, hand) => (beam.visible = hand < rays.length));
  }
}
