// Compares two patches. Pure functions only: no fetching and no React, so
// every rule here is easy to test.

import { diffAbilities, type AbilityChange } from './abilities'
import type { Champion, ChampionMap, ChampionStats } from './ddragon'

export type StatKey = keyof ChampionStats

/**
 * The stats shown, in the order players think about them, with readable
 * names. crit and critperlevel are left out: they're 0 for every champion.
 * For every stat here, a higher number is better for the champion.
 */
export const STATS: readonly { key: StatKey; label: string }[] = [
  { key: 'hp', label: 'Health' },
  { key: 'hpperlevel', label: 'Health per level' },
  { key: 'hpregen', label: 'Health regen' },
  { key: 'hpregenperlevel', label: 'Health regen per level' },
  { key: 'mp', label: 'Mana' },
  { key: 'mpperlevel', label: 'Mana per level' },
  { key: 'mpregen', label: 'Mana regen' },
  { key: 'mpregenperlevel', label: 'Mana regen per level' },
  { key: 'attackdamage', label: 'Attack damage' },
  { key: 'attackdamageperlevel', label: 'Attack damage per level' },
  { key: 'attackspeed', label: 'Attack speed' },
  { key: 'attackspeedperlevel', label: 'Attack speed per level (%)' },
  { key: 'attackrange', label: 'Attack range' },
  { key: 'armor', label: 'Armor' },
  { key: 'armorperlevel', label: 'Armor per level' },
  { key: 'spellblock', label: 'Magic resist' },
  { key: 'spellblockperlevel', label: 'Magic resist per level' },
  { key: 'movespeed', label: 'Move speed' },
]

export function statLabel(key: StatKey): string {
  return STATS.find((stat) => stat.key === key)?.label ?? key
}

/**
 * If a stat changes for at least this share of champions in one patch, it's
 * treated as a change to Riot's data, not a balance change. Real balance
 * patches touch a handful of champions. A change to nearly all of them at
 * once, like every champion's attack damage per level becoming 0 in 16.10,
 * means the data itself changed.
 */
export const DATA_WIDE_SHARE = 0.8

/** Too few champions to judge "nearly all" (only happens in tests). */
const DATA_WIDE_MIN_CHAMPIONS = 10

export type Direction = 'buff' | 'nerf'

export interface StatChange {
  key: StatKey
  from: number
  to: number
  direction: Direction
}

export interface ChampionChange {
  champion: Champion
  /** Base stat changes. */
  changes: StatChange[]
  /** Cooldown, cost and range changes, Q to R. */
  abilities: AbilityChange[]
  /** All buffs, all nerfs, or some of each. */
  verdict: Direction | 'mixed'
}

export interface DataWideChange {
  key: StatKey
  /** How many champions this stat changed for. */
  count: number
  /** How many champions were in both patches. */
  total: number
}

export interface PatchDiff {
  /** Champions whose base stats or abilities changed, sorted by name. */
  changed: ChampionChange[]
  /** In the newer patch only, sorted by name. */
  added: Champion[]
  /** In the older patch only, sorted by name. */
  removed: Champion[]
  /** Stats left out of `changed` because they changed for nearly everyone. */
  dataWide: DataWideChange[]
}

/**
 * Data Dragon sometimes includes champions from limited-time game modes,
 * such as "Jade_Ahri". Real champion ids never contain an underscore.
 */
export function isRegularChampion(champion: Champion): boolean {
  return !champion.id.includes('_')
}

function regular(champions: ChampionMap): Champion[] {
  return Object.values(champions).filter(isRegularChampion)
}

const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name)

export function diffPatches(older: ChampionMap, newer: ChampionMap): PatchDiff {
  const oldChampions = regular(older)
  const newChampions = regular(newer)
  const inBoth = newChampions.filter((champion) => older[champion.id])

  const added = newChampions.filter((champion) => !older[champion.id]).sort(byName)
  const removed = oldChampions.filter((champion) => !newer[champion.id]).sort(byName)

  // First pass: find stats that changed for nearly every champion.
  const dataWide: DataWideChange[] = []
  if (inBoth.length >= DATA_WIDE_MIN_CHAMPIONS) {
    for (const { key } of STATS) {
      const count = inBoth.filter((champion) => older[champion.id].stats[key] !== champion.stats[key]).length
      if (count / inBoth.length >= DATA_WIDE_SHARE) dataWide.push({ key, count, total: inBoth.length })
    }
  }
  const skipped = new Set(dataWide.map((change) => change.key))

  // Second pass: real per-champion changes, skipping the data-wide stats.
  const changed: ChampionChange[] = []
  for (const champion of inBoth) {
    const before = older[champion.id].stats
    const changes: StatChange[] = STATS.filter(({ key }) => !skipped.has(key) && before[key] !== champion.stats[key]).map(
      ({ key }) => ({
        key,
        from: before[key],
        to: champion.stats[key],
        direction: champion.stats[key] > before[key] ? 'buff' : 'nerf',
      }),
    )
    const abilities = diffAbilities(older[champion.id].abilities, champion.abilities)
    if (changes.length > 0 || abilities.length > 0) {
      changed.push({ champion, changes, abilities, verdict: verdictOf([...changes, ...abilities]) })
    }
  }
  changed.sort((a, b) => byName(a.champion, b.champion))

  return { changed, added, removed, dataWide }
}

function verdictOf(changes: { direction: Direction | 'mixed' }[]): ChampionChange['verdict'] {
  if (changes.every((change) => change.direction === 'buff')) return 'buff'
  if (changes.every((change) => change.direction === 'nerf')) return 'nerf'
  return 'mixed'
}

/**
 * The difference with a sign, e.g. "+25" or "−0.1". Rounded to 3 decimal
 * places, because subtracting decimals in JavaScript gives answers like
 * 0.30000000000000004. Uses a real minus sign (−), not a hyphen.
 */
export function formatDifference(from: number, to: number): string {
  const difference = Math.round((to - from) * 1000) / 1000
  return difference > 0 ? `+${difference}` : `−${Math.abs(difference)}`
}
