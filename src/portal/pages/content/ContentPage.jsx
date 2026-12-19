import { Link } from 'react-router-dom'
import usePageTitle from '../../../hooks/usePageTitle.js'
import { useAuth } from '../../../auth/AuthProvider.jsx'
import { contentSchema } from '../../../content/index.js'
import { errorText } from '../../../lib/errorText.js'
import { HOLIDAY_KEY, holidayPhase } from '../../../lib/holidaySchedule.js'
import { useContentBlocks } from '../../contentQueries.js'
import { useSiteSettingsAdmin } from '../../officerQueries.js'
import { when } from '../../workUi.jsx'
import { ErrorText, PageHeader, PageLoading, Panel } from '../../portalUi.jsx'

// /portal/content. The parts of the public site this person may edit: every
// one for the EB, and for an officer the ones that name their committee. The
// database decides the list (row-level security on content_blocks). Holiday mode
// is the last card, for the EB and the PNSD officers: a site setting with a page
// of its own (HolidayPage.jsx).

const chip = 'rounded-full px-2.5 py-1 text-3xs font-bold uppercase tracking-[0.14em]'
const cardCls =
  'flex h-full flex-col gap-3 rounded-2xl border border-line/10 bg-card p-5 transition-colors hover:border-medical/40'

export function BlockStatus({ block }) {
  return (
    <span className="flex flex-wrap items-center gap-2">
      {block.published_at ? (
        <span className={`${chip} bg-emerald-400/15 text-ok`}>Published</span>
      ) : (
        <span className={`${chip} bg-veil/10 text-soft/80`}>Built-in copy</span>
      )}
      {(block.has_draft || block.draft_saved_at) && (
        <span className={`${chip} bg-amber-400/15 text-warn`}>Unpublished draft</span>
      )}
    </span>
  )
}

const HOLIDAY_STATES = { on: 'On', waiting: 'Starts later' }

function HolidayCard() {
  const settings = useSiteSettingsAdmin()
  const phase = settings.data ? holidayPhase(settings.data[HOLIDAY_KEY]) : null
  return (
    <Link to="/portal/content/holiday" className={cardCls}>
      <span className="flex min-h-[1.5rem] flex-wrap items-center gap-2">
        {phase && (
          <span className={`${chip} ${HOLIDAY_STATES[phase] ? 'bg-emerald-400/15 text-ok' : 'bg-veil/10 text-soft/80'}`}>
            {HOLIDAY_STATES[phase] || 'Off'}
          </span>
        )}
      </span>
      <span className="heading-serif text-xl text-ink">Holiday mode</span>
      <span className="text-sm leading-relaxed text-soft/65">
        The Christmas theme and the ribbon that brings it out: a switch, and the dates it runs between.
      </span>
      <span className="mt-auto pt-1 text-xs text-soft/50">Saves at once, with no draft</span>
    </Link>
  )
}

export default function ContentPage() {
  usePageTitle('Site content')
  const blocks = useContentBlocks()
  const runsHoliday = useAuth().officerOf('pnsd')
  // Only blocks this version of the site knows how to edit.
  const rows = (blocks.data || [])
    .map((block) => ({ block, schema: contentSchema(block.key) }))
    .filter((r) => r.schema)

  return (
    <>
      <PageHeader
        eyebrow="Site content"
        title="Edit the public site"
        subtitle="Text, pictures and documents on the public pages that you can change yourself. Nothing reaches visitors until you publish it."
      />

      {blocks.isPending ? (
        <PageLoading />
      ) : blocks.error ? (
        <Panel>
          <ErrorText>{errorText(blocks.error, 'We couldn’t load the list.')}</ErrorText>
        </Panel>
      ) : rows.length === 0 && !runsHoliday ? (
        <Panel>
          <p className="text-sm text-soft/70">
            There is nothing here for you to edit yet. The Executive Board can edit every part; an
            officer sees the parts that belong to their committee.
          </p>
        </Panel>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2">
          {rows.map(({ block, schema }) => (
            <li key={block.key}>
              <Link
                to={`/portal/content/${block.key}`}
                className={cardCls}
              >
                <BlockStatus block={block} />
                <span className="heading-serif text-xl text-ink">{schema.title}</span>
                <span className="text-sm leading-relaxed text-soft/65">{schema.description}</span>
                <span className="mt-auto pt-1 text-xs text-soft/50">
                  {block.published_at
                    ? `Last published ${when(block.published_at)}`
                    : 'Never published from the portal'}
                </span>
              </Link>
            </li>
          ))}
          {runsHoliday && (
            <li>
              <HolidayCard />
            </li>
          )}
        </ul>
      )}
    </>
  )
}
