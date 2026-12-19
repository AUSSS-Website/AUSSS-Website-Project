// Written by scripts/make-dash-sprites.mjs: Dash in his Christmas hat and
// jumper. Its cell and rows are the first eight of src/lib/dashSheet.js: he has
// no sitting, playing or jumping in these clothes. Do not edit by hand.
import src from '../../assets/christmas/dash-christmas.png'

export const DASH_CHRISTMAS = {
  src,
  rows: ["walkDown","walkUp","walkRight","idle","sleep","blink","walkDownRight","walkUpRight"],
  footfalls: {"walkDown":[[[63.5,38.5]],[],[[62.5,54.5]],[],[[28.5,38.5]],[],[[29.5,54.5]],[]],"walkUp":[[[32.5,56.5]],[],[[28.5,29.5]],[],[[61.5,56.5]],[],[[65.5,29.5]],[]],"walkRight":[[[27.5,56.5]],[],[[59.5,57.5]],[],[[35.5,54.5]],[],[[59.5,55.5]],[]],"walkDownRight":[[[28.5,52.5]],[],[[48.5,63.5]],[],[[42.5,46.5]],[],[[62.5,57.5]],[]],"walkUpRight":[[[45.5,63.5]],[],[[68.5,53.5]],[],[[28.5,60.5]],[],[[54.5,46.5]],[]]},
}
