// Everything that talks to Data Dragon, Riot's public file server for game
// data. It needs no API key and allows requests from any website.

const BASE_URL = 'https://ddragon.leagueoflegends.com'

/**
 * Data Dragon's stand-in for "no real number". It shows up in place of real
 * values, like Yuumi's E range (25000, later 500) or Bastionbreaker's
 * Sabotage lasting "25000 seconds" (90 in 16.20). A change to or from it is
 * Riot's data being wrong, not a balance change.
 */
export const PLACEHOLDER = 25000

/** How many recent patches to offer. About two years of patches. */
export const PATCH_LIMIT = 48

/** The champion stats Data Dragon publishes, keyed by its own names. */
export interface ChampionStats {
  hp: number
  hpperlevel: number
  mp: number
  mpperlevel: number
  movespeed: number
  armor: number
  armorperlevel: number
  spellblock: number
  spellblockperlevel: number
  attackrange: number
  hpregen: number
  hpregenperlevel: number
  mpregen: number
  mpregenperlevel: number
  crit: number
  critperlevel: number
  attackdamage: number
  attackdamageperlevel: number
  attackspeedperlevel: number
  attackspeed: number
}

export const ABILITY_KEYS = ['Q', 'W', 'E', 'R'] as const
export type AbilityKey = (typeof ABILITY_KEYS)[number]

/**
 * One ability, with a number for each rank. Data Dragon's ability text uses
 * placeholders like {{ totaldamage }} instead of damage numbers, so cooldown,
 * cost and range are the only numbers it really publishes.
 */
export interface Ability {
  key: AbilityKey
  name: string
  cooldown: number[]
  cost: number[]
  range: number[]
  /** What the cost is paid in, e.g. "Mana" or "Energy". Empty when unclear. */
  costUnit: string
  /** File name of the ability's icon, e.g. "DariusCleave.png". */
  image: string
}

/** One champion, keeping only the fields this app uses. */
export interface Champion {
  /** Data Dragon's id, e.g. "MonkeyKing". Stable across patches. */
  id: string
  /** The display name, e.g. "Wukong". */
  name: string
  /** File name of the square portrait, e.g. "MonkeyKing.png". */
  image: string
  stats: ChampionStats
  /** Q, W, E and R, in that order. */
  abilities: Ability[]
}

/** Champions keyed by id. */
export type ChampionMap = Record<string, Champion>

/**
 * Data Dragon's versions list also holds odd entries such as
 * "lolpatch_7.20", so keep only real "16.23.1"-style versions. The list is
 * already newest first.
 */
export function recentPatches(versions: readonly string[], limit = PATCH_LIMIT): string[] {
  return versions.filter((version) => /^\d+\.\d+\.\d+$/.test(version)).slice(0, limit)
}

/** "16.23.1" → "16.23". The last number is almost always 1, so it adds nothing. */
export function patchLabel(version: string): string {
  return version.split('.').slice(0, 2).join('.')
}

export function championImageUrl(version: string, champion: Champion): string {
  return `${BASE_URL}/cdn/${version}/img/champion/${champion.image}`
}

/** An ability's icon, from the file name in `Ability.image`. */
export function spellImageUrl(version: string, image: string): string {
  return `${BASE_URL}/cdn/${version}/img/spell/${image}`
}

// A patch's files never change once published, so each one is fetched once
// and kept for the whole visit. The cache holds the promise, not the result,
// so two parts of the app asking at the same moment share one request.
const cache = new Map<string, Promise<unknown>>()

async function getJson<T>(path: string): Promise<T> {
  let request = cache.get(path) as Promise<T> | undefined
  if (!request) {
    request = fetch(`${BASE_URL}${path}`).then((response) => {
      if (!response.ok) throw new Error(`Data Dragon returned ${response.status} for ${path}`)
      return response.json() as Promise<T>
    })
    // Forget failures, so trying again makes a fresh request.
    request.catch(() => cache.delete(path))
    cache.set(path, request)
  }
  return request
}

/** Only for tests, so each test starts with an empty cache. */
export function clearCache() {
  cache.clear()
}

export async function fetchPatches(): Promise<string[]> {
  return recentPatches(await getJson<string[]>('/api/versions.json'))
}

export interface RawSpell {
  name: string
  cooldown: number[]
  cost: number[]
  range: number[]
  /** e.g. " {{ abilityresourcename }}", " Mana", "No Cost" or "% of current Health". */
  costType: string
  image: { full: string }
}

export interface RawChampion {
  id: string
  name: string
  image: { full: string }
  /** The champion's resource, e.g. "Mana", "Energy" or "None". */
  partype: string
  stats: ChampionStats
  spells: RawSpell[]
}

/**
 * Works out what an ability's cost is paid in. Most say
 * "{{ abilityresourcename }}", meaning the champion's own resource. Some name
 * it ("Health", "Heat"). Anything else, like "% of current Health", is left
 * blank rather than guessed.
 */
export function costUnit(costType: string, resource: string): string {
  const type = costType.trim()
  if (type === '{{ abilityresourcename }}') return resource === 'None' ? '' : resource
  return /^[A-Za-z ]+$/.test(type) && !/^(no cost|passive)$/i.test(type) ? type : ''
}

export function toChampion(raw: RawChampion): Champion {
  return {
    id: raw.id,
    name: raw.name,
    image: raw.image.full,
    stats: raw.stats,
    abilities: raw.spells.slice(0, ABILITY_KEYS.length).map((spell, index) => ({
      key: ABILITY_KEYS[index],
      name: spell.name,
      cooldown: spell.cooldown,
      cost: spell.cost,
      range: spell.range,
      costUnit: costUnit(spell.costType, raw.partype),
      image: spell.image.full,
    })),
  }
}

/** One item as Data Dragon publishes it, keeping only the fields this app uses. */
export interface RawItem {
  name: string
  /** Rich text with tags like <stats> and <passive>. Also holds the stat list. */
  description: string
  image: { full: string }
  gold: { total: number; purchasable: boolean }
  /** Which maps the item is on, keyed by map id. 11 is Summoner's Rift. */
  maps: Record<string, boolean>
  inStore?: boolean
  /** Set on items only one champion can have, like Gangplank's upgrades. */
  requiredChampion?: string
}

/** Every item in the patch, keyed by Data Dragon's item id. */
export async function fetchItems(version: string): Promise<Record<string, RawItem>> {
  const file = await getJson<{ data: Record<string, RawItem> }>(`/cdn/${version}/data/en_US/item.json`)
  return file.data
}

export function itemImageUrl(version: string, image: string): string {
  return `${BASE_URL}/cdn/${version}/img/item/${image}`
}

/**
 * Uses championFull.json, the one file with every champion's abilities as
 * well as stats. It's about 430 KB over the network (2.2 MB unzipped), far
 * less than downloading 170 single-champion files.
 */
export async function fetchChampions(version: string): Promise<ChampionMap> {
  const file = await getJson<{ data: Record<string, RawChampion> }>(`/cdn/${version}/data/en_US/championFull.json`)
  const champions: ChampionMap = {}
  for (const raw of Object.values(file.data)) champions[raw.id] = toChampion(raw)
  return champions
}
