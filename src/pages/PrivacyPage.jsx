import { Link } from 'react-router-dom'
import useReveal from '../hooks/useReveal.js'
import usePageTitle from '../hooks/usePageTitle.js'
import { society } from '../data/society.js'
import { usePublicEmail, useSiteSettings } from '../hooks/useSiteSettings.js'
import Button from '../components/ui/Button.jsx'
import { pressCls } from '../lib/motion.js'
import Seasonal from '../components/christmas/Seasonal.jsx'

// Plain-language privacy policy for ausss-ainshams.org, the members portal and
// the exchange exam's page.
// Written to be read by a medical student in two minutes, not by a lawyer.
// Keep it truthful: every item below maps to a real form, table or service in
// this repo. Update LAST_UPDATED whenever the substance changes.
const LAST_UPDATED = '10 October 2026'
// (10 October: the exchange exam's part added. 4 October: newsletter sign-up
// removed; only the waitlist form remains.)
const IFMSA_EXCHANGES_PRIVACY = 'https://ifmsa.org/exchanges-privacy/'
const IFMSA_PRIVACY = 'https://ifmsa.org/privacy/'

// `domainEmails` is the site setting that shows the addresses on the domain.
const privacySections = (domainEmails) => [
  {
    id: 'who',
    title: 'Who we are',
    body: [
      "AUSSS is the Ain Shams University Students' Scientific Society, the student society of the Faculty of Medicine, Ain Shams University, Cairo. We are the Ain Shams local committee of IFMSA-Egypt, which is a member of the International Federation of Medical Students' Associations (IFMSA).",
      'This policy covers this website, the members portal at /portal and the page where students sit the exchange exam. The Secretary General is the contact for anything about your data.',
    ],
  },
  {
    id: 'public-site',
    title: 'Browsing the public site',
    body: [
      'You can read every public page without an account and without giving us any information.',
      'We do not use advertising cookies or trackers. Vercel Web Analytics counts page views without cookies and without identifying you.',
      'If you hide Dash, our mascot, your browser remembers that in its own storage; if you wake him, it remembers that until you close the tab. The choice is never sent to us.',
      'Every page embeds a map from Google Maps in its footer, and the magazine page can embed an edition from Canva. When such an embed loads, that provider receives your browser request and may set its own cookies, under its own privacy policy.',
    ],
  },
  {
    id: 'forms',
    title: 'Forms on the site',
    bullets: [
      'Recruitment waitlist: your name and email address, so we can tell you when applications open.',
      'Applications to open calls, when a committee is recruiting: the details you enter on the form, used only to consider your application.',
      'Exchange stories: your name, email, phone number, destination, year and your story, used to publish the story on the exchange pages if you agree.',
      'Merch orders: your name, email, phone number, year, the items you ordered and the payment receipt you upload, used only to prepare and hand over your order.',
      'Membership status check: the name or email you type is sent to our database, which answers with your own membership record and nothing else. No names or emails from the roster are ever sent to your browser.',
    ],
    after:
      "Form submissions are stored in spreadsheets in the society's Google account, or in the society's database for open calls, and are seen only by the officers who run that activity.",
  },
  {
    id: 'portal',
    title: 'The members portal',
    body: ['Signing in uses Google or an emailed sign-in link. We never store a password.'],
    bullets: [
      'From your sign-in provider: your email address, display name and profile picture.',
      'What you add yourself: phone number, faculty year, and a photo if you choose one.',
      'Work in the portal: the campaigns and subtasks you create or are put on, the notes you write on them, the line an officer writes about your part in a subtask, and any files you attach. A file can be opened by the people on that subtask and the officers of its committee.',
      'From the membership roster: your membership status and tier, the year you joined and the positions you hold each term. The roster is the same membership record the society already keeps; the portal links your account to it by email.',
      'Verification requests: if the roster does not match your email, you can ask the Executive Board to confirm you. We keep the request and the decision.',
      'An audit trail: the portal records who changed what and when, so that membership and position changes can always be traced.',
    ],
    after: 'Your session is kept in your own browser storage so you stay signed in. Signing out clears it.',
  },
  {
    id: 'who-sees',
    title: 'Who can see portal data',
    bullets: [
      'You can always see and edit your own details.',
      'Members of the Executive Board and the webmaster can see all member records, because they administer membership.',
      'Officers of a committee can see the members who hold a position in that committee this term, and nothing beyond it.',
      'Other members cannot see your record. The members directory shows verified members each other\'s name, photo and positions, and nothing else.',
      'If you hold an officer or Executive Board position, your name and the photo you chose appear on the public pages for that position, as officers have always been named there. The picture of your sign-in account is never used on the public site.',
    ],
    after: 'These rules are enforced in the database itself, not only in the screens you see.',
  },
  {
    // Maps to src/exam (the page), the exam tables and rpc/exam_save_details
    // (20261010120001_exchange_exam.sql), and the rollover that deletes the
    // list, the papers and the answers (20261010120002_exam_rollover.sql).
    id: 'exam',
    title: 'The exchange exam',
    body: [
      'Students who registered for the exchange exam sit it on a page of its own. Nothing on this site links to that page: you reach it only by the address the exchange team sends you. Signing in uses Google and gives us your email address, name and profile picture, as it does for the portal.',
    ],
    bullets: [
      'What you give: your full name, year, phone number and student ID. The student ID is checked against the list of registered students that the exchange officers uploaded, and you are told only whether your own ID is on it.',
      'What is kept with your account: when you started and finished, and the answer you chose for each question. The site marks the exam. The page never shows you a grade.',
      'Who reads it: the SCOPE and SCORE officers and the Executive Board see your details, your answers and your grade. No other member can read your answers or your grade.',
      'How long it is kept: the list of registered student IDs, your answers and the results are deleted when the academic year the exam was sat in ends. Before then the exchange team may download the results it needs. The details you gave stay on your account until you ask us to delete it.',
    ],
    after: 'Our nightly backups are encrypted and hold a copy of the deleted records for up to 90 days more.',
  },
  {
    id: 'services',
    title: 'Services that hold data for us',
    bullets: [
      'Supabase hosts the database and the sign-in service, for the portal and for the exchange exam.',
      'Vercel hosts the website and counts page views.',
      'Google provides sign-in, and Google Sheets and Drive hold form submissions and society documents.',
      'Resend delivers sign-in and notification emails.',
      ...(domainEmails
        ? ['Squarespace, our domain registrar, forwards mail sent to an @ausss-ainshams.org address to the officer’s Google inbox.']
        : []),
    ],
    after:
      'Each of these processes data on our instructions. We do not sell or rent your information, and we do not share it with anyone for advertising.',
  },
  {
    id: 'ifmsa',
    title: 'IFMSA exchanges',
    body: [
      'If you apply for a SCOPE or SCORE exchange, your application goes through the IFMSA Exchange Database, which IFMSA operates as its own data controller. IFMSA describes this in its Exchanges Privacy notice, summarised here so you know what to expect.',
    ],
    bullets: [
      'The database collects what hosting organisations need to place you: name, gender, nationality, date of birth, passport or ID details, language, university details, contact details, and the documents a host requires, such as proof of enrolment, a photo, a passport copy, insurance, immunisation records and a police clearance.',
      'Inside IFMSA, access is limited to the Local and National Exchange Officers of the sending and hosting organisations and the international Standing Committee teams, through password-protected accounts. Outside IFMSA, your details are shared only with the hosting institution.',
      'IFMSA keeps the data for as long as the exchange and its evaluation need it, and lists your rights to get a copy, correct, delete or withdraw consent.',
    ],
    after:
      'Our Local Exchange Officers act within that framework. For questions about the IFMSA database itself, use the contact given on the IFMSA notice.',
    links: [
      { label: 'IFMSA Exchanges Privacy notice', href: IFMSA_EXCHANGES_PRIVACY },
      { label: 'IFMSA general Privacy Policy', href: IFMSA_PRIVACY },
    ],
  },
  {
    id: 'rights',
    title: 'Your choices',
    bullets: [
      'See and correct your portal details at any time under Profile.',
      'Ask us for a copy of what we hold about you, or to correct or delete it, by emailing the Secretary General. Deleting your portal account removes your sign-in and profile; membership records that the society must keep, such as the roster and past positions, are kept for its records.',
      'Ask to be taken off the recruitment waitlist at any time by writing to us.',
    ],
  },
  {
    id: 'changes',
    title: 'Changes to this policy',
    body: [
      `We will update this page when what we collect or how we use it changes, and note the date at the top. Last updated ${LAST_UPDATED}.`,
    ],
  },
]

export default function PrivacyPage() {
  usePageTitle(
    'Privacy policy',
    'What AUSSS collects on this site and in the members portal, who can see it, and how IFMSA handles exchange data.',
  )
  useReveal()
  const domainEmails = useSiteSettings().settings.domainEmailsLive === true
  const sections = privacySections(domainEmails)
  const secGenEmail = usePublicEmail()(society.contact)

  return (
    <article className="bg-page">
      <header className="relative overflow-hidden pb-10 pt-32 sm:pt-40">
        <Seasonal name="sprig" />
        <div
          className="absolute inset-0 opacity-[0.05]"
          style={{
            backgroundImage: 'radial-gradient(circle, rgb(var(--c-soft)) 1px, transparent 1px)',
            backgroundSize: '34px 34px',
          }}
        />
        <div className="container-prose relative">
          <span className="eyebrow">
            <span className="h-px w-8 bg-medical" />
            Privacy
          </span>
          <h1 className="heading-serif mt-4 text-4xl text-ink sm:text-6xl">
            Privacy policy
          </h1>
          <p className="mt-5 max-w-2xl text-lg font-light leading-relaxed text-soft/75">
            What we collect on this site and in the members portal, who can see
            it, and how IFMSA handles exchange data. Written to be read.
          </p>
          <p className="mt-3 text-xs font-medium uppercase tracking-[0.18em] text-soft/45">
            Last updated {LAST_UPDATED}
          </p>
        </div>
      </header>

      <div className="container-prose pb-20 sm:pb-28">
        {/* Each chip stays small to look at and takes a tap on 44px: its
            ::after reaches a little under half the row gap above and below,
            so no two chips share a tap. Both are held in px, because the chip
            and a rem gap shrink with the root size on a 320px phone. */}
        <nav aria-label="Sections" className="mb-12 flex flex-wrap gap-x-2 gap-y-[max(1rem,16px)]">
          {sections.map((s) => (
            <a
              key={s.id}
              href={`#${s.id}`}
              className={`relative rounded-full border border-line/15 px-4 py-1.5 text-xs font-semibold text-soft/70 after:absolute after:inset-x-0 after:inset-y-[calc(50%-22px)] after:content-[''] hover:border-medical hover:text-ink ${pressCls}`}
            >
              {s.title}
            </a>
          ))}
        </nav>

        <div className="mx-auto max-w-3xl space-y-10">
          {sections.map((s) => (
            <section
              key={s.id}
              id={s.id}
              className="reveal scroll-mt-28 rounded-2xl border border-line/10 bg-card/60 p-6 sm:p-8"
            >
              <h2 className="heading-serif text-2xl text-ink">{s.title}</h2>
              {s.body?.map((p) => (
                <p key={p} className="mt-3 text-base leading-relaxed text-soft/75">
                  {p}
                </p>
              ))}
              {s.bullets && (
                <ul className="mt-4 space-y-2.5">
                  {s.bullets.map((b) => (
                    <li key={b} className="flex gap-3 text-sm leading-relaxed text-soft/75">
                      <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-medical" />
                      <span>{b}</span>
                    </li>
                  ))}
                </ul>
              )}
              {s.after && (
                <p className="mt-4 text-sm leading-relaxed text-soft/60">{s.after}</p>
              )}
              {s.links && (
                <div className="mt-5 flex flex-wrap gap-x-3 gap-y-[max(0.75rem,12px)]">
                  {s.links.map((l) => (
                    <a
                      key={l.href}
                      href={l.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      // 44px tall to a finger at any root size, like the chips
                      // at the top of the page.
                      className={`relative inline-flex items-center gap-2 rounded-full border border-line/20 px-4 py-2 text-xs font-semibold text-ink after:absolute after:inset-x-0 after:inset-y-[calc(50%-22px)] after:content-[''] hover:bg-veil/10 ${pressCls}`}
                    >
                      {l.label}
                      <span aria-hidden="true">↗</span>
                    </a>
                  ))}
                </div>
              )}
            </section>
          ))}

          <div className="rounded-2xl border border-medical/30 bg-gradient-to-br from-card to-sunk p-6 text-center sm:p-7">
            <h2 className="heading-serif text-xl text-ink">Questions about your data?</h2>
            <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-soft/70">
              The Secretary General handles data requests and member
              correspondence.
            </p>
            <Button href={`mailto:${secGenEmail}`} className="mt-5">
              Email the Secretary General
            </Button>
            <p className="mt-3 text-xs text-soft/45">{secGenEmail}</p>
            <p className="mt-6 text-xs text-soft/45">
              See also the{' '}
              <Link to="/constitution" className="underline decoration-line/30 underline-offset-2 hover:text-ink">
                Constitution &amp; Bylaws
              </Link>
              , which governs membership records.
            </p>
          </div>
        </div>
      </div>
    </article>
  )
}
