import { describe, expect, it } from 'vitest'
import { committeeOfficers, peopleFromPage, resolveBoard, resolveTeamEntry, startingPeople } from './people.js'
import { matchPosition } from './teamIndex.js'
import { committees, executiveBoard, slugFor } from '../data/society.js'

// One rule for every card that names an officer: the holder's profile name
// and chosen photo, and neither while nobody holds the position. The file
// names nobody.

const scope = committees.find((c) => slugFor(c) === 'scope')
const PHOTO = 'https://example.test/storage/v1/object/public/avatars/u/p.jpg'

describe('the file', () => {
  it('names nobody and carries no photo of anybody', () => {
    for (const m of executiveBoard) {
      expect(m).not.toHaveProperty('name')
      expect(m).not.toHaveProperty('photo')
    }
    for (const c of committees) {
      expect(c).not.toHaveProperty('holder')
      expect(c).not.toHaveProperty('photo')
      for (const o of c.officers || []) {
        expect(o).not.toHaveProperty('name')
        expect(o).not.toHaveProperty('photo')
      }
    }
  })
})

describe('committeeOfficers', () => {
  it('shows the holder with the photo they chose', () => {
    const [leo] = committeeOfficers(scope, [{ key: 'scope.leo-out', name: 'Hassan Haitham', photo: PHOTO }])
    expect(leo.name).toBe('Hassan Haitham')
    expect(leo.photo).toBe(PHOTO)
    expect(leo.abbr).toBe('LEO-Out')
  })

  it('shows a holder without a photo with none', () => {
    const [leo] = committeeOfficers(scope, [{ key: 'scope.leo-out', name: 'Someone Else', photo: '' }])
    expect(leo.name).toBe('Someone Else')
    expect(leo.photo).toBe('')
  })

  it('keeps the role, without a name or a photo, for a position nobody holds', () => {
    const [leo, leoIn] = committeeOfficers(scope, [{ key: 'scope.leo-in', name: 'Someone Else', photo: PHOTO }])
    expect(leo).toMatchObject({ abbr: 'LEO-Out', alias: 'leo-out', name: '', photo: '' })
    expect(leoIn.name).toBe('Someone Else')
  })

  it('gives a single-officer committee its one officer', () => {
    const score = committees.find((c) => slugFor(c) === 'score')
    const [lore] = committeeOfficers(score, [{ key: 'score.lore', name: 'Hassan Haitham', photo: PHOTO }])
    expect(lore).toMatchObject({ name: 'Hassan Haitham', photo: PHOTO, abbr: 'LORE' })
    expect(committeeOfficers(score, [])[0]).toMatchObject({ name: '', photo: '', abbr: 'LORE' })
  })
})

describe('resolveBoard', () => {
  const secgen = executiveBoard.find((m) => m.alias === 'secgen')

  it('lays the holder over the board position', () => {
    const board = resolveBoard([{ key: 'eb.secretary-general', name: 'Someone Else', photo: PHOTO }])
    const resolved = board.find((m) => m.alias === 'secgen')
    expect(resolved.name).toBe('Someone Else')
    expect(resolved.photo).toBe(PHOTO)
    expect(resolved.role).toBe(secgen.role)
  })

  it('names nobody on an empty board, and keeps every role', () => {
    const board = resolveBoard([])
    expect(board.map((m) => m.role)).toEqual(executiveBoard.map((m) => m.role))
    for (const m of board) expect(m).toMatchObject({ name: '', photo: '' })
  })

  it('links a candidature only while its author holds the position', () => {
    const key = 'eb.secretary-general'
    const pick = (people) => resolveBoard(people).find((m) => m.alias === 'secgen')
    expect(pick([{ key, name: secgen.candidatureOf + ' Mohamed', photo: '' }]).candidature).toBe(secgen.candidature)
    expect(pick([{ key, name: 'Someone Else', photo: '' }])).not.toHaveProperty('candidature')
    expect(pick([])).not.toHaveProperty('candidature')
    expect(pick([{ key, name: secgen.candidatureOf, photo: '' }])).not.toHaveProperty('candidatureOf')
  })
})

describe('resolveTeamEntry (the membership lookup card)', () => {
  it('names the position in the index, and nobody', () => {
    const { entry } = matchPosition('LEO-Out')
    expect(entry.personKey).toBe('scope.leo-out')
    expect(entry.holderName).toBe('')
    expect(entry.holderPhoto).toBe('')
    expect(matchPosition('Secretary General').entry.personKey).toBe('eb.secretary-general')
  })

  it('shows the holder and their chosen photo', () => {
    const { entry } = matchPosition('LEO-Out')
    const resolved = resolveTeamEntry(entry, [{ key: 'scope.leo-out', name: 'Hassan Haitham', photo: PHOTO }])
    expect(resolved.holderName).toBe('Hassan Haitham')
    expect(resolved.holderPhoto).toBe(PHOTO)
    expect(resolved.roleLabel).toBe(entry.roleLabel)
  })

  it('leaves the entry alone when nobody holds the position', () => {
    const { entry } = matchPosition('LEO-Out')
    expect(resolveTeamEntry(entry, [])).toBe(entry)
  })
})

describe('peopleFromPage (the holders a pre-rendered page carries)', () => {
  const page = (text) => ({ getElementById: (id) => (id === 'ausss-people' && text != null ? { textContent: text } : null) })

  it('reads the list the build wrote into the page', () => {
    const list = [{ key: 'scope.leo-out', name: 'Hassan Haitham', photo: PHOTO }]
    expect(peopleFromPage(page(JSON.stringify(list)))).toEqual(list)
  })

  it('is null without a block, or with one that is not a list', () => {
    expect(peopleFromPage(page(null))).toBeNull()
    expect(peopleFromPage(page('{"people":1}'))).toBeNull()
    expect(peopleFromPage(page('not json'))).toBeNull()
    expect(peopleFromPage(null)).toBeNull()
  })
})

describe('startingPeople (what the first paint shows)', () => {
  const built = [{ key: 'eb.president', name: 'Amr Hesham', photo: PHOTO }]
  const saved = [{ key: 'scope.leo-out', name: 'Hassan Haitham', photo: '' }]

  it('starts from the page, however old the browser’s saved list is', () => {
    expect(startingPeople(built, saved)).toBe(built)
    expect(startingPeople([], saved)).toEqual([])
  })

  it('falls back to the saved list only on a page that carries none', () => {
    expect(startingPeople(null, saved)).toBe(saved)
    expect(startingPeople(null, null)).toEqual([])
  })
})
