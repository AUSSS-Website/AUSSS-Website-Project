import Tree from './Tree.jsx'

// The tree's place on the home page: a band of its own under the hero, the
// tree on one side and a few words on the other. The hero fills the first
// screen, so the band arriving never moves anything a visitor is looking at;
// Home.jsx holds the same height open while this chunk is on its way.
export default function TreeBand() {
  return (
    <section className="hol-band hol-piece container-prose relative flex min-h-[55rem] min-[480px]:min-h-[63.5rem] flex-col items-center justify-center gap-8 py-16 lg:min-h-[60rem] lg:flex-row lg:gap-16">
      <Tree />
      <div className="max-w-md text-center lg:text-left">
        <h2 className="text-balance heading-serif text-3xl text-ink sm:text-4xl">
          AUSSS wishes all its members and friends a very merry Christmas
        </h2>
        <p className="text-pretty mt-5 text-base leading-relaxed text-soft/75">
          Our Christmas tree carries a tribute to each of our Standing Committees and Support
          Divisions, along with a few other trinkets. Click on any one of them to find out what it
          belongs to!
        </p>
      </div>
    </section>
  )
}
