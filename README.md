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

## Playable Minigames

1. **Neon Tetris (`/play/tetris`):**
   - 10×20 board, 7-bag tetromino randomizer, clockwise rotation with wall kicks, ghost piece projection, soft/hard drop, level progression, keyboard + mobile touch controls, and leaderboard submission.
2. **Cyber Pong (`/play/pong`):**
   - **1P vs Adaptive AI** and **2P Local Multiplayer** (`W/S` vs `↑/↓`), paddle angle deflection physics, rally combo counter, first-to-7 match rules, touch controls, and leaderboard submission.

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
