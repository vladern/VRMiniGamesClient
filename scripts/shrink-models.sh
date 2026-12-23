#!/bin/sh
# Lighter textures and vertices for the characters, ships and guns. Positions stay as they are, because the games read them,
# and so do the names and the parts. Run it once on a freshly exported model: each pass loses a little quality.
#   scripts/shrink-models.sh COLOR_PX DETAIL_PX model.glb ...
set -e
color="$1"
detail="$2"
shift 2
tool() { npx --yes @gltf-transform/cli@4 "$@" >/dev/null; }
for file in "$@"; do
  work="$(mktemp -d)"
  tool resize "$file" "$work/a.glb" --width "$color" --height "$color"
  tool resize "$work/a.glb" "$work/b.glb" --width "$detail" --height "$detail" --pattern "{normal,orm,emit,emissive}"
  tool webp "$work/b.glb" "$work/c.glb" --quality 86
  tool quantize "$work/c.glb" "$work/d.glb" --pattern "{NORMAL,TEXCOORD_0,COLOR_0}" --quantize-normal 8 --quantize-texcoord 14
  mv "$work/d.glb" "$file"
  rm -r "$work"
done
