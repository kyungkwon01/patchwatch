// Compares a champion's abilities between two patches: cooldown, cost and
// range, rank by rank. Pure functions only.

import type { Ability, AbilityKey } from './ddragon'

export type AbilityField = 'cooldown' | 'cost' | 'range'

/** The order rows are shown in, and whether a lower number is better. */
const FIELDS: readonly { field: AbilityField; lowerIsBetter: boolean }[] = [
  { field: 'cooldown', lowerIsBetter: true },
  { field: 'cost', lowerIsBetter: true },
  { field: 'range', lowerIsBetter: false },
]

/**
 * Data Dragon's stand-in for "no real number", e.g. Yuumi's E range went
 * from 25000 to 500 between 16.20 and 16.23. A change to or from it is Riot
 * cleaning up its data, not a balance change, so it's left out.
 */
export const PLACEHOLDER = 25000

/** "mixed" when some ranks got better and others worse. */
export type AbilityDirection = 'buff' | 'nerf' | 'mixed'

export interface AbilityChange {
  key: AbilityKey
  /** The ability's name in the newer patch. */
  name: string
  field: AbilityField
  /** What the cost is paid in, for the "cost" field. */
  unit: string
  from: number[]
  to: number[]
  direction: AbilityDirection
}

/**
 * Matches abilities by slot (Q, W, E, R) rather than by name, because Riot
 * sometimes renames an ability in a patch: Mel's Q went from Radiant
 * Volley to Radiant Barrage between 16.20 and 16.23.
 */
export function diffAbilities(older: readonly Ability[], newer: readonly Ability[]): AbilityChange[] {
  const changes: AbilityChange[] = []
  for (const ability of newer) {
    const before = older.find((old) => old.key === ability.key)
    if (!before) continue
    for (const { field, lowerIsBetter } of FIELDS) {
      const from = before[field]
      const to = ability[field]
      if (sameNumbers(from, to) || from.includes(PLACEHOLDER) || to.includes(PLACEHOLDER)) continue
      changes.push({
        key: ability.key,
        name: ability.name,
        field,
        unit: ability.costUnit,
        from,
        to,
        direction: directionOf(from, to, lowerIsBetter),
      })
    }
  }
  return changes
}

function sameNumbers(a: readonly number[], b: readonly number[]): boolean {
  return a.length === b.length && a.every((value, index) => value === b[index])
}

/**
 * Compares rank 1 with rank 1, rank 2 with rank 2 and so on. If the number
 * of ranks changed, the ranks both patches have are compared, and the
 * change is mixed if those are all the same.
 */
function directionOf(from: readonly number[], to: readonly number[], lowerIsBetter: boolean): AbilityDirection {
  let better = false
  let worse = false
  for (let rank = 0; rank < Math.min(from.length, to.length); rank++) {
    if (to[rank] === from[rank]) continue
    if (to[rank] < from[rank] === lowerIsBetter) better = true
    else worse = true
  }
  if (better && !worse) return 'buff'
  if (worse && !better) return 'nerf'
  return 'mixed'
}

/**
 * A value for each rank, like Data Dragon's own "9/8/7/6/5", or one number
 * when every rank is the same.
 */
export function formatRanks(values: readonly number[]): string {
  return values.every((value) => value === values[0]) ? String(values[0]) : values.join('/')
}

const FIELD_LABELS: Record<AbilityField, string> = { cooldown: 'Cooldown', cost: 'Cost', range: 'Range' }

/** e.g. "Cooldown", "Cost (Mana)" or "Range". */
export function fieldLabel(change: Pick<AbilityChange, 'field' | 'unit'>): string {
  const label = FIELD_LABELS[change.field]
  return change.field === 'cost' && change.unit ? `${label} (${change.unit})` : label
}

/** The Change column in words: "Shorter" cooldown, "Cheaper" cost, "Longer" range. */
export function changeWord({ field, direction }: Pick<AbilityChange, 'field' | 'direction'>): string {
  if (direction === 'mixed') return 'Mixed'
  const words: Record<AbilityField, [better: string, worse: string]> = {
    cooldown: ['Shorter', 'Longer'],
    cost: ['Cheaper', 'Pricier'],
    range: ['Longer', 'Shorter'],
  }
  return words[field][direction === 'buff' ? 0 : 1]
}
