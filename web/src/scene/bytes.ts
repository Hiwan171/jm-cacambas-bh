// The bytes of each model file, fetched once for the whole page, whoever asks first: the idle-time prefetch
// (motion/preload.ts) or a scene being built (scene/models.ts). No three.js here: the page can use it before the
// 3D code is loaded.
const files = new Map<string, Promise<ArrayBuffer>>();

// Phones get the light set (models/m/: half the triangles, 512 px textures, about 40% fewer bytes): decided once
// per page load, so every scene of a visit uses the same files (and the prefetch fetches the ones they will ask for)
let lite: boolean | null = null;
/** The URL of a model, the light version on phones. */
export function modelUrl(base: string, name: string) {
  if (lite === null) lite = matchMedia('(max-width: 767px)').matches;
  return `${base}models/${lite ? 'm/' : ''}${name}.glb`;
}

export function modelFile(url: string, low = false) {
  let p = files.get(url);
  if (!p) {
    p = fetch(url, (low ? { priority: 'low' } : {}) as RequestInit).then((r) => {
      if (!r.ok) throw new Error(`${r.status} ${url}`);
      return r.arrayBuffer();
    });
    p.catch(() => files.delete(url)); // a later ask tries again
    files.set(url, p);
  }
  return p;
}

/** Once parsed, the bytes are not needed any more (the parse is cached): keep only the fact that it is done. */
export function releaseModelFile(url: string) {
  if (files.has(url)) files.set(url, Promise.resolve(new ArrayBuffer(0)));
}
