# Cyber Volley: Table Pong (design spec)

Cyber Volley is the classic two-paddle, one-ball game moved onto a physical table in VR.
The 2D view stays the classic side-on court (`PongEngine`); the 3D/VR view is replaced by
the table described here (`TablePongEngine`).

## Pillars
1. **Reads as the classic at a glance**: black court, white bar paddles, square ball,
   dashed center line, blocky score at the far end, full-width goals behind each paddle.
2. **Physical**: in a headset the paddle follows your hand over the table, like air hockey.
   How you move your hand at contact shapes the shot.
3. **Same shell**: hub, AI difficulties, online rooms, rematch, leaderboard and the 2D view
   keep working.

## Table and units
- Units are meters. Table space: origin at the table center, `x` to the right of the local
  player, `z` towards the local player. P1 (local) defends `z = +TABLE_HALF_L`, P2 defends
  `z = -TABLE_HALF_L`.
- `TABLE_HALF_W = 0.5`, `TABLE_HALF_L = 0.9` (1.0 m x 1.8 m table).
- Paddle: bar `PADDLE_LEN = 0.2` along x, `PADDLE_DEPTH = 0.03` along z.
- Each paddle moves freely in x and inside its own zone in z: from its goal line
  (`TABLE_HALF_L - 0.04`) up to `PADDLE_ZONE_DEPTH = 0.32` towards the center.
- Ball: square puck, `BALL_R = 0.022`, slides on the table (no height, no gravity).

## Rules
- First to `WIN_SCORE_TABLE = 7` wins.
- The ball leaves through the goal line behind a paddle: the other side scores.
- After a point the ball waits `SERVE_DELAY = 0.9 s` at the center, then serves towards the
  side that conceded, at `SERVE_SPEED` with a random angle within +-25 degrees.
- Side rails bounce the ball (event `wall`).

## Hitting
On contact (swept test in the paddle's frame, so a paddle pushed into the ball also hits):
- **Classic angle**: the hit offset along the paddle (-1 left edge, +1 right edge) maps to an
  outgoing angle of up to 55 degrees, as in the original.
- **Speed**: every return speeds the ball up by 4 %, capped at `MAX_SPEED`.
- **Push**: part of the paddle's speed towards the rival (`PUSH_TRANSFER`) is added to the ball, so
  the harder the push, the faster the ball. Above `SMASH_PADDLE_SPEED` the shot is tagged `smash`.
- **Sweep = CURVE**: sideways paddle speed above `CURVE_PADDLE_SPEED` gives the ball spin;
  spin bends its path (lateral acceleration) and decays over time. Tag `curve`.
- The outgoing angle is clamped so the ball always keeps at least 45 % of its speed along z
  (no endless rail-to-rail bounces).

## AI (P2)
- Tracks the predicted crossing x at its paddle line (rails reflected, spin ignored) once the
  ball is past its reaction line; otherwise drifts back to the center.
- Per-rally aiming error, speed and acceleration caps per difficulty (`chill`, `arcade`, `pro`).
- `missChance` per difficulty: some balls are misread on purpose (aim just past the paddle edge), so a
  steady player can win on every level; `chill` ~30 %, `arcade` ~17 %, `pro` ~7 % of incoming balls.
- `smashChance` per difficulty: some returns are pushed (smash) or swept (curve).

## Controls
- **Headset**: the paddle follows the controller that last pulled its trigger (right by
  default), projected onto the table (height ignored). When the hand is in front of or behind the
  paddle zone the mapping slides with it, so pushing forward works wherever the player stands. Grip recalibrates the table height to
  the hand. A / X pause, B / Y reset. Haptic pulse on every hit.
- **Desktop 3D view**: the mouse is ray-cast onto the table plane. Arrows / WASD move the
  paddle (left/right = x, up/down = z).
- **Mobile**: 2D classic by default; the 3D view takes touch drags like the mouse.

## Online
- Host is authoritative. Host sends `snap3d` (`TablePongSnapshot`); the guest applies it
  mirrored (`x -> -x`, `z -> -z`, P1 <-> P2) so both players see themselves at the near end.
- Guest sends its paddle in its own table space (`guestX`, `guestZ`); the host mirrors it.

## Later (phase 2, not in the first playable)
- Multiball and power-ups that spawn at the center line (wide paddle, slow ball, ghost ball).
- Classic-to-chaos mode: the longer the rally, the more color and effects.

## Engine API (`table-pong.engine.ts`)
Pure TypeScript, no DOM. Injectable `random()` for tests.
`step(dt, input?) -> TablePongEvent[]`, `stepLocalPaddle(dt, input)`, `setPaddleTarget(x, z)`,
`clearPaddleTarget()`, `setOpponentPaddle(x, z)`, `getState()`, `getSnapshot()`,
`applyMirroredHostSnapshot(snap)`, `syncMatchMeta(meta)`, `setMode`, `setDifficulty`,
`togglePause`, `reset`.
Events: `paddle-p1 | paddle-p2 | wall | score-p1 | score-p2` with `x`, `z`, `rally`, `shotTag`.
