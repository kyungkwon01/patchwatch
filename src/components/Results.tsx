import { patchLabel } from '../ddragon'
import type { PatchDiff } from '../diff'
import type { ItemDiff } from '../items'
import { ChampionChanges } from './ChampionChanges'
import { ItemChanges } from './ItemChanges'
import { plural } from './shared'
import { Tabs } from './Tabs'

export type ResultsTab = 'champions' | 'items'

export interface Comparison {
  champions: PatchDiff
  items: ItemDiff
}

interface ResultsProps {
  comparison: Comparison
  from: string
  to: string
  tab: ResultsTab
  onTabChange: (tab: ResultsTab) => void
}

export function Results({ comparison, from, to, tab, onTabChange }: ResultsProps) {
  const { champions, items } = comparison

  return (
    <section className="results" aria-labelledby="results-heading">
      <h2 id="results-heading">
        Patch {patchLabel(from)} → {patchLabel(to)}
      </h2>
      <p className="results__summary">{summarize(comparison)}</p>
      <Tabs
        label="Changes"
        selected={tab}
        onSelect={onTabChange}
        tabs={[
          {
            id: 'champions',
            label: `Champions (${champions.changed.length})`,
            content: <ChampionChanges diff={champions} from={from} to={to} />,
          },
          {
            id: 'items',
            label: `Items (${items.changed.length})`,
            content: <ItemChanges diff={items} from={from} to={to} />,
          },
        ]}
      />
    </section>
  )
}

/** e.g. "3 champions and 17 items changed. 1 new champion, 2 new items." */
export function summarize({ champions, items }: Comparison): string {
  const extras = [
    champions.added.length > 0 && plural(champions.added.length, 'new champion'),
    items.added.length > 0 && plural(items.added.length, 'new item'),
    items.removed.length > 0 && `${plural(items.removed.length, 'item')} removed`,
  ].filter(Boolean)

  return (
    `${plural(champions.changed.length, 'champion')} and ${plural(items.changed.length, 'item')} changed.` +
    (extras.length > 0 ? ` ${extras.join(', ')}.` : '')
  )
}
