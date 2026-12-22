# Nekovolt (VRMiniGamesClient)

Modern **Angular 22 (Standalone + Signals)** + **A-Frame 1.8.0 (WebXR)** arcade client paired with [VRMiniGameServer](https://github.com/vladern/VRMiniGameServer) — featuring **2 real playable 3D VR + PC minigames** (**Cyber Blocks** and **Cyber Volley**), Hexagonal separation of pure TypeScript game engines, live GraphQL leaderboards/rooms, and automatic offline fallback.

- **Live Demo (VR + PC):** https://nekovolt.vercel.app/
- **GraphQL API:** https://vr-mini-game-server.vercel.app/graphql

## Client–Server Communication Architecture

```mermaid
flowchart LR
  subgraph Client["VRMiniGamesClient (Angular 22 + Signals)"]
    UI["UI: hub and game pages"]
    Engines["Domain: pure TS game engines and rules"]
    UseCases["Application: account, scores, rooms, match"]
    Ports["Domain ports"]
    Adapters["Infrastructure: GraphQL, WebRTC, tabs, storage, audio"]

    UI --> Engines
    UI --> UseCases
    UseCases --> Ports
    Adapters -. implements .-> Ports
  end

  subgraph Server["VRMiniGameServer (GraphQL Yoga v5)"]
    API["POST /graphql · GET /health"]
    Resolvers["Games · Auth JWT · Leaderboards · Rooms"]
    API --> Resolvers
  end

  Adapters -- "GraphQL over HTTPS" --> API
```

The folders, the dependency rule and how to add a game are in [ARCHITECTURE.md](ARCHITECTURE.md).

## Playable Minigames & WebXR Features

1. **Cyber Blocks (`/play/blocks`):**
   - **Stereoscopic 3D VR Cockpit:** Recessed 3D voxel well with Z-layered depth relief (lit landing columns, locked stack, foreground emissive active piece), angled telemetry monolith, **spinning 3D Next-Piece hologram**, vertical hard-drop plasma beams, horizontal line-clear shockwaves, and 5-button WebXR laser-controller deck.
   - **Core Mechanics:** 12×16 board, own set of three- and five-cube pieces dealt from a shuffled bag, clockwise rotation with wall kicks, soft/hard drop, level progression, a single 3D view (fixed camera on PC and mobile), and leaderboard submission.
2. **Cyber Volley (`/play/volley`):**
   - **True Stereoscopic 3D Corridor (`Pong3dEngine`):** 10-meter Z-depth neon tunnel (`Z = -2.2m` to `-12.2m`) with a **see-through foreground cyan energy shield**, dynamic Z-depth tracking slice frame, predicted landing target reticle, 6-sphere 3D comet trail, expanding 3D impact shockwaves, and intuitive aiming via **Mouse/Touch pointer, WebXR Laser Controllers, or WASD/Arrows**.
   - **Modes:** **VR 3D Corridor** and **2D Classic**, **1P vs Adaptive AI** and **2P Local**, rally combo counter, first-to-7 match rules, and leaderboard submission.
3. **Procedural Synthwave Music & Spatial Stereo SFX (`WebAudioSoundPlayer`):**
   - Zero-dependency **Web Audio API** synthesizer with ambient synthwave arpeggio + sub-bass loop, stereo-panned (`StereoPannerNode`) spatial arcade SFX, persistent top-bar `Music ON/OFF` & `SFX ON/OFF` controls, and `prefers-reduced-motion` accessibility support.

## Local Development

```bash
# 1. Start the GraphQL server (in VRMiniGameServer)
npm install
npm run dev   # http://localhost:3333/graphql

# 2. Start the Angular 22 client (in VRMiniGamesClient)
npm install
npm start     # http://localhost:4200
```

## Verification & Build

```bash
npm run lint      # ESLint, including the architecture boundaries
npm run typecheck # Strict TypeScript check
npm test          # Vitest unit tests for engines, rules, use cases and adapters
npm run build     # Production build with prerendered pages, sitemap.xml and robots.txt (dist/vr-mini-games-client/browser)
```
