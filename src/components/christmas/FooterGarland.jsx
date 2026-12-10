// A pine garland along the footer's top edge, with a pinpoint of warm light
// here and there. One short run of it, drawn once and repeated across.

const TILE = 132
const needles = []
// Needles down both sides of a stem that dips and rises once over the tile, so
// the join between two tiles is level. Fixed "random" lengths: the same
// garland on the server, in the browser and on every visit.
for (let i = 0; i < 44; i++) {
  const x = (i / 44) * TILE
  const stem = 5 + Math.sin((x / TILE) * Math.PI * 2) * 1.6
  const len = 7 + ((i * 37) % 11) * 0.7
  const lean = 2.2 + ((i * 17) % 7) * 0.5
  needles.push({ x, y: stem, x2: x - lean, y2: stem + len, tone: i % 3 })
  needles.push({ x: x + 1.4, y: stem, x2: x + 1.4 + lean * 0.8, y2: stem + len * 0.72, tone: (i + 1) % 3 })
}
const TONES = ['#0F291E', '#1B4332', '#2D6A4F']
const LIGHTS = [
  [22, 12],
  [71, 15],
  [108, 10],
]

export default function FooterGarland() {
  return (
    <svg className="hol-garland hol-piece" width="100%" height="30" aria-hidden="true" focusable="false">
      <defs>
        <radialGradient id="hg-glow">
          <stop offset="0" stopColor="#FFF6DC" />
          <stop offset="0.22" stopColor="#FFE8B6" stopOpacity="0.9" />
          <stop offset="0.5" stopColor="var(--hol-glow)" stopOpacity="0.3" />
          <stop offset="1" stopColor="var(--hol-glow)" stopOpacity="0" />
        </radialGradient>
        <pattern id="hg-run" width={TILE} height="30" patternUnits="userSpaceOnUse">
          {needles.map((n, i) => (
            <line
              key={i}
              x1={n.x.toFixed(1)}
              y1={n.y.toFixed(1)}
              x2={n.x2.toFixed(1)}
              y2={n.y2.toFixed(1)}
              stroke={TONES[n.tone]}
              strokeWidth="1.1"
              strokeLinecap="round"
            />
          ))}
          {LIGHTS.map(([x, y]) => (
            <circle key={x} cx={x} cy={y} r="7" fill="url(#hg-glow)" />
          ))}
        </pattern>
      </defs>
      <rect width="100%" height="30" fill="url(#hg-run)" />
    </svg>
  )
}
