# A-Blast v3 design

Player feedback on v2: same scenery throughout, same gun model for every weapon, a long and almost
tedious walk after the frantic v1, HUD should feel like a helmet visor, bosses are no threat, always the
same music, and nobody notices that the game has been won.

## Campaign
Three sectors of three waves (warm-up, crowd, boss). Each sector has its own sky, props, neon accent and
music. Between sectors the platform jumps to the next place.

| Sector | Waves | New enemy | Boss |
|---|---|---|---|
| 1 Neon Orbit | 1-3 | scout, striker | Brute (2 phases) |
| 2 Ember Foundry | 4-6 | heavy, diver (kamikaze) | Warden (shield nodes every phase, 3 phases) |
| 3 Hive Reef | 7-9 | all mixed | Hive Mother (summons, 3 phases) |

## Pacing
Enemies arrive in squads of three and a nearly empty field calls the next squad at once. The balance bot
in `ablast-balance.spec.ts` sees 0.8 to 2.5 enemy shots per second; with the same bot v1 went past 4 and v2
stayed under 1. Shield is 8 segments with 0.7 s of grace after a hit.

## Boss attacks
Every attack asks for a different reaction, named on the visor: `burst` keep moving, `wall` sidestep or
duck into the gap, `ring` hold still, `fan` shoot it down, `scouts` / `divers` pick targets. Cycles and HP
thresholds live in `ablast-bosses.ts`.

## Ending
Killing the last boss gives slow motion and 3.6 s of chained explosions before the `victory` status, then
a mission report with fireworks and its own music. Triggers are ignored for a few seconds so a burst that
was still being fired cannot skip it.
