import PersonDisc from '../components/PersonDisc.jsx'

// A person's photo as a small round image; without one, a grey disc with their
// first name (src/components/PersonDisc.jsx). `src` is profiles.avatar_url:
// the photo they chose on their profile, else the picture of the account they
// sign in with.

const SIZES = {
  sm: 'h-6 w-6 text-3xs',
  md: 'h-9 w-9 text-xs',
  nav: 'h-10 w-10 text-xs',
  row: 'h-12 w-12 text-sm',
  lg: 'h-20 w-20 text-xl',
}

export function Avatar({ name, src, size = 'md', className = '' }) {
  return (
    <span aria-hidden="true" className="contents">
      <PersonDisc
        name={name}
        src={src}
        className={`ring-1 ring-line/15 ${SIZES[size] || SIZES.md} ${className}`}
      />
    </span>
  )
}
