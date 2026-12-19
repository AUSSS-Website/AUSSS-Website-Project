import { Fragment, useMemo, useRef } from 'react'
import { at, Cord, ofColour, sprite, useDrawnWidth, useShow } from './LightString.jsx'
import { hang, isLit, SHEET } from './lights.js'

// Small fairy lights along the footer's top edge: the drawing's two corner
// pieces, a bow with a strand hanging from it, and the string carried on
// between them in the same small bulbs. They blink with the header's show.

const { corners, small, smallHalo } = SHEET
const TIE = 4 // the row the corners' inner ends come in at
// The bulbs drawn into each corner piece: the middle of each, and its colour.
const IN_LEFT = [[5, 23, 0], [13, 32, 2], [3, 39, 1], [10, 46, 5], [18, 17, 1], [31, 17, 3], [43, 15, 5], [55, 14, 6]]
const IN_RIGHT = [[4, 14, 0], [16, 14, 1], [28, 17, 2], [41, 17, 3], [53, 23, 0], [45, 32, 5], [56, 39, 7], [49, 46, 6]]

export default function FooterGarland({ leaving }) {
  const ref = useRef(null)
  const w = useDrawnWidth(ref)
  const step = useShow()
  const between = Math.max(0, w - corners.w * 2)
  const line = useMemo(() => hang(between, { depth: 7, swag: 60, perSwag: 4, top: 1 }), [between])
  const right = w - corners.w
  const bulbs = between > 24 ? line.bulbs : []
  const glows = [
    ...IN_LEFT.map(([x, y, c]) => [x, y, c]),
    ...bulbs.map((b) => [corners.w + b.x, TIE + b.y + 6, b.colour]),
    ...IN_RIGHT.map(([x, y, c]) => [right + x, y, c]),
  ]
  const lit = (i) => !leaving && isLit(i, step)

  return (
    <div ref={ref} className="hol-garland hol-piece" aria-hidden="true">
      {w > 0 && (
        <>
          {glows.map(([x, y, c], i) => (
            <span key={i} className="hol-px hol-glow" data-lit={lit(i)} style={{ ...at(x - 8, y - 8), ...ofColour(smallHalo, c) }} />
          ))}
          {bulbs.map((b, i) => (
            <span
              key={i}
              className="hol-px"
              style={{ ...at(corners.w + b.x - 2, TIE + b.y + 1), ...ofColour(small, b.colour, lit(IN_LEFT.length + i) ? small.on : small.off) }}
            />
          ))}
          {between > 24 && (
            <div className="hol-px" style={at(corners.w, TIE)}>
              <Cord line={line} width={between} height={12} thick={0} />
            </div>
          )}
          {[[0, corners.left], [right, corners.right]].map(([x, from]) => (
            <Fragment key={from}>
              <span className="hol-px hol-day" style={{ ...at(x, 0), ...sprite({ ...corners, x: from }) }} />
              <span className="hol-px hol-night" style={{ ...at(x, 0), ...sprite({ ...corners, x: from, y: corners.night }) }} />
            </Fragment>
          ))}
        </>
      )}
    </div>
  )
}
