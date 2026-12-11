import { Fragment } from 'react'
import { changeWord, fieldLabel, formatRanks, type AbilityChange } from '../abilities'
import { championImageUrl, spellImageUrl, type Champion } from '../ddragon'
import { formatDifference, statLabel, type ChampionChange, type PatchDiff } from '../diff'
import { NameList, VerdictBadge } from './shared'

interface ChampionChangesProps {
  diff: PatchDiff
  from: string
  to: string
}

export function ChampionChanges({ diff, from, to }: ChampionChangesProps) {
  const { changed, added, removed, dataWide } = diff
  const names = (champions: Champion[], version: string) =>
    champions.map((champion) => ({
      key: champion.id,
      name: champion.name,
      imageUrl: championImageUrl(version, champion),
    }))

  return (
    <div className="changes">
      {dataWide.map(({ key, count, total }) => (
        <p key={key} className="note">
          <strong>{statLabel(key)}</strong> changed for {count === total ? 'all' : `${count} of`} {total} champions,
          so it’s left out below. A change that wide is almost always Riot changing how the data is stored, not a
          balance change.
        </p>
      ))}

      {added.length > 0 && <NameList title="New champions" things={names(added, to)} />}
      {removed.length > 0 && <NameList title="Removed champions" things={names(removed, from)} />}

      {changed.length === 0 ? (
        <p className="changes__empty">
          No champion base stats or ability cooldowns, costs or ranges changed between these patches. Changes to
          ability damage can’t be shown, because Riot’s data doesn’t include those numbers.
        </p>
      ) : (
        <ul className="card-grid">
          {changed.map((change) => (
            <li key={change.champion.id}>
              <ChampionCard change={change} version={to} />
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function ChampionCard({ change, version }: { change: ChampionChange; version: string }) {
  const { champion, changes, abilities, verdict } = change
  const headingId = `champion-${champion.id}`

  return (
    <article className="card" aria-labelledby={headingId}>
      <header className="card__header">
        {/* Empty alt: the name is right next to it, so the picture adds nothing for screen readers. */}
        <img src={championImageUrl(version, champion)} alt="" width={48} height={48} loading="lazy" />
        <h3 id={headingId}>{champion.name}</h3>
        <VerdictBadge verdict={verdict} />
      </header>
      {changes.length > 0 && <StatTable name={champion.name} changes={changes} />}
      {abilities.length > 0 && <AbilityTable name={champion.name} changes={abilities} version={version} />}
    </article>
  )
}

function StatTable({ name, changes }: { name: string; changes: ChampionChange['changes'] }) {
  return (
    <table className="stat-table">
      <caption className="visually-hidden">{name} base stat changes</caption>
      <thead>
        <tr>
          <th scope="col">Stat</th>
          <th scope="col">Before</th>
          <th scope="col">After</th>
          <th scope="col">Change</th>
        </tr>
      </thead>
      <tbody>
        {changes.map(({ key, from, to, direction }) => (
          <tr key={key}>
            <th scope="row">{statLabel(key)}</th>
            <td>{from}</td>
            <td>{to}</td>
            <td className={`stat-table__change stat-table__change--${direction}`}>{formatDifference(from, to)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

/**
 * Cooldown, cost and range for each rank. The Change column is in words
 * ("Shorter", "Cheaper") because a different change at each rank doesn't fit
 * in one number.
 */
function AbilityTable({ name, changes, version }: { name: string; changes: AbilityChange[]; version: string }) {
  return (
    <table className="stat-table ability-table">
      <caption className="visually-hidden">{name} ability changes</caption>
      <thead>
        <tr>
          <th scope="col">Ability</th>
          <th scope="col">Before</th>
          <th scope="col">After</th>
          <th scope="col">Change</th>
        </tr>
      </thead>
      <tbody>
        {changes.map((change) => (
          <tr key={`${change.key}-${change.field}`}>
            <th scope="row">
              <span className="ability-table__name">
                {/* Empty alt: the key and name next to it already say which ability it is. */}
                <img
                  className="ability-table__icon"
                  src={spellImageUrl(version, change.image)}
                  alt=""
                  width={28}
                  height={28}
                  loading="lazy"
                />
                <span>
                  <span className="ability-table__key">{change.key}</span> {change.name}{' '}
                  <span className="ability-table__field">{fieldLabel(change)}</span>
                </span>
              </span>
            </th>
            <td>
              <Ranks values={change.from} />
            </td>
            <td>
              <Ranks values={change.to} />
            </td>
            <td className={`stat-table__change stat-table__change--${change.direction}`}>{changeWord(change)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

/** "9/8/7/6/5", allowed to wrap after each slash so it fits a phone screen. */
function Ranks({ values }: { values: readonly number[] }) {
  const parts = formatRanks(values).split('/')
  return parts.map((part, index) => (
    <Fragment key={index}>
      {index > 0 && (
        <>
          /<wbr />
        </>
      )}
      {part}
    </Fragment>
  ))
}
