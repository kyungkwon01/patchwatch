import { describe, expect, it } from 'vitest'
import { compareEffects, diffWords } from './wordDiff'

describe('diffWords', () => {
  it('marks only the number that changed', () => {
    const diff = diffWords(
      'Gain 2% Heal and Shield Power and 10 Ability Power per 100% Base Mana Regen.',
      'Gain 2% Heal and Shield Power and 15 Ability Power per 100% Base Mana Regen.',
    )
    expect(diff.before).toEqual([
      { text: 'Gain 2% Heal and Shield Power and', changed: false },
      { text: '10', changed: true },
      { text: 'Ability Power per 100% Base Mana Regen.', changed: false },
    ])
    expect(diff.after[1]).toEqual({ text: '15', changed: true })
  })

  it('joins neighboring changed words into one highlight', () => {
    const diff = diffWords('lasts 90 seconds total', 'lasts 2 minutes total')
    expect(diff.before).toEqual([
      { text: 'lasts', changed: false },
      { text: '90 seconds', changed: true },
      { text: 'total', changed: false },
    ])
    expect(diff.after[1]).toEqual({ text: '2 minutes', changed: true })
  })

  it('handles words only put in', () => {
    const diff = diffWords('Deals damage.', 'Deals bonus damage.')
    expect(diff.before).toEqual([{ text: 'Deals damage.', changed: false }])
    expect(diff.after).toEqual([
      { text: 'Deals', changed: false },
      { text: 'bonus', changed: true },
      { text: 'damage.', changed: false },
    ])
  })

  it('handles changes at the start and end', () => {
    const diff = diffWords('Old start middle old end', 'New start middle new end!')
    expect(diff.before.map((s) => s.changed)).toEqual([true, false, true])
    expect(diff.after.map((s) => s.changed)).toEqual([true, false, true])
    expect(diff.after.at(-1)!.text).toBe('new end!')
  })

  it('reports how alike two lines are', () => {
    expect(diffWords('a b c d', 'a b c d').similarity).toBe(1)
    expect(diffWords('a b c d', 'a b x y').similarity).toBe(0.5)
    expect(diffWords('a b', 'x y').similarity).toBe(0)
  })
})

describe('compareEffects', () => {
  it('pairs a reworded line with its old version', () => {
    const changes = compareEffects(['Gain 12% increased Attack Damage.'], ['Gain 10% increased Attack Damage.'])
    expect(changes).toHaveLength(1)
    expect(changes[0].kind).toBe('reworded')
  })

  it('picks the closest new line when there are several', () => {
    const changes = compareEffects(
      ['Your next attack deals 50 bonus damage.'],
      ['A completely different new passive appears.', 'Your next attack deals 60 bonus damage.'],
    )
    expect(changes).toEqual([
      {
        kind: 'reworded',
        diff: expect.objectContaining({
          after: [
            { text: 'Your next attack deals', changed: false },
            { text: '60', changed: true },
            { text: 'bonus damage.', changed: false },
          ],
        }),
      },
      { kind: 'added', line: 'A completely different new passive appears.' },
    ])
  })

  it('keeps unrelated lines apart instead of highlighting every word', () => {
    expect(compareEffects(['Old passive text here.'], ['Something else entirely.'])).toEqual([
      { kind: 'removed', line: 'Old passive text here.' },
      { kind: 'added', line: 'Something else entirely.' },
    ])
  })

  it('uses each new line only once', () => {
    const changes = compareEffects(['Deals 10 damage.', 'Deals 20 damage.'], ['Deals 15 damage.'])
    expect(changes.map((change) => change.kind)).toEqual(['reworded', 'removed'])
  })
})
