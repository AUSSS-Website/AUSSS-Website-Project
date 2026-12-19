import { useState, lazy, Suspense, Component } from 'react'
import useReveal from '../hooks/useReveal.js'
import usePageTitle from '../hooks/usePageTitle.js'
import { ARCHIVE_CONTACT, heroUrl, isMissing, latestIssue, useMagazine } from '../lib/magazine.js'
import { pageUrls } from '../lib/pageImages.js'
import CanvaFrame from '../components/CanvaFrame.jsx'
import ShareBar from '../components/ShareBar.jsx'
import MagazineEngagement from '../components/MagazineEngagement.jsx'
import { useMagazineEngagement } from '../hooks/useMagazineEngagement.js'
import { usePublicEmail } from '../hooks/useSiteSettings.js'
import GalleryAurora from '../components/GalleryAurora.jsx'
import { pressCls } from '../lib/motion.js'
import Seasonal from '../components/christmas/Seasonal.jsx'

// The flipbook pulls in react-pageflip and preloads every page image, so it is
// lazy-loaded: the page shell paints first and the reader streams in after.
const Flipbook = lazy(() => import('../components/Flipbook.jsx'))

// /magazine opens on the latest published edition; a switcher moves between
// the editions on the shelf. The shelf comes from the database (the CBSD
// officers edit it in the portal), see src/lib/magazine.js.
export default function MagazinePage() {
  usePageTitle('Magazine')
  useReveal()
  const { issues, loading } = useMagazine()
  const magazine = latestIssue(issues)
  // `selected` tracks the switcher; null means "the latest".
  const [selectedId, setSelectedId] = useState(null)
  if (!magazine) return loading ? <ShelfLoading /> : <EmptyShelf />
  const issue = issues.find((i) => i.id === selectedId) || magazine
  return <IssueView issue={issue} issues={issues} onSelect={setSelectedId} />
}

// Compact edition switcher, only rendered when there are two or more editions.
function IssueSwitcher({ issues, currentId, onSelect }) {
  if (!issues || issues.length < 2) return null
  return (
    // On a phone the pills wrap onto several rows. The rows sit 44px apart
    // (a pill is 1.75rem and its border tall), so each pill's reach, its
    // ::after below, meets the next row's and never lies over it.
    <div
      className="mt-6 flex flex-wrap items-center gap-x-2 gap-y-[max(0.5rem,calc(42px_-_1.75rem))]"
      role="group"
      aria-label="Choose an edition"
    >
      {issues.map((it) => {
        const active = it.id === currentId
        const missing = isMissing(it)
        const style = active
          ? 'border-medical/40 bg-medical/15 text-accent'
          : missing
            ? 'border-dashed border-line/15 bg-transparent text-soft/40 hover:border-line/30 hover:text-soft/70'
            : 'border-line/15 bg-card text-soft/70 hover:border-medical/40 hover:text-ink'
        return (
          <button
            key={it.id}
            type="button"
            onClick={() => onSelect(it.id)}
            aria-pressed={active}
            title={missing ? 'We’re still looking for this edition' : undefined}
            // The pill is 30px tall to the eye; its ::after gives a finger
            // 44px, measured from inside the border (1.75rem of the pill).
            className={`relative rounded-full border px-4 py-1.5 text-xs font-semibold after:absolute after:inset-x-0 after:-inset-y-[max(0px,calc((44px_-_1.75rem)/2))] after:content-[''] ${pressCls} ${style}`}
          >
            {it.switcherLabel || it.title}
          </button>
        )
      })}
    </div>
  )
}

// ── Cover thumbnail (the hero page, or a gradient placeholder for a missing edition) ─
function Cover({ src, alt, label }) {
  // Which address failed, not just that one did. A returning visitor's saved
  // shelf can name a pages folder that has since been replaced: that cover
  // fails, and the live shelf then brings the new address, which must be
  // tried. A plain "failed" would outlive the address it was about and keep
  // the placeholder up for good. The same goes for a change of edition.
  const [failedSrc, setFailedSrc] = useState(null)
  if (src && failedSrc !== src) {
    return (
      <img
        src={src}
        alt={alt}
        loading="lazy"
        decoding="async"
        onError={() => setFailedSrc(src)}
        className="h-full w-full object-cover"
      />
    )
  }
  return (
    <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-forest-700 via-card to-page p-4 text-center">
      <span className="text-3xs font-semibold uppercase tracking-[0.28em] text-accent">
        AUSSS Magazine
      </span>
      <span className="heading-serif mt-1 text-base text-ink/90">{label}</span>
    </div>
  )
}

// ── The edition ──────────────────────────────────────────────────────────────
function IssueView({ issue, issues, onSelect }) {
  // One reading session per edition opened: the read, the like, the download
  // and how far the reader gets all go through it.
  const engagement = useMagazineEngagement(isMissing(issue) ? null : issue.id)
  return (
    <article className="relative overflow-hidden bg-page">
      {/* The gallery's WebGL aurora, flipped to rise from the bottom of the
          page and turned up a little for more presence. */}
      <GalleryAurora
        className="[transform:scaleY(-1)]"
        opacityClass="opacity-100"
        amplitude={1.4}
        blend={0.6}
      />
      <div className="relative z-10">
      <header className="relative overflow-hidden pb-8 pt-24 sm:pt-44">
        <div
          className="absolute inset-0 opacity-[0.05]"
          style={{
            backgroundImage:
              'radial-gradient(circle, rgb(var(--c-soft)) 1px, transparent 1px)',
            backgroundSize: '34px 34px',
          }}
        />
        <div className="container-prose relative">
          <div className="flex flex-col items-center gap-6 text-center sm:flex-row sm:items-end sm:text-left">
            <div className="hol-cover relative aspect-[1300/1839] w-28 shrink-0 overflow-hidden rounded-xl border border-line/10 bg-card">
              <Seasonal name="bookmark" />
              <Cover src={heroUrl(issue)} alt={`${issue.title} cover`} label={issue.title} />
            </div>
            <div>
              <h1 className="heading-serif text-4xl text-ink sm:text-5xl">
                {issue.title}
              </h1>
              {issue.date && (
                <p className="mt-2 text-xs font-semibold uppercase tracking-[0.24em] text-accent">
                  {issue.date}
                </p>
              )}
            </div>
          </div>
          <IssueSwitcher issues={issues} currentId={issue.id} onSelect={onSelect} />
          {issue.blurb && (
            <p className="mt-6 max-w-2xl text-base leading-relaxed text-soft/75">
              {issue.blurb}
            </p>
          )}
          {(issue.download || issue.canva) && (
            <div className="mt-6 flex flex-wrap gap-3">
              {issue.download && (
                <a
                  href={issue.download}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={engagement.download}
                  className={`inline-flex min-h-[44px] items-center gap-2 rounded-full bg-cta px-5 py-2.5 text-sm font-semibold text-on-cta hover:bg-cta-hover ${pressCls}`}
                >
                  <DownloadIcon />
                  Download (full quality)
                </a>
              )}
              {issue.canva && (
                <a
                  href={issue.canva}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`inline-flex min-h-[44px] items-center gap-2 rounded-full border border-line/20 px-5 py-2.5 text-sm font-semibold text-ink hover:bg-veil/10 ${pressCls}`}
                >
                  <ExternalIcon />
                  Open on Canva
                </a>
              )}
            </div>
          )}
          {!isMissing(issue) && (
            <>
              <MagazineEngagement engagement={engagement} className="mt-6" />
              <ShareBar title={issue.title} className="mt-6" />
            </>
          )}
        </div>
      </header>

      <div className="container-prose pb-20 sm:pb-28">
        <MagazineReader issue={issue} onPage={engagement.reachPage} />
      </div>
      </div>
    </article>
  )
}

// Picks the reader: the page-flipping book when the edition has page images,
// otherwise the Canva embed. (An edition with neither never reaches the shelf.)
function MagazineReader({ issue, onPage }) {
  if (isMissing(issue)) return <MissingPanel issue={issue} />
  const urls = pageUrls(issue.pages)
  if (urls.length > 0) {
    return (
      // Keyed by edition so switching remounts the reader cleanly (fresh
      // page-flip state and aspect probe).
      <ReaderBoundary issue={issue} key={issue.id}>
        <Suspense fallback={<ReaderLoading />}>
          <Flipbook pages={urls} title={issue.title} onPage={onPage} />
        </Suspense>
      </ReaderBoundary>
    )
  }
  return <CanvaFrame src={issue.canva} title={`${issue.title}, AUSSS Magazine`} />
}

// Placeholder for a known back-issue we haven't tracked down a copy of yet.
function MissingPanel({ issue }) {
  const team = ARCHIVE_CONTACT?.abbr || 'CBSD'
  const email = usePublicEmail()(ARCHIVE_CONTACT)
  return (
    <div className="flex aspect-[1/1] w-full flex-col items-center justify-center rounded-2xl border border-dashed border-line/15 bg-veil/[0.03] p-8 text-center sm:aspect-[4/3]">
      <span className="text-soft/45">
        <MagazineIcon />
      </span>
      <h3 className="heading-serif mt-4 text-2xl text-ink">
        We’re still looking for this edition
      </h3>
      <p className="mt-3 max-w-md text-sm leading-relaxed text-soft/60">
        We don’t have a copy of {issue.title} of the AUSSS Magazine yet. If you
        have one, or know who might, please help us complete the archive.
      </p>
      {email && (
        <a
          href={`mailto:${email}?subject=${encodeURIComponent(
            `AUSSS Magazine: ${issue.title}`,
          )}`}
          className={`mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-full bg-cta px-5 py-2.5 text-sm font-semibold text-on-cta hover:bg-cta-hover ${pressCls}`}
        >
          Contact {team}
        </a>
      )}
      {email && <p className="mt-3 text-xs text-soft/40">{email}</p>}
    </div>
  )
}

// If the flip reader throws, keep the page and show a panel with the
// open/download links instead.
class ReaderBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { failed: false }
  }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  componentDidCatch(error) {
    console.error('Magazine reader failed:', error)
  }
  render() {
    if (!this.state.failed) return this.props.children
    const { issue } = this.props
    const href = issue.download || issue.canva
    return (
      <div className="flex aspect-[4/3] w-full flex-col items-center justify-center rounded-2xl border border-dashed border-line/15 bg-veil/[0.03] p-8 text-center">
        <span className="text-soft/45">
          <MagazineIcon />
        </span>
        <p className="mt-4 max-w-sm text-sm text-soft/60">
          The in-page reader couldn’t start in this browser.
          {/* The link brings its own full stop, so an edition with no file
              to open does not end on a stray one. */}
          {href && (
            <>
              {' '}
              <a
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-accent underline-offset-2 hover:text-ink hover:underline"
              >
                Open the magazine in a new tab
              </a>
              .
            </>
          )}
        </p>
      </div>
    )
  }
}

function ReaderLoading() {
  return (
    <div
      role="status"
      className="reveal flex aspect-[4/3] w-full flex-col items-center justify-center rounded-2xl border border-line/10 bg-card"
    >
      <span aria-hidden="true" className="h-8 w-8 animate-spin rounded-full border-2 border-line/15 border-t-accent" />
      <p className="mt-4 text-sm text-soft/60">Preparing the reader…</p>
    </div>
  )
}

// Cold start with nothing cached: the shelf is on its way.
function ShelfLoading() {
  return (
    <article className="bg-page">
      <div className="container-prose flex min-h-[60vh] items-center justify-center pt-32 sm:pt-40">
        <span
          className="h-10 w-10 animate-spin rounded-full border-2 border-line/15 border-t-accent"
          role="status"
          aria-label="Loading the magazine"
        />
      </div>
    </article>
  )
}

function EmptyShelf() {
  return (
    <article className="bg-page">
      <div className="container-prose flex min-h-[60vh] flex-col items-center justify-center pt-32 text-center sm:pt-40">
        <h1 className="heading-serif text-4xl text-ink sm:text-5xl">
          The Magazine
        </h1>
        <p className="mt-4 max-w-md text-sm text-soft/60">
          The first edition is on its way. Check back soon.
        </p>
      </div>
    </article>
  )
}

function MagazineIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="M4 5h7v15H4zM13 5h7v15h-7z" strokeLinejoin="round" />
      <path d="M7 9h1M7 12h1M16 9h1M16 12h1" strokeLinecap="round" />
    </svg>
  )
}

function ExternalIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="M14 4h6v6M20 4l-9 9" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function DownloadIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="M12 3v12M7 11l5 5 5-5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M5 20h14" strokeLinecap="round" />
    </svg>
  )
}
