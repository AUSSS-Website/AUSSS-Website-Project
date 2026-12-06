// What Dash says about the page he is on. A little after each page opens he
// says one of its lines, and his ambient chatter mixes them in after that.
// The first rule whose `match` fits the address wins, so the specific ones
// come before the general ones. A line with `to` links somewhere else; a
// line about the page he is already on has none.

const committee = (slug, lines) => ({ match: new RegExp(`^/committees/${slug}/?$`), lines })

export const PAGE_PROMPTS = [
  {
    match: /^\/?$/,
    lines: [
      { text: 'Welcome to AUSSS! I am the welcome committee. Committee of one.' },
      { text: 'Scroll down to meet the committees. They are all lovely.', to: '/#officials' },
      { text: 'New here? The sorting quiz finds the committee for you.', to: '/sorting' },
    ],
  },

  committee('scope', [
    { text: 'SCOPE: four-week clerkships in hospitals abroad. Passport ready?' },
    { text: 'The SCOPEnguins! I am more of a swamp creature, but I respect it.' },
    { text: 'Curious how the exchange works? The Exchange page explains it all.', to: '/exchange' },
  ]),
  committee('score', [
    { text: 'SCORE sends students to research labs abroad for four weeks.' },
    { text: 'The SCOREagles. I would like to be an eagle. Tiny wings, maybe.' },
    { text: 'Research abroad starts at the Exchange page.', to: '/exchange' },
  ]),
  committee('scome', [
    { text: 'SCOME works on medical education. I am studying too. Mostly snacks.' },
    { text: 'The SCOMEdians! Good with jokes and with curricula.' },
  ]),
  committee('scoph', [
    { text: 'SCOPH looks after the health of whole communities. Big job.' },
    { text: 'The SCOPHeroes. No capes, just a lot of campaigns.' },
  ]),
  committee('scorp', [
    { text: 'SCORP stands up for human rights and peace. I stand up for naps.' },
    { text: 'The SCORPions. Fierce name, kind people.' },
  ]),
  committee('scora', [
    { text: 'SCORA runs peer education on sexual and reproductive health and rights.' },
    { text: 'The SCORAngels. I have checked: no halo on me yet.' },
  ]),
  committee('psd', [
    { text: 'The Projects Support Division keeps an eye on every project, start to finish.' },
    { text: 'Every committee has big ideas. PSD makes sure they land well.' },
  ]),
  committee('pnsd', [
    { text: 'The Publications Support Division runs the posts, the designs and the social media.' },
    { text: 'They look after the official online platforms. Including this one. Hi!' },
  ]),
  committee('cbsd', [
    { text: 'The Capacity Building Support Division trains the trainers.' },
    { text: 'Workshops, leadership, soft skills. I am working on my soft skills.' },
  ]),
  committee('rsd', [
    { text: 'The Research Support Division helps members into research.' },
    { text: 'Science! I once researched how long I can nap. Very long.' },
  ]),
  {
    match: /^\/committees\//,
    lines: [
      { text: 'Every committee has its own page. Pick one from the home page.', to: '/#officials' },
      { text: 'Not sure where you fit? Try the sorting quiz.', to: '/sorting' },
    ],
  },

  {
    match: /^\/exchange\/outgoings\/?$/,
    lines: [
      { text: 'Going abroad? This page walks you through it, step by step.' },
      { text: 'Back from an exchange? Tell us how it went.', to: '/exchange/share' },
    ],
  },
  {
    match: /^\/exchange\/incomings\/?$/,
    lines: [
      { text: 'Welcome to Cairo! I will be your guide. I know all the best sunny spots.' },
      { text: 'Coming to Ain Shams? Everything you need is on this page.' },
    ],
  },
  {
    match: /^\/exchange\/join\/?$/,
    lines: [
      { text: 'Join the exchange team. I would apply, but my paws are too small for forms.' },
      { text: 'Want to help students come and go? This is where it starts.' },
    ],
  },
  {
    match: /^\/exchange\/share\/?$/,
    lines: [
      { text: 'Tell us about your exchange! I love a good story.' },
      { text: 'Your story could help the next student decide to go.' },
    ],
  },
  {
    match: /^\/exchange\/?$/,
    lines: [
      { text: 'Exchanges: four weeks abroad with SCOPE or SCORE.' },
      { text: 'Going out? The Outgoings page has your steps.', to: '/exchange/outgoings' },
      { text: 'Coming to Egypt? The Incomings page is for you.', to: '/exchange/incomings' },
    ],
  },

  {
    match: /^\/gallery/,
    lines: [
      { text: 'So many photos! I am in none of them. Yet.' },
      { text: 'Click an album to see it all. I will wait here.' },
    ],
  },
  {
    match: /^\/events/,
    lines: [
      { text: 'What is on? This page knows.' },
      { text: 'An event caught your eye? Add it to your calendar so you do not miss it.' },
    ],
  },
  {
    match: /^\/join\/?$/,
    lines: [
      { text: 'Joining? Excellent choice. I joined years ago. Well, I hatched here.' },
      { text: 'Not sure which committee? The sorting quiz helps.', to: '/sorting' },
    ],
  },
  {
    match: /^\/sorting\/?$/,
    lines: [
      { text: 'No wrong answers. Except "I do not like alligators".' },
      { text: 'Answer honestly and the quiz picks your committee.' },
    ],
  },
  {
    match: /^\/ifmsa\/history\/?$/,
    lines: [
      { text: 'IFMSA has been around since 1951. That is a lot of birthdays.' },
      { text: 'Every committee has a story. Some of them changed names along the way.' },
    ],
  },
  {
    match: /^\/ifmsa\/?$/,
    lines: [
      { text: 'IFMSA brings medical students together from all over the world.' },
      { text: 'Fancy some history? It goes back a long way.', to: '/ifmsa/history' },
    ],
  },
  {
    match: /^\/magazine\/?$/,
    lines: [
      { text: 'The AUSSS magazine. Please do not tell anyone about the corner I nibbled.' },
      { text: 'Pick an edition and turn the pages. Gently.' },
    ],
  },
  {
    match: /^\/merch\/checkout\/?$/,
    lines: [
      { text: 'Almost yours! Check the details, then you are done.' },
      { text: 'Do they make it in alligator size? Asking for a friend.' },
    ],
  },
  {
    match: /^\/merch\/?$/,
    lines: [
      { text: 'There is a Dash bucket hat. I am a fashion icon now.' },
      { text: 'I would look great in the AUSSS jacket. Just saying.' },
    ],
  },
  {
    match: /^\/members\/?$/,
    lines: [
      { text: 'Look yourself up to see your membership status.' },
      { text: 'Not a member yet? The Join page is the place.', to: '/join' },
    ],
  },
  {
    match: /^\/constitution\/?$/,
    lines: [
      { text: 'The Constitution & Bylaws. All the rules, in one place.' },
      { text: 'Rule one: be kind to alligators. Probably. I have not checked.' },
    ],
  },
  {
    match: /^\/contact\/?$/,
    lines: [
      { text: 'Every officer, with their email. Say hello!' },
      { text: 'Questions? Someone here has the answer. Not me, I am an alligator.' },
    ],
  },
  {
    match: /^\/privacy\/?$/,
    lines: [
      { text: 'Your privacy matters. I keep secrets very well.' },
      { text: 'All the small print, made readable.' },
    ],
  },
]

// For an address no rule above knows: the page-not-found page.
export const LOST_PROMPTS = [
  { text: 'Hmm, this page is not here. I looked under every rock.' },
  { text: 'Lost? Me too. Let us go home.', to: '/' },
]

/** Dash's lines for the page at `pathname`. */
export function promptsFor(pathname) {
  const path = String(pathname || '/')
  const rule = PAGE_PROMPTS.find((r) => r.match.test(path))
  return rule ? rule.lines : LOST_PROMPTS
}
