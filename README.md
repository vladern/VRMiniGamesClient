# VR MiniGames Client

Modern **Angular 19 (Standalone + Signals)** + **A-Frame 1.7.0 (WebXR)** arcade client paired with [VRMiniGameServer](https://github.com/vladern/VRMiniGameServer) — featuring **2 real playable 3D VR + PC minigames** (**Neon Tetris VR** and **Cyber Pong VR**), Hexagonal separation of pure TypeScript game engines, live GraphQL leaderboards/rooms, and automatic offline fallback.

- **Live Demo (VR + PC):** https://vr-mini-games-client.vercel.app/
- **GraphQL API:** https://vr-mini-game-server.vercel.app/graphql

## Client–Server Communication Architecture

```mermaid
flowchart LR
  subgraph Client["VRMiniGamesClient (Angular 19 + Signals)"]
    Hub["Arcade Hub & Auth"]
    TetrisUI["Neon Tetris Canvas UI"]
    PongUI["Cyber Pong Canvas UI"]
    TetrisCore["Pure TS Tetris Engine (Vitest)"]
    PongCore["Pure TS Pong Engine (Vitest)"]
    Gateway["GraphqlGateway (Online / Local Fallback)"]

    TetrisUI --> TetrisCore
    PongUI --> PongCore
    Hub --> Gateway
    TetrisUI --> Gateway
    PongUI --> Gateway
  end

  subgraph Server["VRMiniGameServer (GraphQL Yoga v5)"]
    API["POST /graphql · GET /health"]
    Resolvers["Games · Auth JWT · Leaderboards · Rooms"]
    API --> Resolvers
  end

  Gateway -- "GraphQL over HTTPS" --> API
```

## Playable Minigames & WebXR Features

1. **Neon Tetris VR (`/play/tetris`):**
   - **Stereoscopic 3D VR Cockpit:** Recessed 3D voxel well with Z-layered depth relief (wireframe ghost projection, locked stack, foreground emissive active piece), angled telemetry monolith, **spinning 3D Next-Piece hologram**, vertical hard-drop plasma beams, horizontal line-clear shockwaves, and 5-button WebXR laser-controller deck.
   - **Core Mechanics:** 10×20 board, 7-bag tetromino randomizer, clockwise rotation with wall kicks, soft/hard drop, level progression, 2D Classic mode toggle, and leaderboard submission.
2. **Cyber Pong VR (`/play/pong`):**
   - **True Stereoscopic 3D Corridor (`Pong3dEngine`):** 10-meter Z-depth neon tunnel (`Z = -2.2m` to `-12.2m`) with a **see-through foreground cyan energy shield**, dynamic Z-depth tracking slice frame, predicted landing target reticle, 6-sphere 3D comet trail, expanding 3D impact shockwaves, and intuitive aiming via **Mouse/Touch pointer, WebXR Laser Controllers, or WASD/Arrows**.
   - **Modes:** **VR 3D Corridor** and **2D Classic**, **1P vs Adaptive AI** and **2P Local**, rally combo counter, first-to-7 match rules, and leaderboard submission.
3. **Procedural Synthwave Music & Spatial Stereo SFX (`SoundService`):**
   - Zero-dependency **Web Audio API** synthesizer with ambient synthwave arpeggio + sub-bass loop, stereo-panned (`StereoPannerNode`) spatial arcade SFX, persistent top-bar `Music ON/OFF` & `SFX ON/OFF` controls, and `prefers-reduced-motion` accessibility support.

## Local Development

```bash
# 1. Start the GraphQL server (in VRMiniGameServer)
npm install
npm run dev   # http://localhost:3333/graphql

# 2. Start the Angular 19 client (in VRMiniGamesClient)
npm install
npm start     # http://localhost:4200
```

## Verification & Build

```bash
npm run typecheck # Strict TypeScript check
npm test          # Vitest unit tests for Tetris & Pong engines
npm run build     # Production Angular build (dist/vr-mini-games-client/browser)
```
