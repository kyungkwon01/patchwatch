import { championImageUrl, type Champion } from '../ddragon'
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
          No champion base stats changed between these patches. Most balance changes are to abilities, which aren’t
          tracked here yet.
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
  const { champion, changes, verdict } = change
  const headingId = `champion-${champion.id}`

  return (
    <article className="card" aria-labelledby={headingId}>
      <header className="card__header">
        {/* Empty alt: the name is right next to it, so the picture adds nothing for screen readers. */}
        <img src={championImageUrl(version, champion)} alt="" width={48} height={48} loading="lazy" />
        <h3 id={headingId}>{champion.name}</h3>
        <VerdictBadge verdict={verdict} />
      </header>
      <table className="stat-table">
        <caption className="visually-hidden">{champion.name} base stat changes</caption>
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
    </article>
  )
}
