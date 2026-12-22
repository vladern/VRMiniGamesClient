# Third-party notices

Every third-party or generated resource shipped with this client, with its license and source.
Update this file whenever an asset, font or library is added or replaced.

Rule: every resource must be legally usable by this project without payment and without risk of a claim. That means open source,
a free license, or output of a tool whose terms let us use it. The tool itself does not need to be open source.

Last review: 2026-12-19.

## Fonts (self-hosted in `public/fonts/`)

The woff2 files are unmodified copies from the Fontsource npm packages (subsets `latin` and `latin-ext`),
except Dela Gothic One: it is cut down to the katakana (U+30A0-30FF) with fontTools `pyftsubset`.
Each folder includes the license text, `OFL.txt`, taken from [google/fonts](https://github.com/google/fonts/tree/main/ofl).

| Font | Weights | License | Package | Upstream |
| --- | --- | --- | --- | --- |
| Inter | 400, 600, 700 | SIL OFL 1.1 | `@fontsource/inter` 5.3.2 | https://github.com/rsms/inter |
| Lilita One | 400 | SIL OFL 1.1 | `@fontsource/lilita-one` 5.3.1 | https://github.com/google/fonts/tree/main/ofl/lilitaone |
| Dela Gothic One | 400 | SIL OFL 1.1 | `@fontsource/dela-gothic-one` 5.3.1 | https://github.com/syakuzen/DelaGothic |
| JetBrains Mono | 600, 700 | SIL OFL 1.1 | `@fontsource/jetbrains-mono` 5.3.1 | https://github.com/JetBrains/JetBrainsMono |

`<a-text>` labels inside the 3D scenes use Roboto (Apache-2.0, https://github.com/googlefonts/roboto-2), which A-Frame downloads from its own CDN.

## A-Blast

- Source: https://github.com/aframevr/a-blast
- License: MIT, Copyright © 2015-2016 A-Frame authors. Full text: [`public/ablast/LICENSE`](public/ablast/LICENSE)
- Soundtrack by José Manuel Pérez Paredes AKA [JosSs](https://soundcloud.com/josss-1/tracks)

The game in `src/components/pages/play/a-blast/` is based on A-Blast. These files come from it (models converted to `.glb`
with `scripts/convert_ablast_assets.py`):

- `public/ablast/sky.jpg`
- `public/ablast/sounds/*.ogg`
- `public/models/ablast/`: `enemy0.glb`, `enemy1.glb`, `enemy2.glb`, `enemy3.glb`, `gun.glb`, `border.glb`, `ring.glb`, `player-bullet.glb`, `enemy-bullet.glb`

## Libraries

Loaded at runtime from a CDN:

| Library | Version | License | Source |
| --- | --- | --- | --- |
| A-Frame (bundles three.js, also MIT) | 1.8.0 | MIT, Copyright © 2015-2024 A-Frame authors | https://github.com/aframevr/aframe |

Bundled in the build (the build writes their full license texts to `dist/vr-mini-games-client/3rdpartylicenses.txt`):

| Library | Version | License | Source |
| --- | --- | --- | --- |
| Angular (`@angular/*`) | 19.2 | MIT | https://github.com/angular/angular |
| RxJS | 7.8 | Apache-2.0 | https://github.com/ReactiveX/rxjs |
| tslib | 2.9 | 0BSD | https://github.com/microsoft/tslib |
| zone.js | 0.15 | MIT | https://github.com/angular/angular |

Development only, not shipped: Angular CLI and `@angular/build` (MIT), TypeScript (Apache-2.0), Vitest (MIT), `@types/node` (MIT).

## Made for this project

No third-party samples, meshes or textures.

| Files | How |
| --- | --- |
| `public/ablast/music/*.ogg` | Composed and synthesized by `scripts/generate_ablast_music.py` |
| `public/pocket-ace/{music,sounds}/*.ogg` | Composed and synthesized by `scripts/generate_pocket_ace_audio.py`; no samples |
| Cyber Blocks music (no file) | Composed for this project and synthesized at runtime with Web Audio by `src/components/pages/play/blocks/infrastructure/blocks-synth.ts` from the notes in `blocks-song.constants.ts`; no samples |
| `public/models/ablast/arena-{deck,rail,arch}.glb` | `scripts/generate_ablast_arena.py` |
| `public/favicon.{svg,ico}`, `public/apple-touch-icon.png`, `src/components/shared/brand-mark/` | The Nekovolt cat, drawn by hand as vector shapes for this project; `scripts/generate_favicon.py` makes the bitmap icons |
| `public/og-image.jpg` | The Nekovolt logo over the four game covers listed in this file |
| `public/models/blocks/{bar,corner,cross,cup,stair,flag-left,flag-right}.glb`, `next-hologram.glb` | `scripts/generate_blocks_pieces.py`, run with Blender (pieces: 5.3, pedestal: 4.5) |
| `public/models/pong/*.glb`, `public/models/shared/cyber-avatar.glb`, `public/models/blocks/telemetry-monolith.glb` | `scripts/generate_arcade_models.py` |
| `public/models/volley/volley-{table,paddle-cyan,paddle-pink,ball}.glb` | Modeled in Blender 4.5 for this project, to the game's exact sizes, following the Cyber Volley concept pictures listed under "AI-generated models" (made with Nano Banana, see below) |
| Cyber Volley crowd cheer (no file) | Synthesized at runtime with Web Audio by `src/shared/infrastructure/audio/web-audio-sound-player.ts` |
| `public/models/volley/volley-sign.glb` | Modeled in Blender 4.5 for this project: the CYBER VOLLEY letters were traced by hand as neon tubes (no font used), following the approved sign concept picture made with Nano Banana (see below) |
| `public/models/pocket-ace/*.glb` | Modeled part by part with own Blender 4.5 scripts, including the baked textures, which come from an own generated detail map. Scripts kept in `D:\AI\outputs\pocket-ace\v4` (`v2` for the charge, `v6` for scissor, sower, warden, mine, pod, plate, prism and reactor) on the author's PC. They follow concept pictures made on 2026-12-19 with Nano Banana 3 in Google AI Studio, under the Google terms below; prompts kept in `D:\AI\concepts\pocket-ace-*\*-prompts.md` |

## AI-generated images

Generated with FLUX.1-schnell (Apache-2.0, https://huggingface.co/black-forest-labs/FLUX.1-schnell) in a local ComfyUI
through `scripts/comfy_txt2img.py` (4 steps, 2048x1024), then finished with `scripts/build_ablast_neon_assets.py`:

| File | Seed | Prompt |
| --- | --- | --- |
| `public/ablast/sky-foundry.jpg` | 2 | 360 degree equirectangular panorama, view from low orbit above a dark volcanic planet, horizon exactly at the middle of the image, the lower half is black rock surface crossed by rivers of glowing orange lava and distant industrial forge lights, thin orange atmosphere glow along the horizon, the upper half is deep black space with small sharp stars and faint dark red dust, photorealistic, extremely detailed, no moon, no galaxy, no spaceship, no text |
| `public/ablast/sky-hive.jpg` | 2 | 360 degree equirectangular panorama, view from low orbit above an alien ocean planet at night, horizon exactly at the middle of the image, the lower half is a dark violet surface covered by a huge network of glowing magenta bioluminescent hexagonal reefs, thin bright magenta atmosphere glow along the horizon, the upper half is deep black space with small sharp stars and faint violet aurora curtains near the horizon, photorealistic, extremely detailed, no moon, no galaxy, no spaceship, no text |

## Trademarks

On 2026-12-18 the two games whose names used third-party trademarks were renamed to Cyber Blocks and Cyber Volley.
The old words remain only in internal identifiers (game ids, folders, class and asset names) and in the redirects
from the old `/play/...` paths. This project is not affiliated with the owners of any similar game.

## Images made with Google tools

Status: OK. [Google's terms](https://policies.google.com/terms) and the
[Gemini API terms](https://ai.google.dev/gemini-api/terms) claim no ownership of generated content and do not prohibit
commercial use of it. As with any image, the project stays responsible for respecting third-party rights. Terms checked on 2026-12-18.

| Files | Origin |
| --- | --- |
| `public/games/a-blast-vr.jpg` | Google image generation tools |
| `public/games/cyber-blocks.jpg` | Nano Banana 3 in Google AI Studio, 2026-12-23; prompts kept by the author in `portada-prompts.md` |
| `public/games/cyber-volley.jpg` | Nano Banana 3 in Google AI Studio, 2026-12-19; prompts kept in `D:\AI\concepts\volley-cover\volley-cover-prompts.md` on the author's PC |
| `public/games/pocket-ace.jpg` | Nano Banana 3 in Google AI Studio, 2026-12-23, from a capture of the game itself; prompts kept by the author in `pocket-ace-cover/portada-prompts.md` |
| `public/ablast/sky-orbit.jpg` | Nano Banana in Google AI Studio |

## AI-generated models

Status: OK. Each concept picture was made on 2026-12-18 with Nano Banana 3 (`gemini-nano-banana-3`) in Google AI Studio, under the
Google terms above. TRELLIS (https://github.com/microsoft/TRELLIS, MIT, commit 193e050, `TRELLIS-image-large` weights, MIT)
turned it into a mesh (seed 1; seed 2 for gun-rapid, 4 for gun-rail), using only its mesh decoder and FlexiCubes (Apache-2.0), without its non-commercial
rendering submodules. Blender 4.5 cleaned, reduced and baked it;
the guns also got their concept picture projected on both sides. Own scripts brightened the colors and lights.

| File | Concept prompt |
| --- | --- |
| `public/models/volley/volley-opponent-rigged.glb` | A friendly but competitive AI robot opponent for a futuristic arcade table game, shown only from the waist up as a bust with a clean flat cut base. Rounded-square head with a wide glossy black visor showing two simple square glowing hot pink (#ff2e97) pixel eyes and a small confident pixel smile, two short antenna fins. Compact torso with chunky rounded shoulders, dark navy and gunmetal hard-surface armor, hot pink neon seams, a glowing square pink core on the chest, small amber (#ffb703) details. Both arms separated from the body, bent forward with forearms level as if resting on a table in front of it, simple chunky hands, hands empty. Symmetrical, compact silhouette, few large clean shapes. No table. Original design. Single object, centered, full object visible with margin, three-quarter front view from slightly above, plain flat light-grey background, no ground shadow, no text, no logos, no other objects, even studio lighting, neon sci-fi arcade style, bold readable silhouette. Eyes and smile redrawn in Blender after TRELLIS; the right arm was split into shoulder, forearm and wrist nodes and the hand closed around the grip in Blender (`volley_robot_rig.py`). Served as `volley-opponent-rigged.glb`. |
| Cyber Volley table, paddles and ball (concepts only; the meshes were modeled by hand) | Prompts kept in `D:\AI\concepts\volley-{table,paddle,ball}\*-prompts.md` on the author's PC: a compact arcade table for a two-player paddle game (black surface, white side rails, dashed center line, cyan and pink ends), a white bar paddle with a grip handle, and a white cube ball with cyan edges, in the neon sci-fi arcade style. |
| Cyber Volley neon sign (concept only; the mesh was modeled by hand) | Prompt kept in `D:\AI\concepts\volley-sign\volley-sign-prompts.md` on the author's PC: a neon arcade sign reading CYBER VOLLEY, cyan and pink neon tubes on a dark frame with amber trims. |
| `public/models/ablast/drone.glb` | New separate image, a different enemy of the same faction and art style. Small agile flying robot drone: a smooth glossy dark navy sphere body, two sharp curved golden horns on top, angry glowing yellow-orange triangular eyes, a round glowing magenta disc on each side of the body, two short rigid dark fin wings at the sides, two small slim thruster arms hanging below with short solid yellow flame cones, thin glowing red panel seams. Simple clean shapes, few details. Single object, centered, full object visible with margin, three-quarter front view from slightly above, transparent background, no ground shadow, no text, even studio lighting, neon sci-fi arcade style, clean hard-surface shapes, bold silhouette, emissive accents. |
| `public/models/ablast/brute.glb` | Heavy armored flying robot enemy for an arcade VR shooter: a big squat round body like a rolling tank, thick layered gunmetal and dark navy armor plates with clear panel seams, two short thick curved golden horns, angry glowing orange slit eyes under a heavy brow plate, a round glowing magenta reactor core in the chest, two stubby cannon arms at the sides with glowing yellow muzzles, small rear stabilizer fins. Single object, centered, full object visible with margin, three-quarter front view from slightly above, transparent background, no ground shadow, no text, even studio lighting, neon sci-fi arcade style, clean hard-surface shapes, bold silhouette, emissive accents. |
| `public/models/ablast/warden.glb` | New separate image, a different enemy of the same faction and art style. Giant humanoid guardian mech boss: massive broad shoulders with huge rounded pauldrons, heavy layered gunmetal armor, small helmet head with two golden horn crests and glowing orange eyes, large round glowing violet reactor core in the chest, thick forearms ending in cannon fists, short sturdy legs, violet glowing seams. Standing in a symmetrical A-pose, arms away from the body. Single object, centered, full object visible with margin, three-quarter front view from slightly above, transparent background, no ground shadow, no text, even studio lighting, neon sci-fi arcade style, clean hard-surface shapes, bold silhouette, emissive accents. |
| `public/models/ablast/hive.glb` | New separate image, a different enemy of the same faction and art style. Giant mechanical spider queen boss: bulky gunmetal armored carapace, small head with two golden horns and a cluster of round glowing red eyes, a large round abdomen hanging below made of glowing orange-red hexagonal honeycomb cells, six thick segmented metal legs spread wide and clearly separated from each other, ending in claws. Single object, centered, full object visible with margin, three-quarter front view from slightly above, transparent background, no ground shadow, no text, even studio lighting, neon sci-fi arcade style, clean hard-surface shapes, bold silhouette, emissive accents. |
| `public/models/ablast/hive-pod.glb` | New separate image, a prop of the same faction and art style. Alien mechanical egg pod: an upright teardrop egg shape wrapped in thick overlapping dark gunmetal armor petals, opened at the front to show a bulging membrane of glowing magenta hexagonal cells, pointed tip on top, flat stable base. Simple clean shapes. Single object, centered, full object visible with margin, three-quarter front view from slightly above, transparent background, no ground shadow, no text, even studio lighting, neon sci-fi arcade style, clean hard-surface shapes, bold silhouette, emissive accents. |
| `public/models/ablast/asteroid.glb` | New separate image, a space prop for the same game. Chunky faceted asteroid: a compact irregular dark charcoal rock with large flat chiseled facets, a few wide deep cracks glowing with bright orange lava light. Natural rock only, no machinery, no horns, no eyes. Single object, centered, full object visible with margin, three-quarter front view from slightly above, transparent background, no ground shadow, no loose fragments, no text, even studio lighting, neon sci-fi arcade style, bold silhouette, emissive accents. |
| `public/models/ablast/gun-rail.glb` | New separate image, a player weapon for the same game. Futuristic toy-like sci-fi rail pistol: long slim barrel made of two parallel rails with glowing violet energy between them, compact dark gunmetal body, angled pistol grip with trigger guard, violet glowing accents. Single object, centered, full object visible with margin, exact side view, barrel pointing left, whole grip visible, no hands, transparent background, no ground shadow, no text, even studio lighting, neon sci-fi arcade style, clean hard-surface shapes, bold silhouette, emissive accents. |
| `public/models/ablast/gun-rapid.glb` | New separate image, a player weapon for the same game, matching the rail pistol. Futuristic toy-like sci-fi rapid-fire blaster pistol: short thick rotary barrel cluster with three barrels, compact boxy dark gunmetal body, round energy drum under the body, angled pistol grip with trigger guard, magenta glowing accents. Single object, centered, full object visible with margin, exact side view, barrel pointing left, whole grip visible, no hands, transparent background, no ground shadow, no text, even studio lighting, neon sci-fi arcade style, clean hard-surface shapes, bold silhouette, emissive accents. |
| `public/models/ablast/gun-spread.glb` | New separate image, a player weapon for the same game, matching the rail pistol. Futuristic toy-like sci-fi scatter blaster pistol: short wide flared bell muzzle like a blunderbuss, chunky rounded dark gunmetal body, angled pistol grip with trigger guard, golden yellow glowing accents and vents. Single object, centered, full object visible with margin, exact side view, barrel pointing left, whole grip visible, no hands, transparent background, no ground shadow, no text, even studio lighting, neon sci-fi arcade style, clean hard-surface shapes, bold silhouette, emissive accents. |
