import { describe, expect, it } from 'vitest';
import {
  OPPONENT_Z,
  PLAYER_Z,
  Pong3dEngine,
  TUNNEL_HALF_H,
  TUNNEL_HALF_W,
  WIN_SCORE_3D,
} from './pong3d.engine';

describe('Pong3dEngine (Stereoscopic Z-Corridor)', () => {
  it('starts centered in the 3D corridor with valid Z depth bounds', () => {
    const engine = new Pong3dEngine('ai');
    const st = engine.getState();
    expect(st.p1X).toBe(0);
    expect(st.p1Y).toBe(0);
    expect(st.ballZ).toBeLessThan(PLAYER_Z);
    expect(st.ballZ).toBeGreaterThan(OPPONENT_Z);
    expect(st.trail.length).toBeGreaterThan(0);
  });

  it('moves P1 paddle along both X and Y axes and clamps to tunnel bounds', () => {
    const engine = new Pong3dEngine('ai');
    engine.step(2.0, { p1Left: true, p1Up: true });
    const st = engine.getState();
    expect(st.p1X).toBeLessThan(0);
    expect(st.p1Y).toBeGreaterThan(0);
    expect(Math.abs(st.p1X)).toBeLessThanOrEqual(TUNNEL_HALF_W);
    expect(Math.abs(st.p1Y)).toBeLessThanOrEqual(TUNNEL_HALF_H);
  });

  it('tracks pointer/VR raycast target smoothly on the front paddle plane', () => {
    const engine = new Pong3dEngine('ai');
    engine.setPointerTarget(1.2, -0.6);
    for (let i = 0; i < 20; i++) {
      engine.step(0.016, {});
    }
    const st = engine.getState();
    expect(st.p1X).toBeCloseTo(1.2, 1);
    expect(st.p1Y).toBeCloseTo(-0.6, 1);
  });

  it('deflects incoming ball off P1 front shield along +Z -> -Z and increments rally + emits impact event', () => {
    const engine = new Pong3dEngine('ai');
    const st = engine.getState();
    st.p1X = 0;
    st.p1Y = 0;
    st.ballX = 0.1;
    st.ballY = -0.05;
    st.ballZ = PLAYER_Z - 0.22;
    st.ballVx = 0;
    st.ballVy = 0;
    st.ballVz = 6.5; // flying toward player at PLAYER_Z (-2.2)

    const events = engine.step(0.05, {});
    expect(st.ballVz).toBeLessThan(0); // reflected back down the corridor
    expect(st.rally).toBe(1);
    expect(events.some((e) => e.type === 'paddle-p1')).toBe(true);
  });

  it('bounces off corridor side/top walls and emits spatial wall impact event', () => {
    const engine = new Pong3dEngine('ai');
    const st = engine.getState();
    st.ballX = TUNNEL_HALF_W - 0.05;
    st.ballVx = 4.0;
    st.ballVz = -5.0;

    const events = engine.step(0.05, {});
    expect(st.ballVx).toBeLessThan(0);
    expect(events.some((e) => e.type === 'wall')).toBe(true);
  });

  it('awards point and declares winner at WIN_SCORE_3D when ball passes opponent plane', () => {
    const engine = new Pong3dEngine('2p');
    const st = engine.getState();
    st.p1Score = WIN_SCORE_3D - 1;
    st.p2X = TUNNEL_HALF_W - 0.4; // out of the way
    st.p2Y = TUNNEL_HALF_H - 0.3;
    st.ballX = -1.2;
    st.ballY = -0.8;
    st.ballZ = OPPONENT_Z + 0.05;
    st.ballVz = -8.0;

    const events = engine.step(0.05, {});
    expect(st.p1Score).toBe(WIN_SCORE_3D);
    expect(st.winner).toBe('P1');
    expect(events.some((e) => e.type === 'score-p1')).toBe(true);
  });

  it('syncs match score, pause, bestRally, and winner seamlessly from 2D mode', () => {
    const engine = new Pong3dEngine('ai');
    engine.syncMatchMeta({
      p1Score: 4,
      p2Score: 3,
      bestRally: 8,
      paused: true,
      winner: null,
    });
    const st = engine.getState();
    expect(st.p1Score).toBe(4);
    expect(st.p2Score).toBe(3);
    expect(st.bestRally).toBe(8);
    expect(st.paused).toBe(true);
  });

  it('mirrors host 3D snapshots into guest first-person coordinates without overwriting guest paddle', () => {
    const guest = new Pong3dEngine('2p');
    guest.setPointerTarget(0.8, -0.4);
    guest.stepLocalPaddle(0.1, {});
    const savedGuestX = guest.getState().p1X;
    const savedGuestY = guest.getState().p1Y;

    guest.applyMirroredHostSnapshot({
      p1X: 0.5,
      p1Y: 0.3,
      p2X: 0,
      p2Y: 0,
      ballX: 0.4,
      ballY: 0.2,
      ballZ: OPPONENT_Z + 1.0,
      ballVx: 1.0,
      ballVy: 0.5,
      ballVz: -4.0,
      p1Score: 2,
      p2Score: 5,
      rally: 6,
      bestRally: 9,
      paused: false,
      winner: 'P2',
    });

    const st = guest.getState();
    expect(st.p1X).toBe(savedGuestX);
    expect(st.p1Y).toBe(savedGuestY);
    expect(st.p2X).toBe(-0.5);
    expect(st.p2Y).toBe(0.3);
    expect(st.ballX).toBe(-0.4);
    expect(st.ballZ).toBeCloseTo(PLAYER_Z - 1.0, 5);
    expect(st.ballVz).toBe(4.0);
    expect(st.approachingPlayer).toBe(true);
    expect(st.p1Score).toBe(5);
    expect(st.p2Score).toBe(2);
    expect(st.winner).toBe('P1');
  });

  it('makes 3D AI beatable on wide corner shots under chill/arcade difficulties', () => {
    for (const diff of ['chill', 'arcade'] as const) {
      const engine = new Pong3dEngine('ai');
      engine.setDifficulty(diff);
      const st = engine.getState();
      // Place AI centered on the court, ball heading from P1's center toward the far bottom-left corner
      st.p2X = 0;
      st.p2Y = 0;
      st.ballX = 0;
      st.ballY = 0;
      st.ballZ = PLAYER_Z - 0.5;
      st.ballVx = -1.65;
      st.ballVy = -0.95;
      st.ballVz = -7.2;

      for (let i = 0; i < 60; i++) {
        engine.step(0.025, {});
        if (st.p1Score > 0) break;
      }
      expect(st.p1Score).toBe(1);
    }
  });

  it('imparts curveball spin from paddle swipe and pauses briefly on post-point serveDelay', () => {
    const engine = new Pong3dEngine('2p');
    const st = engine.getState();
    st.ballX = 0.2;
    st.ballY = 0;
    st.ballZ = PLAYER_Z - 0.16;
    st.ballVx = 0;
    st.ballVy = 0;
    st.ballVz = 6.0;

    // Step 1-2 with strong rightward key movement to build paddle velocity before contact
    st.ballZ = PLAYER_Z - 0.36;
    engine.step(0.025, { p1Right: true });
    engine.step(0.025, { p1Right: true });
    expect(st.shotTag).toBe('curve');
    expect(st.spinX).toBeGreaterThan(0);

    const vxAtImpact = st.ballVx;
    engine.step(0.05, {});
    expect(st.ballVx).toBeGreaterThan(vxAtImpact);

    // Trigger P1 point and verify serveDelay freezes ball briefly before launching
    st.p2X = -1.5;
    st.ballX = 1.4;
    st.ballZ = OPPONENT_Z + 0.05;
    st.ballVz = -8.0;
    engine.step(0.05, {});
    expect(st.p1Score).toBe(1);
    expect(st.serveDelay).toBeGreaterThan(0);
    const frozenZ = st.ballZ;
    engine.step(0.04, {});
    expect(st.ballZ).toBe(frozenZ);
  });
});
