import { useEffect, useRef, useState } from 'react'
import usePageTitle from '../../../hooks/usePageTitle.js'
import { errorText } from '../../../lib/errorText.js'
import {
  searchRosterMembers,
  useDecideVerification,
  useLinkVerificationToRoster,
  usePendingVerifications,
  useUndoVerification,
} from '../../queries.js'
import {
  ConfirmButton,
  ErrorText,
  PageHeader,
  PageLoading,
  Panel,
  StatusBadge,
  UndoLine,
  inputCls,
  outlineBtnCls,
  primaryBtnCls,
} from '../../portalUi.jsx'
import { when } from '../../workUi.jsx'
import { MEMBERSHIP_LABELS } from '../../constants.js'
import ExportButtons from '../../ExportButtons.jsx'

// /portal/admin/verification (EB only, gated by RequireEB). Approve sets the
// member active; decline leaves them unverified. Both go through the
// decide_verification RPC so the request and the profile change together.
//
// Decline, which sits beside Approve, asks for a second click. A decided
// request stays where it was for the rest of the visit, with what happened
// written where its buttons were. Said above the list, it would be out of
// sight for every row but the first few; and a row that left the list would
// take the keyboard's place with it.
//
// That sentence has an Undo beside it, for a decision made on this visit: the
// undo_verification_decision RPC puts the request back to pending and the
// member's status back to what it was, and the row gets its buttons again.
// The undo names the decision it takes back, and the database holds it to
// that: it refuses a decision that is no longer how the request stands, one a
// colleague made, and one whose undoing would overwrite something newer. Its
// sentence is shown under the row.

// On a touch screen the two buttons are at least a thumb tall; with a mouse
// they keep the portal's small pill.
const tapCls = '[@media(pointer:coarse)]:min-h-[44px]'

// Oldest first, the order the queue is fetched in.
const byRequested = (a, b) => (a.created_at < b.created_at ? -1 : a.created_at > b.created_at ? 1 : 0)

// What a row says once its request has been decided. `member` is the roster
// member the account was matched to, when it was.
function outcome(req, decision, byOther = false, member = null) {
  const name = req.profile?.full_name || req.profile?.email
  if (byOther) return `Someone else had already ${decision} ${name ? `${name}’s` : 'that'} request.`
  if (member) {
    return `Matched to ${member.full_name} on the roster, who now signs in with ${req.profile?.email || 'this account'}. ${
      member.status_now === 'active' ? 'They are an active member.' : 'Their membership follows the roster.'
    }`
  }
  return decision === 'approved'
    ? `Approved. ${name || 'They'} ${name ? 'is' : 'are'} now an active member.`
    : `Declined. ${name ? `${name}’s` : 'Their'} membership status has not changed.`
}

// What a row says once its decision has been taken back. `already` is true
// when this press found it taken back before: only the person who made a
// decision can undo it, so that was their own doing, in another tab or with a
// press whose answer never arrived.
function undone(req, already = false) {
  const name = req.profile?.full_name || req.profile?.email
  const waiting = `${name ? `${name}’s` : 'The'} request is waiting for a decision again.`
  return already ? `That decision had already been undone. ${waiting}` : `Decision undone. ${waiting}`
}

// 'approved' or 'declined' when the database refused because the request was
// decided in the meantime (by another board member, or in another tab), else
// ''. Its own words for that hold the request's id and are not for the page.
function decidedElsewhere(err) {
  if (err?.code !== '22023') return ''
  return /\bis already (approved|declined)\b/.exec(err.message || '')?.[1] || ''
}

// Each row decides for itself, with a write of its own: its buttons are busy
// while it saves and the other rows stay as they are. `done` is what has
// happened to the request on this visit, once something has: { decision,
// byOther } after a decision, and { decision: '', undone: true, already } once
// that decision has been taken back. `lastPressed` is the page's note of the
// row whose button was pressed last.
function Row({ req, done, lastPressed, onDecided, onUndone, isPendingAgain }) {
  const p = req.profile || {}
  const decide = useDecideVerification()
  const undo = useUndoVerification()
  const link = useLinkVerificationToRoster()
  const [error, setError] = useState('')
  // The roster search under the row, while it is open.
  const [matching, setMatching] = useState(false)
  const sending = decide.isPending ? decide.variables?.decision : ''
  const decided = Boolean(done?.decision)
  // The buttons go once the request is decided, and Undo goes once it is
  // pressed. If the keyboard was on one of them it is now nowhere, and the next
  // Tab would start from the top of the page: put it on the sentence that says
  // what happened. After a decision the next Tab is then Undo, and after an
  // undo it is Decline. Only the row pressed last does this, and only while
  // the keyboard is nowhere, so a person who has gone on to another row while
  // this one was saving is left where they are.
  const said = useRef(null)
  const saidUndone = useRef(null)
  useEffect(() => {
    if (!done || lastPressed.current !== req.id) return
    const active = document.activeElement
    if (active && active !== document.body) return
    const line = done.decision ? said.current : saidUndone.current
    line?.focus({ preventScroll: true })
  }, [done, lastPressed, req.id])

  const run = async (decision) => {
    lastPressed.current = req.id
    setError('')
    try {
      await decide.mutateAsync({
        request_id: req.id,
        decision,
        new_status: decision === 'approved' ? 'active' : undefined,
      })
      onDecided(req, decision)
    } catch (err) {
      const already = decidedElsewhere(err)
      if (already) onDecided(req, already, true)
      else setError(errorText(err, 'We couldn’t save that decision.'))
    }
  }

  const match = async (member) => {
    lastPressed.current = req.id
    setError('')
    try {
      const statusNow = await link.mutateAsync({ request_id: req.id, roster_entry: member.id })
      setMatching(false)
      onDecided(req, 'approved', false, { ...member, status_now: statusNow })
    } catch (err) {
      const already = decidedElsewhere(err)
      if (already) {
        setMatching(false)
        onDecided(req, already, true)
      } else setError(errorText(err, 'We couldn’t match that roster member.'))
    }
  }

  const takeBack = async () => {
    lastPressed.current = req.id
    setError('')
    try {
      // The decision this line is about goes with the request's id. If the
      // request has been decided again since (this line was left open in
      // another tab), the database refuses, and the later decision stands.
      await undo.mutateAsync({ request_id: req.id, decision: done.decision })
      onUndone(req)
    } catch (err) {
      // The database refuses an undo of a request that is pending. This one
      // is pending if the decision was taken back already: by the same
      // person in another tab, or by an earlier press here whose answer was
      // lost on the way. The queue is read again to find out, and the row
      // then says so and has its buttons again. Every other refusal leaves
      // the request decided, and is shown as the database worded it.
      if (err?.code === '22023' && (await isPendingAgain(req))) onUndone(req, true)
      else setError(errorText(err, 'We couldn’t undo that decision.'))
    }
  }

  return (
    <li className="rounded-2xl border border-line/10 bg-card p-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="truncate text-base font-semibold text-ink">
            {p.full_name || 'No name yet'}
          </p>
          <p className="truncate text-sm text-soft/70">{p.email || req.profile_id}</p>
          <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-soft/50">
            {/* Approving makes the member active, so the badge says so at once. */}
            <StatusBadge status={done?.decision === 'approved' ? 'active' : p.membership_status || 'unverified'} />
            <span>Requested {when(req.created_at)}</span>
          </div>
          {req.message && (
            <blockquote className="mt-3 border-l-2 border-line/15 pl-4 text-sm text-soft/70">
              {req.message}
            </blockquote>
          )}
          {/* That the decision was taken back. It stands before the buttons,
              which are back with it, so the next Tab from here is Decline.
              Always in the row, so a screen reader hears it when it comes. */}
          <p
            ref={saidUndone}
            role="status"
            tabIndex={-1}
            className={done?.undone ? 'mt-3 text-sm text-soft/75 focus:outline-none' : 'sr-only'}
          >
            {done?.undone ? undone(req, done.already) : ''}
          </p>
        </div>
        {/* Decline is as wide as its "Click again" wording from the start, so
            nothing moves when it asks. Where a narrow phone has no room for
            the pair on one line, each button takes a line of its own, edge to
            edge (`grow` does nothing while they fit side by side). */}
        {!decided && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={Boolean(sending) || link.isPending}
              aria-expanded={matching}
              onClick={() => setMatching((m) => !m)}
              className={`${outlineBtnCls} ${tapCls} grow`}
            >
              On the roster under another email
            </button>
            <ConfirmButton
              label="Decline"
              busyLabel="Declining…"
              busy={sending === 'declined'}
              disabled={Boolean(sending)}
              className={`${outlineBtnCls} ${tapCls} grow`}
              keepWidth
              onConfirm={() => run('declined')}
            />
            <button
              type="button"
              disabled={Boolean(sending)}
              onClick={() => run('approved')}
              // The ! is needed: without it the pill's own, larger padding wins
              // and Approve stands taller than Decline beside it. The unseen
              // border stands in for Decline's hairline, for the same reason.
              // min-w holds the longer "Approving…", so Decline never shifts.
              className={`${primaryBtnCls} ${tapCls} min-w-[7.5rem] grow border border-transparent !px-5 !py-1.5 text-xs`}
            >
              {sending === 'approved' ? 'Approving…' : 'Approve'}
            </button>
          </div>
        )}
        {/* What happened, where the buttons were, with the way to take it
            back. The line is always in the row, so a screen reader hears the
            sentence when it comes; out of sight until there is one, and out of
            the row's layout with it. A decision someone else made is not this
            person's to undo, and the database would refuse it, so it gets the
            sentence alone. Only this line is busy while the undo is sent. */}
        <div ref={said} tabIndex={-1} className={decided ? 'max-w-xs focus:outline-none' : 'sr-only'}>
          <UndoLine
            onUndo={done?.byOther || done?.member ? undefined : takeBack}
            busy={undo.isPending}
            className="py-1 text-sm"
          >
            {decided ? outcome(req, done.decision, done.byOther, done.member) : null}
          </UndoLine>
        </div>
      </div>
      {matching && !decided && (
        <RosterMatch email={p.email} name={p.full_name} busy={link.isPending} onPick={match} onClose={() => setMatching(false)} />
      )}
      {error && (
        <div className="mt-3">
          <ErrorText>{error}</ErrorText>
        </div>
      )}
    </li>
  )
}

// The roster search under a request: the board finds the member this person
// already is, and gives them the account's email. Starts from the account's
// name, as the likeliest way to find them. A member who has an account of
// their own already cannot be picked.
function RosterMatch({ email, name, busy, onPick, onClose }) {
  const [q, setQ] = useState(name || '')
  const [rows, setRows] = useState(null)
  const [loadError, setLoadError] = useState('')
  const [chosen, setChosen] = useState(null)

  useEffect(() => {
    const words = q.trim()
    if (words.length < 2) {
      setRows([])
      return
    }
    let live = true
    const t = setTimeout(() => {
      searchRosterMembers(words)
        .then((found) => {
          if (!live) return
          setRows(found)
          setLoadError('')
        })
        .catch((err) => live && setLoadError(errorText(err, 'We couldn’t search the roster.')))
    }, 250)
    return () => {
      live = false
      clearTimeout(t)
    }
  }, [q])

  return (
    <div className="mt-4 rounded-xl border border-line/10 bg-page p-4">
      <label className="block text-xs font-semibold text-soft/70" htmlFor={`match-${email}`}>
        Find them on the roster
      </label>
      <input
        id={`match-${email}`}
        type="search"
        value={q}
        autoFocus
        onChange={(e) => {
          setQ(e.target.value)
          setChosen(null)
        }}
        placeholder="Name or email"
        className={`${inputCls} mt-2`}
      />
      {loadError && (
        <div className="mt-2">
          <ErrorText>{loadError}</ErrorText>
        </div>
      )}
      {rows && rows.length === 0 && q.trim().length >= 2 && !loadError && (
        <p className="mt-3 text-sm text-soft/60">Nobody on the roster matches that.</p>
      )}
      {rows && rows.length > 0 && (
        <ul className="mt-3 space-y-1" aria-label="Roster members">
          {rows.map((r) => {
            const taken = Boolean(r.profile_id)
            const picked = chosen?.id === r.id
            return (
              <li key={r.id}>
                <button
                  type="button"
                  disabled={taken || busy}
                  aria-pressed={picked}
                  onClick={() => setChosen(r)}
                  className={`w-full rounded-lg px-3 py-2 text-left text-sm transition-colors ${tapCls} ${
                    picked ? 'bg-medical/15 ring-1 ring-medical/50' : 'hover:bg-veil/10'
                  } disabled:cursor-not-allowed disabled:opacity-45`}
                >
                  <span className="block font-semibold text-ink">{r.full_name}</span>
                  <span className="block text-xs text-soft/65">
                    {[r.email || 'No email on the roster', r.status, taken ? 'Has an account already' : '']
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      )}
      <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
        <button type="button" onClick={onClose} disabled={busy} className={`${outlineBtnCls} ${tapCls}`}>
          Cancel
        </button>
        {/* Changing a member's email on the roster asks twice. */}
        <ConfirmButton
          label={chosen ? `Give ${email} to ${chosen.full_name}` : 'Choose a member'}
          busyLabel="Matching…"
          confirmLabel="Click again to match"
          busy={busy}
          disabled={!chosen || busy}
          onConfirm={() => onPick(chosen)}
          className={`${primaryBtnCls} ${tapCls} border border-transparent !px-5 !py-1.5 text-xs`}
        />
      </div>
    </div>
  )
}

const REQUEST_COLUMNS = [
  { label: 'Name', value: (r) => r.profile?.full_name || '' },
  { label: 'Email', value: (r) => r.profile?.email || '' },
  { label: 'Status', value: (r) => MEMBERSHIP_LABELS[r.profile?.membership_status] || r.profile?.membership_status || '' },
  { label: 'Requested', value: (r) => when(r.created_at) },
  { label: 'Message', value: (r) => r.message || '' },
]

export default function VerificationQueuePage() {
  usePageTitle('Verification queue')
  const pending = usePendingVerifications(true)
  // The requests decided on this visit, by id, each with its row as it was.
  // The list is fetched again a moment after a decision and no longer holds
  // them; the page goes on showing them where they stood, without their
  // buttons. A request whose decision was taken back stays here too, marked
  // `undone`: its row has its buttons again at once, without waiting for the
  // list to be fetched with it back in.
  const [decided, setDecided] = useState(() => new Map())
  // The id of the request whose button was pressed last (see Row).
  const lastPressed = useRef(null)
  const unseen = (pending.data || []).filter((req) => !decided.has(req.id))
  const rows = [...unseen, ...[...decided.values()].map((d) => d.req)].sort(byRequested)
  // The requests still to be decided: what the export holds, and what
  // "Nothing waiting" is said about.
  const waiting = rows.filter((req) => !decided.get(req.id)?.decision)

  const onDecided = (req, decision, byOther = false, member = null) => {
    setDecided((prev) => new Map(prev).set(req.id, { req, decision, byOther, member }))
    // Decided elsewhere, the list here is out of date: other rows may be too.
    if (byOther) pending.refetch()
  }
  const onUndone = (req, already = false) => {
    setDecided((prev) => new Map(prev).set(req.id, { req, decision: '', undone: true, already }))
  }
  // Whether the queue, read again now, holds this request. A read that fails
  // still hands back the list from before, which proves nothing, so it
  // answers no and the row shows what the undo itself was told.
  const isPendingAgain = async (req) => {
    const read = await pending.refetch()
    return !read.isError && Array.isArray(read.data) && read.data.some((r) => r.id === req.id)
  }

  return (
    <>
      <PageHeader
        eyebrow="Executive Board"
        title="Verification queue"
        subtitle="People who signed in but aren’t on the roster. Approve makes them an active member."
        action={
          <ExportButtons
            title="Verification queue"
            subtitle="Members waiting for the Executive Board to confirm them."
            filename="ausss-verification-queue"
            columns={REQUEST_COLUMNS}
            rows={waiting}
          />
        }
      />

      {pending.isPending ? (
        <PageLoading />
      ) : pending.error && !pending.data ? (
        // Only when there is no list to show. A list that could not be fetched
        // again stays up, and with it what was decided on this visit.
        <Panel>
          <ErrorText>{errorText(pending.error, 'We couldn’t load the queue.')}</ErrorText>
        </Panel>
      ) : (
        <>
          {rows.length > 0 && (
            <ul className="space-y-4">
              {rows.map((req) => (
                <Row
                  key={req.id}
                  req={req}
                  done={decided.get(req.id)}
                  lastPressed={lastPressed}
                  onDecided={onDecided}
                  onUndone={onUndone}
                  isPendingAgain={isPendingAgain}
                />
              ))}
            </ul>
          )}
          {waiting.length === 0 && (
            <Panel className={rows.length > 0 ? 'mt-4' : ''}>
              <p className="text-sm text-soft/70">Nothing waiting. Nice.</p>
            </Panel>
          )}
        </>
      )}
    </>
  )
}
