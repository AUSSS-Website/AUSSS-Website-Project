import { useTermVars } from '../../hooks/useCurrentTerm.js'
import Tree from './Tree.jsx'

// The tree's place on the home page: a band of its own under the hero, the
// tree on one side and a few words on the other. The hero fills the first
// screen, so the band arriving never moves anything a visitor is looking at;
// Home.jsx holds the same height open while this chunk is on its way.
export default function TreeBand() {
  const { years } = useTermVars()
  return (
    <section className="hol-piece container-prose relative flex min-h-[55rem] min-[480px]:min-h-[63.5rem] flex-col items-center justify-center gap-8 py-16 lg:min-h-[60rem] lg:flex-row lg:gap-16">
      <Tree />
      <div className="max-w-md text-center lg:text-left">
        <span className="eyebrow justify-center lg:justify-start">Season’s greetings</span>
        <h2 className="heading-serif mt-4 text-3xl text-ink sm:text-4xl">
          A tree for {years} years of AUSSS
        </h2>
        <p className="mt-5 text-base leading-relaxed text-soft/75">
          Among its ornaments are our six standing committees, our four support divisions,
          IFMSA-Egypt, the years behind us, and Dash. Hover over them, or tap them, to see which is
          which. Then tap the star.
        </p>
      </div>
    </section>
  )
}
