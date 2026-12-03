#!/bin/bash
cd "c:/Users/User/Desktop/jm"
GT="npx --prefix _tools gltf-transform"
opt () { # src name ratio tex
  echo ">> $2"
  $GT simplify "$1" "_glb2/$2.s.glb" --ratio $3 --error 0.02
  $GT resize "_glb2/$2.s.glb" "_glb2/$2.r.glb" --width $4 --height $4
  $GT webp "_glb2/$2.r.glb" "_glb2/$2.p.glb" --quality 80
  $GT meshopt "_glb2/$2.p.glb" "_glb2/$2.glb" --level medium
  rm -f _glb2/$2.s.glb _glb2/$2.r.glb _glb2/$2.p.glb
  ls -la "_glb2/$2.glb"
}
opt "Meshy_AI_Isolated_3D_product_render_of_a_single_20261202_texture (1).glb" leg 0.035 512
opt "Meshy_AI_Isolated_3D_product_render_of_a_pair_of_20261202_texture.glb" arms 0.035 512
opt "Meshy_AI_Isolated_3D_product_render_of_an_empty_20261202_texture.glb" cacamba 0.025 1024
opt "Meshy_AI_Isolated_3D_product_render_of_a_long_red_20261202_texture.glb" body 0.07 1024
opt "Meshy_AI_Isolated_3D_product_render_of_a_single_20261202_texture.glb" wheel 0.005 512
opt "Meshy_AI_Isolated_3D_product_render_of_a_heavy_20261202_texture.glb" dual 0.003 512
echo DONE
