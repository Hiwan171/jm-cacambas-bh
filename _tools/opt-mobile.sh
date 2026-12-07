#!/bin/bash
# The light set for phones (web/public/models/m/, chosen by modelUrl in web/src/scene/bytes.ts):
# half the triangles, 512 px textures, meshopt. Run from the project root after changing a model in web/public/models.
set -e
cd "$(dirname "$0")/.."
GT="npx --prefix _tools gltf-transform"
SRC=web/public/models
OUT=web/public/models/m
TMP=_glb/mtmp
mkdir -p "$OUT" "$TMP"
lite () { # name ratio error
  $GT weld "$SRC/$1.glb" "$TMP/$1.w.glb"
  $GT simplify "$TMP/$1.w.glb" "$TMP/$1.s.glb" --ratio "$2" --error "$3"
  $GT resize "$TMP/$1.s.glb" "$TMP/$1.r.glb" --width 512 --height 512
  $GT webp "$TMP/$1.r.glb" "$TMP/$1.p.glb" --quality 80
  $GT meshopt "$TMP/$1.p.glb" "$OUT/$1.glb" --level high
  rm -f "$TMP/$1".?.glb
  echo "$1: $(stat -c%s "$SRC/$1.glb") -> $(stat -c%s "$OUT/$1.glb")"
}
for n in body cacamba arms leg fachada porta caixa-porta placa poste; do lite "$n" 0.5 0.002; done
# the wheels are small on screen: cut harder
for n in wheel dual; do lite "$n" 0.2 0.012; done
