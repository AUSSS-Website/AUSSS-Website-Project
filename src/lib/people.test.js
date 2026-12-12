import { describe, expect, it } from 'vitest'
import { committeeOfficers, peopleFromPage, resolveBoard, resolveTeamEntry } from './people.js'
import { matchPosition } from './teamIndex.js'
import { committees, executiveBoard, slugFor } from '../data/society.js'

// One rule for every card that names an officer: the holder's profile name
// and chosen photo, the file's photo only while it is still the same person.

const scope = committees.find((c) => slugFor(c) === 'scope')
const fileLeoOut = scope.officers.find((o) => o.alias === 'leo-out')
const PHOTO = 'https://example.test/storage/v1/object/public/avatars/u/p.jpg'

describe('committeeOfficers', () => {
  it('shows the holder with the photo they chose', () => {
    const [leo] = committeeOfficers(scope, [{ key: 'scope.leo-out', name: 'Hassan Haitham', photo: PHOTO }])
    expect(leo.name).toBe('Hassan Haitham')
    expect(leo.photo).toBe(PHOTO)
  })

  it('never puts a predecessor’s face over a new holder without a photo', () => {
    const [leo] = committeeOfficers(scope, [{ key: 'scope.leo-out', name: 'Someone Else', photo: '' }])
    expect(leo.name).toBe('Someone Else')
    expect(leo.photo).toBe('')
  })

  it('keeps the file’s entry for a position nobody holds', () => {
    const [leo] = committeeOfficers(scope, [])
    expect(leo.name).toBe(fileLeoOut.name)
    expect(leo.photo).toBe(fileLeoOut.photo)
  })

  it('shows the holder’s own photo, the file’s for the same person, none for a new one', () => {
    const holders = [{ key: 'scope.leo-out', name: 'Hassan Haitham', photo: PHOTO }]
    expect(committeeOfficers(scope, holders)[0].photo).toBe(PHOTO)
    const same = [{ key: 'scope.leo-out', name: fileLeoOut.name, photo: '' }]
    expect(committeeOfficers(scope, same)[0].photo).toBe(fileLeoOut.photo)
    const other = [{ key: 'scope.leo-out', name: 'Someone Else', photo: '' }]
    expect(committeeOfficers(scope, other)[0].photo).toBe('')
  })
})

describe('resolveBoard', () => {
  it('lays the holder over the board position', () => {
    const secgen = executiveBoard.find((m) => m.alias === 'secgen')
    const board = resolveBoard([{ key: 'eb.secretary-general', name: 'Someone Else', photo: PHOTO }])
    const resolved = board.find((m) => m.alias === 'secgen')
    expect(resolved.name).toBe('Someone Else')
    expect(resolved.photo).toBe(PHOTO)
    expect(resolved.role).toBe(secgen.role)
  })
})

describe('resolveTeamEntry (the membership lookup card)', () => {
  it('names the position in the index', () => {
    expect(matchPosition('LEO-Out').entry.personKey).toBe('scope.leo-out')
    expect(matchPosition('Secretary General').entry.personKey).toBe('eb.secretary-general')
  })

  it('shows the holder and their chosen photo', () => {
    const { entry } = matchPosition('LEO-Out')
    const resolved = resolveTeamEntry(entry, [{ key: 'scope.leo-out', name: 'Hassan Haitham', photo: PHOTO }])
    expect(resolved.holderName).toBe('Hassan Haitham')
    expect(resolved.holderPhoto).toBe(PHOTO)
    expect(resolved.roleLabel).toBe(entry.roleLabel)
  })

  it('drops the file’s photo when the holder is someone else', () => {
    const { entry } = matchPosition('LEO-Out')
    const resolved = resolveTeamEntry(entry, [{ key: 'scope.leo-out', name: 'Someone Else', photo: '' }])
    expect(resolved.holderPhoto).toBe('')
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
