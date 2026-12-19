import { useEffect, useState } from 'react'
import usePageTitle from '../../../hooks/usePageTitle.js'
import { useAuth } from '../../../auth/AuthProvider.jsx'
import { errorText } from '../../../lib/errorText.js'
import { HOLIDAY_KEY, holidayDatesProblem, holidayPhase, readHoliday } from '../../../lib/holidaySchedule.js'
import { useSiteSettingsAdmin, useUpsertSiteSetting } from '../../officerQueries.js'
import { formatDay } from '../../rollover.js'
import { BackToList } from './ContentEditorPage.jsx'
import {
  ErrorText,
  Field,
  PageHeader,
  PageLoading,
  Panel,
  SaveStatus,
  Toggle,
  inputCls,
  outlineBtnCls,
  primaryBtnCls,
} from '../../portalUi.jsx'

// /portal/content/holiday, a part of Site content. It is a site setting and not
// a content block, so it has no draft and saves at once. Whether visitors are offered holiday mode (the ribbon and
// all it unwraps), and between which days. For the PNSD officers and the
// Executive Board; the database holds everybody else to that
// (migration 20261219120001_holiday_mode).

function Gate({ children }) {
  const { officerOf } = useAuth()
  if (officerOf('pnsd')) return children
  return (
    <Panel>
      <p className="text-sm text-soft/70">
        Holiday mode is run by the Publications Support Division Director and the Executive Board. If you think you
        should have access, ask the webmaster to check your assignment for this term.
      </p>
    </Panel>
  )
}

// Where things stand today, in a sentence.
function standing({ from, until }, phase) {
  if (phase === 'on') {
    return until ? `On now. It turns itself off after ${formatDay(until)}.` : 'On now, until somebody switches it off.'
  }
  if (phase === 'waiting') {
    return `Set to start on ${formatDay(from)}${until ? ` and to turn itself off after ${formatDay(until)}` : ''}.`
  }
  if (phase === 'over') return `It turned itself off after ${formatDay(until)}.`
  return 'Off. Visitors see the usual site.'
}

function HolidayForm({ value, onUnsaved }) {
  const save = useUpsertSiteSetting()
  const stored = readHoliday(value)
  const phase = holidayPhase(value)
  // After its last day the switch reads as off, which is what it is.
  const on = phase === 'on' || phase === 'waiting'
  const [from, setFrom] = useState(stored.from || '')
  const [until, setUntil] = useState(stored.until || '')
  const [problem, setProblem] = useState('')
  const [saved, setSaved] = useState(false)
  const dirty = from !== (stored.from || '') || until !== (stored.until || '')
  useEffect(() => onUnsaved(dirty), [dirty, onUnsaved])

  const write = async (next) => {
    setProblem('')
    setSaved(false)
    try {
      await save.mutateAsync({ key: HOLIDAY_KEY, value: next })
      setFrom(next.from || '')
      setUntil(next.until || '')
      setSaved(true)
    } catch (err) {
      setProblem(errorText(err, 'We couldn’t save that. Nothing has changed.'))
    }
  }

  const turnOn = () => {
    // Switched on again after its last day, with the old dates still there: it
    // starts afresh without them.
    if (phase === 'over' && !dirty) return write({ on: true, from: null, until: null })
    const wrong = holidayDatesProblem(from, until)
    if (wrong) {
      setSaved(false)
      return setProblem(wrong)
    }
    return write({ on: true, from: from || null, until: until || null })
  }

  const edit = (set) => (e) => {
    set(e.target.value)
    setSaved(false)
    setProblem('')
  }

  return (
    <div className="max-w-2xl space-y-5">
      <Panel title="On the public site">
        <div className="mt-4 flex items-start justify-between gap-6">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-ink">Offer holiday mode to visitors</p>
            <p id="holiday-hint" className="mt-1 text-xs text-soft/55">
              A red ribbon hangs from the header of every page. Whoever pulls it gets the lights, the snow, the Christmas
              tree and Dash in his Christmas outfit. When off, the ribbon and all of it are gone for everyone.
            </p>
          </div>
          <Toggle
            checked={on}
            onChange={(next) => (next ? turnOn() : write({ ...stored, on: false }))}
            label="Offer holiday mode to visitors"
            describedBy="holiday-hint"
            disabled={save.isPending}
          />
        </div>
        <p data-holiday-state={phase} className="mt-4 text-sm text-soft/75">
          {standing(stored, phase)}
        </p>
      </Panel>

      <Panel title="Dates">
        <p className="mt-4 text-sm text-soft/75">
          Both days are included, on Cairo time. Leave the first day empty to start at once, or the last day empty to
          keep it on until somebody switches it off.
        </p>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            turnOn()
          }}
        >
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <Field label="First day" htmlFor="holiday-from">
              <input id="holiday-from" type="date" value={from} onChange={edit(setFrom)} className={inputCls} />
            </Field>
            <Field label="Last day" htmlFor="holiday-until">
              <input id="holiday-until" type="date" value={until} onChange={edit(setUntil)} className={inputCls} />
            </Field>
          </div>
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <button type="submit" disabled={save.isPending || (on && !dirty)} className={primaryBtnCls}>
              {save.isPending ? 'Saving…' : on ? 'Save dates' : from || until ? 'Turn on for these dates' : 'Turn on'}
            </button>
            {(from || until) && (
              <button
                type="button"
                disabled={save.isPending}
                onClick={() => {
                  setFrom('')
                  setUntil('')
                  setSaved(false)
                  setProblem('')
                }}
                className={outlineBtnCls}
              >
                Clear dates
              </button>
            )}
            <SaveStatus dirty={dirty} saved={saved} />
          </div>
        </form>
      </Panel>

      {problem && <ErrorText>{problem}</ErrorText>}
    </div>
  )
}

export default function HolidayPage() {
  usePageTitle('Holiday mode')
  const settings = useSiteSettingsAdmin()
  // Dates typed and not saved: the way back asks first.
  const [unsaved, setUnsaved] = useState(false)
  return (
    <>
      <PageHeader
        eyebrow="Site content"
        title="Holiday mode"
        subtitle="Switch the Christmas theme on or off, or give it dates. Changes go live within a minute."
        action={<BackToList ask={unsaved} />}
      />
      <Gate>
        {settings.isPending ? (
          <PageLoading />
        ) : settings.error ? (
          <Panel>
            <ErrorText>{errorText(settings.error, 'We couldn’t load the setting.')}</ErrorText>
          </Panel>
        ) : (
          <HolidayForm value={settings.data?.[HOLIDAY_KEY]} onUnsaved={setUnsaved} />
        )}
      </Gate>
    </>
  )
}
