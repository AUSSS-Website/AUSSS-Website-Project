import useReveal from '../hooks/useReveal.js'
import Hero from '../components/Hero.jsx'
import About from '../components/About.jsx'
import ExecutiveBoard from '../components/ExecutiveBoard.jsx'
import TeamOfficials from '../components/TeamOfficials.jsx'
import { HomeEvents } from '../components/EventCard.jsx'
import Seasonal from '../components/christmas/Seasonal.jsx'

export default function Home() {
  useReveal()

  return (
    <>
      <Hero />
      {/* The holiday tree, only once the ribbon has been pulled. The fallback
          holds its height open while its code arrives. */}
      <Seasonal
        name="tree"
        fallback={<div aria-hidden="true" className="min-h-[55rem] min-[480px]:min-h-[63.5rem] lg:min-h-[60rem]" />}
      />
      {/* Breathing room between the sections. The hero already ends in the
          page's own colour in both themes, so no seam is needed. In holiday
          mode the snow ends here and piles up on the next section. */}
      <div aria-hidden="true" className="relative h-24 sm:h-32">
        <Seasonal name="snowDrift" />
      </div>
      <About />
      <div aria-hidden="true" className="h-24 sm:h-32" />
      {/* The next three events, and its own space after it; nothing when
          nothing is coming up. */}
      <HomeEvents />
      <ExecutiveBoard />
      <TeamOfficials />
    </>
  )
}
