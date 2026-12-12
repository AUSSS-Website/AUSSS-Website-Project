// Who holds each officer and board position this term: one snapshot, live from
// the database.
//
// The names and photos on the public pages come from one place: the portal
// profile of whoever holds the position (they edit their name and photo
// there). src/data/society.js lists the positions and names nobody; a
// position nobody holds has no name and no photo, and the pages say so. The
// site reads rpc/people_public(): position key, name, chosen photo, nothing
// else. The build bakes a snapshot into every pre-rendered page; the browser
// starts from it (from the last one it saw live where a page has none), and
// the live document then replaces it.
//
// A position is matched by its key in the database (`positions.key`):
//   the board      eb.president, eb.vp-internal, eb.vp-external, eb.secretary-general
//   an officer     <committee slug>.<alias>, e.g. scope.leo-out, score.lore
import { useEffect, useMemo, useState } from 'react'
import { restRpc, supabaseRestEnabled } from './supabaseRest.js'
import { readJson } from './localCache.js'
import { executiveBoard, slugFor } from '../data/society.js'
import { normalize } from './text.js'

const CACHE_KEY = 'ausss-people-snapshot'
const GLOBAL_KEY = '__AUSSS_PEOPLE__'
const BLOCK_ID = 'ausss-people'
const AVATARS_BASE = `${(import.meta.env.VITE_SUPABASE_URL || '').replace(/\/$/, '')}/storage/v1/object/public/avatars/`

export const BOARD_KEYS = {
  president: 'eb.president',
  vpi: 'eb.vp-internal',
  vpe: 'eb.vp-external',
  secgen: 'eb.secretary-general',
}

// [{ key, name, photo }] with the photo as a full address ('' when none).
export function peopleFromSnapshot(doc) {
  const list = doc && Array.isArray(doc.people) ? doc.people : []
  return list
    .filter((p) => p && p.key && p.name)
    .map((p) => ({
      key: String(p.key),
      name: String(p.name),
      photo: p.photo ? AVATARS_BASE + String(p.photo) : '',
    }))
}

export async function fetchPeople() {
  if (!supabaseRestEnabled) return []
  return peopleFromSnapshot(await restRpc('people_public', {}))
}

// Used by entry-server.jsx: the prerender fetched the holders once.
export function setBakedPeople(people) {
  globalThis[GLOBAL_KEY] = people
}

// The holders a pre-rendered page was built with: scripts/prerender.mjs writes
// them into the page as a data block. null where there is none (the portal,
// the dev server) or it does not read as a list.
export function peopleFromPage(doc = typeof document !== 'undefined' ? document : null) {
  try {
    const block = doc && doc.getElementById(BLOCK_ID)
    const list = block ? JSON.parse(block.textContent) : null
    return Array.isArray(list) ? list.filter((p) => p && p.key && p.name) : null
  } catch {
    return null
  }
}

// Where the first paint starts: the list the page was built with, and what
// this browser last saw live only on a page that carries none (the portal).
// The page's list comes first because a saved one can be far older: one from
// before a position was taken would show it without a name until the live
// answer, and for good where that request fails.
export function startingPeople(pageList, cached) {
  if (Array.isArray(pageList)) return pageList
  return Array.isArray(cached) ? cached : []
}

function initialPeople() {
  const baked = typeof globalThis !== 'undefined' ? globalThis[GLOBAL_KEY] : null
  if (Array.isArray(baked)) return baked
  return startingPeople(peopleFromPage(), readJson(CACHE_KEY, []))
}

// The holders, refreshed live. An empty list means nobody holds a position:
// every page shows the roles without names.
export function usePeople() {
  const [people, setPeople] = useState(initialPeople)

  useEffect(() => {
    if (!supabaseRestEnabled) return
    let alive = true
    fetchPeople()
      .then((live) => {
        if (!alive) return
        setPeople(live)
        try {
          localStorage.setItem(CACHE_KEY, JSON.stringify(live))
        } catch {
          /* cache write is best-effort */
        }
      })
      .catch(() => {
        /* keep whatever we had: baked or cached */
      })
    return () => {
      alive = false
    }
  }, [])

  return people
}

// The same person under two spellings ("Amr Hesham" in the file, "Amr Hesham
// Shaker" on the profile): the first name agrees and so does the second,
// where both have one.
function samePerson(a, b) {
  const x = normalize(a).split(' ').filter(Boolean)
  const y = normalize(b).split(' ').filter(Boolean)
  if (!x.length || !y.length || x[0] !== y[0]) return false
  return x.length < 2 || y.length < 2 || x[1] === y[1]
}

// One position of the file with its holder laid over it: their name and the
// photo they chose, both '' while nobody holds it (the pages then show the
// role alone, and a grey disc: src/components/PersonDisc.jsx). A candidature
// PDF is one person's document: it stays only while `candidatureOf` is still
// the holder.
function withHolder(entry, holder) {
  const { candidatureOf, candidature, ...role } = entry
  const next = { ...role, name: holder ? holder.name : '', photo: holder ? holder.photo : '' }
  if (candidature && holder && samePerson(candidatureOf, holder.name)) next.candidature = candidature
  return next
}

const firstHolder = (people, key) => people.find((p) => p.key === key)

// The Executive Board of society.js with this term's holders laid over it.
export function resolveBoard(people) {
  return executiveBoard.map((m) => withHolder(m, firstHolder(people, BOARD_KEYS[m.alias])))
}

// A committee's officers as the pages render them: [{ name, abbr, photo,
// email, alias, role }]. Multi-officer committees list them in `officers`;
// single ones are described by `officer` / `officerAbbr`.
export function committeeOfficers(c, people = []) {
  const slug = slugFor(c)
  const base =
    Array.isArray(c.officers) && c.officers.length > 0
      ? c.officers
      : [{ abbr: c.officerAbbr, email: c.email, alias: c.alias, role: c.officer }]
  return base.map((o) => withHolder(o, o.alias ? firstHolder(people, `${slug}.${o.alias}`) : null))
}

// A card of the membership lookup (src/lib/teamIndex.js names its position in
// `personKey`) with this term's holder: their name and chosen photo, neither
// while nobody holds the position.
export function resolveTeamEntry(entry, people = []) {
  if (!entry || !entry.personKey) return entry
  const holder = firstHolder(people, entry.personKey)
  if (!holder) return entry
  return { ...entry, holderName: holder.name, holderPhoto: holder.photo }
}

export function useBoard() {
  const people = usePeople()
  return useMemo(() => resolveBoard(people), [people])
}
