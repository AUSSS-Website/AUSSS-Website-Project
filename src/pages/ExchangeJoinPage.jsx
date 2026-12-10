import { Link } from 'react-router-dom'
import useReveal from '../hooks/useReveal.js'
import usePageTitle from '../hooks/usePageTitle.js'
import RoleNode from '../components/RoleNode.jsx'
import { useContentBlock } from '../lib/content.js'
import teamSchema, { TEAM_COLOURS } from '../content/schemas/exchangeTeam.js'
import Seasonal from '../components/christmas/Seasonal.jsx'

// /exchange/join, the recruitment page for the exchange team.
//
// The structure is the content: three officers own the three halves of the
// programme, three assistants work the season alongside them, and the contact
// persons look after every arrival as a team. Each position explains itself in a card
// on hover/focus (RoleNode), so the page stays a readable chart rather than
// seven paragraphs.
//
// The positions are the block `exchange.team` (src/content/schemas/exchangeTeam.js),
// edited from the portal: a tier with no positions is left out.
//
// Deliberately no application flow yet, the page shows the shape of the team
// and what each seat does; joining gets its own treatment separately.
export default function ExchangeJoinPage() {
  usePageTitle(
    'Join the exchange team',
    'The AUSSS exchange team: the LEO-In, LEO-Out and LORE officer roles, their assistants, and the contact persons who host every arrival.',
  )
  useReveal()
  const doc = useContentBlock(teamSchema)
  const officers = doc.officers.map((r) => ({
    ...r,
    committee: r.committee || 'SCOPE & SCORE',
    color: TEAM_COLOURS[r.committee] || TEAM_COLOURS[''],
  }))
  const support = (r) => ({ ...r, color: TEAM_COLOURS[''] })
  const assistants = doc.assistants.map(support)
  const contacts = doc.contacts.map(support)

  return (
    <article className="bg-page">
      <header className="relative overflow-hidden pb-12 pt-32 sm:pt-40">
        <Seasonal name="waxSeal" />
        <div
          className="absolute inset-0 opacity-[0.05]"
          style={{
            backgroundImage:
              'radial-gradient(circle, rgb(var(--c-soft)) 1px, transparent 1px)',
            backgroundSize: '34px 34px',
          }}
        />
        <div className="container-prose relative text-center">
          <span className="eyebrow justify-center">
            <span className="h-px w-8 bg-medical" />
            The exchange team
            <span className="h-px w-8 bg-medical" />
          </span>
          <h1 className="heading-serif mt-8 text-4xl text-ink sm:text-6xl">
            Join the exchange team
          </h1>
        </div>
      </header>

      <div className="container-prose space-y-24 pb-28 sm:pb-36">
        {/* ── The hierarchy ─────────────────────────────────────────────── */}
        {/* Three across only from lg: each role's card is ~22rem wide and
            centred on its node, so narrower columns would push it off-screen.
            Below that the tiers stack, which still reads as the same chart.

            `relative z-20` is load-bearing: .reveal sets will-change on opacity,
            which makes every section its own stacking context, so a role card's
            own z-50 can't lift it above a LATER section, the links below were
            punching straight through the card. Raising the whole section fixes
            it for every card at once. */}
        <section className="reveal relative z-20 mx-auto max-w-5xl">
          <TierLabel>Officers</TierLabel>
          <TierIntro>{doc.officersIntro}</TierIntro>
          <div className="mt-8 grid gap-5 lg:grid-cols-3">
            {officers.map((r, i) => (
              <RoleNode key={`${i}-${r.abbr}`} role={r} tier="officer" />
            ))}
          </div>

          {assistants.length > 0 && (
            <>
              <Connector />
              <TierLabel>Assistants</TierLabel>
              <TierIntro>{doc.assistantsIntro}</TierIntro>
              <div className="mt-8 grid gap-5 lg:grid-cols-3">
                {assistants.map((r, i) => (
                  <RoleNode key={`${i}-${r.abbr}`} role={r} tier="assistant" />
                ))}
              </div>
            </>
          )}

          {contacts.length > 0 && (
            <>
              <Connector />
              <TierLabel>Contact persons</TierLabel>
              <TierIntro>{doc.contactsIntro}</TierIntro>
              <div className="mx-auto mt-8 grid max-w-xl gap-5">
                {contacts.map((r, i) => (
                  <RoleNode key={`${i}-${r.abbr}`} role={r} tier="assistant" />
                ))}
              </div>
            </>
          )}
        </section>

        {/* ── Back out ──────────────────────────────────────────────────── */}
        {/* Each link is a line of text with a thumb's 44px to land on (in px,
            not rem, since the root size shrinks on a 320px phone). When the
            two wrap onto two lines on a narrow phone, the row gap keeps one
            link's place to land clear of the other's. */}
        <section className="reveal text-center">
          <div className="flex flex-wrap justify-center gap-x-8 gap-y-1">
            <Link
              to="/exchange/outgoings"
              className="inline-flex min-h-[44px] items-center gap-2 text-sm font-semibold text-accent transition-colors hover:text-ink"
            >
              Outgoings
            </Link>
            <Link
              to="/exchange/incomings"
              className="inline-flex min-h-[44px] items-center gap-2 text-sm font-semibold text-accent transition-colors hover:text-ink"
            >
              Incomings
            </Link>
          </div>
        </section>
      </div>
    </article>
  )
}

function TierLabel({ children }) {
  return (
    <h2 className="flex items-center justify-center gap-4 text-xs font-bold uppercase tracking-[0.24em] text-accent">
      <span className="h-px w-10 bg-medical/40" />
      {children}
      <span className="h-px w-10 bg-medical/40" />
    </h2>
  )
}

function TierIntro({ children }) {
  if (!children) return null
  return (
    <p className="mx-auto mt-3 max-w-xl text-center text-sm leading-relaxed text-soft/60">
      {children}
    </p>
  )
}

// The line between tiers. Decorative, every card below the top tier says who
// it supports in words, so nothing depends on reading the graphic.
function Connector() {
  return (
    <div aria-hidden="true" className="flex justify-center py-10">
      <span className="h-14 w-px bg-gradient-to-b from-medical/50 to-medical/0" />
    </div>
  )
}
