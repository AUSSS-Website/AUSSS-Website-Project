import { exchange } from '../../data/society.js'

// The positions on /exchange/join: three tiers (officers, assistants, contact
// persons), each a list, so a position can be added, removed, reordered or
// reworded from the portal. Edited by the exchange officers (SCOPE and SCORE
// share the exchange team) and the EB.
//
// The copy that ships here is src/data/society.js `exchange.team`, shown until
// someone publishes from the portal.

// A position's chip colour follows the committee it sits under; one that
// spans both takes the site accent.
export const TEAM_COLOURS = { SCOPE: '#0181c1', SCORE: '#2e4a9c', '': '#5B8DB8' }

const COMMITTEES = [
  { value: '', label: 'Both (no single committee)' },
  { value: 'SCOPE', label: 'SCOPE (clinical)' },
  { value: 'SCORE', label: 'SCORE (research)' },
]

const ABOUT_HELP =
  'Shown in the card that opens on hover or tap. A couple of sentences on what the position does, not who holds it.'

const officerFields = [
  { name: 'abbr', type: 'text', label: 'Short name', help: 'As it appears large on the card, such as LEO-In.', required: true, max: 40 },
  { name: 'title', type: 'text', label: 'Full title', required: true, max: 120 },
  { name: 'committee', type: 'select', label: 'Committee', options: COMMITTEES, default: 'SCOPE' },
  { name: 'about', type: 'textarea', label: 'What the position does', help: ABOUT_HELP, required: true, max: 600 },
  {
    name: 'email',
    type: 'text',
    label: 'Email (optional)',
    help: 'The position’s inbox, shown in its card. Leave empty to show none.',
    max: 120,
  },
  {
    name: 'alias',
    type: 'text',
    label: 'Domain address name (optional)',
    help: 'The part before @ausss-ainshams.org, such as leo-in. Shown instead of the email once domain addresses are switched on in Site settings.',
    max: 40,
  },
]

const supportFields = [
  { name: 'abbr', type: 'text', label: 'Name', required: true, max: 40 },
  { name: 'title', type: 'text', label: 'Full title or one-line summary', required: true, max: 120 },
  {
    name: 'reportsTo',
    type: 'text',
    label: 'Supports',
    help: 'Shown on the card as “Supports …”, such as the LEO-In & LORE.',
    required: true,
    max: 60,
  },
  { name: 'about', type: 'textarea', label: 'What the position does', help: ABOUT_HELP, required: true, max: 800 },
]

const { officers, assistants, contactPersons } = exchange.team
const pick = (r, fields) => Object.fromEntries(fields.map((f) => [f.name, r[f.name] ?? '']))

export default {
  key: 'exchange.team',
  title: 'Exchange team positions',
  description: 'The officers, assistants and contact persons on the Join the exchange team page.',
  path: '/exchange/join',
  editors: ['scope', 'score'],
  fields: [
    {
      name: 'officersIntro',
      type: 'textarea',
      label: 'Officers: line under the heading',
      max: 300,
    },
    {
      name: 'officers',
      type: 'list',
      label: 'Officers',
      itemLabel: 'officer',
      titleField: 'abbr',
      min: 1,
      max: 9,
      fields: officerFields,
    },
    {
      name: 'assistantsIntro',
      type: 'textarea',
      label: 'Assistants: line under the heading',
      max: 300,
    },
    {
      name: 'assistants',
      type: 'list',
      label: 'Assistants',
      itemLabel: 'assistant',
      titleField: 'abbr',
      max: 12,
      fields: supportFields,
    },
    {
      name: 'contactsIntro',
      type: 'textarea',
      label: 'Contact persons: line under the heading',
      max: 300,
    },
    {
      name: 'contacts',
      type: 'list',
      label: 'Contact persons and other team roles',
      itemLabel: 'role',
      titleField: 'abbr',
      max: 6,
      fields: supportFields,
    },
  ],
  defaults: {
    officersIntro: 'Elected roles. Each one owns a direction of the programme outright.',
    officers: officers.map((r) => pick(r, officerFields)),
    assistantsIntro:
      'One for each side of the clinical programme. Both also support the LORE, who runs research exchange in both directions.',
    assistants: assistants.map((r) => pick(r, supportFields)),
    contactsIntro:
      'The team that is with our incoming students all month. Open to any member each season, and where most people start.',
    contacts: [pick(contactPersons, supportFields)],
  },
}
