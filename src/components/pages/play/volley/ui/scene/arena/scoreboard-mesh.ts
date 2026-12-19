import type { Disposables } from '../../../../../../shared/aframe/disposables';
import type { Three, ThreeObject } from '../../../../../../shared/aframe/three.types';
import { digitSegmentBoxes, scoreDigits, segmentsForDigit } from '../volley-scoreboard';

const WIDTH = 6.4;
const HEIGHT = 2.4;
const CYAN = 0x00f5d4;
const PINK = 0xff2e97;

/** One seven-segment digit: the box of each segment by its name. */
type Digit = Map<string, ThreeObject>;

/** Dark screen with an amber trim on two legs, and two digits per side. */
export class ScoreboardMesh {
  readonly group: ThreeObject;
  private readonly left: { tens: Digit; units: Digit };
  private readonly right: { tens: Digit; units: Digit };

  constructor(
    private readonly three: Three,
    private readonly owned: Disposables
  ) {
    this.group = new three.Group();
    this.addFrame();
    this.addCenterLine();
    this.left = { tens: this.addDigit(-2.1, CYAN), units: this.addDigit(-1.0, CYAN) };
    this.right = { tens: this.addDigit(1.0, PINK), units: this.addDigit(2.1, PINK) };
  }

  show(left: number, right: number): void {
    for (const [side, score] of [[this.left, left], [this.right, right]] as const) {
      const { tens, units } = scoreDigits(score);
      light(side.tens, tens);
      light(side.units, units);
    }
  }

  private addFrame(): void {
    const dark = this.owned.track(new this.three.MeshLambertMaterial({ color: 0x0b0f22 }));
    this.addBox([WIDTH, HEIGHT, 0.25], dark, 0, 0, 0);
    for (const x of [-WIDTH / 2 + 0.6, WIDTH / 2 - 0.6]) this.addBox([0.3, 6, 0.3], dark, x, -HEIGHT / 2 - 3, -0.1);

    const face = new this.three.Mesh(
      this.owned.track(new this.three.PlaneGeometry(WIDTH - 0.2, HEIGHT - 0.2)),
      this.flat(0x020308)
    );
    face.position.z = 0.13;
    this.group.add(face);

    const amber = this.flat(0xffb703);
    for (const y of [HEIGHT / 2, -HEIGHT / 2]) this.addBox([WIDTH + 0.1, 0.06, 0.3], amber, 0, y, 0);
  }

  /** The dashed line of the original screen. */
  private addCenterLine(): void {
    const white = this.flat(0xffffff);
    for (let i = 0; i < 7; i++) this.addBox([0.08, 0.16, 0.06], white, 0, -HEIGHT / 2 + 0.25 + i * 0.32, 0.16);
  }

  private addDigit(x: number, color: number): Digit {
    const material = this.flat(color);
    return new Map(
      digitSegmentBoxes(0.9, 1.6, 0.22).map((b) => [
        b.segment,
        this.addBox([b.width, b.height, 0.08], material, x + b.x, b.y, 0.18),
      ])
    );
  }

  private flat(color: number): ThreeObject {
    return this.owned.track(new this.three.MeshBasicMaterial({ color }));
  }

  private addBox(size: [number, number, number], material: ThreeObject, x: number, y: number, z: number): ThreeObject {
    const box = new this.three.Mesh(this.owned.track(new this.three.BoxGeometry(...size)), material);
    box.position.set(x, y, z);
    this.group.add(box);
    return box;
  }
}

function light(digit: Digit, value: number | null): void {
  const lit: readonly string[] = value === null ? [] : segmentsForDigit(value);
  for (const [segment, box] of digit) box.visible = lit.includes(segment);
}
