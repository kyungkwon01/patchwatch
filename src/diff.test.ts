import { describe, expect, it } from 'vitest'
import type { Ability, Champion, ChampionMap, ChampionStats } from './ddragon'
import { diffPatches, formatDifference, isRegularChampion } from './diff'

const BASE_STATS: ChampionStats = {
  hp: 600,
  hpperlevel: 100,
  mp: 300,
  mpperlevel: 40,
  movespeed: 335,
  armor: 30,
  armorperlevel: 4.5,
  spellblock: 30,
  spellblockperlevel: 1.3,
  attackrange: 550,
  hpregen: 5,
  hpregenperlevel: 0.5,
  mpregen: 8,
  mpregenperlevel: 0.8,
  crit: 0,
  critperlevel: 0,
  attackdamage: 55,
  attackdamageperlevel: 3,
  attackspeedperlevel: 2.5,
  attackspeed: 0.625,
}

const BASE_Q: Ability = { key: 'Q', name: 'Strike', cooldown: [9, 8, 7], cost: [40, 40, 40], range: [600, 600, 600], costUnit: 'Mana', image: 'Strike.png' }

function champion(id: string, stats: Partial<ChampionStats> = {}, q: Partial<Ability> = {}): Champion {
  return { id, name: id, image: `${id}.png`, stats: { ...BASE_STATS, ...stats }, abilities: [{ ...BASE_Q, ...q }] }
}

function map(...champions: Champion[]): ChampionMap {
  return Object.fromEntries(champions.map((c) => [c.id, c]))
}

describe('diffPatches', () => {
  it('lists only the stats that changed, with buff or nerf for each', () => {
    const diff = diffPatches(
      map(champion('Azir'), champion('Jinx')),
      map(champion('Azir', { attackrange: 575, mpperlevel: 50 }), champion('Jinx')),
    )
    expect(diff.changed).toHaveLength(1)
    expect(diff.changed[0].champion.id).toBe('Azir')
    expect(diff.changed[0].changes).toEqual([
      { key: 'mpperlevel', from: 40, to: 50, direction: 'buff' },
      { key: 'attackrange', from: 550, to: 575, direction: 'buff' },
    ])
    expect(diff.changed[0].verdict).toBe('buff')
  })

  it('calls a champion mixed when some stats went up and others down', () => {
    const diff = diffPatches(map(champion('Mel')), map(champion('Mel', { hp: 590, hpperlevel: 107 })))
    expect(diff.changed[0].changes.map((c) => c.direction)).toEqual(['nerf', 'buff'])
    expect(diff.changed[0].verdict).toBe('mixed')
  })

  it('calls a champion nerfed when every change is down', () => {
    const diff = diffPatches(map(champion('Jinx')), map(champion('Jinx', { hp: 580 })))
    expect(diff.changed[0].verdict).toBe('nerf')
  })

  it('includes a champion whose only change is to an ability', () => {
    const diff = diffPatches(map(champion('Darius')), map(champion('Darius', {}, { cooldown: [9, 7, 5] })))
    expect(diff.changed).toHaveLength(1)
    expect(diff.changed[0].changes).toEqual([])
    expect(diff.changed[0].abilities.map((a) => [a.key, a.field, a.direction])).toEqual([['Q', 'cooldown', 'buff']])
    expect(diff.changed[0].verdict).toBe('buff')
  })

  it('weighs stat and ability changes together for the verdict', () => {
    // More health, but a pricier Q.
    const diff = diffPatches(map(champion('Mel')), map(champion('Mel', { hp: 650 }, { cost: [50, 50, 50] })))
    expect(diff.changed[0].verdict).toBe('mixed')
  })

  it('sorts changed champions by name', () => {
    const diff = diffPatches(
      map(champion('Zed'), champion('Ahri')),
      map(champion('Zed', { hp: 1 }), champion('Ahri', { hp: 1 })),
    )
    expect(diff.changed.map((c) => c.champion.id)).toEqual(['Ahri', 'Zed'])
  })

  it('finds new and removed champions', () => {
    const diff = diffPatches(map(champion('Ahri'), champion('Old')), map(champion('Ahri'), champion('Locke')))
    expect(diff.added.map((c) => c.id)).toEqual(['Locke'])
    expect(diff.removed.map((c) => c.id)).toEqual(['Old'])
    expect(diff.changed).toEqual([])
  })

  it('ignores game mode champions like Jade_Ahri', () => {
    const diff = diffPatches(map(champion('Ahri')), map(champion('Ahri'), champion('Jade_Ahri')))
    expect(diff.added).toEqual([])
  })

  it('reports a stat that changed for nearly every champion as a data change, not 172 nerfs', () => {
    const ids = Array.from({ length: 20 }, (_, i) => `Champ${i}`)
    const older = map(...ids.map((id) => champion(id)))
    // Every champion's attack damage per level becomes 0, as in patch 16.10.
    // One champion also gets a real change to health.
    const newer = map(
      ...ids.map((id, i) => champion(id, { attackdamageperlevel: 0, ...(i === 0 ? { hp: 650 } : {}) })),
    )

    const diff = diffPatches(older, newer)
    expect(diff.dataWide).toEqual([{ key: 'attackdamageperlevel', count: 20, total: 20 }])
    // The data-wide stat is left out, but the real change still shows.
    expect(diff.changed).toHaveLength(1)
    expect(diff.changed[0].changes).toEqual([{ key: 'hp', from: 600, to: 650, direction: 'buff' }])
  })

  it('treats a stat that changed for a few champions as normal balance changes', () => {
    const ids = Array.from({ length: 20 }, (_, i) => `Champ${i}`)
    const older = map(...ids.map((id) => champion(id)))
    // 15 of 20 is 75%, under the 80% line.
    const newer = map(...ids.map((id, i) => champion(id, i < 15 ? { spellblock: 33 } : {})))

    const diff = diffPatches(older, newer)
    expect(diff.dataWide).toEqual([])
    expect(diff.changed).toHaveLength(15)
  })
})

describe('isRegularChampion', () => {
  it('rejects ids with an underscore', () => {
    expect(isRegularChampion(champion('MonkeyKing'))).toBe(true)
    expect(isRegularChampion(champion('Jade_Ahri'))).toBe(false)
  })
})

describe('formatDifference', () => {
  it('adds a plus or a real minus sign', () => {
    expect(formatDifference(525, 550)).toBe('+25')
    expect(formatDifference(630, 610)).toBe('−20')
  })

  it('hides floating point noise', () => {
    expect(formatDifference(0.1, 0.4)).toBe('+0.3')
    expect(formatDifference(0.651, 0.625)).toBe('−0.026')
  })
})
