import { useTermVars } from '../../hooks/useCurrentTerm.js'
import Tree from './Tree.jsx'

// The tree's place on the home page: a band of its own under the hero, the
// tree on one side and a few words on the other. The hero fills the first
// screen, so the band arriving never moves anything a visitor is looking at;
// Home.jsx holds the same height open while this chunk is on its way.
export default function TreeBand() {
  const { years } = useTermVars()
  return (
    <section className="hol-piece container-prose relative flex min-h-[46rem] flex-col items-center justify-center gap-10 py-16 lg:min-h-[40rem] lg:flex-row lg:gap-20">
      <Tree />
      <div className="max-w-md text-center lg:text-left">
        <span className="eyebrow justify-center lg:justify-start">Season’s greetings</span>
        <h2 className="heading-serif mt-4 text-3xl text-ink sm:text-4xl">
          A tree for {years} years of AUSSS
        </h2>
        <p className="mt-5 text-base leading-relaxed text-soft/75">
          Every ornament on it belongs to someone: our six standing committees, IFMSA, and Dash.
          Hover over one, or tap it, to see whose it is. Then tap the star.
        </p>
      </div>
    </section>
  )
}
