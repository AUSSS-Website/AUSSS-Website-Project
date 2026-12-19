import { useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import useReveal from '../hooks/useReveal.js'
import usePageTitle from '../hooks/usePageTitle.js'
import { pressCls } from '../lib/motion.js'
import { committeeBySlug, slugFor } from '../data/society.js'
import { chipAccent, readableAccent, rgba } from '../lib/color.js'
import { driveImg } from '../lib/img.js'
import { useOfficerOverrides } from '../hooks/useOfficerOverrides.js'
import { useCalls } from '../hooks/useCalls.js'
import { committeeOfficers, usePeople } from '../lib/people.js'
import { PersonCard, SectionLabel } from '../components/committeeUi.jsx'
import CallCard from '../components/CallCard.jsx'
import ApplyModal from '../components/ApplyModal.jsx'
import { CommitteeEvents } from '../components/EventCard.jsx'
import { committeeDocuments } from '../data/ifmsaDocuments.js'
import NotFoundPage from './NotFoundPage.jsx'
import Seasonal from '../components/christmas/Seasonal.jsx'

// An address that names no committee gets the site's "not found" page. The
// committee's own page is a component of its own below, so only one of the two
// sets the page title, and nothing is fetched for a committee that isn't there.
export default function CommitteePage() {
  const { slug } = useParams()
  const c = committeeBySlug(slug)
  if (!c) return <NotFoundPage />
  return <CommitteeView c={c} />
}

function CommitteeView({ c }) {
  usePageTitle(c.name)
  const { overrides } = useOfficerOverrides()
  const { calls } = useCalls()
  const people = usePeople()
  // The call whose application form is open, if any.
  const [applyingTo, setApplyingTo] = useState(null)
  useReveal()

  // Live officer edits (photo, tagline, bio, what-we-do, members) merged on
  // top of the static society.js committee. Empty when there is no override.
  const ov = overrides[slugFor(c)] || {}

  const accent = readableAccent(c.color)
  // IFMSA's regulations and strategy for this committee, where it publishes
  // them.
  const documents = committeeDocuments[slugFor(c)] || []
  // Live recruitment calls for this committee. The backend only ever returns
  // ones that are open and inside their deadline, so there's nothing to filter
  // here, and an empty list simply hides the section.
  const openCalls = calls[slugFor(c)] || []
  const tagline = ov.tagline || c.tagline
  // Whoever holds each officer position this term (name and photo from their
  // profile), society.js's name as the fallback; no photo but their own.
  const officers = committeeOfficers(c, people)
  // Members: section is opt-in. When enabled, the officer-managed list
  // replaces the static one; when explicitly disabled, no member cards show.
  const membersHidden = ov.membersEnabled === false
  const members = ov.membersEnabled
    ? (Array.isArray(ov.members) ? ov.members : []).map((m) => ({
        name: m.name,
        photo: driveImg(m.photo),
        role: m.title,
      }))
    : membersHidden
      ? []
      : Array.isArray(c.members)
        ? c.members
        : []
  const about =
    Array.isArray(ov.about) && ov.about.length
      ? ov.about
      : Array.isArray(c.about)
        ? c.about
        : c.about
          ? [c.about]
          : c.description
            ? [c.description]
            : []
  // "What we do" is opt-in and OFF by default. Officers turn it on in the
  // editor; when enabled their edited list shows, falling back to the
  // society.js presets. Off → empty array → the section is hidden.
  const whatWeDo = ov.whatWeDoEnabled
    ? Array.isArray(ov.whatWeDo) && ov.whatWeDo.length
      ? ov.whatWeDo
      : Array.isArray(c.whatWeDo)
        ? c.whatWeDo
        : []
    : []

  return (
    <article className="bg-page">
      {/* Brand hero. */}
      <header className="relative overflow-hidden pb-20 pt-32 sm:pt-40">
        <Seasonal name="hangingBauble" abbr={c.abbr} />
        <div
          className="absolute inset-0 opacity-[0.05]"
          style={{
            backgroundImage:
              'linear-gradient(rgb(var(--c-soft)) 1px, transparent 1px), linear-gradient(90deg, rgb(var(--c-soft)) 1px, transparent 1px)',
            backgroundSize: '64px 64px',
          }}
        />
        <div className="container-prose relative text-center">
          {/* One line of small capitals to the eye, 44px high for a finger (in
              px, so it does not shrink with the root size on a small phone);
              the margins give back the height that adds, so nothing below
              moves. */}
          <Link
            to="/#officials"
            className="-mt-3.5 mb-[1.125rem] inline-flex min-h-[44px] items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-soft/60 transition-colors hover:text-ink"
          >
            <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="M19 12H5M11 18l-6-6 6-6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            All committees and divisions
          </Link>

          <div className="mx-auto mb-6 flex h-28 items-center justify-center">
            {c.logo ? (
              <img
                src={c.logo}
                alt={`${c.abbr} logo`}
                className="logo-ink max-h-28 w-auto object-contain drop-shadow"
              />
            ) : (
              <span className="heading-serif text-5xl text-ink">
                {c.abbr}
              </span>
            )}
          </div>

          <p
            className="text-xs font-semibold uppercase tracking-[0.24em]"
            style={{ color: accent }}
          >
            {c.group}
            {c.abbr ? ` · ${c.abbr}` : ''}
          </p>
          {/* Title shows the committee's informal nickname (e.g. SCOPEnguins)
              when one exists, with the formal name kept as a subtitle. */}
          <h1 className="heading-serif mt-3 text-4xl text-ink sm:text-6xl">
            {c.nickname || c.name}
          </h1>
          {c.nickname && (
            <p className="heading-serif mt-2 text-xl text-soft/80 sm:text-2xl">
              {c.name}
            </p>
          )}
          {(tagline || c.officer) && (
            <p className="mx-auto mt-4 max-w-2xl text-lg font-normal text-soft/75 dark:font-light">
              {tagline || c.officer}
            </p>
          )}
        </div>
      </header>

      <div className="container-prose space-y-24 pb-28 sm:pb-36">
        {/* Who they are */}
        {about.length > 0 && (
          <section className="reveal mx-auto max-w-5xl">
            <SectionLabel accent={accent}>Who we are</SectionLabel>
            <div className="mt-6 space-y-5 text-lg leading-relaxed text-soft/80">
              {about.map((p, idx) => (
                <p key={idx}>{p}</p>
              ))}
            </div>
          </section>
        )}

        {/* Open Calls, officer-published recruitment (small working groups,
            campaigns, …). Sits above the static material because it's the
            time-sensitive, actionable part of the page, and disappears
            entirely once a committee has nothing open. */}
        {openCalls.length > 0 && (
          <section className="reveal mx-auto max-w-5xl">
            <SectionLabel accent={accent}>Open Calls</SectionLabel>
            <p className="mt-6 max-w-2xl text-sm leading-relaxed text-soft/60">
              Opportunities {c.abbr} is recruiting for right now. Applications go
              straight to the team running them.
            </p>
            <ul className="mt-8 grid gap-5 lg:grid-cols-2">
              {openCalls.map((call) => (
                <CallCard
                  key={call.id}
                  call={call}
                  color={c.color}
                  onApply={setApplyingTo}
                />
              ))}
            </ul>
          </section>
        )}

        {/* The committee's upcoming events (src/lib/events.js), soonest
            first; the section is absent when there are none. */}
        <CommitteeEvents slug={slugFor(c)} abbr={c.abbr} accent={accent} />

        {/* IFMSA mission & pillars, read-only, straight from the official
            standing-committee page on ifmsa.org. Deliberately NOT merged with
            officer overrides (`ov`), so officers can edit their own copy above
            but never this canonical IFMSA framing. */}
        {c.ifmsa && (
          <section className="reveal mx-auto max-w-5xl">
            <SectionLabel accent={accent}>From IFMSA · mission and pillars</SectionLabel>
            <div
              className="mt-8 rounded-3xl border bg-sunk/60 p-8 sm:p-10"
              style={{ borderColor: rgba(c.color, 0.3) }}
            >
              <blockquote>
                <span
                  className="heading-serif block text-5xl leading-none"
                  style={{ color: accent }}
                  aria-hidden="true"
                >
                  &ldquo;
                </span>
                <p className="-mt-3 text-xl font-normal italic leading-relaxed text-soft/90 dark:font-light sm:text-2xl">
                  {c.ifmsa.mission}
                </p>
              </blockquote>

              {c.ifmsa.pillars?.length > 0 && (
                <>
                  <p className="mt-8 text-2xs font-semibold uppercase tracking-[0.2em] text-soft/45">
                    Objectives and focus areas
                  </p>
                  <ul className="mt-4 grid gap-x-6 gap-y-3 sm:grid-cols-2">
                    {c.ifmsa.pillars.map((item, idx) => (
                      <li
                        key={idx}
                        className="flex gap-3 text-sm leading-relaxed text-soft/80"
                      >
                        <span
                          className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full"
                          style={{ background: accent }}
                          aria-hidden="true"
                        />
                        {item}
                      </li>
                    ))}
                  </ul>
                </>
              )}

              {/* The source, then IFMSA's regulations and strategy for the
                  committee where it publishes them (src/data/ifmsaDocuments.js):
                  small print, since the page is about our own work. Each link
                  is 44px tall to a finger; the row's margin allows for it. */}
              <div className="mt-5 flex flex-wrap gap-x-6">
                <IfmsaLink href={c.ifmsa.source}>Mission and objectives as published by IFMSA</IfmsaLink>
                {documents.map((d) => (
                  <IfmsaLink key={d.href} href={d.href} label={`${d.title} (Google Drive)`}>
                    {d.label}
                  </IfmsaLink>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* What they do */}
        {whatWeDo.length > 0 && (
          <section className="reveal mx-auto max-w-5xl">
            <SectionLabel accent={accent}>What we do</SectionLabel>
            <ul className="mt-8 grid gap-4 sm:grid-cols-2">
              {whatWeDo.map((item, idx) => (
                <li
                  key={idx}
                  className="flex gap-4 rounded-2xl border border-line/10 bg-card p-6"
                >
                  <span
                    className="mt-1 grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-bold"
                    style={{ background: rgba(c.color, 0.18), color: chipAccent(c.color) }}
                  >
                    {idx + 1}
                  </span>
                  <p className="min-w-0 break-words text-sm leading-relaxed text-soft/80">
                    {item}
                  </p>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* Mascot & nickname, the committee's informal identity, pulled from
            official IFMSA / NMO sources. Read-only (not an officer override).
            Sits just before the team as a light, human note on the community. */}
        {c.mascot && (
          <section className="reveal mx-auto max-w-3xl">
            <SectionLabel accent={accent} noRule>Our mascot</SectionLabel>
            <div className="mt-8 flex flex-col items-center gap-6 rounded-3xl border border-line/10 bg-card p-8 text-center sm:flex-row sm:items-start sm:gap-8 sm:p-10 sm:text-left">
              <div
                className="grid h-24 w-24 shrink-0 place-items-center rounded-2xl text-5xl"
                style={{ background: rgba(c.color, 0.16) }}
                aria-hidden="true"
              >
                {c.mascot.emoji}
              </div>
              <div className="min-w-0">
                <h3 className="heading-serif text-2xl text-ink">
                  {c.nickname}
                  {c.mascot.animal && (
                    <span className="text-soft/50"> · the {c.mascot.animal}</span>
                  )}
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-soft/80">
                  {c.mascot.body}
                </p>
                {c.mascot.sources?.length > 0 && (
                  <p className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-2xs text-soft/45">
                    {c.mascot.sources.map((s) => (
                      <a
                        key={s.href}
                        href={s.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="underline underline-offset-2 transition-colors hover:text-ink"
                      >
                        {s.label}
                      </a>
                    ))}
                  </p>
                )}
              </div>
            </div>
          </section>
        )}

        {/* Team */}
        <section className="reveal mx-auto max-w-5xl text-center">
          <SectionLabel accent={accent} center noRule>
            The team
          </SectionLabel>
          {/* Officer(s) / director on their own row */}
          <div className="mt-10 flex flex-wrap justify-center gap-x-10 gap-y-10">
            {officers.map((o, idx) => (
              <PersonCard key={o.abbr || idx} person={o} color={c.color} />
            ))}
          </div>
          {/* The rest of the team, below */}
          {members.length > 0 && (
            <div className="mx-auto mt-12 max-w-3xl border-t border-line/10 pt-12">
              <div className="flex flex-wrap justify-center gap-x-10 gap-y-10">
                {members.map((m, idx) => (
                  <PersonCard key={`m-${idx}`} person={m} color={c.color} />
                ))}
              </div>
            </div>
          )}
        </section>

        <div className="reveal text-center">
          <Link
            to="/#officials"
            className={`inline-flex min-h-[44px] items-center gap-2 rounded-full border border-line/20 px-6 py-3 text-sm font-semibold text-ink hover:bg-veil/10 ${pressCls}`}
          >
            Back to all committees and divisions
          </Link>
        </div>
      </div>

      {applyingTo && (
        <ApplyModal
          call={applyingTo}
          color={c.color}
          onClose={() => setApplyingTo(null)}
        />
      )}
    </article>
  )
}

// One of the small links at the foot of the "From IFMSA" box, opening on
// IFMSA's site or its Drive in a new tab. `label` names it in full to a screen
// reader when the visible words are short ("Regulations").
function IfmsaLink({ href, label, children }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={label}
      className="inline-flex min-h-[44px] items-center gap-1.5 text-2xs font-semibold uppercase tracking-[0.18em] text-soft/50 transition-colors hover:text-ink"
    >
      {children}
      <svg
        viewBox="0 0 24 24"
        className="h-3.5 w-3.5 shrink-0"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M7 17 17 7M9 7h8v8" />
      </svg>
    </a>
  )
}

