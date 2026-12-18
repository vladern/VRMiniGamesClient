# Third-party notices

Every third-party or generated resource shipped with this client, with its license and source.
Update this file whenever an asset, font or library is added or replaced.

Last review: 2026-12-18.

## Fonts (self-hosted in `public/fonts/`)

The woff2 files are unmodified copies from the Fontsource npm packages (subsets `latin` and `latin-ext`).
Each folder includes the license text, `OFL.txt`, taken from [google/fonts](https://github.com/google/fonts/tree/main/ofl).

| Font | Weights | License | Package | Upstream |
| --- | --- | --- | --- | --- |
| Chakra Petch | 600, 700 | SIL OFL 1.1 | `@fontsource/chakra-petch` 5.3.1 | https://github.com/m4rc1e/Chakra-Petch |
| Inter | 400, 600, 700 | SIL OFL 1.1 | `@fontsource/inter` 5.3.2 | https://github.com/rsms/inter |
| JetBrains Mono | 600, 700 | SIL OFL 1.1 | `@fontsource/jetbrains-mono` 5.3.1 | https://github.com/JetBrains/JetBrainsMono |

`<a-text>` labels inside the 3D scenes use Roboto (Apache-2.0, https://github.com/googlefonts/roboto-2), which A-Frame downloads from its own CDN.

## A-Blast

- Source: https://github.com/aframevr/a-blast
- License: MIT, Copyright © 2015-2016 A-Frame authors. Full text: [`public/ablast/LICENSE`](public/ablast/LICENSE)
- Soundtrack by José Manuel Pérez Paredes AKA [JosSs](https://soundcloud.com/josss-1/tracks)

The game in `src/app/games/ablast/` is based on A-Blast. These files come from it (models converted to `.glb`
with `scripts/convert_ablast_assets.py`):

- `public/ablast/sky.jpg`
- `public/ablast/sounds/*.ogg`
- `public/models/ablast/`: `enemy0.glb`, `enemy1.glb`, `enemy2.glb`, `enemy3.glb`, `gun.glb`, `border.glb`, `ring.glb`, `player-bullet.glb`, `enemy-bullet.glb`

## Libraries

Loaded at runtime from a CDN:

| Library | Version | License | Source |
| --- | --- | --- | --- |
| A-Frame (bundles three.js, also MIT) | 1.7.0 | MIT, Copyright © 2015-2024 A-Frame authors | https://github.com/aframevr/aframe |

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
| `public/models/ablast/arena-{deck,rail,arch}.glb` | `scripts/generate_ablast_arena.py` |
| `public/favicon.ico` | Original VR visor icon drawn by `scripts/generate_favicon.py` |
| `public/models/pong/*.glb`, `public/models/shared/cyber-avatar.glb`, `public/models/tetris/telemetry-monolith.glb` | `scripts/generate_arcade_models.py` |

## AI-generated images

Generated with FLUX.1-schnell (Apache-2.0, https://huggingface.co/black-forest-labs/FLUX.1-schnell) in a local ComfyUI
through `scripts/comfy_txt2img.py` (4 steps unless noted), then finished with `scripts/build_ablast_neon_assets.py`
(skies, 2048x1024) or `scripts/build_covers.py` (covers, 1280x720, and the social image, 1376x768). The covers, the
social image and `sky-orbit.jpg` replaced earlier images made with Google tools on 2026-12-18.

| File | Seed | Prompt |
| --- | --- | --- |
| `public/games/cyber-blocks.jpg` | 21 (8 steps, img2img at denoise 0.85 over our own drawing from `scripts/build_covers.py layout`) | Neon arcade puzzle game scene, a tall rectangular glass well with a fine grid, framed by glowing cyan and magenta neon tubes, glossy translucent glass cubes glowing cyan, magenta, violet, blue and amber falling inside and stacked at the bottom, a cyan light beam, violet neon columns, reflective black grid floor, volumetric light, glossy 3D render, sharp details, no text, no letters, no logos, no people |
| `public/games/cyber-volley.jpg` | 13 | First person view down a long dark neon court, cyan glowing floor on the left side and magenta glowing floor on the right side, thin neon lines along the edges, one round golden plasma ball with a long fiery tail flying at the center of the image, one large transparent glowing cyan oval paddle in the foreground at the bottom center, a glowing violet arch at the far end, black background with a dark city skyline, glossy 3D render, sharp details, no text, no letters, no logos, no people |
| `public/games/a-blast-vr.jpg` | 14 | First person view from an open round space station deck with cyan neon railing, two futuristic dark metal blaster pistols at the bottom left and bottom right shooting thin cyan laser beams toward the center, seven floating spherical black robot drones, each one a round ball with two short curved orange horns and two glowing amber eyes and small orange thruster flames, the middle drone bursting in a ring of orange sparks, starry black space and the cyan glowing edge of a planet behind, glossy 3D render, sharp details, no text, no letters, no logos, no people |
| `public/og-image.jpg` | 12 (title added with Chakra Petch by `scripts/build_covers.py og`) | A dark neon arcade scene, on the left a futuristic black VR headset with cyan neon edges floating above a glowing round platform, colorful glass cubes in cyan, magenta, violet and amber and one golden fireball with a tail orbiting around it, the right side of the image is plain dark navy background, faint perspective grid floor, glossy 3D render, sharp details, no text, no letters, no logos, no people |
| `public/ablast/sky-orbit.jpg` | 11 (`--stars 5200 --gain 1.6 --level-horizon`) | 360 degree equirectangular panorama, view from low orbit above an alien ocean planet at night, horizon exactly at the middle of the image, the lower half is dark teal ocean with brown desert islands covered by golden networks of city lights and faint clouds, thin bright cyan atmosphere glow along the horizon, the upper half is deep black space with small sharp stars, photorealistic, extremely detailed, no moon, no galaxy, no spaceship, no text |
| `public/ablast/sky-foundry.jpg` | 2 | 360 degree equirectangular panorama, view from low orbit above a dark volcanic planet, horizon exactly at the middle of the image, the lower half is black rock surface crossed by rivers of glowing orange lava and distant industrial forge lights, thin orange atmosphere glow along the horizon, the upper half is deep black space with small sharp stars and faint dark red dust, photorealistic, extremely detailed, no moon, no galaxy, no spaceship, no text |
| `public/ablast/sky-hive.jpg` | 2 | 360 degree equirectangular panorama, view from low orbit above an alien ocean planet at night, horizon exactly at the middle of the image, the lower half is a dark violet surface covered by a huge network of glowing magenta bioluminescent hexagonal reefs, thin bright magenta atmosphere glow along the horizon, the upper half is deep black space with small sharp stars and faint violet aurora curtains near the horizon, photorealistic, extremely detailed, no moon, no galaxy, no spaceship, no text |

## Trademarks

On 2026-12-18 the two games whose names used third-party trademarks were renamed to Cyber Blocks and Cyber Volley.
The old words remain only in internal identifiers (game ids, folders, class and asset names) and in the redirects
from the old `/play/...` paths. This project is not affiliated with the owners of any similar game.

## Pending replacement

These do not meet the project's rule of using only open source or freely licensed resources yet.

| Files | Origin | Plan |
| --- | --- | --- |
| `public/models/tetris/pieza-*.glb`, `next-hologram.glb`; `public/models/ablast/{drone,brute,warden,hive,hive-pod,asteroid,gun-rail,gun-rapid,gun-spread}.glb` | image-to-3D, whose license excludes the EU | Replace with models made by an open tool |
