// Written by scripts/make-dash-sprites.mjs: the measures of Dash's sprite sheet,
// in the drawing's own pixels. Do not edit by hand; run the script again after
// the drawing changes.
import src from '../assets/mascot/dash-sprites.png'

export const DASH_SHEET = {
  src,
  // Poses in each row (standing and sleeping have fewer than walking).
  cols: 8,
  poses: {"walkDown":8,"walkUp":8,"walkRight":8,"idle":8,"sleep":4,"blink":4,"walkDownRight":8,"walkUpRight":8},
  rows: ["walkDown","walkUp","walkRight","idle","sleep","blink","walkDownRight","walkUpRight"],
  cellW: 92,
  cellH: 74,
  // Per walking row, per pose: where each foot that touches down in that pose
  // lands, in the cell's own pixels.
  footfalls: {"walkDown":[[[63.5,34.5]],[],[[63.5,49]],[],[[27.5,34.5]],[],[[27.5,49]],[]],"walkUp":[[[30.5,52.5]],[],[[27.5,31]],[],[[61.5,52]],[],[[63.5,31]],[]],"walkRight":[[[29.5,54.5]],[],[[59.5,55.5]],[],[[36.5,52.5]],[],[[59.5,53.5]],[]],"walkDownRight":[[[56.5,23]],[],[[67,33.5]],[],[[31,48.5]],[],[[41.5,58.5]],[]],"walkUpRight":[[[24,37]],[],[[37,19.5]],[],[[46,58.5]],[],[[62.5,45]],[]]},
}
