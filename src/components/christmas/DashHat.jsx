import './DashHat.css'

// Dash's winter hat: a knitted bobble hat in pixel art, on the same grid as
// his own drawing (one square here is one of his pixels). It is a child of his
// sprite, so it moves, mirrors, bobs and hops with him and goes when he goes;
// DashHat.css says where his head is in each row of his sheet.
//
// A hat and not a scarf: most of his poses are seen from above, where his head
// hides his neck.

const MAP = [
  '.....KKKKK.....',
  '....KWWWWWK....',
  '....KWWSWSK....',
  '.....KSSSK.....',
  '....KKKKKKK....',
  '...KBBBBBBBK...',
  '..KBGBGBGBGBK..',
  '..KBBBBBBBBBK..',
  '.KDBGBGBGBGBDK.',
  '.KWWWWWWWWWWWK.',
  '.KSWSWSWSWSWSK.',
  '..KKKKKKKKKKK..',
]
const INK = { K: '#1c1917', W: '#F6EFDD', S: '#CDBF9C', B: '#8B2635', D: '#5E1522', G: '#1B4332' }

// Runs of one colour along a row become one rectangle each.
const rects = []
MAP.forEach((row, y) => {
  let x = 0
  while (x < row.length) {
    const c = row[x]
    let end = x
    while (row[end + 1] === c) end++
    if (c !== '.') rects.push({ x, y, w: end - x + 1, c })
    x = end + 1
  }
})

export default function DashHat() {
  return (
    <svg className="dash-hat" viewBox="0 0 15 12" shapeRendering="crispEdges" aria-hidden="true" focusable="false">
      {rects.map((r) => (
        <rect key={`${r.x},${r.y}`} x={r.x} y={r.y} width={r.w} height="1" fill={INK[r.c]} />
      ))}
    </svg>
  )
}
