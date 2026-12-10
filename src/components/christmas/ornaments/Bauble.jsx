import { useId } from 'react'
import { ETCHINGS } from './etchings.jsx'

// A blown-glass bauble, drawn to hang from the point it is placed at: a
// thread, a small brass cap with its loop, and the sphere. The glass is a
// body that goes from a pale top-left to a deep edge, a glow low on the far
// side where light comes through it, a curved highlight, and a thin rim of
// light opposite. An etching in gold sits in the middle.
//
// `colour` is any hex; a near-black one gets a champagne rim so it still
// reads on the dark page. Use inside an <svg>; the origin is the hang point.

const hexToRgb = (hex) => {
  const h = hex.replace('#', '')
  const n = parseInt(h.length === 3 ? h.replace(/./g, '$&$&') : h, 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}
const mix = (hex, to, k) => {
  const c = hexToRgb(hex)
  return `rgb(${c.map((v, i) => Math.round(v + (to[i] - v) * k)).join(' ')})`
}
export const lighten = (hex, k) => mix(hex, [255, 255, 255], k)
export const darken = (hex, k) => mix(hex, [0, 0, 0], k)
const luminance = (hex) => {
  const [r, g, b] = hexToRgb(hex).map((v) => v / 255)
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

export function Cap({ y = 5 }) {
  return (
    <>
      <circle cy={y - 1.6} r="2" fill="none" stroke="#C9A24D" strokeWidth="0.9" />
      <rect x="-3.1" y={y} width="6.2" height="4.6" rx="1" fill="#C9A24D" />
      <rect x="-3.1" y={y} width="2" height="4.6" rx="1" fill="#F6E4AE" opacity="0.8" />
      <rect x="1.4" y={y} width="1.7" height="4.6" rx="0.8" fill="#6B4C16" opacity="0.55" />
    </>
  )
}

// The highlight sits in a group of its own (.hol-spec): where a drawing follows
// the pointer (tilt.js) it slides across the glass, as a reflection would.
export default function Bauble({ colour, r = 12, etch, kind = 'glass', thread = 5 }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '')
  const cy = thread + 4 + r
  const veryDark = luminance(colour) < 0.03
  const body = veryDark ? lighten(colour, 0.12) : colour
  return (
    <g>
      <defs>
        <radialGradient id={`${id}b`} cx="0.34" cy="0.28" r="0.9">
          <stop offset="0" stopColor={lighten(body, kind === 'frost' ? 0.7 : 0.5)} />
          <stop offset="0.42" stopColor={body} />
          <stop offset="1" stopColor={darken(body, 0.62)} />
        </radialGradient>
        <radialGradient id={`${id}g`} cx="0.66" cy="0.74" r="0.42">
          <stop offset="0" stopColor={lighten(body, 0.45)} stopOpacity="0.6" />
          <stop offset="1" stopColor={lighten(body, 0.45)} stopOpacity="0" />
        </radialGradient>
      </defs>
      <line y2={thread} stroke="#C9A24D" strokeWidth="0.6" />
      <Cap y={thread} />
      <circle cy={cy} r={r} fill={`url(#${id}b)`} />
      <circle cy={cy} r={r} fill={`url(#${id}g)`} />
      {kind === 'brushed' && (
        <g stroke="#fff" strokeOpacity="0.16" strokeWidth="0.4" fill="none">
          {[-0.5, -0.2, 0.1, 0.4, 0.65].map((k) => (
            <path key={k} d={`M${-r * Math.sqrt(1 - k * k)} ${cy + r * k}Q0 ${cy + r * k + 2.4} ${r * Math.sqrt(1 - k * k)} ${cy + r * k}`} />
          ))}
        </g>
      )}
      {kind === 'frost' && (
        <g fill="#fff" opacity="0.7">
          {[[-4, 3], [3, -2], [5, 5], [-1, 7], [-6, -3], [1, 2]].map(([x, y]) => (
            <circle key={`${x}${y}`} cx={(x * r) / 12} cy={cy + (y * r) / 12} r="0.5" />
          ))}
        </g>
      )}
      {etch && ETCHINGS[etch] && (
        <g
          transform={`translate(0 ${cy + r * 0.06}) scale(${r / 15})`}
          fill="none"
          stroke="#F3DDA0"
          strokeOpacity="0.9"
          strokeWidth="1.15"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          {ETCHINGS[etch]}
        </g>
      )}
      {/* The rim of light on the far side, and the window's reflection. */}
      <path
        d={`M${r * 0.52} ${cy + r * 0.8}A${r} ${r} 0 0 0 ${r * 0.96} ${cy + r * 0.16}`}
        fill="none"
        stroke="#fff"
        strokeOpacity="0.4"
        strokeWidth="0.8"
        strokeLinecap="round"
      />
      <g className="hol-spec">
      <ellipse
        cx={-r * 0.4}
        cy={cy - r * 0.44}
        rx={r * 0.3}
        ry={r * 0.15}
        fill="#fff"
        opacity="0.82"
        transform={`rotate(-38 ${-r * 0.4} ${cy - r * 0.44})`}
      />
      <circle cx={-r * 0.62} cy={cy - r * 0.08} r={r * 0.06} fill="#fff" opacity="0.6" />
      </g>
      {veryDark && <circle cy={cy} r={r - 0.4} fill="none" stroke="#D8BE7A" strokeOpacity="0.75" strokeWidth="0.8" />}
    </g>
  )
}
