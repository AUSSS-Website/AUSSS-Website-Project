import { useState } from 'react'
import { firstName } from '../lib/text.js'
import './PersonDisc.css'

// A person as a round picture: the photo they chose, or, without one (or when
// it fails to load), a grey disc with their first name. In the portal the
// picture of the account they sign in with is their photo until they choose
// one; the public site shows only a chosen photo, or an officer's old photo
// in src/data/society.js while they hold the position (src/lib/people.js).
//
// `className` gives the size, ring and type (the disc fills it); `style` is
// for a ring colour. The name is sized to the disc, and a disc too small to
// read a name in shows its first letter instead (PersonDisc.css).
export default function PersonDisc({ name, src, alt = '', className = '', style, imgProps }) {
  const [failedSrc, setFailedSrc] = useState('')
  const show = Boolean(src) && failedSrc !== src
  const first = firstName(name)
  return (
    <span
      className={`person-disc grid shrink-0 place-items-center overflow-hidden rounded-full ${
        show ? '' : 'person-disc--empty'
      } ${className}`}
      style={style}
    >
      {show ? (
        <img
          src={src}
          alt={alt}
          loading="lazy"
          decoding="async"
          // Photos on Google's servers refuse a request that sends a referrer.
          referrerPolicy="no-referrer"
          onError={() => setFailedSrc(src)}
          className="h-full w-full object-cover"
          {...imgProps}
        />
      ) : (
        <>
          {alt && <span className="sr-only">{alt}</span>}
          <span
            aria-hidden="true"
            className="person-disc__name"
            style={{ '--n': Math.max(first.length, 3) }}
          >
            {first}
          </span>
          <span aria-hidden="true" className="person-disc__letter">
            {first.slice(0, 1).toUpperCase()}
          </span>
        </>
      )}
    </span>
  )
}
