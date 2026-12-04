import { Fragment } from 'react'
import { itemImageUrl } from '../ddragon'
import { formatDifference } from '../diff'
import { formatItemStat, type Item, type ItemChange, type ItemDiff } from '../items'
import { compareEffects, type EffectChange, type Segment } from '../wordDiff'
import { NameList, VerdictBadge } from './shared'

interface ItemChangesProps {
  diff: ItemDiff
  from: string
  to: string
}

export function ItemChanges({ diff, from, to }: ItemChangesProps) {
  const { changed, added, removed } = diff
  const names = (items: Item[], version: string) =>
    items.map((item) => ({ key: item.name, name: item.name, imageUrl: itemImageUrl(version, item.image) }))

  return (
    <div className="changes">
      {added.length > 0 && <NameList title="New in the shop" things={names(added, to)} />}
      {removed.length > 0 && <NameList title="Removed from the shop" things={names(removed, from)} />}

      {changed.length === 0 ? (
        <p className="changes__empty">No shop items changed between these patches.</p>
      ) : (
        <ul className="card-grid">
          {changed.map((change) => (
            <li key={change.item.name}>
              <ItemCard change={change} version={to} />
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

/** Shown in an empty table cell: a dash on screen, "none" to screen readers. */
function Nothing() {
  return (
    <>
      <span aria-hidden="true">–</span>
      <span className="visually-hidden">none</span>
    </>
  )
}

function ItemCard({ change, version }: { change: ItemChange; version: string }) {
  const { item, gold, stats, effects, verdict } = change
  const headingId = `item-${item.id}`
  const hasNumbers = gold !== undefined || stats.length > 0
  const hasEffects = effects.removed.length > 0 || effects.added.length > 0

  return (
    <article className="card" aria-labelledby={headingId}>
      <header className="card__header">
        <img src={itemImageUrl(version, item.image)} alt="" width={48} height={48} loading="lazy" />
        <h3 id={headingId}>{item.name}</h3>
        <VerdictBadge verdict={verdict} />
      </header>

      {hasNumbers && (
        <table className="stat-table">
          <caption className="visually-hidden">{item.name} cost and stat changes</caption>
          <thead>
            <tr>
              <th scope="col">Stat</th>
              <th scope="col">Before</th>
              <th scope="col">After</th>
              <th scope="col">Change</th>
            </tr>
          </thead>
          <tbody>
            {gold && (
              <tr>
                <th scope="row">Cost</th>
                <td>{gold.from}</td>
                <td>{gold.to}</td>
                <td className={`stat-table__change stat-table__change--${gold.direction}`}>
                  {formatDifference(gold.from, gold.to)}
                </td>
              </tr>
            )}
            {stats.map(({ name, percent, from, to, direction }) => (
              <tr key={name}>
                <th scope="row">{name}</th>
                <td>{from === null ? <Nothing /> : formatItemStat(from, percent)}</td>
                <td>{to === null ? <Nothing /> : formatItemStat(to, percent)}</td>
                <td className={`stat-table__change stat-table__change--${direction}`}>
                  {from === null
                    ? 'New'
                    : to === null
                      ? 'Gone'
                      : `${formatDifference(from, to)}${percent ? '%' : ''}`}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {hasEffects && (
        <div className="effects">
          <h4>Effect text</h4>
          <ul>
            {compareEffects(effects.removed, effects.added).map((change, index) => (
              <li key={index} className="effects__change">
                <EffectChangeLines change={change} />
              </li>
            ))}
          </ul>
        </div>
      )}
    </article>
  )
}

/**
 * <del> and <ins> mark taken-out and put-in words, but most screen readers
 * don't announce them. So each line starts with "Before" or "After", and
 * both full lines are always shown: the highlights only help the eye.
 */
function EffectChangeLines({ change }: { change: EffectChange }) {
  if (change.kind === 'removed') {
    return <EffectLine version="old" segments={[{ text: change.line, changed: true }]} />
  }
  if (change.kind === 'added') {
    return <EffectLine version="new" segments={[{ text: change.line, changed: true }]} />
  }
  return (
    <>
      <EffectLine version="old" segments={change.diff.before} />
      <EffectLine version="new" segments={change.diff.after} />
    </>
  )
}

function EffectLine({ version, segments }: { version: 'old' | 'new'; segments: Segment[] }) {
  const Mark = version === 'old' ? 'del' : 'ins'
  return (
    <p className={`effects__line effects__line--${version}`}>
      <span className="effects__tag">{version === 'old' ? 'Before' : 'After'}</span>{' '}
      {segments.map((segment, index) => (
        <Fragment key={index}>
          {index > 0 && ' '}
          {segment.changed ? <Mark>{segment.text}</Mark> : segment.text}
        </Fragment>
      ))}
    </p>
  )
}
