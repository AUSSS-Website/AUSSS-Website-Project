import { useId } from 'react'
import { DASH_SHEET } from '../../../lib/dashSheet.js'
import { Cap } from './Bauble.jsx'

// The tree's ornaments that are not glass: brass, velvet, a pinecone, and a
// small Dash. Each hangs from its own origin, like a bauble.

// A brushed-gold disc with a number struck into it: the society's age.
export function Medallion({ text }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '')
  return (
    <g>
      <defs>
        <radialGradient id={`${id}m`} cx="0.36" cy="0.3" r="0.9">
          <stop offset="0" stopColor="#FFF3CF" />
          <stop offset="0.4" stopColor="#E2BF6B" />
          <stop offset="1" stopColor="#8A6A22" />
        </radialGradient>
      </defs>
      <line y2="5" stroke="#C9A24D" strokeWidth="0.6" />
      <Cap y={5} />
      <circle cy="24" r="15" fill={`url(#${id}m)`} />
      <g stroke="#fff" strokeOpacity="0.18" strokeWidth="0.4">
        {[-9, -5, -1, 3, 7, 11].map((y) => (
          <path key={y} d={`M${-Math.sqrt(225 - y * y)} ${24 + y}H${Math.sqrt(225 - y * y)}`} />
        ))}
      </g>
      <circle cy="24" r="12.4" fill="none" stroke="#7A5B1B" strokeOpacity="0.7" strokeWidth="0.7" />
      <circle cy="24" r="13.4" fill="none" stroke="#FFF3CF" strokeOpacity="0.55" strokeWidth="0.5" />
      <text
        y="29.6"
        textAnchor="middle"
        fontFamily='"Cormorant Garamond", Georgia, serif'
        fontSize="16.5"
        fontWeight="700"
        fill="#5C4210"
      >
        {text}
      </text>
      <text
        y="29"
        textAnchor="middle"
        fontFamily='"Cormorant Garamond", Georgia, serif'
        fontSize="16.5"
        fontWeight="700"
        fill="#FFF3CF"
        opacity="0.35"
      >
        {text}
      </text>
      <ellipse cx="-6" cy="15.5" rx="4.4" ry="1.8" fill="#fff" opacity="0.6" transform="rotate(-32 -6 15.5)" />
    </g>
  )
}

// The world in gold wire: IFMSA.
export function Globe() {
  return (
    <g>
      <line y2="5" stroke="#C9A24D" strokeWidth="0.6" />
      <Cap y={5} />
      <circle cy="22" r="12.5" fill="#F5B041" opacity="0.08" />
      <g fill="none" stroke="#E2BF6B" strokeWidth="0.9" strokeLinecap="round">
        <circle cy="22" r="12.5" strokeWidth="1.2" />
        <ellipse cy="22" rx="5.4" ry="12.5" />
        <path d="M0 9.5V34.5M-12.5 22H12.5M-10.6 15.5Q0 18.4 10.6 15.5M-10.6 28.5Q0 25.6 10.6 28.5" />
      </g>
      <path d="M-9 13.4A12.5 12.5 0 0 1 2 9.7" fill="none" stroke="#FFF6DC" strokeWidth="1.3" strokeLinecap="round" opacity="0.85" />
    </g>
  )
}

// A stethoscope in brass.
export function Stethoscope() {
  return (
    <g>
      <line y2="6" stroke="#C9A24D" strokeWidth="0.6" />
      <g fill="none" stroke="#D9B45C" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M-6 7V15C-6 20 6 20 6 15V7" />
        <path d="M0 18.8V24C0 31 11 31 11 24V21.4" />
      </g>
      <g fill="none" stroke="#FFF3CF" strokeWidth="0.5" strokeLinecap="round" opacity="0.7">
        <path d="M-6.5 7.5V15M-0.5 19.5V24" />
      </g>
      <circle cx="-6" cy="6.4" r="1.5" fill="#8A6A22" />
      <circle cx="6" cy="6.4" r="1.5" fill="#8A6A22" />
      <circle cx="11" cy="19.2" r="3.1" fill="#C9A24D" stroke="#7A5B1B" strokeWidth="0.6" />
      <circle cx="10.2" cy="18.4" r="1" fill="#FFF6DC" opacity="0.85" />
    </g>
  )
}

// A small pinecone: rows of scales, lit from the upper left.
export function Pinecone() {
  const rows = [
    [0, 8, 3.2],
    [-2.6, 11.4, 3.2],
    [2.6, 11.4, 3.2],
    [0, 14.2, 3.4],
    [-3.4, 15.4, 3.2],
    [3.4, 15.4, 3.2],
    [-1.8, 18.6, 3.2],
    [1.8, 18.6, 3.2],
    [0, 21.8, 2.8],
  ]
  return (
    <g>
      <line y2="6" stroke="#5B4326" strokeWidth="0.8" />
      <ellipse cy="15" rx="6.4" ry="9.4" fill="#4A321C" />
      {rows.map(([x, y, r]) => (
        <g key={`${x},${y}`}>
          <path d={`M${x - r} ${y}Q${x} ${y + r * 1.5} ${x + r} ${y}Q${x} ${y - r * 0.5} ${x - r} ${y}Z`} fill="#7A5631" />
          <path d={`M${x - r * 0.8} ${y + 0.2}Q${x} ${y - r * 0.3} ${x + r * 0.3} ${y + 0.1}`} fill="none" stroke="#C39A62" strokeWidth="0.6" strokeLinecap="round" />
        </g>
      ))}
    </g>
  )
}

// A muted burgundy velvet bow.
export function Bow() {
  return (
    <g>
      <path d="M0 7C-5 1-12 1-13 5C-14 9-12 13-8 12C-5 11.4-2 9.6 0 7Z" fill="#8B2635" />
      <path d="M0 7C5 1 12 1 13 5C14 9 12 13 8 12C5 11.4 2 9.6 0 7Z" fill="#7A1F2E" />
      <path d="M-1.4 8.4L-5.6 19L-2.4 17.4L-1 20.4L0.6 9ZM1.4 8.4L5.6 19L2.6 17.6L1.2 20.4L-0.2 9Z" fill="#6B1826" />
      <path d="M-11.4 5.4C-9 3.4-5 4-2.4 6.2M3.4 5.4C6 3.6 9.6 3.6 11.6 5" fill="none" stroke="#C06573" strokeWidth="0.7" strokeLinecap="round" opacity="0.8" />
      <rect x="-2.3" y="4.6" width="4.6" height="5" rx="1.6" fill="#9B2C3D" />
      <rect x="-1.5" y="5.2" width="1.1" height="3.8" rx="0.5" fill="#D98B97" opacity="0.6" />
    </g>
  )
}

// Dash himself, very small, on a brass loop: the standing pose off his sheet.
export function DashCharm() {
  const { cellW, cellH, cols, rows, src } = DASH_SHEET
  const row = rows.indexOf('idle')
  return (
    <g>
      <line y2="5" stroke="#C9A24D" strokeWidth="0.6" />
      <circle cy="6.4" r="2" fill="none" stroke="#C9A24D" strokeWidth="0.9" />
      <svg x="-17" y="2" overflow="hidden" width="34" height={(34 * cellH) / cellW} viewBox={`0 ${row * cellH} ${cellW} ${cellH}`}>
        <image
          href={src}
          width={cols * cellW}
          height={rows.length * cellH}
          style={{ imageRendering: 'pixelated' }}
        />
      </svg>
    </g>
  )
}
