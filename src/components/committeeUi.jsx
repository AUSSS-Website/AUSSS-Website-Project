import { readableAccent, rgba } from '../lib/color.js'
import PersonDisc from './PersonDisc.jsx'

// Shared presentational pieces for the committee page, also reused by the
// officer editor's live preview, so what officers see while editing is the
// exact same component that renders on the public page (no drift).

export function PersonCard({ person, color }) {
  const accent = readableAccent(color)
  return (
    <div className="flex w-36 flex-col items-center text-center">
      <PersonDisc
        name={person.name}
        src={person.photo}
        alt={person.name || person.role || person.abbr}
        className="h-24 w-24 text-lg ring-2"
        style={{ '--tw-ring-color': rgba(color, 0.55) }}
      />
      <span
        className={`mt-3 block text-sm font-semibold leading-tight ${
          person.name?.trim() ? 'text-ink' : 'italic text-soft/35'
        }`}
      >
        {person.name?.trim() || 'Name TBA'}
      </span>
      {(person.abbr || person.role) && (
        <span
          className="mt-1 block text-2xs font-bold uppercase tracking-[0.18em]"
          style={{ color: accent }}
        >
          {person.abbr || person.role}
        </span>
      )}
    </div>
  )
}

export function SectionLabel({ children, accent, center, noRule }) {
  return (
    <div className={center ? 'text-center' : ''}>
      <span
        className={`inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.24em] ${
          center ? 'justify-center' : ''
        }`}
        style={{ color: accent }}
      >
        {!noRule && (
          <span
            className="h-px w-8"
            style={{ background: accent }}
            aria-hidden="true"
          />
        )}
        {children}
      </span>
    </div>
  )
}
