// Written by scripts/make-dash-sprites.mjs: the measures of Dash's sprite sheet,
// in the drawing's own pixels. Do not edit by hand; run the script again after
// the drawing changes.
export const DASH_SHEET = {
  src: '/assets/mascot/dash-sprites.png',
  cols: 4,
  rows: ["walkDown","walkUp","walkRight","idle","sleep","walkDownRight","walkUpRight"],
  cellW: 92,
  cellH: 74,
  // Per walking row, per pose: where each foot that touches down in that pose
  // lands, in the cell's own pixels.
  footfalls: {"walkDown":[[[27.5,48],[63.5,33.5]],[],[[28.5,33],[64.5,47]],[]],"walkUp":[[[27.5,32],[61.5,53]],[],[[31.5,53.5],[63.5,33.5]],[]],"walkRight":[[[27.5,54.5]],[],[[58.5,55.5]],[]],"walkDownRight":[[[41,58],[56,22]],[],[[31,46.5],[66,31]],[]],"walkUpRight":[[[36.5,20.5],[45.5,59]],[],[[24,38.5],[61,46.5]],[]]},
}
