#!/bin/bash
set -e
cd "c:/Users/User/Desktop/jm"
GT="npx --prefix _tools gltf-transform"
opt () { # src name ratio
  echo ">> $2"
  $GT weld "$1" "_glb/$2.w.glb"
  $GT simplify "_glb/$2.w.glb" "_glb/$2.s.glb" --ratio $3 --error 0.002
  $GT resize "_glb/$2.s.glb" "_glb/$2.r.glb" --width 1024 --height 1024
  $GT webp "_glb/$2.r.glb" "_glb/$2.p.glb" --quality 82
  $GT meshopt "_glb/$2.p.glb" "_glb/$2.glb" --level medium
  rm -f _glb/$2.w.glb _glb/$2.s.glb _glb/$2.r.glb _glb/$2.p.glb
  ls -la "_glb/$2.glb"
}
opt "Meshy_AI_Isolated_3D_product_render_of_a_single_20261202_texture (1).glb" d_single1 0.4
opt "Meshy_AI_Isolated_3D_product_render_of_a_pair_of_20261202_texture.glb" c_pair 0.15
opt "Meshy_AI_Isolated_3D_product_render_of_an_empty_20261202_texture.glb" f_empty 0.1
opt "Meshy_AI_Isolated_3D_product_render_of_a_long_red_20261202_texture.glb" b_longred 0.07
opt "Meshy_AI_Isolated_3D_product_render_of_a_single_20261202_texture.glb" e_single 0.03
opt "Meshy_AI_Isolated_3D_product_render_of_a_heavy_20261202_texture.glb" a_heavy 0.025
echo DONE
