import { useEffect, useMemo, useRef, useState } from 'react'
import useLeaveWarning from '../../../hooks/useLeaveWarning.js'
import { errorText } from '../../../lib/errorText.js'
import { pressCls } from '../../../lib/motion.js'
import ExportButtons from '../../ExportButtons.jsx'
import SortableList from '../../SortableList.jsx'
import { dateStamp, downloadText, toCsv } from '../../exportFile.js'
import {
  MAX_OPTIONS,
  OPTION_LETTERS,
  PASSAGE_MAX,
  SECTIONS,
  TOPIC_MAX,
  dropOption,
  letterOf,
  moveTopic,
  numberQuestions,
  parseQuestionFile,
  questionColumns,
  questionFault,
  questionTemplateCsv,
  sortChanges,
  sectionCounts,
  sectionId,
  sectionName,
  sectionShort,
  tidyTopic,
  topicGroups,
  topicNames,
} from '../../examFile.js'
import {
  examPictureUrl,
  removeExamPicture,
  uploadExamPicture,
  useExamPassages,
  useExamQuestions,
  usePassageMutations,
  useQuestionMutations,
} from '../../examQueries.js'
import { makePictureLedger } from '../../examPictures.js'
import { readProblem } from '../../examStats.js'
import {
  CheckField,
  ConfirmButton,
  ErrorText,
  Field,
  Panel,
  Spinner,
  UndoLine,
  inputCls,
  outlineBtnCls,
  primaryBtnCls,
} from '../../portalUi.jsx'
import { StatusChip, countOf, tapCls, tapReachCls } from './ExamsPage.jsx'
import { PHOTO_ACCEPT } from '../../../lib/decodeImage.js'

// The Questions part of /portal/exam/:id. The questions in the officers' order
// with the right option marked, one form to add or change a question, removing
// and reordering, importing questions from a spreadsheet (examFile.js reads
// it) and exporting them as a PDF or a CSV. `exam` is the row from
// examQueries.js. Each student gets the questions, and each question's
// options, in an order of their own; the order here is only the officers'.
//
// Once the first student has started, the database lets nothing change but a
// question's right answer and its place in this list, so the form then offers
// only the right answer and says why.
//
// A question is in one of three sections: shared (everybody answers it), or
// one of the two optional blocks, professional exchange (SCOPE) and research
// exchange (SCORE). It may be read with a passage, a text or a picture that
// several questions share, and then it is in the passage's section. It may
// have a picture of its own, and may be a picture with no words.
//
// A section is split into topics. A topic is a name on a question (“Ethics”),
// and a section's questions with the same name are one part of the paper,
// under that name: as many questions as the officers give it. The list shows
// each topic under its heading, a question is dragged within its topic, and
// a topic moves up or down as a whole. A question with no topic is in its
// section's part with no heading. A passage has a topic as it has a section.

const NO_QUESTIONS = []
const NO_PASSAGES = []
const NO_TOPICS = []
const BLANK = { body: '', options: ['', '', '', ''], correct: null, keepOrder: false, section: 'shared', topic: '', passageId: '', imagePath: null }

function formFrom(question) {
  if (!question) return BLANK
  return {
    body: question.body,
    options: [...question.options],
    correct: question.correct,
    keepOrder: Boolean(question.keep_option_order),
    section: sectionId(question.section),
    topic: tidyTopic(question.topic),
    passageId: question.passage_id || '',
    imagePath: question.image_path || null,
  }
}

// The first words of a passage, for a list or a menu.
const snippet = (text, max = 70) => {
  const flat = String(text || '').replace(/\s+/g, ' ').trim()
  if (!flat) return 'A picture with no text'
  return [...flat].length > max ? `${[...flat].slice(0, max).join('')}…` : flat
}

// ---- a picture ------------------------------------------------------------------

// The pictures a form has uploaded: which of them may be removed from the
// bucket, and when, is makePictureLedger's to say (src/portal/examPictures.js,
// where the rules are written out and tested). `stored` is the picture of the
// row the form edits; `editsARow` is false for the form that adds new rows.
function usePictureCleanup(stored, editsARow) {
  const ledger = useRef(null)
  if (!ledger.current) ledger.current = makePictureLedger(stored, editsARow, removeExamPicture)
  useEffect(() => {
    const mine = ledger.current
    mine.opened()
    return () => mine.closed()
  }, [])
  return ledger.current
}

// `onBusy` is told while a picture is on its way up, so the form can hold its
// Save back: a save sent meanwhile would go without the picture.
function PictureField({ examId, idBase, path, onChange, onUploaded, onBusy, disabled = false, what = 'question' }) {
  const fileRef = useRef(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const onFile = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setError('')
    setBusy(true)
    onBusy?.(true)
    try {
      const uploaded = await uploadExamPicture(examId, file)
      onUploaded(uploaded)
      onChange(uploaded)
    } catch (err) {
      setError(errorText(err, 'The picture could not be uploaded.'))
    } finally {
      setBusy(false)
      onBusy?.(false)
    }
  }
  return (
    <div>
      <p className={legendCls}>Picture</p>
      <p className="mb-3 mt-1 text-xs text-soft/50">
        Optional. A diagram, a scan or a photo, shown under the {what}’s text. A JPEG, PNG, WebP or HEIC; it is made smaller
        for phones.
      </p>
      {path && (
        <img
          src={examPictureUrl(path)}
          alt={`The ${what}’s picture`}
          className="mb-3 block h-auto max-h-72 w-auto max-w-full rounded-xl border border-line/10 bg-white"
        />
      )}
      <div className="flex flex-wrap items-center gap-3">
        <input id={`${idBase}-picture`} ref={fileRef} type="file" accept={PHOTO_ACCEPT} onChange={onFile} className="hidden" />
        <button type="button" className={`${outlineBtnCls} ${tapCls}`} disabled={disabled || busy} onClick={() => fileRef.current?.click()}>
          {busy ? 'Uploading…' : path ? 'Replace the picture' : 'Add a picture'}
        </button>
        {path && (
          <button type="button" className={`${outlineBtnCls} ${tapCls}`} disabled={disabled || busy} onClick={() => onChange(null)}>
            Take the picture out
          </button>
        )}
      </div>
      {error && (
        <div className="mt-2">
          <ErrorText>{error}</ErrorText>
        </div>
      )}
    </div>
  )
}

function Tick() {
  return (
    <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth="2.6" aria-hidden="true">
      <path d="M5 12.5l4.5 4.5L19 7.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

// A field group's name, in the plain words of a field's label (Field in
// portalUi.jsx): the small blue capitals are a panel's title.
const legendCls = 'block text-sm font-medium text-ink'

// The one form for a question: a new one (no `question`; it is added at the
// end and the form empties for the next) or one being changed (`onDone` closes
// it). `number` is the question's place in the list.
function QuestionForm({ exam, question = null, number, passages = NO_PASSAGES, topics = NO_TOPICS, onDone }) {
  const { save } = useQuestionMutations(exam.id)
  const [form, setForm] = useState(() => formFrom(question))
  const pictures = usePictureCleanup(question?.image_path, Boolean(question))
  const [uploading, setUploading] = useState(false)
  // The passage chosen in the form, if it is still there.
  const passage = passages.find((p) => p.id === form.passageId) || null
  // What is wrong with the form, found when it was sent (questionFault). It is
  // said beside the part it is about, and goes at the next change.
  const [fault, setFault] = useState(null)
  // A save the database refused.
  const [error, setError] = useState('')
  const [note, setNote] = useState('')
  // The option the cross last took out, while Undo can still bring it back:
  // { options, correct, index }, the form's options as they were.
  const [taken, setTaken] = useState(null)
  const bodyRef = useRef(null)
  const formRef = useRef(null)
  // After the first start only the right answer may differ.
  const keyOnly = Boolean(question) && exam.started
  const prefix = `q-${question?.id || 'new'}`
  const optionId = (i) => `${prefix}-option-${i}`
  const rightId = (i) => `${prefix}-right-${i}`
  // With only the right answer open, everything else is the question as it is
  // stored, whatever was typed into the form before the exam started.
  const work = keyOnly ? { ...formFrom(question), correct: form.correct } : form
  // The form for a new question keeps its section and its topic for the next
  // one, so those two alone are nothing that could be lost.
  const clean = question ? formFrom(question) : { ...BLANK, section: work.section, topic: work.topic }
  const dirty = JSON.stringify(work) !== JSON.stringify(clean)
  // Closing or reloading the tab would lose a question that is half written:
  // the browser asks first.
  useLeaveWarning(dirty || save.isPending)

  // The id of what takes the keyboard after the next paint, for when the
  // button that was pressed is gone by then (the row's Edit button, which this
  // form replaced; the cross of an option that was taken out), and for a
  // field the form sends the officer to.
  const focusNext = useRef(question ? (keyOnly ? rightId(form.correct ?? 0) : `${prefix}-body`) : null)
  useEffect(() => {
    if (!focusNext.current) return
    document.getElementById(focusNext.current)?.focus()
    focusNext.current = null
  })

  const patch = (next) => {
    setNote('')
    setFault(null)
    setError('')
    setTaken(null)
    setForm((f) => ({ ...f, ...next }))
  }
  const setOption = (index, value) => patch({ options: form.options.map((o, i) => (i === index ? value : o)) })

  const addOption = () => {
    patch({ options: [...form.options, ''] })
    // Straight into the new field. At six options the button is gone as well.
    focusNext.current = optionId(form.options.length)
  }
  const takeOut = (index) => {
    const before = { options: form.options, correct: form.correct, index }
    patch(dropOption(form.options, form.correct, index))
    // Only an option with words in it is worth bringing back.
    if (form.options[index].trim()) setTaken(before)
    focusNext.current = optionId(Math.min(index, form.options.length - 2))
  }
  const putBack = () => {
    focusNext.current = optionId(taken.index)
    patch({ options: taken.options, correct: taken.correct })
  }

  // Whether the keyboard is still in this form, or nowhere (the Save button it
  // was on is switched off while the save runs). A save can land after the
  // officer has gone on to another question's form or another part of the
  // exam: the keyboard is then where they put it, and is left there.
  const keyboardIsHere = () => {
    const active = document.activeElement
    return !active || active === document.body || Boolean(formRef.current?.contains(active))
  }
  // Closes a question's form. `takeKeyboard` false leaves the keyboard where
  // it is; otherwise the list hands it to the row's Edit button.
  const close = (takeKeyboard = true) => onDone?.(takeKeyboard)

  const submit = async (e) => {
    e.preventDefault()
    setError('')
    setNote('')
    setTaken(null)
    const found = questionFault(work)
    setFault(found)
    if (found) {
      // Said beside what it is about (faultLine): take the officer there.
      focusNext.current =
        found.at === 'body' ? `${prefix}-body` : found.at === 'options' ? optionId(found.index ?? 0) : rightId(0)
      return
    }
    try {
      if (!keyOnly) pictures.sending(form.imagePath)
      await save.mutateAsync({
        id: question?.id ?? null,
        // With only the right answer open, the rest goes back exactly as it is stored.
        body: keyOnly ? question.body : form.body.trim(),
        options: keyOnly ? question.options : form.options.map((o) => o.trim()),
        correct: work.correct,
        keepOrder: keyOnly ? Boolean(question.keep_option_order) : form.keepOrder,
        // ... and its section, topic, passage and picture are not sent at all.
        more: keyOnly
          ? null
          : {
              section: passage ? sectionId(passage.section) : form.section,
              topic: tidyTopic(passage ? passage.topic : form.topic),
              passage_id: passage ? passage.id : null,
              image_path: form.imagePath,
            },
      })
      if (!keyOnly) pictures.saved(form.imagePath)
      if (question) {
        close(keyboardIsHere())
        return
      }
      // The next question is most often in the same section and topic.
      setForm({ ...BLANK, section: form.section, topic: tidyTopic(form.topic) })
      setNote(
        passage
          ? 'Added, beside the other questions of its passage.'
          : tidyTopic(form.topic)
            ? 'Added at the end of its topic.'
            : 'Added at the end of its section.',
      )
      // Ready for the next question, unless the officer is typing elsewhere.
      if (keyboardIsHere()) bodyRef.current?.focus()
    } catch (err) {
      setError(errorText(err, 'The question could not be saved.'))
    }
  }

  // The form's own refusal, under the part it is about. `at` is one of
  // questionFault's places.
  const faultId = `${prefix}-fault`
  const faultLine = (at) =>
    fault?.at === at && (
      <div className="mt-2">
        <ErrorText id={faultId}>{fault.problem}</ErrorText>
      </div>
    )

  const foot = (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="submit"
          className={`${primaryBtnCls} ${tapCls}`}
          disabled={save.isPending || uploading || (Boolean(question) && !dirty)}
        >
          {save.isPending ? 'Saving…' : uploading ? 'Uploading the picture…' : !question ? 'Add question' : keyOnly ? 'Save the right answer' : 'Save'}
        </button>
        {question &&
          (dirty ? (
            // Changes are about to go: the button turns red and asks once more.
            <ConfirmButton
              label="Cancel"
              confirmLabel="Discard changes"
              onConfirm={() => close()}
              disabled={save.isPending}
              className={`${outlineBtnCls} ${tapCls}`}
            />
          ) : (
            <button type="button" className={`${outlineBtnCls} ${tapCls}`} onClick={() => close()}>
              Cancel
            </button>
          ))}
        {/* In the page from the start, so a screen reader says it when it comes. */}
        <p role="status" className={note ? 'text-xs text-ok' : 'sr-only'}>
          {note}
        </p>
      </div>
      <ErrorText>{error}</ErrorText>
    </>
  )

  // After the first start: the question and its options as text that wraps, so
  // every option can be read whole, with only the choice of the right one to
  // make. Why comes first, before the choice.
  if (keyOnly) {
    return (
      <form ref={formRef} onSubmit={submit} className="space-y-5">
        <p className="text-xs text-warn">
          The exam has started, so this question’s text and options are fixed. You can still correct its right answer:
          every paper is marked against it the next time the results are read.
        </p>
        {/* The first student started while this form was open with other changes typed into it. */}
        {JSON.stringify({ ...form, correct: null }) !== JSON.stringify({ ...formFrom(question), correct: null }) && (
          <p role="alert" className="text-xs text-danger">
            The exam started while this form was open. The other changes typed here can no longer be saved; only the
            right answer can.
          </p>
        )}
        <fieldset className="min-w-0" aria-describedby={fault ? faultId : undefined}>
          <legend className={legendCls}>Question {number}</legend>
          {/* dir="auto", here and on each option: a question written in Arabic
              reads from the right, with its full stop at the right end. */}
          {question.body && (
            <p dir="auto" className="mt-3 whitespace-pre-wrap break-words text-sm font-semibold text-ink">
              {question.body}
            </p>
          )}
          {question.image_path && (
            <img
              src={examPictureUrl(question.image_path)}
              alt={`The picture of question ${number}`}
              className="mt-3 block h-auto max-h-72 w-auto max-w-full rounded-xl border border-line/10 bg-white"
            />
          )}
          <p className="mb-3 mt-4 text-xs text-soft/50">Choose the right option.</p>
          <ul className="space-y-2">
            {work.options.map((option, i) => {
              const right = work.correct === i
              return (
                <li key={i} className={`rounded-xl border ${right ? 'border-emerald-400/50' : 'border-line/10'}`}>
                  <label className="flex min-h-[44px] cursor-pointer items-start gap-3 p-3 text-sm">
                    <input
                      id={rightId(i)}
                      type="radio"
                      name={`${prefix}-right`}
                      className="mt-0.5 h-4 w-4 shrink-0"
                      checked={right}
                      onChange={() => patch({ correct: i })}
                    />
                    <span className="w-4 shrink-0 font-semibold text-ink">{letterOf(i)}</span>
                    <span className="min-w-0 flex-1">
                      <span dir="auto" className="block whitespace-pre-wrap break-words text-soft/85">
                        {option}
                      </span>
                      {right && (
                        <span className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-ok">
                          <Tick />
                          Right answer
                        </span>
                      )}
                    </span>
                  </label>
                </li>
              )
            })}
          </ul>
          {/* Only the right answer can be at fault here; whatever the fault,
              this is where it is said. */}
          {fault && faultLine(fault.at)}
        </fieldset>
        <p className="text-xs text-soft/55">
          {question.keep_option_order
            ? 'Keeps its options in order: every student sees them as written here.'
            : 'Each student gets these options in an order of their own.'}
        </p>
        {foot}
      </form>
    )
  }

  return (
    <form ref={formRef} onSubmit={submit} className="mt-4 space-y-5">
      <Field
        label={question ? `Question ${number}` : 'Question'}
        htmlFor={`${prefix}-body`}
        hint="Leave it empty only for a question that is a picture."
      >
        {/* Where the browser can, the box grows with a long question, so all of
            it is in view while it is being changed. */}
        <textarea
          id={`${prefix}-body`}
          ref={bodyRef}
          className={`${inputCls} min-h-[5.5rem] [field-sizing:content]`}
          value={form.body}
          onChange={(e) => patch({ body: e.target.value })}
          maxLength={2000}
          aria-invalid={fault?.at === 'body' || undefined}
        />
        {faultLine('body')}
      </Field>

      <PictureField
        examId={exam.id}
        idBase={prefix}
        path={form.imagePath}
        onChange={(imagePath) => patch({ imagePath })}
        onUploaded={pictures.added}
        onBusy={setUploading}
        disabled={save.isPending}
      />

      <div className="grid gap-5 sm:grid-cols-2">
        <Field
          label="Section"
          htmlFor={`${prefix}-section`}
          hint={passage ? 'A question read with a passage is in the passage’s section.' : 'Shared questions are answered by everybody.'}
        >
          <select
            id={`${prefix}-section`}
            className={inputCls}
            value={passage ? sectionId(passage.section) : form.section}
            disabled={Boolean(passage)}
            onChange={(e) => patch({ section: e.target.value })}
          >
            {SECTIONS.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </Field>
        <Field
          label="Topic"
          htmlFor={`${prefix}-topic`}
          hint={
            passage
              ? 'A question read with a passage is in the passage’s topic.'
              : 'Optional. The heading of a part of the section, such as “Ethics”. A topic’s questions stay together on every paper.'
          }
        >
          <input
            id={`${prefix}-topic`}
            className={inputCls}
            value={passage ? tidyTopic(passage.topic) : form.topic}
            disabled={Boolean(passage)}
            onChange={(e) => patch({ topic: e.target.value })}
            maxLength={TOPIC_MAX}
            list={`${prefix}-topics`}
            autoComplete="off"
          />
          {/* The topics the exam already has, so a name is chosen and not typed a second way. */}
          <datalist id={`${prefix}-topics`}>
            {topics.map((topic) => (
              <option key={topic} value={topic} />
            ))}
          </datalist>
        </Field>
        <Field
          label="Read with a passage"
          htmlFor={`${prefix}-passage`}
          hint={passages.length === 0 ? 'Add a passage under Passages first.' : 'The passage is shown above its questions, which stay together.'}
        >
          <select
            id={`${prefix}-passage`}
            className={inputCls}
            value={passage ? passage.id : ''}
            disabled={passages.length === 0}
            onChange={(e) => {
              // The question is in its passage's section and topic from now on, also if the passage is taken off again.
              const chosen = passages.find((p) => p.id === e.target.value)
              patch({
                passageId: e.target.value,
                ...(chosen ? { section: sectionId(chosen.section), topic: tidyTopic(chosen.topic) } : {}),
              })
            }}
          >
            <option value="">No passage</option>
            {passages.map((p, i) => (
              <option key={p.id} value={p.id}>
                {`Passage ${i + 1} (${sectionShort(p.section)}): ${snippet(p.body, 50)}`}
              </option>
            ))}
          </select>
        </Field>
      </div>

      <fieldset className="min-w-0" aria-describedby={fault?.at === 'correct' ? faultId : undefined}>
        <legend className={legendCls}>Options</legend>
        <p className="mb-3 mt-1 text-xs text-soft/50">
          Between two and six. Choose the right one with the button beside its letter.
        </p>
        <ul className="space-y-2">
          {form.options.map((option, i) => {
            const letter = letterOf(i)
            const right = form.correct === i
            const atFault = fault?.at === 'options' && fault.index === i
            return (
              // On a phone the option's text has a line to itself, under its
              // letter: beside the letter and the cross it would show a dozen
              // characters of a sentence. From a tablet up they share one line.
              <li
                key={i}
                className={`flex flex-wrap items-center gap-2 rounded-xl border p-2 ${right ? 'border-emerald-400/50' : 'border-line/10'}`}
              >
                {/* The label is 44px each way for a finger; the margin takes
                    the extra height back, so the row is no taller for it. */}
                <label className="-my-2 flex min-h-[44px] min-w-[44px] shrink-0 cursor-pointer items-center gap-2 pl-1 text-sm font-semibold text-ink">
                  <input
                    id={rightId(i)}
                    type="radio"
                    name={`${prefix}-right`}
                    className="h-4 w-4"
                    checked={right}
                    onChange={() => patch({ correct: i })}
                  />
                  <span aria-hidden="true">{letter}</span>
                  <span className="sr-only">Option {letter} is the right answer</span>
                </label>
                <input
                  id={optionId(i)}
                  className={`${inputCls} ${tapCls} order-last min-w-0 basis-full sm:order-none sm:flex-1`}
                  value={option}
                  onChange={(e) => setOption(i, e.target.value)}
                  maxLength={500}
                  aria-label={`Option ${letter}`}
                  aria-invalid={atFault || undefined}
                  aria-describedby={atFault ? faultId : undefined}
                />
                {right && (
                  <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-ok">
                    <Tick />
                    Right answer
                  </span>
                )}
                {form.options.length > 2 && (
                  <button
                    type="button"
                    onClick={() => takeOut(i)}
                    className={`ml-auto grid h-8 w-8 shrink-0 place-items-center rounded-full text-soft/55 ${pressCls} ${tapReachCls} hover:bg-veil/10 hover:text-danger`}
                    aria-label={`Take option ${letter} out`}
                    title={`Take option ${letter} out`}
                  >
                    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                      <path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" />
                    </svg>
                  </button>
                )}
              </li>
            )
          })}
        </ul>
        {faultLine('options')}
        {faultLine('correct')}
        {/* An option taken out with words in it can be brought back until the
            form changes again. The line is in the page from the start, so a
            screen reader says it when it comes. */}
        <UndoLine onUndo={putBack} className="mt-3 py-1">
          {taken ? `Option ${letterOf(taken.index)} taken out.` : null}
        </UndoLine>
        {form.options.length < MAX_OPTIONS && (
          <button type="button" className={`${outlineBtnCls} ${tapCls} mt-3`} onClick={addOption}>
            Add an option
          </button>
        )}
      </fieldset>

      {/* A tick box, not a switch: it counts once the question is saved. The
          margin takes back the room the box keeps for a finger. */}
      <div>
        <CheckField
          className="-my-3"
          checked={form.keepOrder}
          onChange={(keepOrder) => patch({ keepOrder })}
          label="Keep the options in this order (for a last option such as ‘All of the above’)"
          hint="Otherwise each student gets them in an order of their own."
        />
      </div>

      {foot}
    </form>
  )
}

// The id of a row's Edit button: when the row's form closes, the keyboard goes
// back to the button that opened it.
const editButtonId = (questionId) => `q-${questionId}-edit`

// One question as the list shows it, or its form while it is being changed.
// `removeError` is what the database said when asked to remove this question.
function QuestionRow({ exam, question, number, passages, topics, passageNumber, handle, editing, onEdit, onDone, onRemove, removing, removeError }) {
  if (editing) {
    return (
      <div className="p-4">
        <QuestionForm exam={exam} question={question} number={number} passages={passages} topics={topics} onDone={onDone} />
      </div>
    )
  }
  return (
    <div className="flex items-start gap-2 p-3 sm:gap-3">
      {handle}
      <div className="min-w-0 flex-1">
        {/* dir="auto" on the text alone: a question or an option written in
            Arabic keeps its own direction after the number or the letter. */}
        <p className="whitespace-pre-wrap break-words text-sm font-semibold text-ink">
          <span className="mr-1.5 text-soft/55">{number}.</span>
          <span dir="auto">{question.body}</span>
        </p>
        {question.image_path && (
          <img
            src={examPictureUrl(question.image_path)}
            alt={`The picture of question ${number}`}
            loading="lazy"
            className="mt-2 block h-auto max-h-48 w-auto max-w-full rounded-xl border border-line/10 bg-white"
          />
        )}
        <ol className="mt-2 space-y-1">
          {question.options.map((option, i) => {
            const right = i === question.correct
            return (
              <li key={i} className={`flex items-start gap-2 text-sm ${right ? 'font-semibold text-ok' : 'text-soft/70'}`}>
                <span className="w-4 shrink-0">{letterOf(i)}</span>
                <span className="min-w-0 break-words">
                  <span dir="auto">{option}</span>
                  {right && (
                    <span className="ml-2 inline-flex items-center gap-1 whitespace-nowrap text-xs">
                      <Tick />
                      Right answer
                    </span>
                  )}
                </span>
              </li>
            )
          })}
        </ol>
        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
          {passageNumber && <StatusChip>Read with passage {passageNumber}</StatusChip>}
          {question.keep_option_order && <StatusChip>Keeps its options in order</StatusChip>}
          {question.correct == null && <StatusChip tone="warn">No right answer set</StatusChip>}
          {/* Each row's buttons say which question they are for, for a screen
              reader that lists the page's buttons. */}
          <button
            id={editButtonId(question.id)}
            type="button"
            className={`${outlineBtnCls} ${tapCls}`}
            onClick={onEdit}
            aria-label={exam.started ? `Correct the answer to question ${number}` : `Edit question ${number}`}
          >
            {exam.started ? 'Correct the answer' : 'Edit'}
          </button>
          {!exam.started && (
            // No wider reach from outside here: on a phone the red pill wraps under
            // Edit, and ConfirmButton's own smaller reach keeps clear of it.
            <span className="inline-flex">
              <ConfirmButton
                variant="text"
                label="Remove"
                ariaLabel={`Remove question ${number}`}
                confirmLabel="Click again to remove"
                busyLabel="Removing…"
                onConfirm={onRemove}
                busy={removing}
              />
            </span>
          )}
        </div>
        {/* In the row it is about: the list can be a hundred questions long. */}
        {removeError && (
          <div className="mt-2">
            <ErrorText>{removeError}</ErrorText>
          </div>
        )}
      </div>
    </div>
  )
}

// How many refused rows are listed before "and N more".
const PROBLEMS_SHOWN = 15

function ImportPanel({ exam }) {
  const { importRows } = useQuestionMutations(exam.id)
  const fileRef = useRef(null)
  const [reading, setReading] = useState(false)
  const [problems, setProblems] = useState([])
  const [note, setNote] = useState('')
  const [error, setError] = useState('')
  const busy = reading || importRows.isPending
  // A tab closed while the file is on its way leaves the officer not knowing
  // whether the questions went in: the browser asks first.
  useLeaveWarning(busy)

  const onFile = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setProblems([])
    setNote('')
    setError('')
    setReading(true)
    try {
      const read = await parseQuestionFile(file)
      if (read.problems.length > 0) {
        setProblems(read.problems)
        return
      }
      const added = await importRows.mutateAsync(read.rows)
      setNote(`Added ${countOf(added, 'question')} from ${file.name}.`)
    } catch (err) {
      // examFile.js's own sentences and the database's refusals are shown as
      // written; the spreadsheet reader's and the browser's words are not.
      setError(errorText(err, 'That file could not be imported.'))
    } finally {
      setReading(false)
    }
  }

  return (
    <Panel title="From a spreadsheet">
      <p className="mt-2 text-xs text-soft/55">
        An .xlsx or .csv file with one question on each row, in these columns: Question, Option A to Option F, Answer,
        Keep order, Section, Passage, Topic. Answer is the right option’s letter (A to F), its number (1 to 6) or its exact
        text. Keep order is “yes” for a question whose options must stay as written, and blank otherwise. Leave the
        options a question does not use empty. The questions are added after the ones already here, and nothing is
        imported unless every row is good.
      </p>
      <p className="mt-2 text-xs text-soft/55">
        Section is blank for a question everybody answers, “SCOPE” for the professional exchange’s section and “SCORE”
        for the research exchange’s. Passage is the text a question is read with: give the rows that share a passage
        the same text, one under the other. Topic is the heading of a part of the section, such as “Ethics”, or
        blank: every row with the same topic is in that part, however many rows that is, and the topics come on the
        paper in the order they first come in the file. Pictures do not come in a spreadsheet; add them here
        afterwards.
      </p>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <input ref={fileRef} type="file" accept=".xlsx,.csv" onChange={onFile} className="hidden" />
        <button type="button" className={`${outlineBtnCls} ${tapCls}`} disabled={busy} onClick={() => fileRef.current?.click()}>
          {busy ? 'Importing…' : 'Import from a spreadsheet'}
        </button>
        <button
          type="button"
          className={`${outlineBtnCls} ${tapCls}`}
          onClick={() => downloadText('exam-questions-template.csv', questionTemplateCsv())}
        >
          Download a template
        </button>
      </div>
      {/* In the page from the start, so a screen reader says it when it comes. */}
      <p role="status" className={note ? 'mt-3 text-sm text-ok' : 'sr-only'}>
        {note}
      </p>
      {error && (
        <div className="mt-3">
          <ErrorText>{error}</ErrorText>
        </div>
      )}
      {problems.length > 0 && (
        <div role="alert" className="mt-4 rounded-xl border border-red-400/40 p-4">
          <p className="text-sm font-semibold text-danger">
            Nothing was imported. Put {problems.length === 1 ? 'this' : 'these'} right in the file and choose it again.
          </p>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-soft/80">
            {problems.slice(0, PROBLEMS_SHOWN).map((problem) => (
              <li key={problem} className="break-words">
                {problem}
              </li>
            ))}
          </ul>
          {problems.length > PROBLEMS_SHOWN && (
            <p className="mt-2 text-xs text-soft/60">And {problems.length - PROBLEMS_SHOWN} more.</p>
          )}
        </div>
      )}
    </Panel>
  )
}

// The PDF, for reading: each question numbered, its options, the right one.
const pdfColumns = [
  { label: 'Question', value: (q) => `${q.label}. ${q.body || '(A picture with no words)'}` },
  { label: 'Section', value: (q) => sectionName(q.section) },
  { label: 'Topic', value: (q) => tidyTopic(q.topic) },
  { label: 'Read with this passage', value: (q) => q.passage_body ?? '' },
  { label: 'Picture', value: (q) => (q.image_path ? 'This question has a picture. It is shown in the portal.' : '') },
  ...OPTION_LETTERS.map((letter, i) => ({ label: `Option ${letter}`, value: (q) => q.options[i] ?? '' })),
  {
    label: 'Right answer',
    value: (q) => (q.correct == null ? 'Not set' : `${letterOf(q.correct)}. ${q.options[q.correct] ?? ''}`),
  },
  { label: 'Order of options', value: (q) => (q.keep_option_order ? 'Kept as written' : '') },
]

// ---- passages -------------------------------------------------------------------

const BLANK_PASSAGE = { body: '', section: 'shared', topic: '', imagePath: null }

// The form for a passage: a new one, or one being changed (`onDone` closes it).
function PassageForm({ exam, passage = null, number, topics = NO_TOPICS, onDone }) {
  const { save } = usePassageMutations(exam.id)
  const from = passage
    ? { body: passage.body, section: sectionId(passage.section), topic: tidyTopic(passage.topic), imagePath: passage.image_path || null }
    : BLANK_PASSAGE
  const [form, setForm] = useState(from)
  const [error, setError] = useState('')
  const [note, setNote] = useState('')
  const pictures = usePictureCleanup(passage?.image_path, Boolean(passage))
  const [uploading, setUploading] = useState(false)
  const prefix = `passage-${passage?.id || 'new'}`
  const dirty = JSON.stringify(form) !== JSON.stringify(from)
  useLeaveWarning(dirty || save.isPending)
  const patch = (next) => {
    setError('')
    setNote('')
    setForm((f) => ({ ...f, ...next }))
  }
  const submit = async (e) => {
    e.preventDefault()
    setError('')
    setNote('')
    if (!form.body.trim() && !form.imagePath) {
      setError('A passage needs its text or a picture.')
      return
    }
    try {
      pictures.sending(form.imagePath)
      await save.mutateAsync({
        id: passage?.id ?? null,
        body: form.body.trim(),
        section: form.section,
        topic: tidyTopic(form.topic),
        imagePath: form.imagePath,
      })
      pictures.saved(form.imagePath)
      if (passage) {
        onDone?.()
        return
      }
      setForm(BLANK_PASSAGE)
      setNote('Added. Choose it in a question’s form under “Read with a passage”.')
    } catch (err) {
      setError(errorText(err, 'The passage could not be saved.'))
    }
  }
  return (
    <form onSubmit={submit} className="mt-4 space-y-5">
      <Field label={passage ? `Passage ${number}` : 'Text'} htmlFor={`${prefix}-body`} hint="Leave it empty only for a passage that is a picture.">
        <textarea
          id={`${prefix}-body`}
          className={`${inputCls} min-h-[8rem] [field-sizing:content]`}
          value={form.body}
          onChange={(e) => patch({ body: e.target.value })}
          maxLength={PASSAGE_MAX}
        />
      </Field>
      <PictureField
        examId={exam.id}
        idBase={prefix}
        what="passage"
        path={form.imagePath}
        onChange={(imagePath) => patch({ imagePath })}
        onUploaded={pictures.added}
        onBusy={setUploading}
        disabled={save.isPending}
      />
      <Field label="Section" htmlFor={`${prefix}-section`} hint="Its questions are in this section too, and follow it if it changes.">
        <select id={`${prefix}-section`} className={inputCls} value={form.section} onChange={(e) => patch({ section: e.target.value })}>
          {SECTIONS.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Topic" htmlFor={`${prefix}-topic`} hint="Optional. Its questions are in this topic too, and follow it if it changes.">
        <input
          id={`${prefix}-topic`}
          className={inputCls}
          value={form.topic}
          onChange={(e) => patch({ topic: e.target.value })}
          maxLength={TOPIC_MAX}
          list={`${prefix}-topics`}
          autoComplete="off"
        />
        <datalist id={`${prefix}-topics`}>
          {topics.map((topic) => (
            <option key={topic} value={topic} />
          ))}
        </datalist>
      </Field>
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" className={`${primaryBtnCls} ${tapCls}`} disabled={save.isPending || uploading || (Boolean(passage) && !dirty)}>
          {save.isPending ? 'Saving…' : uploading ? 'Uploading the picture…' : passage ? 'Save' : 'Add passage'}
        </button>
        {passage &&
          (dirty ? (
            <ConfirmButton
              label="Cancel"
              confirmLabel="Discard changes"
              onConfirm={() => onDone?.()}
              disabled={save.isPending}
              className={`${outlineBtnCls} ${tapCls}`}
            />
          ) : (
            <button type="button" className={`${outlineBtnCls} ${tapCls}`} onClick={() => onDone?.()}>
              Cancel
            </button>
          ))}
        <p role="status" className={note ? 'text-xs text-ok' : 'sr-only'}>
          {note}
        </p>
      </div>
      <ErrorText>{error}</ErrorText>
    </form>
  )
}

// The exam's passages: a text, a picture or both that several questions are
// read with. On a student's paper a passage sits above its questions, which
// stay together and in the order they have here. Removing a passage leaves
// its questions in the exam as single questions.
function PassagesPanel({ exam, passages, questions, topics }) {
  const { remove } = usePassageMutations(exam.id)
  const [editing, setEditing] = useState(() => new Set())
  const close = (id) =>
    setEditing((open) => {
      const next = new Set(open)
      next.delete(id)
      return next
    })
  const usedBy = (id) => questions.filter((q) => q.passage_id === id)
  const list = passages.data ?? NO_PASSAGES
  return (
    <Panel title={list.length > 0 ? `Passages (${list.length})` : 'Passages'}>
      <p className="mt-2 text-xs text-soft/55">
        A passage is a text or a picture that several questions are read with, such as a reading passage or a research
        abstract. Add it here, then choose it in each of its questions. A student sees it above its questions, which
        stay together.
      </p>
      {passages.error && (
        <div className="mt-3">
          <ErrorText>{readProblem(passages.data ? 'refresh the passages' : 'load the passages', passages.error)}</ErrorText>
        </div>
      )}
      {list.length > 0 && (
        <ul className="mt-4 grid gap-3">
          {list.map((p, i) => {
            const mine = usedBy(p.id)
            return (
              <li key={p.id} className="min-w-0 rounded-2xl border border-line/10 bg-sunk/40 p-4">
                {editing.has(p.id) ? (
                  <PassageForm exam={exam} passage={p} number={i + 1} topics={topics} onDone={() => close(p.id)} />
                ) : (
                  <>
                    <p className="text-sm font-semibold text-ink">
                      <span className="mr-1.5 text-soft/55">Passage {i + 1}.</span>
                      <span className="font-normal text-soft/70">
                        {sectionName(p.section)}
                        {tidyTopic(p.topic) && (
                          <>
                            , <span dir="auto">{tidyTopic(p.topic)}</span>
                          </>
                        )}
                      </span>
                    </p>
                    {p.body && (
                      <p dir="auto" className="mt-2 line-clamp-4 whitespace-pre-wrap break-words text-sm text-soft/85">
                        {p.body}
                      </p>
                    )}
                    {p.image_path && (
                      <img
                        src={examPictureUrl(p.image_path)}
                        alt={`The picture of passage ${i + 1}`}
                        loading="lazy"
                        className="mt-2 block h-auto max-h-48 w-auto max-w-full rounded-xl border border-line/10 bg-white"
                      />
                    )}
                    <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
                      {/* A sentence, not a chip: a passage with ten questions names ten numbers, and a chip does not wrap. */}
                      <p className={`basis-full text-xs ${mine.length === 0 ? 'text-warn' : 'text-soft/65'}`}>
                        {mine.length === 0
                          ? 'No question is read with it yet.'
                          : `Read with ${countOf(mine.length, 'question')}: ${mine.map((q) => q.label).join(', ')}.`}
                      </p>
                      {!exam.started && (
                        <>
                          <button
                            type="button"
                            className={`${outlineBtnCls} ${tapCls}`}
                            onClick={() => setEditing((open) => new Set(open).add(p.id))}
                            aria-label={`Edit passage ${i + 1}`}
                          >
                            Edit
                          </button>
                          <span className="inline-flex">
                            <ConfirmButton
                              variant="text"
                              label="Remove"
                              ariaLabel={`Remove passage ${i + 1}`}
                              confirmLabel="Click again to remove"
                              busyLabel="Removing…"
                              onConfirm={() => remove.mutate({ id: p.id, imagePath: p.image_path })}
                              busy={remove.isPending && remove.variables?.id === p.id}
                            />
                          </span>
                        </>
                      )}
                    </div>
                    {remove.isError && remove.variables?.id === p.id && (
                      <div className="mt-2">
                        <ErrorText>{errorText(remove.error, 'The passage could not be removed.')}</ErrorText>
                      </div>
                    )}
                  </>
                )}
              </li>
            )
          })}
        </ul>
      )}
      {!exam.started && (
        <div className="mt-6 border-t border-line/10 pt-4">
          <p className={legendCls}>New passage</p>
          <PassageForm exam={exam} topics={topics} />
        </div>
      )}
    </Panel>
  )
}

// What the title's line says about the sections.
function sectionsLine(counts) {
  if (counts.scope === 0 && counts.score === 0) return ''
  const parts = SECTIONS.filter((s) => counts[s.id] > 0).map((s) => `${counts[s.id]} in ${s.name}`)
  const tail = counts.choice
    ? 'Each student chooses one section or both, and answers the shared questions with it.'
    : 'Only one of the two sections has questions, so every student answers all of them. Give the other section questions for students to choose.'
  return `${parts.join(', ')}. ${tail}`
}

export default function QuestionsPanel({ exam }) {
  const questions = useExamQuestions(exam.id)
  const passages = useExamPassages(exam.id)
  const { remove, reorder } = useQuestionMutations(exam.id)
  // The ids of the questions whose forms are open. More than one can be: a
  // form that closed when another opened took its unsaved changes with it.
  const [editing, setEditing] = useState(() => new Set())
  // The questions as the paper numbers them: the shared ones, then each
  // block, a passage's questions together. The same array from one render to
  // the next, so the list keeps a row where it was dropped until the new
  // order arrives.
  const stored = questions.data ?? NO_QUESTIONS
  const passageList = passages.data ?? NO_PASSAGES
  const list = useMemo(() => numberQuestions(stored), [stored])
  const numberOf = useMemo(() => new Map(list.map((q) => [q.id, q.label])), [list])
  const counts = useMemo(() => sectionCounts(list), [list])
  const inSections = counts.scope > 0 || counts.score > 0
  // The list in its parts: each section's topics, in the paper's order.
  const groups = useMemo(() => topicGroups(list), [list])
  const topics = useMemo(() => topicNames(list), [list])
  const inTopics = topics.length > 0
  const passageNumber = useMemo(() => new Map(passageList.map((p, i) => [p.id, i + 1])), [passageList])
  const passageBody = useMemo(() => new Map(passageList.map((p) => [p.id, p.body])), [passageList])
  // For the exports: each question with its passage's text beside it.
  const forExport = useMemo(
    () => list.map((q) => ({ ...q, passage_body: q.passage_id ? passageBody.get(q.passage_id) ?? '' : '' })),
    [list, passageBody],
  )
  // A drag moves a question within its part (its topic, or its section when
  // the section has no topics): the other parts' questions keep their places,
  // and the whole order is saved. A passage's questions
  // stand together where the first of them is, so a question dragged out of
  // its passage goes back beside it, and one dropped between two of a
  // passage's lands after them: the list then says so, where the row would
  // otherwise seem to have jumped.
  const [moveNote, setMoveNote] = useState('')
  const reorderPart = (ids) => {
    // the part's rows, in their new order, where the part stood
    const moved = new Set(ids)
    let placed = false
    const next = list.flatMap((q) => {
      if (!moved.has(q.id)) return [q.id]
      if (placed) return []
      placed = true
      return ids
    })
    const sorts = new Map(sortChanges(list, next).map((c) => [c.id, c.sort]))
    const lands = numberQuestions(list.map((q) => (sorts.has(q.id) ? { ...q, sort: sorts.get(q.id) } : q))).map((q) => q.id)
    setMoveNote(lands.join() === next.join() ? '' : 'The questions of a passage stay together, so the list put them back beside one another.')
    reorder.mutate({ questions: list, ids: next })
  }
  // A topic changes places with the one above or below it in its section, all
  // its questions with it: the same write as a drag.
  const shiftTopic = (section, topic, step) => {
    const next = moveTopic(list, section, topic, step)
    if (!next) return
    setMoveNote('')
    reorder.mutate({ questions: list, ids: next })
  }

  // A form that closes hands the keyboard back to its row's Edit button, which
  // is in the page again only after the next paint. Not when the form says the
  // keyboard has gone elsewhere meanwhile (`takeKeyboard` false): a save that
  // lands while the officer types in another question must not pull it away.
  const focusNext = useRef(null)
  useEffect(() => {
    if (!focusNext.current) return
    document.getElementById(focusNext.current)?.focus()
    focusNext.current = null
  })
  const openForm = (id) => setEditing((open) => new Set(open).add(id))
  const closeForm = (id, takeKeyboard = true) => {
    if (takeKeyboard) focusNext.current = editButtonId(id)
    setEditing((open) => {
      const next = new Set(open)
      next.delete(id)
      return next
    })
  }

  return (
    <div className="space-y-8">
      {exam.started ? (
        <Panel>
          <p className="text-sm text-warn">
            The exam has started: questions can no longer be added, removed or reworded. You can still correct a right
            answer.
          </p>
          <p className="mt-2 text-xs text-soft/55">
            A corrected answer counts at once: every paper, handed in or not, is marked against it the next time the
            results are read. The questions can still be dragged into another order here; each student keeps the order
            they were given.
          </p>
        </Panel>
      ) : (
        <>
          <Panel title="New question">
            <QuestionForm exam={exam} passages={passageList} topics={topics} />
          </Panel>
          <ImportPanel exam={exam} />
        </>
      )}

      {(!exam.started || passageList.length > 0) && <PassagesPanel exam={exam} passages={passages} questions={list} topics={topics} />}

      <Panel title={list.length > 0 ? `Questions (${list.length})` : 'Questions'}>
        <div className="mt-3 flex flex-wrap items-start justify-between gap-3">
          <p className="min-w-0 basis-full text-xs text-soft/55 sm:flex-1 sm:basis-64">
            In your order: drag a question by its handle to move it
            {inTopics ? ' within its topic' : inSections ? ' within its section' : ''}. Each student gets the questions, and
            the options of each, in an order of their own
            {inSections ? ': the shared questions first, then each section' : ''}. A passage’s questions stay together.
            {inTopics &&
              ' So do a topic’s: every student gets the topics in the order shown here, with each topic’s questions in an order of their own.'}
            {inSections && <span className="mt-1 block">{sectionsLine(counts)}</span>}
          </p>
          {/* The PDF numbers the questions for reading. The CSV has the columns
              the import reads, so it can be imported into another exam as it is. */}
          <span className="inline-flex flex-wrap items-center gap-2">
            <ExportButtons
              title="Exam questions and right answers"
              subtitle={`${exam.title}. This file holds the right answers: keep it away from students.`}
              filename="exam-questions"
              columns={pdfColumns}
              rows={forExport}
              layout="records"
              csv={false}
              className={`${outlineBtnCls} ${tapCls}`}
            />
            <button
              type="button"
              className={`${outlineBtnCls} ${tapCls}`}
              disabled={list.length === 0}
              onClick={() => downloadText(`exam-questions-${dateStamp()}.csv`, toCsv(questionColumns, forExport))}
            >
              Export CSV
            </button>
          </span>
        </div>

        {/* A question that goes from the list, or comes into it, changes only
            the number in the title: a screen reader is told how many there are. */}
        <p className="sr-only" aria-live="polite">
          {questions.data ? countOf(list.length, 'question') : ''}
        </p>

        {/* A new order is the whole list's business and is said here. A
            question that could not be removed says so in its own row. */}
        {reorder.error && (
          <div className="mt-3">
            <ErrorText>{errorText(reorder.error, 'The new order could not be saved.')}</ErrorText>
          </div>
        )}
        <p role="status" className={moveNote ? 'mt-3 text-xs text-soft/70' : 'sr-only'}>
          {moveNote}
        </p>

        {/* A read that failed after one that worked: the list stays, and with
            it a question's open form and what was typed into it. */}
        {questions.error && questions.data && (
          <div className="mt-3">
            <ErrorText>{readProblem('refresh the questions', questions.error)}</ErrorText>
          </div>
        )}

        {questions.isPending ? (
          <div className="mt-6 flex justify-center">
            <Spinner />
          </div>
        ) : !questions.data ? (
          <div className="mt-4">
            <ErrorText>{readProblem('load the questions', questions.error)}</ErrorText>
          </div>
        ) : list.length === 0 ? (
          <p className="mt-4 text-sm text-soft/60">No questions yet. Add one above, or import them from a spreadsheet.</p>
        ) : (
          // One list for each part that has questions: a section's topics, or
          // the section itself when it has none. An exam with no sections
          // and no topics is one list with no heading, as it always was.
          SECTIONS.filter((s) => counts[s.id] > 0).map((s) => {
            const parts = groups.filter((g) => g.section === s.id)
            const split = parts.some((g) => g.topic)
            return (
              <section key={s.id} className={inSections ? 'mt-6' : ''}>
                {inSections && (
                  <h3 className="text-sm font-semibold text-ink">
                    {s.name} <span className="font-normal text-soft/60">({counts[s.id]})</span>
                  </h3>
                )}
                {parts.map((part, at) => {
                  const name = part.topic || 'No topic'
                  return (
                    <div key={part.topic} className={split ? 'mt-4' : ''}>
                      {split && (
                        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
                          <h4 className="min-w-0 text-sm font-semibold text-accent">
                            <span dir="auto" className="break-words">
                              {name}
                            </span>{' '}
                            <span className="font-normal text-soft/60">({part.questions.length})</span>
                          </h4>
                          {parts.length > 1 && (
                            <span className="inline-flex flex-wrap gap-2">
                              <button
                                type="button"
                                className={`${outlineBtnCls} ${tapCls}`}
                                disabled={at === 0 || reorder.isPending}
                                onClick={() => shiftTopic(s.id, part.topic, -1)}
                                aria-label={`Move the topic ${name} up`}
                              >
                                Move up
                              </button>
                              <button
                                type="button"
                                className={`${outlineBtnCls} ${tapCls}`}
                                disabled={at === parts.length - 1 || reorder.isPending}
                                onClick={() => shiftTopic(s.id, part.topic, 1)}
                                aria-label={`Move the topic ${name} down`}
                              >
                                Move down
                              </button>
                            </span>
                          )}
                        </div>
                      )}
                      <SortableList
                        items={part.questions}
                        getId={(q) => q.id}
                        getLabel={(q) => `question ${numberOf.get(q.id)}`}
                        onReorder={reorderPart}
                        className={`${inSections || split ? 'mt-3' : 'mt-4'} grid gap-3`}
                        itemClassName="min-w-0 rounded-2xl border border-line/10 bg-sunk/40"
                        renderItem={(q, handle) => (
                          <QuestionRow
                            exam={exam}
                            question={q}
                            number={numberOf.get(q.id)}
                            passages={passageList}
                            topics={topics}
                            passageNumber={q.passage_id ? passageNumber.get(q.passage_id) : null}
                            handle={handle}
                            editing={editing.has(q.id)}
                            onEdit={() => openForm(q.id)}
                            onDone={(takeKeyboard) => closeForm(q.id, takeKeyboard)}
                            onRemove={() => remove.mutate({ id: q.id, imagePath: q.image_path })}
                            removing={remove.isPending && remove.variables?.id === q.id}
                            removeError={
                              remove.isError && remove.variables?.id === q.id
                                ? errorText(remove.error, 'The question could not be removed.')
                                : ''
                            }
                          />
                        )}
                      />
                    </div>
                  )
                })}
              </section>
            )
          })
        )}
      </Panel>
    </div>
  )
}
