import { describe, expect, it } from 'vitest'
import { changeWord, diffAbilities, fieldLabel, formatRanks } from './abilities'
import type { Ability, AbilityKey } from './ddragon'

function ability(key: AbilityKey, overrides: Partial<Ability> = {}): Ability {
  return {
    key,
    name: `${key} ability`,
    cooldown: [10, 9, 8, 7, 6],
    cost: [50, 50, 50, 50, 50],
    range: [600, 600, 600, 600, 600],
    costUnit: 'Mana',
    image: `${key}.png`,
    ...overrides,
  }
}

describe('diffAbilities', () => {
  it('finds a shorter cooldown and calls it a buff', () => {
    // Darius Q, 16.20 → 16.23.
    const changes = diffAbilities(
      [ability('Q', { cooldown: [9, 8, 7, 6, 5] })],
      [ability('Q', { cooldown: [9, 7.75, 6.5, 5.25, 4] })],
    )
    expect(changes).toEqual([
      {
        key: 'Q',
        name: 'Q ability',
        field: 'cooldown',
        unit: 'Mana',
        image: 'Q.png',
        from: [9, 8, 7, 6, 5],
        to: [9, 7.75, 6.5, 5.25, 4],
        direction: 'buff',
      },
    ])
  })

  it('calls a higher cost a nerf and a longer range a buff', () => {
    const changes = diffAbilities(
      [ability('W')],
      [ability('W', { cost: [60, 60, 60, 60, 60], range: [700, 700, 700, 700, 700] })],
    )
    expect(changes.map(({ field, direction }) => [field, direction])).toEqual([
      ['cost', 'nerf'],
      ['range', 'buff'],
    ])
  })

  it('calls it mixed when some ranks got better and others worse', () => {
    const changes = diffAbilities([ability('E', { cooldown: [10, 9, 8] })], [ability('E', { cooldown: [9, 9, 9] })])
    expect(changes[0].direction).toBe('mixed')
  })

  it('matches abilities by slot, so a renamed ability is still compared', () => {
    const changes = diffAbilities(
      [ability('Q', { name: 'Radiant Volley' })],
      [ability('Q', { name: 'Radiant Barrage', cost: [40, 40, 40, 40, 40] })],
    )
    expect(changes).toHaveLength(1)
    expect(changes[0].name).toBe('Radiant Barrage')
  })

  it('leaves out a change to or from the 25000 placeholder', () => {
    // Yuumi E, 16.20 → 16.23: a data cleanup, not a nerf.
    const changes = diffAbilities(
      [ability('E', { range: [25000, 25000, 25000, 25000, 25000], cooldown: [10, 10, 10, 10, 10] })],
      [ability('E', { range: [500, 500, 500, 500, 500], cooldown: [9, 9, 9, 9, 9] })],
    )
    // The real cooldown change still shows.
    expect(changes.map((change) => change.field)).toEqual(['cooldown'])
  })

  it('reports nothing when only the name changed', () => {
    expect(diffAbilities([ability('R', { name: 'Old' })], [ability('R', { name: 'New' })])).toEqual([])
  })
})

describe('formatRanks', () => {
  it('shows each rank, or one number when they are all the same', () => {
    expect(formatRanks([9, 7.75, 6.5])).toBe('9/7.75/6.5')
    expect(formatRanks([45, 45, 45])).toBe('45')
  })
})

describe('fieldLabel and changeWord', () => {
  it('names the row and the change in words', () => {
    expect(fieldLabel({ field: 'cost', unit: 'Energy' })).toBe('Cost (Energy)')
    expect(fieldLabel({ field: 'cost', unit: '' })).toBe('Cost')
    expect(fieldLabel({ field: 'cooldown', unit: 'Mana' })).toBe('Cooldown')
    expect(changeWord({ field: 'cooldown', direction: 'buff' })).toBe('Shorter')
    expect(changeWord({ field: 'cost', direction: 'nerf' })).toBe('Pricier')
    expect(changeWord({ field: 'range', direction: 'buff' })).toBe('Longer')
    expect(changeWord({ field: 'range', direction: 'mixed' })).toBe('Mixed')
  })
})
