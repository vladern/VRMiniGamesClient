#!/bin/sh
# Halves the weight of the large scenery models. Nothing to decode in the game: KHR_mesh_quantization is built into three.js.
# Only for scenery: it moves scale into the nodes, which would break models with moving parts or whose vertices the tests read.
#   scripts/blender/shrink-scenery.sh public/models/ablast/arena.glb ...
# blocks/roof.glb goes through scripts/models/lighten.mjs --far afterwards.
set -e
for file in "$@"; do
  work="$(mktemp -d)"
  npx --yes @gltf-transform/cli@4 prune "$file" "$work/a.glb"
  npx --yes @gltf-transform/cli@4 weld "$work/a.glb" "$work/b.glb"
  npx --yes @gltf-transform/cli@4 quantize "$work/b.glb" "$work/c.glb" --quantize-position 14 --quantize-normal 8 --quantize-color 8
  mv "$work/c.glb" "$file"
  rm -r "$work"
done
