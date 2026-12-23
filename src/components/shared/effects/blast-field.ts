import type { Three, ThreeObject } from '../aframe/three.types';
import type { Blast, BlastSpec, Thrown } from './blast.types';
import { FIRE_FRAGMENT, FIRE_VERTEX } from './fire-shader.constants';
import { InstancePool } from './instance-pool';
import { burstDirection, throwPath } from './throw-path';

const MAX_BLASTS = 18;
const FIRE_S = 0.75;
const RING_S = 0.55;
const FLASH_S = 0.14;
const SPARKS = 26;
const CHUNKS = 9;
const PUFFS = 4;
const SPARK_GRAVITY = 2.2;
const CHUNK_GRAVITY = 3.4;

/** Every explosion of a scene in three draw calls: fire, rings and flashes together, sparks, and broken pieces. */
export class BlastField {
  readonly group: ThreeObject;
  private readonly fires: InstancePool;
  private readonly sparks: InstancePool;
  private readonly chunks: InstancePool;
  private readonly ahead: ThreeObject;
  private readonly from: ThreeObject;
  private blasts: Blast[] = [];
  private made = 0;
  private nowS = 0;

  constructor(T: Three) {
    this.ahead = new T.Vector3();
    this.from = new T.Vector3();
    const glow = { transparent: true, blending: T.AdditiveBlending, depthWrite: false };
    this.fires = new InstancePool(
      T,
      new T.PlaneGeometry(1, 1),
      new T.ShaderMaterial({ ...glow, vertexShader: FIRE_VERTEX, fragmentShader: FIRE_FRAGMENT }),
      MAX_BLASTS * (PUFFS + 2)
    );
    this.sparks = new InstancePool(T, new T.BoxGeometry(1, 1, 1), new T.MeshBasicMaterial({ ...glow, toneMapped: false }), MAX_BLASTS * SPARKS);
    this.chunks = new InstancePool(
      T,
      new T.TetrahedronGeometry(1),
      new T.MeshStandardMaterial({ color: '#8a90a8', metalness: 0.8, roughness: 0.4, flatShading: true }),
      MAX_BLASTS * CHUNKS
    );
    this.group = new T.Group();
    this.group.add(this.chunks.mesh, this.sparks.mesh, this.fires.mesh);
  }

  add(spec: BlastSpec): void {
    const seed = ++this.made;
    const { x, y, z, size } = spec;
    const thrown = (count: number, speed: number, lifeS: number, sizeM: number): Thrown[] =>
      Array.from({ length: count }, (_, i) => {
        const [dx, dy, dz] = burstDirection(i, count, seed * 1.7);
        const vary = 0.45 + ((i * 7919 + seed * 31) % 100) / 90;
        const v = speed * vary * Math.sqrt(size);
        return {
          bornS: this.nowS,
          lifeS: lifeS * (0.6 + 0.5 * vary),
          from: [x + dx * size * 0.15, y + dy * size * 0.15, z + dz * size * 0.15],
          speed: [dx * v, dy * v + 0.5, dz * v],
          size: sizeM * vary * Math.sqrt(size),
          spin: 4 + vary * 9,
        };
      });
    this.blasts.push({
      ...spec,
      seed,
      bornS: this.nowS,
      sparksOut: thrown(Math.min(SPARKS, spec.sparks ?? SPARKS), 6.5, 0.7, 0.024),
      chunksOut: thrown(Math.min(CHUNKS, spec.chunks ?? CHUNKS), 3.6, 0.9, 0.05),
    });
    if (this.blasts.length > MAX_BLASTS) this.blasts.shift();
  }

  update(dt: number): void {
    this.nowS += dt;
    const isAlive = ({ bornS, size }: Blast): boolean => this.nowS - bornS < 1.3 + size * 0.1;
    this.blasts = this.blasts.filter(isAlive);
    for (const pool of [this.fires, this.sparks, this.chunks]) pool.begin();
    for (const blast of this.blasts) {
      this.drawFire(blast, this.nowS - blast.bornS);
      this.drawSparks(blast);
      this.drawChunks(blast);
    }
    for (const pool of [this.fires, this.sparks, this.chunks]) pool.end();
  }

  clear(): void {
    this.blasts = [];
  }

  dispose(): void {
    for (const pool of [this.fires, this.sparks, this.chunks]) pool.dispose();
  }

  private drawFire({ x, y, z, size, color, seed }: Blast, ageS: number): void {
    const square = (dx: number, dy: number, dz: number, side: number, look: readonly number[]): void => {
      this.fires.next.position.set(x + dx, y + dy, z + dz);
      this.fires.next.rotation.set(0, 0, 0);
      this.fires.next.scale.setScalar(side);
      this.fires.push(color, 1, look);
    };
    if (ageS < FLASH_S) square(0, 0, 0.02, size * 2.4, [ageS / FLASH_S, seed, 2, seed]);
    if (ageS < RING_S) {
      const t = ageS / RING_S;
      square(0, 0, 0, size * (0.5 + 3 * (1 - (1 - t) ** 3)), [t, seed, 1, 0]);
    }
    for (let i = 0; i < PUFFS; i++) {
      const t = ageS / (FIRE_S * (0.75 + i * 0.12)) - i * 0.05;
      if (t < 0 || t > 1) continue;
      const [dx, dy, dz] = burstDirection(i, PUFFS, seed);
      const out = size * (0.12 + 0.34 * Math.sqrt(t));
      square(dx * out, dy * out + t * 0.15, dz * out, size * (0.7 + 0.75 * Math.sqrt(t)), [t, seed + i * 0.37, 0, seed + i + t]);
    }
  }

  private drawSparks({ sparksOut, color }: Blast): void {
    sparksOut.forEach((spark, i) => {
      const ageS = this.nowS - spark.bornS;
      const t = ageS / spark.lifeS;
      if (t >= 1) return;
      const { next } = this.sparks;
      this.from.set(...throwPath(spark, ageS, SPARK_GRAVITY));
      this.ahead.set(...throwPath(spark, ageS + 0.03, SPARK_GRAVITY));
      const length = Math.max(spark.size, this.from.distanceTo(this.ahead)) * (1.6 - t);
      next.position.copy(this.from);
      next.lookAt(this.ahead);
      next.scale.set(spark.size * (1 - t), spark.size * (1 - t), length);
      this.sparks.push(i % 3 === 0 ? '#fff3d6' : color, 1.6 * (1 - t * t));
    });
  }

  private drawChunks({ chunksOut }: Blast): void {
    for (const chunk of chunksOut) {
      const ageS = this.nowS - chunk.bornS;
      const t = ageS / chunk.lifeS;
      if (t >= 1) continue;
      const { next } = this.chunks;
      next.position.set(...throwPath(chunk, ageS, CHUNK_GRAVITY));
      next.rotation.set(ageS * chunk.spin, ageS * chunk.spin * 0.7, chunk.spin);
      const side = chunk.size * Math.min(1, (1 - t) * 3);
      next.scale.set(side, side * 0.45, side * 1.3);
      this.chunks.push('#ffffff');
    }
  }
}
