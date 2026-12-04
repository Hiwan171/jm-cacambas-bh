#!/bin/bash
# The shop for the Zona Hipercentral scene (Meshy, 2026-12-04) → web/public/models, light enough for the web:
# weld, simplify to a target ratio, textures resized + WebP, meshopt. The normal map is kept (the slats' and
# the plaster's relief live there).
set -e
cd "c:/Users/User/Desktop/jm-cacambas-bh"
GT="npx --prefix _tools gltf-transform"
OUT="web/public/models"
opt () { # src name ratio tex
  echo ">> $2"
  $GT weld "$1" "_tools/$2.w.glb"
  $GT simplify "_tools/$2.w.glb" "_tools/$2.s.glb" --ratio $3 --error 0.004
  $GT resize "_tools/$2.s.glb" "_tools/$2.r.glb" --width $4 --height $4
  $GT webp "_tools/$2.r.glb" "_tools/$2.p.glb" --quality 82
  $GT meshopt "_tools/$2.p.glb" "$OUT/$2.glb" --level medium
  rm -f "_tools/$2.w.glb" "_tools/$2.s.glb" "_tools/$2.r.glb" "_tools/$2.p.glb"
  ls -la "$OUT/$2.glb"
}
opt "Meshy_AI_Front_three_quarter_view_of_a_single_20261204_texture.glb" fachada 0.05 1024
opt "Meshy_AI_Front_view_of_a_closed_steel_roll_up_20261204_texture.glb" porta 0.018 1024
opt "Meshy_AI_Three_quarter_view_of_a_horizontal_steel_20261204_texture.glb" caixa-porta 0.025 512
opt "Meshy_AI_Front_three_quarter_view_of_a_hanging_20261204_texture.glb" placa 0.03 512
opt "Meshy_AI_Three_quarter_view_of_a_single_Brazilian_20261204_texture.glb" poste 0.05 512
echo DONE
