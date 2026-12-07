// One parse per model for the whole page: the hero, Materiais, the night shop, the finale and the pair all use
// the truck's parts and the caçamba. Each scene gets its own clone (its own objects to move) sharing the parsed
// geometry, materials and textures (three uploads them once per renderer).
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { modelFile, releaseModelFile } from './bytes';

let loader: GLTFLoader | null = null;
const cache = new Map<string, Promise<GLTF>>();

export function sharedLoader() {
  if (!loader) { loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder); }
  return loader;
}

/** The model's scene, cloned (the parse is shared). */
export async function loadModel(url: string) {
  if (!cache.has(url)) {
    const dir = url.slice(0, url.lastIndexOf('/') + 1);
    cache.set(url, modelFile(url)
      .then((b) => sharedLoader().parseAsync(b, dir))
      .then((g) => { releaseModelFile(url); return g; }));
  }
  const g = await cache.get(url)!;
  return { scene: g.scene.clone(true) };
}
