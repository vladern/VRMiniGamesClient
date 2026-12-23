import type { Three, ThreeObject } from '../../../../../../shared/aframe/three.types';
import { prefersReducedMotion } from '../../../../../../../shared/utils/prefers-reduced-motion';
import { ARENA_CENTER, ARENA_R } from '../../../domain/pocket-ace.constants';
import type { PocketAceEvent, PocketAceState } from '../../../domain/pocket-ace.types';
import { follow } from '../easing';
import { PALETTE } from '../pocket-ace-palette.constants';
import { domeTint } from './dome-colors';
import { DomeHall } from './dome-hall';
import { BAR_COUNT, DOME_FRAGMENT, DOME_VERTEX, FLOOR_FRAGMENT, FLOOR_VERTEX } from './dome-shader.constants';
import { idleLevels } from './idle-levels';
import { LED_COLUMNS, LED_ROWS, paintLeds } from './led-text';

const WAVE_S = 1.6;
/** The glass is just behind the line where bullets vanish. */
const WALL_R = ARENA_R + 0.04;
/** Bars of someone who asked for less motion stay at this height. */
const STILL_LEVEL = 0.3;

/** The room: a glass dome with an LED wall, the polished floor, and the hall outside. */
export class DomeStage {
  readonly group: ThreeObject;
  private readonly leds = new Uint8Array(LED_COLUMNS * LED_ROWS);
  private readonly texture: ThreeObject;
  private readonly dome: ThreeObject;
  private readonly floor: ThreeObject;
  private readonly tint: ThreeObject;
  private readonly wanted: ThreeObject;
  private readonly hall: DomeHall;
  private readonly isStill = prefersReducedMotion();
  private written = '';
  private waveS = 0;

  constructor(T: Three, webgl: ThreeObject) {
    this.texture = new T.DataTexture(this.leds, LED_COLUMNS, LED_ROWS, T.RedFormat);
    this.tint = new T.Color('#3a5bff');
    this.wanted = new T.Color();
    const shared = {
      tint: { value: this.tint },
      timeS: { value: 0 },
      leds: { value: this.texture },
      ledCount: { value: new T.Vector2(LED_COLUMNS, LED_ROWS) },
      hudInk: { value: new T.Color(PALETTE.shield) },
      titleInk: { value: new T.Color('#ff5cc8') },
      bars: { value: new Array(BAR_COUNT).fill(0) },
    };
    this.dome = new T.ShaderMaterial({
      vertexShader: DOME_VERTEX,
      fragmentShader: DOME_FRAGMENT,
      side: T.BackSide,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      uniforms: {
        ...shared,
        wave: { value: 0 },
      },
    });
    this.floor = new T.ShaderMaterial({
      vertexShader: FLOOR_VERTEX,
      fragmentShader: FLOOR_FRAGMENT,
      uniforms: { ...shared, bass: { value: 0 }, middle: { value: new T.Vector3(ARENA_CENTER.x, ARENA_CENTER.y, ARENA_CENTER.z) }, wallR: { value: WALL_R } },
    });
    const shell = new T.Mesh(new T.SphereGeometry(WALL_R, 40, 28), this.dome);
    const ground = new T.Mesh(new T.CircleGeometry(Math.sqrt(WALL_R ** 2 - ARENA_CENTER.y ** 2), 40), this.floor);
    shell.position.set(ARENA_CENTER.x, ARENA_CENTER.y, ARENA_CENTER.z);
    ground.rotation.x = -Math.PI / 2;
    this.group = new T.Group();
    this.hall = new DomeHall(T, webgl);
    this.group.add(this.hall.group, ground, shell);
    shell.renderOrder = -1;
  }

  /** Texts of the LED wall. */
  write(hud: string, title: string): void {
    const key = `${hud}|${title}`;
    if (key === this.written) return;
    this.written = key;
    paintLeds(this.leds, hud, title);
    this.texture.needsUpdate = true;
  }

  react(events: readonly PocketAceEvent[]): void {
    if (events.some(({ type }) => type === 'boss-down' || type === 'victory' || type === 'bomb')) this.waveS = WAVE_S;
  }

  /** `levels` are the volumes of the music, low notes first, from 0 to 1; null without music. */
  draw(state: PocketAceState, levels: readonly number[] | null, nowS: number, dt: number): void {
    this.waveS = Math.max(0, this.waveS - dt);
    this.tint.lerp(this.wanted.set(domeTint(state)), follow(2.5, dt));
    const { bars, wave, timeS } = this.dome.uniforms;
    const heard = levels ?? idleLevels(nowS);
    for (let i = 0; i < BAR_COUNT; i++) {
      const level = this.isStill ? STILL_LEVEL : (heard[i] ?? 0);
      bars.value[i] += (level - bars.value[i]) * follow(level > bars.value[i] ? 30 : 8, dt);
    }
    wave.value = this.isStill ? 0 : this.waveS / WAVE_S;
    timeS.value = this.isStill ? 0 : nowS;
    const bass = (bars.value[0] + bars.value[1]) / 2;
    this.floor.uniforms['bass'].value = bass;
    this.hall.draw(this.isStill ? 0 : bass, dt);
  }

  dispose(): void {
    this.texture.dispose();
    this.hall.dispose();
  }
}
