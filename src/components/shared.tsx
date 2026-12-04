// Small pieces used by both the champion and the item results.

export type Verdict = 'buff' | 'nerf' | 'mixed' | 'changed'

const VERDICT_LABELS: Record<Verdict, string> = {
  buff: 'Buff',
  nerf: 'Nerf',
  mixed: 'Mixed',
  changed: 'Changed',
}

/** The word carries the meaning; the color only repeats it. */
export function VerdictBadge({ verdict }: { verdict: Verdict }) {
  return <span className={`verdict verdict--${verdict}`}>{VERDICT_LABELS[verdict]}</span>
}

export function plural(count: number, word: string) {
  return `${count} ${word}${count === 1 ? '' : 's'}`
}

export interface NamedThing {
  key: string
  name: string
  imageUrl: string
}

/** A titled row of small pictures with names, for new and removed things. */
export function NameList({ title, things }: { title: string; things: NamedThing[] }) {
  return (
    <div className="name-list">
      <h3>{title}</h3>
      <ul>
        {things.map((thing) => (
          <li key={thing.key}>
            {/* Empty alt: the name is right next to the picture. */}
            <img src={thing.imageUrl} alt="" width={32} height={32} loading="lazy" />
            {thing.name}
          </li>
        ))}
      </ul>
    </div>
  )
}
