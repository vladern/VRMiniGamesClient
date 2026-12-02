import {
  AfterViewInit,
  CUSTOM_ELEMENTS_SCHEMA,
  Component,
  ElementRef,
  HostListener,
  OnDestroy,
   QueryList,
  ViewChild,
  ViewChildren,
  inject,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { GraphqlGateway } from '../../../core/infrastructure/graphql.gateway';
import { SoundService } from '../../../core/infrastructure/sound.service';
import type { ScoreEntry } from '../../../core/domain/models';
import {
  BALL_SIZE,
  PADDLE_HEIGHT,
  PADDLE_WIDTH,
  PONG_HEIGHT,
  PONG_WIDTH,
  PongEngine,
  type PongMode,
  WIN_SCORE,
} from '../domain/pong.engine';
import {
  OPPONENT_Z,
  PADDLE_3D_H,
  PADDLE_3D_W,
  PLAYER_Z,
  Pong3dEngine,
  type Pong3dImpactEvent,
  type Pong3dInput,
  TUNNEL_HALF_H,
  TUNNEL_HALF_W,
} from '../domain/pong3d.engine';

interface ThreeVector3 {
  x: number;
  y: number;
  z: number;
  set(x: number, y: number, z: number): void;
}

interface AFrameEntity extends HTMLElement {
  object3D?: {
    position: ThreeVector3;
    scale: ThreeVector3;
    visible: boolean;
  };
  components?: {
    raycaster?: {
      getIntersection(el: HTMLElement): { point: { x: number; y: number; z: number } } | null;
    };
  };
}

@Component({
  selector: 'vrmg-pong-page',
  standalone: true,
  imports: [RouterLink],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  template: `
    <div class="game-shell">
      <div class="game-header">
        <div>
          <a routerLink="/" class="back-link mono">← Back to Arcade Hub</a>
          <h1>Cyber Pong <span class="vr-tag mono">3D Stereoscopic Tunnel + PC</span></h1>
        </div>
        <div class="header-actions">
          <button
            class="btn"
            [class.btn-primary]="viewMode() === 'vr'"
            [class.btn-ghost]="viewMode() !== 'vr'"
            (click)="setViewMode('vr')"
          >
            VR 3D Corridor
          </button>
          <button
            class="btn"
            [class.btn-primary]="viewMode() === '2d'"
            [class.btn-ghost]="viewMode() !== '2d'"
            (click)="setViewMode('2d')"
          >
            2D Classic
          </button>
          <button
            class="btn"
            [class.btn-pink]="mode() === 'ai'"
            [class.btn-ghost]="mode() !== 'ai'"
            (click)="setMode('ai')"
          >
            1P vs AI
          </button>
          <button
            class="btn"
            [class.btn-primary]="mode() === '2p'"
            [class.btn-ghost]="mode() !== '2p'"
            (click)="setMode('2p')"
          >
            2P Local
          </button>
          <button class="btn btn-ghost" (click)="togglePause()">
            {{ paused() ? 'Resume' : 'Pause' }}
          </button>
          <button class="btn btn-ghost" (click)="restart()">Reset</button>
        </div>
      </div>

      <div class="scoreboard card">
        <div class="score-side">
          <span class="mono label">
            {{ viewMode() === 'vr' ? 'PLAYER 1 SHIELD (MOUSE / VR LASER / WASD)' : 'PLAYER 1 (W / S)' }}
          </span>
          <strong class="mono score cyan">{{ p1Score() }}</strong>
        </div>
        <div class="rally-box">
          <span class="mono label">RALLY · FIRST TO {{ winScore }}</span>
          <strong class="mono rally">{{ rally() }} (Best: {{ bestRally() }})</strong>
        </div>
        <div class="score-side right">
          <span class="mono label">
            {{ mode() === 'ai' ? 'DEEP CORRIDOR AI' : 'PLAYER 2 (ARROWS)' }}
          </span>
          <strong class="mono score pink">{{ p2Score() }}</strong>
        </div>
      </div>

      <div class="court-card card">
        @if (viewMode() === 'vr') {
          <div
            #vrStage
            class="vr-stage"
            (pointermove)="onStagePointerMove($event)"
            (pointerleave)="onStagePointerLeave()"
          >
            <a-scene
              embedded
              renderer="antialias: true; colorManagement: true"
              vr-mode-ui="enabled: true"
              background="color: #040610"
            >
              <a-sky color="#040610"></a-sky>
              <a-light type="ambient" color="#b8c6ff" intensity="0.62"></a-light>
              <a-light type="directional" color="#6f86ff" intensity="0.45" position="0 5 2"></a-light>

              <!-- Ambient Stereoscopic Parallax Environment (multi-depth cyber structures) -->
              <a-entity position="0 1.6 0">
                <a-octahedron
                  radius="0.45"
                  position="-4.3 1.3 -6.4"
                  material="color: #00f5d4; emissive: #00f5d4; emissiveIntensity: 0.5; wireframe: true"
                  [attr.animation]="reducedMotion() ? null : 'property: rotation; to: 360 360 0; loop: true; dur: 16000; easing: linear'"
                ></a-octahedron>
                <a-octahedron
                  radius="0.55"
                  position="4.4 1.2 -8.8"
                  material="color: #ff2e97; emissive: #ff2e97; emissiveIntensity: 0.5; wireframe: true"
                  [attr.animation]="reducedMotion() ? null : 'property: rotation; to: 0 360 360; loop: true; dur: 19000; easing: linear'"
                ></a-octahedron>
                <a-torus
                  radius="6.4"
                  radius-tubular="0.03"
                  position="0 0 -13.2"
                  material="color: #9b5de5; emissive: #9b5de5; emissiveIntensity: 0.65; opacity: 0.55; transparent: true"
                  [attr.animation]="reducedMotion() ? null : 'property: rotation; to: 0 0 360; loop: true; dur: 28000; easing: linear'"
                ></a-torus>
              </a-entity>

              <!-- True Stereoscopic 3D Corridor Root (Centered at Eye Height Y = 1.6m) -->
              <a-entity position="0 1.6 0">
                <!-- Recessed Wireframe Tunnel Walls for Strong Linear Perspective -->
                <a-plane
                  position="0 -1.4 -7.2"
                  rotation="-90 0 0"
                  width="4.6"
                  height="10.0"
                  segments-width="6"
                  segments-height="10"
                  material="color: #00f5d4; wireframe: true; opacity: 0.22; transparent: true"
                ></a-plane>
                <a-plane
                  position="0 1.4 -7.2"
                  rotation="90 0 0"
                  width="4.6"
                  height="10.0"
                  segments-width="6"
                  segments-height="10"
                  material="color: #9b5de5; wireframe: true; opacity: 0.18; transparent: true"
                ></a-plane>
                <a-plane
                  position="-2.3 0 -7.2"
                  rotation="0 90 0"
                  width="10.0"
                  height="2.8"
                  segments-width="10"
                  segments-height="4"
                  material="color: #00f5d4; wireframe: true; opacity: 0.16; transparent: true"
                ></a-plane>
                <a-plane
                  position="2.3 0 -7.2"
                  rotation="0 -90 0"
                  width="10.0"
                  height="2.8"
                  segments-width="10"
                  segments-height="4"
                  material="color: #ff2e97; wireframe: true; opacity: 0.16; transparent: true"
                ></a-plane>

                <!-- 4 Longitudinal Corner Laser Rails (-2.2m to -12.2m) -->
                <a-box width="0.04" height="0.04" depth="10.0" position="-2.3 1.4 -7.2" material="color: #00f5d4; emissive: #00f5d4; emissiveIntensity: 0.75"></a-box>
                <a-box width="0.04" height="0.04" depth="10.0" position="2.3 1.4 -7.2" material="color: #00f5d4; emissive: #00f5d4; emissiveIntensity: 0.75"></a-box>
                <a-box width="0.04" height="0.04" depth="10.0" position="-2.3 -1.4 -7.2" material="color: #ff2e97; emissive: #ff2e97; emissiveIntensity: 0.75"></a-box>
                <a-box width="0.04" height="0.04" depth="10.0" position="2.3 -1.4 -7.2" material="color: #ff2e97; emissive: #ff2e97; emissiveIntensity: 0.75"></a-box>

                <!-- Fixed Depth Marker Gates every 2 meters so Z-distance is effortless to read -->
                @for (gate of depthGates; track gate.z) {
                  <a-entity [attr.position]="'0 0 ' + gate.z">
                    <a-box width="4.64" height="0.035" depth="0.035" position="0 1.4 0" [attr.material]="'color: ' + gate.color + '; emissive: ' + gate.color + '; emissiveIntensity: 0.55; opacity: 0.72; transparent: true'"></a-box>
                    <a-box width="4.64" height="0.035" depth="0.035" position="0 -1.4 0" [attr.material]="'color: ' + gate.color + '; emissive: ' + gate.color + '; emissiveIntensity: 0.55; opacity: 0.72; transparent: true'"></a-box>
                    <a-box width="0.035" height="2.84" depth="0.035" position="-2.3 0 0" [attr.material]="'color: ' + gate.color + '; emissive: ' + gate.color + '; emissiveIntensity: 0.55; opacity: 0.72; transparent: true'"></a-box>
                    <a-box width="0.035" height="2.84" depth="0.035" position="2.3 0 0" [attr.material]="'color: ' + gate.color + '; emissive: ' + gate.color + '; emissiveIntensity: 0.55; opacity: 0.72; transparent: true'"></a-box>
                  </a-entity>
                }

                <!-- Dynamic Z-Tracking Slice Frame (slides along Z with the ball for unmistakable depth perception!) -->
                <a-entity #vrDepthFrame position="0 0 -7.2">
                  <a-box width="4.58" height="0.055" depth="0.055" position="0 1.39 0" [attr.material]="'color: ' + trackerColor() + '; emissive: ' + trackerColor() + '; emissiveIntensity: 0.95'"></a-box>
                  <a-box width="4.58" height="0.055" depth="0.055" position="0 -1.39 0" [attr.material]="'color: ' + trackerColor() + '; emissive: ' + trackerColor() + '; emissiveIntensity: 0.95'"></a-box>
                  <a-box width="0.055" height="2.78" depth="0.055" position="-2.29 0 0" [attr.material]="'color: ' + trackerColor() + '; emissive: ' + trackerColor() + '; emissiveIntensity: 0.95'"></a-box>
                  <a-box width="0.055" height="2.78" depth="0.055" position="2.29 0 0" [attr.material]="'color: ' + trackerColor() + '; emissive: ' + trackerColor() + '; emissiveIntensity: 0.95'"></a-box>
                </a-entity>

                <!-- Predicted Landing Reticle on Player Front Plane (visible when ball approaches) -->
                <a-entity #vrReticle position="0 0 -2.2">
                  <a-ring
                    radius-inner="0.17"
                    radius-outer="0.23"
                    material="color: #ffb703; emissive: #ffb703; emissiveIntensity: 0.9; opacity: 0.82; transparent: true; side: double"
                  ></a-ring>
                  <a-ring
                    radius-inner="0.03"
                    radius-outer="0.06"
                    material="color: #ffffff; emissive: #ffb703; emissiveIntensity: 0.9; side: double"
                  ></a-ring>
                </a-entity>

                <!-- Far Opponent / AI Energy Paddle at Z = -12.2 -->
                <a-entity #vrP2 [attr.position]="'0 0 ' + opponentZ">
                  <a-box
                    [attr.width]="paddle3dW"
                    [attr.height]="paddle3dH"
                    depth="0.08"
                    material="color: #ff2e97; emissive: #ff2e97; emissiveIntensity: 0.65; opacity: 0.55; transparent: true"
                  ></a-box>
                  <a-box [attr.width]="paddle3dW + 0.04" height="0.05" depth="0.1" [attr.position]="'0 ' + (paddle3dH / 2) + ' 0'" material="color: #ff2e97; emissive: #ff2e97; emissiveIntensity: 1"></a-box>
                  <a-box [attr.width]="paddle3dW + 0.04" height="0.05" depth="0.1" [attr.position]="'0 ' + (-paddle3dH / 2) + ' 0'" material="color: #ff2e97; emissive: #ff2e97; emissiveIntensity: 1"></a-box>
                  <a-ring radius-inner="0.08" radius-outer="0.13" position="0 0 0.06" material="color: #ffffff; emissive: #ff2e97; emissiveIntensity: 0.95; side: double"></a-ring>
                </a-entity>

                <!-- Foreground Player 1 Translucent Energy Shield at Z = -2.2 (see-through!) -->
                <a-entity #vrP1 [attr.position]="'0 0 ' + playerZ">
                  <a-box
                    [attr.width]="paddle3dW"
                    [attr.height]="paddle3dH"
                    depth="0.03"
                    material="color: #00f5d4; emissive: #00f5d4; emissiveIntensity: 0.35; opacity: 0.16; transparent: true"
                  ></a-box>
                  <a-box [attr.width]="paddle3dW + 0.04" height="0.038" depth="0.05" [attr.position]="'0 ' + (paddle3dH / 2) + ' 0'" material="color: #00f5d4; emissive: #00f5d4; emissiveIntensity: 0.95"></a-box>
                  <a-box [attr.width]="paddle3dW + 0.04" height="0.038" depth="0.05" [attr.position]="'0 ' + (-paddle3dH / 2) + ' 0'" material="color: #00f5d4; emissive: #00f5d4; emissiveIntensity: 0.95"></a-box>
                  <a-box width="0.038" [attr.height]="paddle3dH + 0.04" depth="0.05" [attr.position]="(-paddle3dW / 2) + ' 0 0'" material="color: #00f5d4; emissive: #00f5d4; emissiveIntensity: 0.95"></a-box>
                  <a-box width="0.038" [attr.height]="paddle3dH + 0.04" depth="0.05" [attr.position]="(paddle3dW / 2) + ' 0 0'" material="color: #00f5d4; emissive: #00f5d4; emissiveIntensity: 0.95"></a-box>
                  <a-ring radius-inner="0.045" radius-outer="0.075" position="0 0 0.02" material="color: #00f5d4; emissive: #00f5d4; emissiveIntensity: 0.95; side: double"></a-ring>
                </a-entity>

                <!-- 6-Sphere Stereoscopic 3D Comet Trail -->
                @for (item of trailSpecs; track item.idx) {
                  <a-sphere
                    #vrTrail
                    [attr.radius]="item.radius"
                    position="0 0 -7.2"
                    [attr.material]="'color: #00f5d4; emissive: #ffb703; emissiveIntensity: 0.75; opacity: ' + item.opacity + '; transparent: true'"
                  ></a-sphere>
                }

                <!-- Energy Plasma Ball + Dynamic Corridor Point Light -->
                <a-entity #vrBall position="0 0 -7.2">
                  <a-sphere
                    radius="0.15"
                    material="color: #ffffff; emissive: #ffb703; emissiveIntensity: 1.0"
                  ></a-sphere>
                  <a-sphere
                    radius="0.22"
                    material="color: #ffb703; emissive: #ff2e97; emissiveIntensity: 0.65; opacity: 0.32; transparent: true"
                  ></a-sphere>
                  <a-light type="point" color="#ffb703" intensity="1.5" distance="5.5"></a-light>
                </a-entity>

                <!-- 3D Expanding Impact Shockwave Ring (Paddle Bounce / Wall Ricochet) -->
                <a-entity #vrShockwave position="0 0 -5" visible="false">
                  <a-ring
                    radius-inner="0.18"
                    radius-outer="0.28"
                    [attr.material]="'color: ' + shockwaveColor() + '; emissive: ' + shockwaveColor() + '; emissiveIntensity: 1.0; opacity: 0.85; transparent: true; side: double'"
                  ></a-ring>
                </a-entity>

                <!-- Invisible Raycast Plane for VR Headset Laser Controller Aiming -->
                <a-plane
                  #vrHitPlane
                  class="vr-hit-plane"
                  [attr.position]="'0 0 ' + playerZ"
                  width="5.2"
                  height="3.4"
                  material="opacity: 0.001; transparent: true; side: double"
                ></a-plane>

                <!-- Angled Diegetic 3D Hologram HUD Panels (Visible inside VR Headset) -->
                <a-entity position="-2.85 0.35 -3.6" rotation="0 28 0">
                  <a-plane width="1.25" height="0.85" material="color: #091024; opacity: 0.78; transparent: true"></a-plane>
                  <a-text value="YOU (SHIELD)" align="center" color="#00f5d4" width="2.4" position="0 0.24 0.02"></a-text>
                  <a-text [attr.value]="'' + p1Score()" align="center" color="#ffffff" width="5.2" position="0 -0.08 0.02"></a-text>
                </a-entity>

                <a-entity position="2.85 0.35 -3.6" rotation="0 -28 0">
                  <a-plane width="1.25" height="0.85" material="color: #1a0920; opacity: 0.78; transparent: true"></a-plane>
                  <a-text [attr.value]="mode() === 'ai' ? 'CORRIDOR AI' : 'PLAYER 2'" align="center" color="#ff2e97" width="2.4" position="0 0.24 0.02"></a-text>
                  <a-text [attr.value]="'' + p2Score()" align="center" color="#ffffff" width="5.2" position="0 -0.08 0.02"></a-text>
                  <a-text [attr.value]="'RALLY ' + rally()" align="center" color="#ffb703" width="2.3" position="0 -0.32 0.02"></a-text>
                </a-entity>
              </a-entity>

              <!-- VR Camera + Left/Right WebXR Laser Controllers -->
              <a-entity position="0 1.6 0.25">
                <a-camera look-controls="enabled: true" wasd-controls="enabled: false"></a-camera>
                <a-entity #vrLaserLeft laser-controls="hand: left" raycaster="objects: .vr-hit-plane"></a-entity>
                <a-entity #vrLaserRight laser-controls="hand: right" raycaster="objects: .vr-hit-plane"></a-entity>
              </a-entity>
            </a-scene>
            <p class="vr-tip mono">
              Move Mouse / Touch across viewport, use W/A/S/D or Arrows, or aim VR Laser Controllers to steer your translucent front shield! Amber ring = landing spot.
            </p>
          </div>
        } @else {
          <canvas #courtCanvas [width]="width" [height]="height" class="court-canvas"></canvas>
        }

        @if (winner()) {
          <div class="overlay">
            <div class="overlay-box card">
              <p class="eyebrow mono">MATCH COMPLETE</p>
              <h2>{{ winner() === 'P1' ? 'Player 1 Wins!' : mode() === 'ai' ? 'AI Wins!' : 'Player 2 Wins!' }}</h2>
              <p class="final-score mono">{{ p1Score() }} — {{ p2Score() }} · Best Rally {{ bestRally() }}</p>
              <div class="overlay-actions">
                <button
                  class="btn btn-pink"
                  [disabled]="submitting() || submitted()"
                  (click)="submitScore()"
                >
                  {{ submitted() ? 'Score Saved ✓' : submitting() ? 'Saving...' : 'Submit P1 Score' }}
                </button>
                <button class="btn btn-ghost" (click)="restart()">Rematch</button>
              </div>
            </div>
          </div>
        }
      </div>

      <div class="bottom-grid">
        <div class="card panel">
          <span class="mono label">TOUCH / SHIELD D-PAD (P1 X & Y)</span>
          <div class="touch-dpad">
            <button
              class="btn btn-ghost"
              (pointerdown)="setTouchKey('p1Left', true)"
              (pointerup)="setTouchKey('p1Left', false)"
              (pointerleave)="setTouchKey('p1Left', false)"
            >
              ◀ Left
            </button>
            <button
              class="btn btn-ghost"
              (pointerdown)="setTouchKey('p1Up', true)"
              (pointerup)="setTouchKey('p1Up', false)"
              (pointerleave)="setTouchKey('p1Up', false)"
            >
              ▲ Up
            </button>
            <button
              class="btn btn-ghost"
              (pointerdown)="setTouchKey('p1Down', true)"
              (pointerup)="setTouchKey('p1Down', false)"
              (pointerleave)="setTouchKey('p1Down', false)"
            >
              ▼ Down
            </button>
            <button
              class="btn btn-ghost"
              (pointerdown)="setTouchKey('p1Right', true)"
              (pointerup)="setTouchKey('p1Right', false)"
              (pointerleave)="setTouchKey('p1Right', false)"
            >
              Right ▶
            </button>
          </div>
        </div>

        <div class="card panel">
          <span class="mono label">CYBER PONG LEADERBOARD</span>
          <ol class="mini-board">
            @for (entry of leaderboard(); track entry.id) {
              <li>
                <span>{{ entry.playerName }}</span>
                <strong class="mono pink">{{ entry.score }} pts (Rally {{ entry.level }})</strong>
              </li>
            }
          </ol>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .game-shell { max-width: 1040px; margin: 0 auto; padding: 1.5rem 1.25rem 3rem; }
    .game-header { display: flex; justify-content: space-between; align-items: flex-end; gap: 1rem; margin-bottom: 1rem; flex-wrap: wrap; }
    .back-link { font-size: 0.8rem; color: var(--neon-pink); display: inline-block; margin-bottom: 0.35rem; }
    h1 { margin: 0; font-size: 1.75rem; display: flex; align-items: center; gap: 0.65rem; flex-wrap: wrap; }
    .vr-tag { font-size: 0.72rem; padding: 0.25rem 0.55rem; border-radius: 6px; background: rgba(255, 46, 151, 0.14); color: var(--neon-pink); border: 1px solid rgba(255, 46, 151, 0.35); }
    .header-actions { display: flex; gap: 0.45rem; flex-wrap: wrap; }
    .scoreboard { display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; padding: 0.9rem 1.25rem; margin-bottom: 1rem; gap: 1rem; }
    .score-side.right { text-align: right; }
    .rally-box { text-align: center; }
    .label { font-size: 0.72rem; color: var(--text-muted); letter-spacing: 0.08em; display: block; }
    .score { font-size: 2rem; }
    .rally { font-size: 0.95rem; color: var(--neon-amber); }
    .cyan { color: var(--neon-cyan); }
    .pink { color: var(--neon-pink); }
    .court-card { position: relative; padding: 1rem; display: flex; justify-content: center; margin-bottom: 1rem; }
    .vr-stage { width: 100%; display: flex; flex-direction: column; gap: 0.55rem; cursor: crosshair; }
    a-scene { width: 100%; height: 500px; display: block; border-radius: 12px; overflow: hidden; border: 1px solid rgba(0, 245, 212, 0.32); box-shadow: 0 0 36px rgba(0, 245, 212, 0.1); }
    .vr-tip { margin: 0; font-size: 0.75rem; color: var(--text-muted); text-align: center; }
    .court-canvas { width: 100%; max-width: 720px; height: auto; background: #060811; border-radius: 10px; border: 1px solid rgba(255, 46, 151, 0.3); box-shadow: 0 0 32px rgba(255, 46, 151, 0.1); }
    .overlay { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; background: rgba(6, 8, 17, 0.84); border-radius: var(--radius-lg); padding: 1rem; z-index: 10; }
    .overlay-box { text-align: center; padding: 1.5rem; max-width: 320px; width: 100%; }
    .eyebrow { font-size: 0.72rem; color: var(--neon-cyan); letter-spacing: 0.12em; margin: 0 0 0.4rem; }
    .final-score { font-size: 1.1rem; color: var(--neon-pink); margin: 0.5rem 0 1.2rem; }
    .overlay-actions { display: flex; flex-direction: column; gap: 0.6rem; }
    .bottom-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 1rem; }
    @media (max-width: 680px) { .bottom-grid { grid-template-columns: 1fr; } }
    .panel { padding: 1rem 1.2rem; }
    .touch-dpad { display: grid; grid-template-columns: repeat(4, 1fr); gap: 0.5rem; margin-top: 0.7rem; }
    @media (max-width: 520px) { .touch-dpad { grid-template-columns: repeat(2, 1fr); } }
    .mini-board { margin: 0.65rem 0 0; padding-left: 1.25rem; display: flex; flex-direction: column; gap: 0.35rem; font-size: 0.88rem; }
    .mini-board li { display: flex; justify-content: space-between; }
  `],
})
export class PongPageComponent implements AfterViewInit, OnDestroy {
  @ViewChild('courtCanvas') courtCanvas?: ElementRef<HTMLCanvasElement>;
  @ViewChild('vrStage') vrStage?: ElementRef<HTMLDivElement>;
  @ViewChild('vrP1') vrP1?: ElementRef<AFrameEntity>;
  @ViewChild('vrP2') vrP2?: ElementRef<AFrameEntity>;
  @ViewChild('vrBall') vrBall?: ElementRef<AFrameEntity>;
  @ViewChild('vrDepthFrame') vrDepthFrame?: ElementRef<AFrameEntity>;
  @ViewChild('vrReticle') vrReticle?: ElementRef<AFrameEntity>;
  @ViewChild('vrShockwave') vrShockwave?: ElementRef<AFrameEntity>;
  @ViewChild('vrHitPlane') vrHitPlane?: ElementRef<AFrameEntity>;
  @ViewChild('vrLaserLeft') vrLaserLeft?: ElementRef<AFrameEntity>;
  @ViewChild('vrLaserRight') vrLaserRight?: ElementRef<AFrameEntity>;
  @ViewChildren('vrTrail') vrTrails?: QueryList<ElementRef<AFrameEntity>>;

  private readonly gateway = inject(GraphqlGateway);
  private readonly sound = inject(SoundService);
  private readonly engine2d = new PongEngine('ai');
  private readonly engine3d = new Pong3dEngine('ai');
  private rafId: number | null = null;
  private lastFrame = 0;
  private shockwaveUntil = 0;
  private shockwaveStart = 0;

  private prev2dRally = 0;
  private prev2dP1 = 0;
  private prev2dP2 = 0;

  readonly width = PONG_WIDTH;
  readonly height = PONG_HEIGHT;
  readonly winScore = WIN_SCORE;
  readonly playerZ = PLAYER_Z;
  readonly opponentZ = OPPONENT_Z;
  readonly paddle3dW = PADDLE_3D_W;
  readonly paddle3dH = PADDLE_3D_H;

  readonly depthGates = [
    { z: -2.2, color: '#00f5d4' },
    { z: -4.2, color: '#9b5de5' },
    { z: -6.2, color: '#00f5d4' },
    { z: -8.2, color: '#9b5de5' },
    { z: -10.2, color: '#00f5d4' },
    { z: -12.2, color: '#ff2e97' },
  ];

  readonly trailSpecs = [
    { idx: 0, radius: 0.115, opacity: 0.5 },
    { idx: 1, radius: 0.095, opacity: 0.38 },
    { idx: 2, radius: 0.08, opacity: 0.28 },
    { idx: 3, radius: 0.065, opacity: 0.2 },
    { idx: 4, radius: 0.05, opacity: 0.14 },
    { idx: 5, radius: 0.038, opacity: 0.09 },
  ];

  readonly input3d: Pong3dInput = {
    p1Left: false,
    p1Right: false,
    p1Up: false,
    p1Down: false,
    p2Left: false,
    p2Right: false,
    p2Up: false,
    p2Down: false,
  };

  readonly viewMode = signal<'vr' | '2d'>('vr');
  readonly mode = signal<PongMode>('ai');
  readonly p1Score = signal(0);
  readonly p2Score = signal(0);
  readonly rally = signal(0);
  readonly bestRally = signal(0);
  readonly paused = signal(false);
  readonly winner = signal<'P1' | 'P2' | null>(null);
  readonly trackerColor = signal('#00f5d4');
  readonly shockwaveColor = signal('#00f5d4');
  readonly reducedMotion = signal(
    typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
  readonly submitting = signal(false);
  readonly submitted = signal(false);
  readonly leaderboard = signal<ScoreEntry[]>([]);

  async ngAfterViewInit(): Promise<void> {
    this.sound.setSceneActive(true);
    this.syncSignals();
    this.lastFrame = performance.now();
    this.loop(this.lastFrame);
    this.leaderboard.set(await this.gateway.getLeaderboard('cyber-pong', 5));
  }

  ngOnDestroy(): void {
    this.sound.setSceneActive(false);
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
    }
  }

  setViewMode(mode: 'vr' | '2d'): void {
    this.viewMode.set(mode);
    this.syncSignals();
  }

  setTouchKey(key: keyof Pong3dInput, active: boolean): void {
    this.input3d[key] = active;
  }

  onStagePointerMove(event: PointerEvent): void {
    if (this.viewMode() !== 'vr') return;
    const el = this.vrStage?.nativeElement;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const normX = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    const normY = 1 - ((event.clientY - rect.top) / rect.height) * 2;
    this.engine3d.setPointerTarget(normX * TUNNEL_HALF_W, normY * TUNNEL_HALF_H);
  }

  onStagePointerLeave(): void {
    this.engine3d.clearPointerTarget();
  }

  @HostListener('window:keydown', ['$event'])
  onKeyDown(event: KeyboardEvent): void {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(event.key)) {
      event.preventDefault();
    }
    if (event.key === 'w' || event.key === 'W') this.input3d.p1Up = true;
    if (event.key === 's' || event.key === 'S') this.input3d.p1Down = true;
    if (event.key === 'a' || event.key === 'A') this.input3d.p1Left = true;
    if (event.key === 'd' || event.key === 'D') this.input3d.p1Right = true;

    if (event.key === 'ArrowUp') {
      if (this.mode() === 'ai') this.input3d.p1Up = true;
      else this.input3d.p2Up = true;
    }
    if (event.key === 'ArrowDown') {
      if (this.mode() === 'ai') this.input3d.p1Down = true;
      else this.input3d.p2Down = true;
    }
    if (event.key === 'ArrowLeft') {
      if (this.mode() === 'ai') this.input3d.p1Left = true;
      else this.input3d.p2Left = true;
    }
    if (event.key === 'ArrowRight') {
      if (this.mode() === 'ai') this.input3d.p1Right = true;
      else this.input3d.p2Right = true;
    }
    if (event.key === ' ') this.togglePause();
  }

  @HostListener('window:keyup', ['$event'])
  onKeyUp(event: KeyboardEvent): void {
    if (event.key === 'w' || event.key === 'W') this.input3d.p1Up = false;
    if (event.key === 's' || event.key === 'S') this.input3d.p1Down = false;
    if (event.key === 'a' || event.key === 'A') this.input3d.p1Left = false;
    if (event.key === 'd' || event.key === 'D') this.input3d.p1Right = false;
    if (event.key === 'ArrowUp') {
      this.input3d.p1Up = false;
      this.input3d.p2Up = false;
    }
    if (event.key === 'ArrowDown') {
      this.input3d.p1Down = false;
      this.input3d.p2Down = false;
    }
    if (event.key === 'ArrowLeft') {
      this.input3d.p1Left = false;
      this.input3d.p2Left = false;
    }
    if (event.key === 'ArrowRight') {
      this.input3d.p1Right = false;
      this.input3d.p2Right = false;
    }
  }

  setMode(mode: PongMode): void {
    this.mode.set(mode);
    this.engine3d.setMode(mode);
    this.engine2d.setMode(mode);
    this.reset2dAudioTrackers();
    this.submitted.set(false);
    this.syncSignals();
  }

  togglePause(): void {
    if (this.viewMode() === 'vr') {
      this.engine3d.togglePause();
    } else {
      this.engine2d.togglePause();
    }
    this.syncSignals();
    this.sound.setSceneActive(!this.paused() && !this.winner());
  }

  restart(): void {
    this.engine3d.reset();
    this.engine2d.reset();
    this.reset2dAudioTrackers();
    this.submitted.set(false);
    this.syncSignals();
    this.sound.setSceneActive(true);
  }

  async submitScore(): Promise<void> {
    this.submitting.set(true);
    try {
      await this.gateway.submitScore('cyber-pong', this.p1Score(), Math.max(1, this.bestRally()));
      this.submitted.set(true);
      this.leaderboard.set(await this.gateway.getLeaderboard('cyber-pong', 5));
    } finally {
      this.submitting.set(false);
    }
  }

  private loop = (now: number): void => {
    const dt = (now - this.lastFrame) / 1000;
    this.lastFrame = now;

    if (this.viewMode() === 'vr') {
      this.pollVrLaserControllers();
      const events = this.engine3d.step(dt, this.input3d);
      this.handle3dEvents(events, now);
      this.syncSignals();
      this.syncVrEntities(now);
    } else {
      this.engine2d.step(dt, {
        p1Up: Boolean(this.input3d.p1Up),
        p1Down: Boolean(this.input3d.p1Down),
        p2Up: Boolean(this.input3d.p2Up),
        p2Down: Boolean(this.input3d.p2Down),
      });
      this.handle2dAudio();
      this.syncSignals();
      this.draw2d();
    }

    this.rafId = requestAnimationFrame(this.loop);
  };

  private pollVrLaserControllers(): void {
    const plane = this.vrHitPlane?.nativeElement;
    if (!plane) return;
    const hit =
      this.vrLaserRight?.nativeElement.components?.raycaster?.getIntersection(plane) ??
      this.vrLaserLeft?.nativeElement.components?.raycaster?.getIntersection(plane);
    if (hit) {
      this.engine3d.setPointerTarget(hit.point.x, hit.point.y - 1.6);
    }
  }

  private handle3dEvents(events: Pong3dImpactEvent[], now: number): void {
    for (const ev of events) {
      const pan = ev.x / TUNNEL_HALF_W;
      if (ev.type === 'paddle-p1') {
        this.sound.playPaddleHit(ev.rally, pan, true);
        this.triggerShockwave(ev.x, ev.y, ev.z, '#00f5d4', now);
      } else if (ev.type === 'paddle-p2') {
        this.sound.playPaddleHit(ev.rally, pan, false);
        this.triggerShockwave(ev.x, ev.y, ev.z, '#ff2e97', now);
      } else if (ev.type === 'wall') {
        this.sound.playWallBounce(pan);
        this.triggerShockwave(ev.x, ev.y, ev.z, '#ffb703', now);
      } else if (ev.type === 'score-p1') {
        this.sound.playScore(true);
      } else if (ev.type === 'score-p2') {
        this.sound.playScore(false);
      }
    }
    if (this.engine3d.getState().winner) {
      this.sound.setSceneActive(false);
    }
  }

  private triggerShockwave(x: number, y: number, z: number, color: string, now: number): void {
    this.shockwaveColor.set(color);
    this.shockwaveStart = now;
    this.shockwaveUntil = now + 280;
    const wave = this.vrShockwave?.nativeElement.object3D;
    if (wave) {
      wave.position.set(x, y, z);
      wave.scale.set(0.35, 0.35, 0.35);
      wave.visible = true;
    }
  }

  private handle2dAudio(): void {
    const st = this.engine2d.getState();
    const pan = (st.ballX / PONG_WIDTH) * 2 - 1;
    if (st.rally > this.prev2dRally) {
      this.sound.playPaddleHit(st.rally, pan, st.ballVX > 0);
    }
    if (st.p1Score > this.prev2dP1) {
      this.sound.playScore(true);
    } else if (st.p2Score > this.prev2dP2) {
      this.sound.playScore(false);
    }
    this.prev2dRally = st.rally;
    this.prev2dP1 = st.p1Score;
    this.prev2dP2 = st.p2Score;
  }

  private reset2dAudioTrackers(): void {
    this.prev2dRally = 0;
    this.prev2dP1 = 0;
    this.prev2dP2 = 0;
  }

  private syncSignals(): void {
    if (this.viewMode() === 'vr') {
      const st = this.engine3d.getState();
      this.p1Score.set(st.p1Score);
      this.p2Score.set(st.p2Score);
      this.rally.set(st.rally);
      this.bestRally.set(st.bestRally);
      this.paused.set(st.paused);
      this.winner.set(st.winner);
      const nextColor = st.approachingPlayer ? '#00f5d4' : '#ff2e97';
      if (this.trackerColor() !== nextColor) {
        this.trackerColor.set(nextColor);
      }
    } else {
      const st = this.engine2d.getState();
      this.p1Score.set(st.p1Score);
      this.p2Score.set(st.p2Score);
      this.rally.set(st.rally);
      this.bestRally.set(st.bestRally);
      this.paused.set(st.paused);
      this.winner.set(st.winner);
    }
  }

  private syncVrEntities(now: number): void {
    const st = this.engine3d.getState();

    this.vrP1?.nativeElement.object3D?.position.set(st.p1X, st.p1Y, PLAYER_Z);
    this.vrP2?.nativeElement.object3D?.position.set(st.p2X, st.p2Y, OPPONENT_Z);
    this.vrBall?.nativeElement.object3D?.position.set(st.ballX, st.ballY, st.ballZ);
    this.vrDepthFrame?.nativeElement.object3D?.position.set(0, 0, st.ballZ);

    const reticleObj = this.vrReticle?.nativeElement.object3D;
    if (reticleObj) {
      reticleObj.visible = st.approachingPlayer && !st.winner;
      reticleObj.position.set(st.predictedX, st.predictedY, PLAYER_Z + 0.01);
      if (!this.reducedMotion()) {
        const pulse = 0.92 + Math.sin(now * 0.012) * 0.12;
        reticleObj.scale.set(pulse, pulse, 1);
      }
    }

    const trailEls = this.vrTrails?.toArray() ?? [];
    for (let i = 0; i < trailEls.length; i++) {
      const pt = st.trail[i];
      if (pt) {
        trailEls[i].nativeElement.object3D?.position.set(pt.x, pt.y, pt.z);
      }
    }

    const waveObj = this.vrShockwave?.nativeElement.object3D;
    if (waveObj) {
      if (now < this.shockwaveUntil) {
        waveObj.visible = true;
        const progress = Math.max(0, Math.min(1, (now - this.shockwaveStart) / 280));
        const scale = this.reducedMotion() ? 1.0 : 0.35 + progress * 2.1;
        waveObj.scale.set(scale, scale, 1);
      } else {
        waveObj.visible = false;
      }
    }
  }

  private draw2d(): void {
    const canvas = this.courtCanvas?.nativeElement;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const st = this.engine2d.getState();
    ctx.fillStyle = '#060811';
    ctx.fillRect(0, 0, PONG_WIDTH, PONG_HEIGHT);

    ctx.save();
    ctx.setLineDash([10, 10]);
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(PONG_WIDTH / 2, 0);
    ctx.lineTo(PONG_WIDTH / 2, PONG_HEIGHT);
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.fillStyle = '#00f5d4';
    ctx.shadowColor = '#00f5d4';
    ctx.shadowBlur = 14;
    ctx.fillRect(24, st.p1Y, PADDLE_WIDTH, PADDLE_HEIGHT);
    ctx.restore();

    ctx.save();
    ctx.fillStyle = '#ff2e97';
    ctx.shadowColor = '#ff2e97';
    ctx.shadowBlur = 14;
    ctx.fillRect(PONG_WIDTH - 24 - PADDLE_WIDTH, st.p2Y, PADDLE_WIDTH, PADDLE_HEIGHT);
    ctx.restore();

    ctx.save();
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = '#ffb703';
    ctx.shadowBlur = 16;
    ctx.beginPath();
    ctx.arc(st.ballX, st.ballY, BALL_SIZE / 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}
