// Serviços, in 3D (no three.js here: the page reads it before the scene loads). The hero's scene goes on through
// the section (motion/hero.ts): s 0..1 over the section's scroll. The caçamba painted in the Diferencial is the
// one the whole story follows: the truck backs up and hoists it, the camera rises over a scale-model street,
// 01 it is delivered at a house being renovated, 02 it stands there while the days pass and the rubble comes down
// the chute, 03 the truck takes it, full, to a licensed recycling yard and tips it out.
export const SVC = {
  svh: 540, // the section's length (svh; its first screen overlaps the Diferencial's last; CSS --svc-h); phones: svhMobile
  svhMobile: 470,
  pick1: [0.03, 0.15] as [number, number], // backs up, hoists the Diferencial's caçamba onto the bed
  drive1: [0.15, 0.27] as [number, number], // the street spreads out from under it, the house rises, the world goes by
  deliver1: [0.27, 0.38] as [number, number], // sets it down in front of the house, drives off
  days: [0.39, 0.53] as [number, number], // the days go by: the sun turns, the rubble fills it
  pick2: [0.53, 0.63] as [number, number], // backs up, hoists it, full
  drive2: [0.63, 0.74] as [number, number], // on to the yard (it rises ahead)
  dump: [0.74, 0.83] as [number, number], // sets it down at the pile and tips it out
  repick: [0.835, 0.875] as [number, number], // stands it back up, hoists it, empty
  leave: [0.87, 0.93] as [number, number], // drives off to the left (the camera stays)
  sink: [0.885, 0.955] as [number, number], // the street rolled up behind it, the yard back into the page, while
  // Materiais (pulled up over this end, see-through) brings its title in and its truck from the right
  // the page's text over it
  intro: [0, 0.14] as [number, number],
  cards: [[0.15, 0.39], [0.39, 0.54], [0.54, 0.835]] as [number, number][],
  statement: [0.825, 0.915] as [number, number],
  days_n: 5, // the days counted at the house
};
