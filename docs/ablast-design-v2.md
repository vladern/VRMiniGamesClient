# A-Blast v2 — Difficulty curve, bosses and weapons

Status: implemented (increments 1-5 below); pending a play test on Quest.

## 1. Why the current curve feels abrupt

Today (`ablast.engine.ts`, `spawnWave`) every wave spawns `3 + 2·wave` enemies **at once**, and every
enemy fires on its own timer. Several things change on the same wave:

| Wave | Enemies on field | New element | Approx. enemy shots/s |
| ---- | ---------------- | ----------- | --------------------- |
| 1    | 5                | scouts      | ~1.2                  |
| 2    | 7                | strikers    | ~1.9                  |
| 3    | 9                | heavies (fast 6.5 m/s shots) | ~2.7 |
| 4    | 11               | –           | ~3.3                  |
| 5    | 13 + boss        | boss        | ~4.2                  |

Problems: incoming fire grows ~3.5× in four waves, a new enemy type appears every wave, shields never
come back, and there is no breather. (Shots/s are estimates from
the enemy counts and intervals, not measured play data.)

## 2. New curve: 10 waves, one new idea at a time

Rules the engine enforces (pure data in `domain/ablast-waves.ts`):

- **Trickle spawns**: a wave has a `total` and a `field` limit (max enemies alive). Enemies enter
  one by one (`spawnGap` ≈ 0.9 s) until `total` is reached.
- **Fire budget**: at most `maxEnemyShots` enemy bullets alive at once. An enemy whose timer expires
  while the budget is full waits ~0.4 s and retries (it keeps charging, so the tell stays honest).
- **Global scalars per wave**: `fireRate` (multiplies shoot intervals) and `shotSpeed`
  (multiplies enemy bullet speed) rise slowly from 0.75 → 1.15.
- **Breather**: 2.5 s between waves with the banner, and **+1 shield** after every cleared wave
  (cap 5). Boss waves restore +2.
- **One new thing per wave**: a new enemy type, a boss, or a new weapon drop — never two.

| Wave | Total | Field | Composition                    | fireRate | shotSpeed | Max shots | New            |
| ---- | ----- | ----- | ------------------------------ | -------- | --------- | --------- | -------------- |
| 1    | 4     | 3     | 4 scouts                       | 0.75     | 0.80      | 2         | –              |
| 2    | 6     | 4     | 6 scouts                       | 0.80     | 0.85      | 3         | SPREAD drop    |
| 3    | 7     | 4     | 5 scouts, 2 strikers           | 0.85     | 0.90      | 3         | strikers       |
| 4    | 8     | 5     | 4 scouts, 4 strikers           | 0.90     | 0.92      | 3         | RAPID drop     |
| 5    | boss  | –     | **WARDEN** + 3 shield nodes    | 0.90     | 0.95      | 5         | boss 1         |
| 6    | 8     | 5     | 4 scouts, 3 strikers, 1 heavy  | 0.95     | 1.00      | 4         | heavies        |
| 7    | 9     | 5     | 3 scouts, 4 strikers, 2 heavy  | 0.98     | 1.03      | 4         | RAIL drop      |
| 8    | 9     | 5     | 3 scouts, 4 strikers, 2 heavy  | 1.00     | 1.05      | 5         | –              |
| 9    | 10    | 5     | 3 scouts, 4 strikers, 3 heavy  | 1.03     | 1.07      | 4         | –              |
| 10   | boss  | –     | **HIVE MOTHER** (summons scouts) | 1.08   | 1.10      | 6         | boss 2         |

Numbers were tuned with `ablast-balance.spec.ts`: a mediocre stationary bot (one shot every 0.7 s,
half of them miss) faces ~0.1 → 0.2 → 0.3 → 0.4 → 0.7 → 0.7 → 0.9 enemy shots/s over the normal
waves, i.e. a steady ramp with no wall. The spec fails if two consecutive waves jump by > 0.3 shots/s.

Peak fire pressure is capped by `Max shots`, so wave 9 is harder than wave 5 but never a wall.
`maxWaves` stays configurable for tests; waves past the table repeat the last normal wave.

## 3. Weapons

The gun model, muzzle/aim children and `updateMatrixWorld(true)` path stay untouched. A weapon only
changes **what the engine spawns** for one trigger pull and the cooldown the page uses.

| Weapon | Cooldown | Bolts per pull | Damage | Speed | Special                         | Colour   |
| ------ | -------- | -------------- | ------ | ----- | ------------------------------- | -------- |
| PULSE  | 0.16 s   | 1              | 1      | 32    | default, infinite               | cyan     |
| SPREAD | 0.30 s   | 3 (±8° fan)    | 1      | 30    | great vs swarms & shots         | amber    |
| RAPID  | 0.08 s   | 1              | 1      | 36    | thin bolts                      | magenta  |
| RAIL   | 0.50 s   | 1              | 4      | 60    | pierces enemies and enemy shots | white/violet |

**Getting weapons**: some kills drop a **weapon core** (a floating holographic crate) that drifts
toward the player for 8 s. Shoot it to equip that weapon for **12 s**; then PULSE returns.
Drops are deterministic so the curve is testable: the wave table names which weapon can drop and how
often (`dropEvery`: every Nth kill of that wave), with at most one core floating at a time. Shield
nodes and minions count as kills.

HUD: weapon name + remaining time; VR HUD line shows `WEAPON RAIL 7s`. Muzzle flash takes the weapon
colour so the player can tell in VR without reading.

## 4. Bosses

Both bosses have a big hit radius, an HP bar in the page and their HP in the VR HUD, and a second phase
driven by an HP threshold (`boss-phase` event). Killing one destroys its nodes/minions, gives +2 shield
and fires `boss-kill` (sounds + haptic pulse on both hands).

### WARDEN (wave 5, HP 24, phase 2 at 50 %)
- Drifts sideways in front of the player (z = −8.5).
- **Shield nodes**: 3 `node` enemies (HP 2) orbit it. While any lives the Warden is **invulnerable**:
  bolts splash on a violet bubble (`boss-deflect`). Nodes respawn once, in phase 2.
- Attack: aimed 3-shot fan (20° total) every 2.6 s; phase 2: 5 shots (36°) every 2.2 s.
- Two scouts join during the fight.

### HIVE MOTHER (wave 10, HP 36, phase 2 at 40 %)
- Wide horizontal sweep at z = −9.5.
- **Summons** 2 scouts every 7 s (phase 2: 5 s), max 4 alive.
- **Ring** of 10 slow shots every 5 s (phase 2: 14 every 4 s) that opens to ~1.8 m around the player:
  holding still is safe, a careless sidestep is not. Ring shots are outside the fire budget.
- Aimed single shot every 1.8 s, which is what forces the player to move.

## 5. Engine shape (pure, testable)

- `domain/ablast-waves.ts`: `ABLAST_WAVES` table + `waveSpec(n)`, scalars. Pure data + lookups.
- `domain/ablast-weapons.ts`: `WEAPONS` table + `fanDirections(dir, count, fanDeg)`. Pure.
- `ablast.engine.ts`: spawn queue, fire budget, pickups (`AblastPickup[]` in state), weapon timer,
  boss AI (patterns, phases, invulnerability), new events: `pickup`, `weapon-expire`,
  `boss-deflect`, `boss-phase`, `boss-kill`.
- Page: renders pickups and bosses, weapon-tinted flash, uses `engine.fireCooldown()`.
- 2D canvas renderer draws the new types too.

## 6. Increments (one commit each, typecheck + tests + build green)

1. Docs (this file).
2. Smooth curve: wave table, trickle spawns, fire budget, scalars, shield regen, 10 waves.
3. Weapons: table, fan maths, pickups, weapon timer, HUD + flash colour.
4. Bosses: Warden + nodes, Hive Mother + minions, phases, HP bar.
5. Boss art: image-to-3D models, `verify_3d.py`, wired into `ablast-visuals.ts`.

## 7. To test on Quest

- Wave 1–4 should feel approachable; wave 9 busy but fair.
- Pickups reachable by shooting with the real controller aim (no aim changes made).
- Boss HP bar legible in VR; Warden invulnerability readable (deflect sparks).
- Frame rate with RAPID + many bolts (bolt count is capped by cooldown).
