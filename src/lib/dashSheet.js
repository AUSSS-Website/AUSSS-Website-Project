// Written by scripts/make-dash-sprites.mjs: the measures of Dash's sprite sheet,
// in the drawing's own pixels. Do not edit by hand; run the script again after
// the drawing changes.
import src from '../assets/mascot/dash-sprites.png'

export const DASH_SHEET = {
  src,
  // Poses in each row (some have fewer than walking).
  cols: 8,
  poses: {"walkDown":8,"walkUp":8,"walkRight":8,"idle":8,"sleep":4,"blink":4,"walkDownRight":8,"walkUpRight":8,"sit":4,"play":4,"jump":4},
  rows: ["walkDown","walkUp","walkRight","idle","sleep","blink","walkDownRight","walkUpRight","sit","play","jump"],
  cellW: 92,
  cellH: 74,
  // Per walking row, per pose: where each foot that touches down in that pose
  // lands, in the cell's own pixels.
  footfalls: {"walkDown":[[[63.5,40.5]],[],[[62.5,56.5]],[],[[28.5,40.5]],[],[[29.5,56.5]],[]],"walkUp":[[[32.5,59.5]],[],[[28.5,32.5]],[],[[61.5,59.5]],[],[[65.5,32.5]],[]],"walkRight":[[[28.5,56.5]],[],[[60.5,57.5]],[],[[36.5,54.5]],[],[[60.5,55.5]],[]],"walkDownRight":[[[28.5,52.5]],[],[[48.5,63.5]],[],[[42.5,46.5]],[],[[62.5,57.5]],[]],"walkUpRight":[[[45.5,63.5]],[],[[68.5,53.5]],[],[[28.5,60.5]],[],[[54.5,46.5]],[]]},
}
