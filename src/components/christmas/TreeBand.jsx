import Tree from './Tree.jsx'

// The tree's place on the home page: a band of its own under the hero, the
// tree on one side and a few words on the other. The hero fills the first
// screen, so the band arriving never moves anything a visitor is looking at;
// Home.jsx holds the same height open while this chunk is on its way.
export default function TreeBand() {
  return (
    <section className="hol-piece container-prose relative flex min-h-[55rem] min-[480px]:min-h-[63.5rem] flex-col items-center justify-center gap-8 py-16 lg:min-h-[60rem] lg:flex-row lg:gap-16">
      <Tree />
      <div className="max-w-md text-center lg:text-left">
        <span className="eyebrow justify-center lg:justify-start">Season’s greetings</span>
        <h2 className="text-balance heading-serif mt-4 text-3xl text-ink sm:text-4xl">
          Everyone has a place on our tree
        </h2>
        <p className="text-balance mt-5 text-lg leading-relaxed text-ink">
          AUSSS wishes all its members and friends a very merry Christmas.
        </p>
        <p className="text-balance mt-3 text-base leading-relaxed text-soft/75">
          Six committees, four support divisions and one alligator are hanging here. Tap an ornament
          to see whose it is, then tap the star.
        </p>
      </div>
    </section>
  )
}
