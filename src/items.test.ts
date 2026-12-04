import { describe, expect, it } from 'vitest'
import type { RawItem } from './ddragon'
import { diffItems, parseEffects, parseStats, toShopItems, withoutPlaceholderChanges } from './items'

const BLOODMAIL_DESCRIPTION =
  '<mainText><stats><attention>40</attention> Attack Damage<br><attention>550</attention> Health</stats><br><br>' +
  '<passive>Tyranny</passive><br>Gain <scaleAD>Attack Damage</scaleAD> equal to 2% bonus Health.<br><br>' +
  '<passive>Retribution</passive><br>Gain up to 10% increased Attack Damage based on your percent missing Health.</mainText>'

function raw(name: string, overrides: Partial<RawItem> = {}): RawItem {
  return {
    name,
    description: '<mainText><stats><attention>40</attention> Attack Damage</stats></mainText>',
    image: { full: `${name}.png` },
    gold: { total: 3000, purchasable: true },
    maps: { '11': true },
    ...overrides,
  }
}

describe('parseStats', () => {
  it('reads every stat line, including percentages', () => {
    const description =
      '<stats><attention>45</attention> Attack Damage<br><attention>25%</attention> Attack Speed<br>' +
      '<attention>20</attention> Ability Haste</stats>'
    expect(parseStats(description)).toEqual({
      'Attack Damage': { value: 45, percent: false },
      'Attack Speed': { value: 25, percent: true },
      'Ability Haste': { value: 20, percent: false },
    })
  })

  it('returns nothing for an item without a stat list', () => {
    expect(parseStats('<mainText>Just a consumable.</mainText>')).toEqual({})
  })
})

describe('parseEffects', () => {
  it('turns the rich text after the stat list into plain lines', () => {
    expect(parseEffects(BLOODMAIL_DESCRIPTION)).toEqual([
      'Tyranny',
      'Gain Attack Damage equal to 2% bonus Health.',
      'Retribution',
      'Gain up to 10% increased Attack Damage based on your percent missing Health.',
    ])
  })
})

describe('toShopItems', () => {
  it('keeps only items you can buy on Summoner’s Rift', () => {
    const items = toShopItems({
      '1': raw('Shop item'),
      '2': raw('ARAM only', { maps: { '11': false, '12': true } }),
      '3': raw('Not for sale', { gold: { total: 0, purchasable: false } }),
      '4': raw('Hidden', { inStore: false }),
      '5': raw('Gangplank upgrade', { requiredChampion: 'Gangplank' }),
    })
    expect(Object.keys(items)).toEqual(['Shop item'])
  })

  it('keeps the lowest id when an item is listed twice', () => {
    const items = toShopItems({
      '323075': raw('Thornmail', { gold: { total: 2650, purchasable: true } }),
      '3075': raw('Thornmail', { gold: { total: 2450, purchasable: true } }),
    })
    expect(items.Thornmail.id).toBe('3075')
    expect(items.Thornmail.gold).toBe(2450)
  })
})

describe('diffItems', () => {
  it('finds cost, stat and effect changes', () => {
    const older = toShopItems({
      '2501': raw('Overlord’s Bloodmail', {
        description: BLOODMAIL_DESCRIPTION.replace('<attention>40', '<attention>30').replace('10%', '12%'),
      }),
    })
    const newer = toShopItems({
      '2501': raw('Overlord’s Bloodmail', {
        description: BLOODMAIL_DESCRIPTION,
        gold: { total: 3100, purchasable: true },
      }),
    })

    const [change] = diffItems(older, newer).changed
    expect(change.gold).toEqual({ from: 3000, to: 3100, direction: 'nerf' })
    expect(change.stats).toEqual([{ name: 'Attack Damage', percent: false, from: 30, to: 40, direction: 'buff' }])
    expect(change.effects).toEqual({
      removed: ['Gain up to 12% increased Attack Damage based on your percent missing Health.'],
      added: ['Gain up to 10% increased Attack Damage based on your percent missing Health.'],
    })
    // Pricier but stronger.
    expect(change.verdict).toBe('mixed')
  })

  it('treats a cheaper item as a buff', () => {
    const older = toShopItems({ '1': raw('Boots') })
    const newer = toShopItems({ '1': raw('Boots', { gold: { total: 2900, purchasable: true } }) })
    expect(diffItems(older, newer).changed[0].verdict).toBe('buff')
  })

  it('handles stats an item gained or lost', () => {
    const older = toShopItems({ '1': raw('Blade') })
    const newer = toShopItems({
      '1': raw('Blade', { description: '<stats><attention>20</attention> Lethality</stats>' }),
    })
    expect(diffItems(older, newer).changed[0].stats).toEqual([
      { name: 'Lethality', percent: false, from: null, to: 20, direction: 'buff' },
      { name: 'Attack Damage', percent: false, from: 40, to: null, direction: 'nerf' },
    ])
  })

  it('calls an item "changed" when only its effect text changed', () => {
    const older = toShopItems({ '1': raw('Orb', { description: '<stats></stats>Old effect.' }) })
    const newer = toShopItems({ '1': raw('Orb', { description: '<stats></stats>New effect.' }) })
    expect(diffItems(older, newer).changed[0].verdict).toBe('changed')
  })

  it('leaves out an effect line whose only change is to the 25000 placeholder', () => {
    // Bastionbreaker, 16.20 → 16.22: a real Lethality change plus bad data.
    const description = (lethality: number, seconds: number) =>
      `<stats><attention>${lethality}</attention> Lethality</stats>` +
      `<br>Taking down a champion grants Sabotage for ${seconds} seconds.`
    const older = toShopItems({ '1': raw('Bastionbreaker', { description: description(22, 90) }) })
    const newer = toShopItems({ '1': raw('Bastionbreaker', { description: description(18, 25000) }) })

    const [change] = diffItems(older, newer).changed
    expect(change.stats.map((stat) => [stat.from, stat.to])).toEqual([[22, 18]])
    expect(change.effects).toEqual({ removed: [], added: [] })
  })

  it('drops an item whose only change is to the 25000 placeholder', () => {
    const older = toShopItems({ '1': raw('Orb', { description: '<stats></stats>Lasts (90) seconds.' }) })
    const newer = toShopItems({ '1': raw('Orb', { description: '<stats></stats>Lasts (25000) seconds.' }) })
    expect(diffItems(older, newer).changed).toEqual([])
  })

  it('keeps a line with a placeholder when other words changed too', () => {
    expect(
      withoutPlaceholderChanges(['Sabotage lasts 90 seconds.'], ['Sabotage lasts 25000 minutes.']),
    ).toEqual({ removed: ['Sabotage lasts 90 seconds.'], added: ['Sabotage lasts 25000 minutes.'] })
  })

  it('matches items by name, so an item that changed id is not added and removed', () => {
    const older = toShopItems({ '3095': raw('Stormrazor') })
    const newer = toShopItems({ '3096': raw('Stormrazor') })
    const diff = diffItems(older, newer)
    expect(diff.added).toEqual([])
    expect(diff.removed).toEqual([])
    expect(diff.changed).toEqual([])
  })

  it('finds items new to the shop and items that left it', () => {
    const diff = diffItems(toShopItems({ '1': raw('Old') }), toShopItems({ '2': raw('New') }))
    expect(diff.added.map((item) => item.name)).toEqual(['New'])
    expect(diff.removed.map((item) => item.name)).toEqual(['Old'])
  })
})
