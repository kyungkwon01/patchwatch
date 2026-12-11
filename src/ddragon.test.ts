import { describe, expect, it } from 'vitest'
import { costUnit, patchLabel, recentPatches, toChampion, type ChampionStats } from './ddragon'

describe('recentPatches', () => {
  it('keeps real versions, newest first, and drops odd entries', () => {
    expect(recentPatches(['16.23.1', '16.22.1', 'lolpatch_7.20', '16.21.1'])).toEqual(['16.23.1', '16.22.1', '16.21.1'])
  })

  it('stops at the limit', () => {
    expect(recentPatches(['3.1.1', '2.1.1', '1.1.1'], 2)).toEqual(['3.1.1', '2.1.1'])
  })
})

describe('patchLabel', () => {
  it('drops the last number', () => {
    expect(patchLabel('16.23.1')).toBe('16.23')
  })
})

describe('costUnit', () => {
  it("uses the champion's resource when the ability says so", () => {
    expect(costUnit(' {{ abilityresourcename }}', 'Energy')).toBe('Energy')
    expect(costUnit(' {{ abilityresourcename }}', 'None')).toBe('')
  })

  it('keeps a plain named cost and drops anything unclear', () => {
    expect(costUnit(' Health', 'Mana')).toBe('Health')
    expect(costUnit('No Cost', 'Mana')).toBe('')
    expect(costUnit('% of current Health ({{ healthcosttooltip }})', 'Mana')).toBe('')
    expect(costUnit('Generates 1 Ferocity', 'Ferocity')).toBe('')
  })
})

describe('toChampion', () => {
  it('keeps Q, W, E and R in order and nothing else', () => {
    const spell = (name: string) => ({ name, cooldown: [5], cost: [0], range: [500], costType: 'No Cost', image: { full: `${name}.png` } })
    const champion = toChampion({
      id: 'Azir',
      name: 'Azir',
      image: { full: 'Azir.png' },
      partype: 'Mana',
      stats: {} as ChampionStats,
      spells: [spell('a'), spell('b'), spell('c'), spell('d'), spell('extra')],
    })
    expect(champion.abilities.map((ability) => [ability.key, ability.name, ability.image])).toEqual([
      ['Q', 'a', 'a.png'],
      ['W', 'b', 'b.png'],
      ['E', 'c', 'c.png'],
      ['R', 'd', 'd.png'],
    ])
  })
})
