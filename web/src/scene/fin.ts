// (no three.js here: motion/finale.ts reads it before the scene loads)
// Finale (mode 'final', motion/finale.ts): progress f through the last section (2.7 screens on desktop, 2.3 on
// phones). The delivery is the hero's, seen once already: here it is a short recap, and the contact holds still at
// the end (0.81 → 1) long enough to be read
export const FIN = {
  cards: (i: number): [number, number] => [0.04 + i * 0.04, 0.16 + i * 0.04], // each photo's fall (after the veil)
  crane: [0.31, 0.45] as [number, number], // top-down → over the loaded truck
  deliver: [0.45, 0.69] as [number, number], // p 0 → P_DELIVERED
  close: [0.65, 0.81] as [number, number], // in front of the caçamba's painted side
};
