// Compares items between two patches. Like diff.ts, pure functions only.

import { PLACEHOLDER, type RawItem } from './ddragon'

/** One stat on an item, e.g. 45 Attack Damage or 25% Attack Speed. */
export interface ItemStat {
  value: number
  percent: boolean
}

export interface Item {
  id: string
  name: string
  /** Image file name, e.g. "3071.png". */
  image: string
  gold: number
  /** Keyed by the stat's name, e.g. "Attack Damage". */
  stats: Record<string, ItemStat>
  /** The item's effect text as plain lines, without the stat list. */
  effects: string[]
}

/** Items keyed by name. Names are steadier than ids: Stormrazor changed id in 16.20. */
export type ItemMap = Record<string, Item>

/**
 * Only items a player can buy on Summoner's Rift: Data Dragon also lists
 * items for other game modes, champion-only items and items that are
 * still in the files but no longer in the shop.
 */
function isShopItem(item: RawItem): boolean {
  return item.maps['11'] === true && item.gold.purchasable && item.inStore !== false && !item.requiredChampion
}

/**
 * The stat list sits in a <stats> block at the start of the description,
 * one stat per line, like "<attention>45</attention> Attack Damage". It's
 * more complete than Data Dragon's own `stats` field, which leaves out
 * stats such as Ability Haste and Lethality.
 */
export function parseStats(description: string): Record<string, ItemStat> {
  const block = description.match(/<stats>([\s\S]*?)<\/stats>/)?.[1] ?? ''
  const stats: Record<string, ItemStat> = {}
  for (const line of block.split(/<br\s*\/?>/)) {
    const match = line.trim().match(/^<attention>\s*([\d.]+)(%?)\s*<\/attention>\s*(.+)$/)
    if (match) stats[match[3].trim()] = { value: Number(match[1]), percent: match[2] === '%' }
  }
  return stats
}

/** Everything after the stat list, as plain text lines with the tags removed. */
export function parseEffects(description: string): string[] {
  return description
    .replace(/<stats>[\s\S]*?<\/stats>/, '')
    .split(/<br\s*\/?>/)
    .map((line) =>
      line
        .replace(/<[^>]+>/g, '')
        // Tags removed from the middle of a sentence can leave double spaces.
        .replace(/\s+/g, ' ')
        .trim(),
    )
    .filter(Boolean)
}

/**
 * Turns Data Dragon's item file into shop items keyed by name. Some items
 * are listed twice under different ids (Thornmail is 3075 and 323075, with
 * different stats). The lowest id is the one sold in the shop, so that one
 * is kept.
 */
export function toShopItems(raw: Record<string, RawItem>): ItemMap {
  const items: ItemMap = {}
  const ids = Object.keys(raw).sort((a, b) => Number(a) - Number(b))
  for (const id of ids) {
    const item = raw[id]
    if (!isShopItem(item) || items[item.name]) continue
    items[item.name] = {
      id,
      name: item.name,
      image: item.image.full,
      gold: item.gold.total,
      stats: parseStats(item.description),
      effects: parseEffects(item.description),
    }
  }
  return items
}

export type ItemDirection = 'buff' | 'nerf'

export interface ItemStatChange {
  name: string
  percent: boolean
  /** null when the item didn't have this stat before. */
  from: number | null
  /** null when the item lost this stat. */
  to: number | null
  direction: ItemDirection
}

export interface ItemChange {
  item: Item
  /** Only set when the cost changed. */
  gold?: { from: number; to: number; direction: ItemDirection }
  stats: ItemStatChange[]
  /** Effect lines that were reworded: the old wording and the new. */
  effects: { removed: string[]; added: string[] }
  /**
   * Buff, nerf or mixed comes from the cost and stats. Effect text can't be
   * judged automatically, so an item where only the text changed is
   * "changed".
   */
  verdict: ItemDirection | 'mixed' | 'changed'
}

export interface ItemDiff {
  /** Sorted by name. */
  changed: ItemChange[]
  /** New in the shop, sorted by name. */
  added: Item[]
  /** Gone from the shop, sorted by name. */
  removed: Item[]
}

const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name)

export function diffItems(older: ItemMap, newer: ItemMap): ItemDiff {
  const added = Object.values(newer)
    .filter((item) => !older[item.name])
    .sort(byName)
  const removed = Object.values(older)
    .filter((item) => !newer[item.name])
    .sort(byName)

  const changed: ItemChange[] = []
  for (const item of Object.values(newer)) {
    const before = older[item.name]
    if (!before) continue
    const change = compareItem(before, item)
    if (change) changed.push(change)
  }
  changed.sort((a, b) => byName(a.item, b.item))

  return { changed, added, removed }
}

function compareItem(before: Item, after: Item): ItemChange | null {
  // Cheaper is better for the player.
  const gold =
    before.gold === after.gold
      ? undefined
      : { from: before.gold, to: after.gold, direction: (after.gold < before.gold ? 'buff' : 'nerf') as ItemDirection }

  // Stats in the new item's order, then any stats it lost.
  const names = [...new Set([...Object.keys(after.stats), ...Object.keys(before.stats)])]
  const stats: ItemStatChange[] = []
  for (const name of names) {
    const from = before.stats[name]?.value ?? null
    const to = after.stats[name]?.value ?? null
    if (from === to) continue
    stats.push({
      name,
      percent: (after.stats[name] ?? before.stats[name]).percent,
      from,
      to,
      // Gaining a stat or more of it is better. Every item stat works this way.
      direction: (to ?? 0) > (from ?? 0) ? 'buff' : 'nerf',
    })
  }

  const effects = withoutPlaceholderChanges(
    before.effects.filter((line) => !after.effects.includes(line)),
    after.effects.filter((line) => !before.effects.includes(line)),
  )

  const directions = [...(gold ? [gold.direction] : []), ...stats.map((stat) => stat.direction)]
  const hasEffects = effects.removed.length > 0 || effects.added.length > 0
  if (directions.length === 0 && !hasEffects) return null

  let verdict: ItemChange['verdict'] = 'changed'
  if (directions.length > 0) {
    if (directions.every((direction) => direction === 'buff')) verdict = 'buff'
    else if (directions.every((direction) => direction === 'nerf')) verdict = 'nerf'
    else verdict = 'mixed'
  }

  return { item: after, gold, stats, effects, verdict }
}

/**
 * Leaves out each pair of old and new lines whose only difference is a
 * number changing to or from Data Dragon's 25000 placeholder, like
 * Bastionbreaker's "Sabotage for 90 seconds" becoming "for 25000 seconds"
 * in 16.22.
 */
export function withoutPlaceholderChanges(removed: readonly string[], added: readonly string[]): ItemChange['effects'] {
  const keptAdded = [...added]
  const keptRemoved = removed.filter((oldLine) => {
    const match = keptAdded.findIndex((newLine) => onlyPlaceholderChanged(oldLine, newLine))
    if (match === -1) return true
    keptAdded.splice(match, 1)
    return false
  })
  return { removed: keptRemoved, added: keptAdded }
}

/** A word like "25000", "25000%" or "(25000)". */
function isPlaceholder(word: string): boolean {
  return word.replace(/\D/g, '') === String(PLACEHOLDER)
}

function onlyPlaceholderChanged(oldLine: string, newLine: string): boolean {
  const a = oldLine.split(' ')
  const b = newLine.split(' ')
  if (a.length !== b.length) return false
  return a.every((word, index) => word === b[index] || isPlaceholder(word) || isPlaceholder(b[index]))
}

/** "45" or "25%". */
export function formatItemStat(value: number, percent: boolean): string {
  return `${value}${percent ? '%' : ''}`
}
