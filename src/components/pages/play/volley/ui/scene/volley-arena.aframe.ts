import { buildArenaLayout } from './volley-arena-layout';
import { digitSegmentBoxes, scoreDigits, segmentsForDigit } from './volley-scoreboard';
import type { ArenaLayout } from './volley-arena-layout.types';
import { ARENA_BODY_COLORS, ARENA_STICK_COLORS } from './volley-arena-layout.constants';

/* A-Frame and Three.js are loaded globally (see index.html), as in the other games. */
 
type Any = any;

const g = (): { AFRAME?: Any; THREE?: Any } =>
  typeof window === 'undefined' ? {} : (window as unknown as { AFRAME?: Any; THREE?: Any });

let registered = false;

/**
 * Registers `vrmg-volley-arena` (stands, animated crowd with light sticks, city skyline, stars)
 * and `vrmg-volley-scoreboard` (giant blocky seven-segment scoreboard). Safe to call repeatedly.
 */
export function ensureVolleyArenaComponents(): void {
  const { AFRAME, THREE } = g();
  if (registered || !AFRAME || !THREE) return;
  registered = true;

  AFRAME.registerComponent('vrmg-volley-arena', {
    schema: {
      centerX: { type: 'number', default: 0 },
      centerZ: { type: 'number', default: 0 },
      reducedMotion: { type: 'boolean', default: false },
    },

    init(this: Any) {
      const layout: ArenaLayout = buildArenaLayout({ center: { x: this.data.centerX, z: this.data.centerZ } });
      this.layout = layout;
      this.excitement = 0.25;
      this.frame = 0;
      this.disposables = [] as Any[];
      const group = new THREE.Group();
      this.el.setObject3D('arena', group);

      const track = <T>(o: T): T => {
        this.disposables.push(o);
        return o;
      };

      // Stands: a flat tread and a riser per tier, with a neon edge on every step.
      const standMat = track(new THREE.MeshLambertMaterial({ color: 0x10142a }));
      const riserMat = track(new THREE.MeshLambertMaterial({ color: 0x0a0d1c }));
      const thetaStart = Math.PI / 2 + layout.arc / 2; // three.js theta: measured from +x towards -z... adjusted below
      for (let i = 0; i < layout.tiers.length; i++) {
        const tier = layout.tiers[i];
        const tread = new THREE.Mesh(
          track(new THREE.RingGeometry(tier.radius, tier.radius + tier.depth, 64, 1, 0, layout.arc)),
          standMat
        );
        tread.rotation.x = -Math.PI / 2;
        tread.rotation.z = thetaStart - layout.arc;
        tread.position.set(layout.center.x, tier.height, layout.center.z);
        group.add(tread);

        const riserHeight = i === 0 ? tier.height : tier.height - layout.tiers[i - 1].height;
        const riser = new THREE.Mesh(
          track(new THREE.CylinderGeometry(tier.radius, tier.radius, riserHeight, 64, 1, true, 0, layout.arc)),
          riserMat
        );
        riser.material.side = THREE.DoubleSide;
        riser.rotation.y = Math.PI - layout.arc / 2;
        riser.position.set(layout.center.x, tier.height - riserHeight / 2, layout.center.z);
        group.add(riser);

        const edgeMat = track(
          new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0x00f5d4 : 0xff2e97, transparent: true, opacity: 0.85 })
        );
        const edge = new THREE.Mesh(
          track(new THREE.RingGeometry(tier.radius, tier.radius + 0.04, 64, 1, 0, layout.arc)),
          edgeMat
        );
        edge.rotation.copy(tread.rotation);
        edge.position.set(layout.center.x, tier.height + 0.005, layout.center.z);
        group.add(edge);
      }

      // Crowd: instanced bodies, heads and light sticks.
      const n = layout.seats.length;
      const bodyGeo = track(new THREE.CylinderGeometry(0.15, 0.2, 0.62, 7));
      bodyGeo.translate(0, 0.31, 0);
      const headGeo = track(new THREE.SphereGeometry(0.115, 8, 6));
      const stickGeo = track(new THREE.BoxGeometry(0.03, 0.3, 0.03));
      stickGeo.translate(0, 0.15, 0);
      const bodies = new THREE.InstancedMesh(bodyGeo, track(new THREE.MeshLambertMaterial({ color: 0xffffff })), n);
      const heads = new THREE.InstancedMesh(headGeo, track(new THREE.MeshLambertMaterial({ color: 0x1a1a24 })), n);
      const stickSeats = layout.seats.map((s, i) => (s.stick >= 0 ? i : -1)).filter((i) => i >= 0);
      const sticks = new THREE.InstancedMesh(
        stickGeo,
        track(new THREE.MeshBasicMaterial({ color: 0xffffff })),
        Math.max(1, stickSeats.length)
      );
      const color = new THREE.Color();
      layout.seats.forEach((s, i) => {
        bodies.setColorAt(i, color.set(ARENA_BODY_COLORS[s.body]));
      });
      stickSeats.forEach((seatIndex, k) => {
        sticks.setColorAt(k, color.set(ARENA_STICK_COLORS[layout.seats[seatIndex].stick]));
      });
      for (const mesh of [bodies, heads, sticks]) {
        mesh.frustumCulled = false;
        mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        group.add(mesh);
      }
      this.bodies = bodies;
      this.heads = heads;
      this.sticks = sticks;
      this.stickSeats = stickSeats;
      this.tmp = { m: new THREE.Matrix4(), q: new THREE.Quaternion(), e: new THREE.Euler(), p: new THREE.Vector3(), s: new THREE.Vector3() };
      this.updateCrowd(0);

      // Skyline: instanced boxes with a shared lit-windows texture, neon strips on some roofs.
      const windows = track(this.makeWindowTexture());
      const buildingGeo = track(new THREE.BoxGeometry(1, 1, 1));
      buildingGeo.translate(0, 0.5, 0);
      const buildings = new THREE.InstancedMesh(
        buildingGeo,
        track(new THREE.MeshBasicMaterial({ map: windows, color: 0xffffff })),
        layout.buildings.length
      );
      const neonList = layout.buildings.filter((b) => b.neon >= 0);
      const neon = new THREE.InstancedMesh(
        track(new THREE.BoxGeometry(1, 0.25, 1)),
        track(new THREE.MeshBasicMaterial({ color: 0xffffff })),
        Math.max(1, neonList.length)
      );
      const t = this.tmp;
      layout.buildings.forEach((b, i) => {
        t.e.set(0, b.rotY, 0);
        t.q.setFromEuler(t.e);
        t.m.compose(t.p.set(b.x, 0, b.z), t.q, t.s.set(b.width, b.height, b.depth));
        buildings.setMatrixAt(i, t.m);
        buildings.setColorAt(i, color.setHSL(0.65 + (i % 5) * 0.02, 0.35, 0.55 + (i % 3) * 0.12));
      });
      neonList.forEach((b, i) => {
        t.e.set(0, b.rotY, 0);
        t.q.setFromEuler(t.e);
        t.m.compose(t.p.set(b.x, b.height + 0.15, b.z), t.q, t.s.set(b.width * 1.02, 1, b.depth * 1.02));
        neon.setMatrixAt(i, t.m);
        neon.setColorAt(i, color.set(ARENA_STICK_COLORS[b.neon]));
      });
      group.add(buildings);
      if (neonList.length) group.add(neon);

      // Stars on the upper sky.
      const starCount = 420;
      const starPos = new Float32Array(starCount * 3);
      let seed = 3;
      const rnd = (): number => {
        seed = (seed * 16807) % 2147483647;
        return seed / 2147483647;
      };
      for (let i = 0; i < starCount; i++) {
        const theta = rnd() * Math.PI * 2;
        const phi = Math.acos(0.15 + rnd() * 0.85); // above the horizon
        const r = 140;
        starPos[i * 3] = Math.sin(phi) * Math.cos(theta) * r;
        starPos[i * 3 + 1] = Math.cos(phi) * r;
        starPos[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * r;
      }
      const starGeo = track(new THREE.BufferGeometry());
      starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
      group.add(
        new THREE.Points(starGeo, track(new THREE.PointsMaterial({ color: 0xcfe8ff, size: 0.6, sizeAttenuation: true })))
      );
    },

    makeWindowTexture(this: Any): Any {
      const canvas = document.createElement('canvas');
      canvas.width = 64;
      canvas.height = 256;
      const ctx = canvas.getContext('2d') as CanvasRenderingContext2D;
      ctx.fillStyle = '#05070f';
      ctx.fillRect(0, 0, 64, 256);
      let seed = 21;
      const rnd = (): number => {
        seed = (seed * 16807) % 2147483647;
        return seed / 2147483647;
      };
      const palette = ['#ffd27a', '#9bf6ff', '#ff8fc7', '#fff1c1'];
      for (let y = 4; y < 252; y += 8) {
        for (let x = 4; x < 60; x += 7) {
          if (rnd() < 0.42) {
            ctx.fillStyle = palette[Math.floor(rnd() * palette.length)];
            ctx.globalAlpha = 0.45 + rnd() * 0.55;
            ctx.fillRect(x, y, 4, 4);
          }
        }
      }
      ctx.globalAlpha = 1;
      const tex = new THREE.CanvasTexture(canvas);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(2, 3);
      tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    },

    /** Called on points: the crowd jumps and waves harder for a moment. */
    cheer(this: Any, amount = 1) {
      this.excitement = Math.min(1.2, this.excitement + amount);
    },

    updateCrowd(this: Any, time: number) {
      const t = this.tmp;
      const ex = this.data.reducedMotion ? 0 : this.excitement;
      const seats = this.layout.seats;
      const secs = time / 1000;
      for (let i = 0; i < seats.length; i++) {
        const s = seats[i];
        const hop = Math.max(0, Math.sin(secs * (3 + ex * 4) + s.phase)) * 0.12 * ex;
        t.e.set(0, s.rotY, 0);
        t.q.setFromEuler(t.e);
        t.m.compose(t.p.set(s.x, s.y + hop, s.z), t.q, t.s.set(1, s.scale, 1));
        this.bodies.setMatrixAt(i, t.m);
        t.m.compose(t.p.set(s.x, s.y + hop + 0.62 * s.scale + 0.1, s.z), t.q, t.s.set(1, 1, 1));
        this.heads.setMatrixAt(i, t.m);
      }
      for (let k = 0; k < this.stickSeats.length; k++) {
        const s = seats[this.stickSeats[k]];
        const hop = Math.max(0, Math.sin(secs * (3 + ex * 4) + s.phase)) * 0.12 * ex;
        const wave = Math.sin(secs * (2.2 + ex * 3) + s.phase) * (0.35 + ex * 0.5);
        t.e.set(0, s.rotY, wave, 'YXZ');
        t.q.setFromEuler(t.e);
        // Held up in the right hand, in front of the shoulder.
        const side = 0.2;
        const px = s.x + Math.cos(s.rotY) * side;
        const pz = s.z - Math.sin(s.rotY) * side;
        t.m.compose(t.p.set(px, s.y + hop + 0.62 * s.scale + 0.05, pz), t.q, t.s.set(1, 1, 1));
        this.sticks.setMatrixAt(k, t.m);
      }
      this.bodies.instanceMatrix.needsUpdate = true;
      this.heads.instanceMatrix.needsUpdate = true;
      this.sticks.instanceMatrix.needsUpdate = true;
    },

    tick(this: Any, time: number, delta: number) {
      if (this.data.reducedMotion) return;
      this.excitement = Math.max(0.25, this.excitement - (delta / 1000) * 0.35);
      // Every other frame is plenty for a crowd far away.
      this.frame = (this.frame + 1) % 2;
      if (this.frame === 0) this.updateCrowd(time);
    },

    remove(this: Any) {
      this.el.removeObject3D('arena');
      for (const d of this.disposables) d.dispose?.();
    },
  });

  AFRAME.registerComponent('vrmg-volley-scoreboard', {
    schema: {
      left: { type: 'int', default: 0 },
      right: { type: 'int', default: 0 },
    },

    init(this: Any) {
      const group = new THREE.Group();
      this.el.setObject3D('scoreboard', group);
      this.disposables = [] as Any[];
      const track = <T>(o: T): T => {
        this.disposables.push(o);
        return o;
      };

      // Frame: dark screen with an amber trim, on two legs.
      const W = 6.4;
      const H = 2.4;
      const frameMat = track(new THREE.MeshLambertMaterial({ color: 0x0b0f22 }));
      const screen = new THREE.Mesh(track(new THREE.BoxGeometry(W, H, 0.25)), frameMat);
      group.add(screen);
      const face = new THREE.Mesh(
        track(new THREE.PlaneGeometry(W - 0.2, H - 0.2)),
        track(new THREE.MeshBasicMaterial({ color: 0x020308 }))
      );
      face.position.z = 0.13;
      group.add(face);
      const trimMat = track(new THREE.MeshBasicMaterial({ color: 0xffb703 }));
      for (const y of [H / 2, -H / 2]) {
        const trim = new THREE.Mesh(track(new THREE.BoxGeometry(W + 0.1, 0.06, 0.3)), trimMat);
        trim.position.y = y;
        group.add(trim);
      }
      for (const x of [-W / 2 + 0.6, W / 2 - 0.6]) {
        const leg = new THREE.Mesh(track(new THREE.BoxGeometry(0.3, 6, 0.3)), frameMat);
        leg.position.set(x, -H / 2 - 3, -0.1);
        group.add(leg);
      }

      // Center line of the original screen: a dashed vertical bar.
      const dashMat = track(new THREE.MeshBasicMaterial({ color: 0xffffff }));
      for (let i = 0; i < 7; i++) {
        const dash = new THREE.Mesh(track(new THREE.BoxGeometry(0.08, 0.16, 0.06)), dashMat);
        dash.position.set(0, -H / 2 + 0.25 + i * 0.32, 0.16);
        group.add(dash);
      }

      // Four digits: tens and units for each side.
      const digitW = 0.9;
      const digitH = 1.6;
      const bar = 0.22;
      const boxes = digitSegmentBoxes(digitW, digitH, bar);
      const makeDigit = (x: number, hex: number): Any[] => {
        const mat = track(new THREE.MeshBasicMaterial({ color: hex }));
        return boxes.map((b) => {
          const m = new THREE.Mesh(track(new THREE.BoxGeometry(b.width, b.height, 0.08)), mat);
          m.position.set(x + b.x, b.y, 0.18);
          m.userData['segment'] = b.segment;
          group.add(m);
          return m;
        });
      };
      this.leftTens = makeDigit(-2.1, 0x00f5d4);
      this.leftUnits = makeDigit(-1.0, 0x00f5d4);
      this.rightTens = makeDigit(1.0, 0xff2e97);
      this.rightUnits = makeDigit(2.1, 0xff2e97);
    },

    update(this: Any) {
      const show = (digit: Any[], value: number | null): void => {
        const lit = value === null ? [] : segmentsForDigit(value);
        for (const m of digit) m.visible = lit.includes(m.userData['segment']);
      };
      const l = scoreDigits(this.data.left);
      const r = scoreDigits(this.data.right);
      show(this.leftTens, l.tens);
      show(this.leftUnits, l.units);
      show(this.rightTens, r.tens);
      show(this.rightUnits, r.units);
    },

    remove(this: Any) {
      this.el.removeObject3D('scoreboard');
      for (const d of this.disposables) d.dispose?.();
    },
  });
}
