import { describe, expect, it } from 'vitest'
import schema from './exchangeTeam.js'
import { defaultDoc, validateDoc } from '../schema.js'
import { exchange } from '../../data/society.js'

describe('exchange.team', () => {
  it('ships today’s team, and it passes the editor’s checks', () => {
    const doc = defaultDoc(schema)
    expect(validateDoc(schema, doc)).toEqual({})
    expect(doc.officers.map((r) => r.abbr)).toEqual(exchange.team.officers.map((r) => r.abbr))
    expect(doc.officers[0]).toMatchObject({ committee: 'SCOPE', email: exchange.team.officers[0].email, alias: 'leo-in' })
    expect(doc.assistants).toHaveLength(3)
    expect(doc.contacts[0].abbr).toBe('Contact Persons')
  })
})
