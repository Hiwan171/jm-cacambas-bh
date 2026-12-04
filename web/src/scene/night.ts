// Kept apart from truck.ts (no three.js here): the page reads the timeline before the scene is loaded.
// Night (mode 'night', motion/shop.ts): progress h through the Zona Hipercentral
// (the story is ~300svh, like the other sections: the quiet parts, dusk and the wait, are short and overlap the
// camera's moves; the door and the delivery keep their time)
export const NIGHT = {
  dusk: [0, 0.1] as [number, number], // day → night
  wait: [0.1, 0.3] as [number, number], // the clock runs to 20 hr (set by the page)
  close: [0.3, 0.45] as [number, number], // the door comes down, the lights go off, the sign turns
  deliver: [0.45, 0.78] as [number, number], // p 0 → P_DELIVERED
  rule: [0.78, 0.93] as [number, number], // square in front of the shop (its name), then in to the door (the rule)
  // the camera: A (the street) → B (the clock and the sign) → C (the door) → D (the delivery)
  camB: [0.03, 0.17] as [number, number],
  camC: [0.28, 0.36] as [number, number],
  camD: [0.44, 0.54] as [number, number],
};

// The way in (before the story): b 0..1 runs from the section's top entering the screen to BUILD.svh of locked
// scroll after it. On the page's own concreto (no edge): the street is laid right to left, the truck (it left
// Materiais to the left) drives in from the right on it, the block rises out of the ground like a scale model,
// the lamp, the clock and the sign land last, while the camera comes down from above to the street.
export const BUILD = {
  svh: 80, // locked scroll after the top reaches the top of the screen (svh)
  // (0 – ~0.25: Materiais' list leaves first, motion/carga.ts; the street only comes once the page is clear)
  road: [0.15, 0.52] as [number, number], // the street, then the sidewalk and the curb
  walk: [0.22, 0.6] as [number, number],
  truck: [0.34, 0.86] as [number, number],
  left: [0.36, 0.66] as [number, number],
  right: [0.42, 0.7] as [number, number],
  shop: [0.48, 0.8] as [number, number],
  lamp: [0.62, 0.84] as [number, number],
  clock: [0.78, 0.9] as [number, number],
  sign: [0.84, 1] as [number, number],
  crane: [0.64, 1] as [number, number], // the camera: from above (while it is built), down to the street
};
