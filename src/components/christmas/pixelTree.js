// Written by scripts/holiday/pack-pixel-tree.mjs from the drawings in
// `_source/Christmas tree/`. Do not edit by hand; run the script again.
import tree from '../../assets/christmas/pixel-tree.webp'
import sprites from '../../assets/christmas/pixel-sprites.webp'

export const PIXEL_TREE = {
  tree,
  width: 1040,
  height: 1604,
  sprites,
  atlas: [1024, 1659],
  // Each drawing in the atlas: x, y, width, height, in the tree's own pixels.
  at: {"star":[0,0,188,210],"bow":[192,0,188,184],"bells":[384,0,210,162],"snowflake":[598,0,162,188],"red":[764,0,162,210],"yellow":[0,214,162,210],"blue":[166,214,162,210],"sage":[332,214,162,210],"cane":[498,214,122,240],"gingerbread":[624,214,205,240],"stocking":[833,214,135,249],"dash":[0,467,210,267],"bulbYellow":[214,467,70,131],"bulbRed":[288,467,70,131],"bulbBlue":[362,467,70,131],"giftRed":[436,467,157,166],"giftGreen":[597,467,157,166],"giftBlue":[758,467,157,166],"ausss":[0,738,166,232],"wings":[170,738,169,232],"dashPlush":[343,738,175,232],"SCOPH":[522,738,166,232],"SCOME":[692,738,166,232],"SCORA":[0,974,169,232],"SCORP":[173,974,169,232],"SCOPE":[346,974,169,232],"SCORE":[519,974,166,232],"RSD":[689,974,166,232],"PNSD":[0,1210,169,232],"stethoscope":[173,1210,160,229],"coat":[337,1210,172,235],"kit":[513,1210,175,217],"badge":[692,1210,101,208],"PSD":[797,1210,162,210],"CBSD":[0,1449,162,210]},
}
