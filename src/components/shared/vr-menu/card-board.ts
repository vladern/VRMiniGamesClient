import type { Three, ThreeObject } from '../aframe/three.types';
import type { Ray } from '../portals/portals.types';
import { CardFollow } from './card-follow';
import { CARD_MAX_H, CARD_W, buttonAt, cardLayout } from './card-layout';
import { paintCard } from './paint-card';
import type { Card, CardLayout, PlacedButton } from './vr-menu.types';

const SHARPNESS = 1.5;
const WIDTH_M = 0.9;
const METRES = WIDTH_M / CARD_W;
const AWAY_M = 1.25;
/** Under the eyes, so the neck rests. */
const DROP_M = 0.12;
const VEIL_DARK = 0.6;
const VEIL_M = 6;
const BEAM_M = 1.5;
/** Over what the games draw, helmet included, and under nothing: the portals never share the screen with it. */
const ORDER = 950;

/** The card in the world, in front of where the player looked when it opened, with the beams that point at it. */
export class CardBoard {
  readonly group: ThreeObject;
  private readonly canvas = document.createElement('canvas');
  private readonly texture: ThreeObject;
  private readonly plate: ThreeObject;
  private readonly veil: ThreeObject;
  private readonly beams: ThreeObject[] = [];
  private readonly caster: ThreeObject;
  private readonly up: ThreeObject;
  private layout: CardLayout | null = null;
  private painted = '';
  private pointed: number[] = [];
  private readonly turning = new CardFollow();

  constructor(private readonly T: Three, private readonly accent: string) {
    this.canvas.width = CARD_W * SHARPNESS;
    this.canvas.height = CARD_MAX_H * SHARPNESS;
    this.texture = new T.CanvasTexture(this.canvas);
    this.texture.colorSpace = T.SRGBColorSpace;
    this.texture.anisotropy = 4;
    const flat = { transparent: true, depthTest: false, depthWrite: false, toneMapped: false, fog: false };
    this.veil = new T.Mesh(new T.SphereGeometry(VEIL_M, 16, 12), new T.MeshBasicMaterial({ ...flat, color: '#05071a', opacity: VEIL_DARK, side: T.BackSide }));
    this.veil.renderOrder = ORDER;
    this.plate = new T.Mesh(new T.PlaneGeometry(WIDTH_M, CARD_MAX_H * METRES), new T.MeshBasicMaterial({ ...flat, map: this.texture }));
    this.plate.name = 'vr-card';
    this.plate.renderOrder = ORDER + 1;
    this.group = new T.Group();
    this.group.add(this.veil, this.plate);
    const shape = new T.CylinderGeometry(0.002, 0.002, 1, 6);
    shape.translate(0, 0.5, 0);
    for (let i = 0; i < 2; i++) {
      const beam = new T.Mesh(shape, new T.MeshBasicMaterial({ ...flat, color: '#d8f6ff', opacity: 0.8 }));
      beam.renderOrder = ORDER + 2;
      beam.visible = false;
      this.beams.push(beam);
    }
    this.group.add(...this.beams);
    this.caster = new T.Raycaster();
    this.up = new T.Vector3(0, 1, 0);
    // The canvas doesn't wait for the fonts of the page.
    void Promise.all(['400 40px "Lilita One"', '600 30px Inter'].map((font) => document.fonts?.load(font))).then(() => (this.painted = ''), () => undefined);
  }

  /** Puts it in front of the player. `look` is where the head points. */
  place(head: ThreeObject, look: ThreeObject): void {
    this.turning.reset();
    const flat = Math.hypot(look.x, look.z) || 1;
    this.veil.position.copy(head);
    this.plate.position.set(head.x + (look.x / flat) * AWAY_M, head.y - DROP_M, head.z + (look.z / flat) * AWAY_M);
    this.plate.lookAt(head.x, head.y - DROP_M, head.z);
    this.group.updateMatrixWorld(true);
  }

  /** Brings it back in front of a player who turned away. Between turns it stays still. */
  follow(time: number, head: ThreeObject, look: ThreeObject): void {
    if (this.turning.step(time, head, look, this.plate.position)) this.place(head, look);
  }

  /** Paints the card if something changed, and follows the hands. */
  show(card: Card, rays: readonly Ray[]): void {
    this.group.visible = true;
    this.layout = cardLayout(card);
    this.pointed = rays.map((ray, hand) => this.point(ray, hand));
    this.beams.forEach((beam, hand) => (beam.visible = hand < rays.length));
    const key = JSON.stringify([card, this.pointed]);
    if (key === this.painted) return;
    this.painted = key;
    const ink = this.canvas.getContext('2d');
    if (!ink) return;
    ink.setTransform(SHARPNESS, 0, 0, SHARPNESS, 0, 0);
    ink.clearRect(0, 0, CARD_W, CARD_MAX_H);
    ink.translate(0, this.topOf(this.layout));
    paintCard(ink, card, this.layout, this.pointed, this.accent);
    this.texture.needsUpdate = true;
  }

  hide(): void {
    this.group.visible = false;
  }

  /** The button that the hand points at. */
  target(hand: number): PlacedButton | null {
    return this.layout?.buttons[this.pointed[hand] ?? -1] ?? null;
  }

  dispose(): void {
    this.group.removeFromParent();
    for (const mesh of [this.veil, this.plate, ...this.beams]) {
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
    this.texture.dispose();
  }

  /** The card is in the middle of the plate, whatever its height. */
  private topOf({ height }: CardLayout): number {
    return (CARD_MAX_H - height) / 2;
  }

  private point({ origin, direction }: Ray, hand: number): number {
    const from = new this.T.Vector3(origin.x, origin.y, origin.z);
    const along = new this.T.Vector3(direction.x, direction.y, direction.z).normalize();
    this.caster.set(from, along);
    const [hit] = this.caster.intersectObject(this.plate, false);
    const beam = this.beams[hand];
    if (beam) {
      beam.position.copy(from);
      beam.quaternion.setFromUnitVectors(this.up, along);
      beam.scale.set(1, hit?.distance ?? BEAM_M, 1);
    }
    if (!hit?.uv || !this.layout) return -1;
    return buttonAt(this.layout, hit.uv.x * CARD_W, (1 - hit.uv.y) * CARD_MAX_H - this.topOf(this.layout));
  }
}
