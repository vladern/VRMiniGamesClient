import type { ModelLibrary } from '../../../../../../shared/aframe/model-library';
import type { Three, ThreeObject } from '../../../../../../shared/aframe/three.types';
import { GONG } from '../../../domain/volt-bow.constants';
import type { VoltBowState } from '../../../domain/volt-bow.types';
import { MODELS } from '../models.constants';

/** The gong hangs from its upper edge. */
const GONG_HANGS_M = 0.62;
const SWING = 0.5;
/** While it can be shot, the gong shines on and off. */
const CALL_POWER = 0.9;

/** What the arrows can hit besides the robots: the gong, the batteries and the lanterns. */
export class StreetProps {
  readonly group: ThreeObject;
  private gong: ThreeObject = null;
  private gongLook: ThreeObject = null;
  private readonly copies = new Map<string, ThreeObject>();
  private rungS = 99;

  constructor(
    T: Three,
    private readonly library: ModelLibrary
  ) {
    this.group = new T.Group();
  }

  ring(): void {
    this.rungS = 0;
  }

  draw({ batteries, lanterns, status }: VoltBowState, dt: number, nowS: number): void {
    this.swingGong(status !== 'wave' && status !== 'break', dt, nowS);
    for (const copy of this.copies.values()) copy.visible = false;
    for (const { id, pos, isWhole } of batteries) {
      const battery = this.copy(`battery ${id}`, MODELS.battery);
      if (!battery) continue;
      battery.visible = isWhole;
      battery.position.set(pos.x, pos.y, pos.z);
      battery.userData['materials'][0].emissiveIntensity = 0.85 + 0.35 * Math.sin(nowS * 3 + id * 2);
    }
    lanterns.forEach(({ pos, ageS, heading }, i) => {
      const lantern = this.copy(`lantern ${i}`, MODELS.lantern);
      if (!lantern) return;
      lantern.visible = true;
      lantern.position.set(pos.x, pos.y, pos.z);
      lantern.rotation.set(0, Math.sin(ageS * 0.8) * 0.4, -heading * 0.1 + Math.sin(ageS * 2.1) * 0.05);
      lantern.scale.setScalar(1.25);
    });
  }

  private swingGong(isCalling: boolean, dt: number, nowS: number): void {
    this.gong ??= this.hang();
    if (!this.gong) return;
    this.rungS += dt;
    this.gong.rotation.x = SWING * Math.exp(-this.rungS * 0.9) * Math.sin(this.rungS * 5.5);
    this.gongLook.emissiveIntensity = isCalling ? 1 + CALL_POWER * (0.5 + 0.5 * Math.sin(nowS * 4)) : 0.5;
  }

  private hang(): ThreeObject {
    const gong = this.library.copy(MODELS.gong);
    if (!gong) return null;
    gong.position.set(GONG.x, GONG.y + GONG_HANGS_M, GONG.z);
    this.gongLook = gong.userData['materials'][0];
    this.group.add(gong);
    return gong;
  }

  private copy(key: string, url: string): ThreeObject {
    const known = this.copies.get(key);
    if (known) return known;
    const made = this.library.copy(url);
    if (!made) return null;
    this.copies.set(key, made);
    this.group.add(made);
    return made;
  }
}
