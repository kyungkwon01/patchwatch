import { useState } from 'react'
import { PatchPicker } from './components/PatchPicker'
import { Results, summarize, type Comparison as ComparisonData, type ResultsTab } from './components/Results'
import { fetchChampions, fetchItems, fetchPatches, patchLabel } from './ddragon'
import { diffPatches } from './diff'
import { diffItems, toShopItems } from './items'
import { useAsync } from './useAsync'

export default function App() {
  const patches = useAsync('patches', fetchPatches)

  return (
    <div className="app">
      <header className="app-header">
        <h1>Patchwatch</h1>
        <p>
          See what changed between any two League of Legends patches: champion base stats and ability cooldowns, costs
          and ranges, plus item costs, stats and effects. Ability damage isn’t in Riot’s public data, so it isn’t shown.
        </p>
      </header>

      <main>
        {patches.status === 'loading' && <p className="status">Loading the patch list…</p>}
        {patches.status === 'error' && (
          <LoadError message="Couldn’t load the patch list." onRetry={patches.retry} />
        )}
        {patches.status === 'ready' && <Comparison patches={patches.data} />}
      </main>

      <footer className="app-footer">
        <p>
          Data from Riot’s Data Dragon. Patchwatch isn’t endorsed by Riot Games and doesn’t reflect the views or
          opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot
          Games, and all associated properties are trademarks or registered trademarks of Riot Games, Inc.
        </p>
      </footer>
    </div>
  )
}

/** The picker and the results. Only shown once the patch list has loaded. */
function Comparison({ patches }: { patches: string[] }) {
  // Starts on the most recent patch and the one before it.
  const [range, setRange] = useState({ from: patches[1], to: patches[0] })
  const { from, to } = range
  // Kept here, not in Results, so the open tab survives a change of patches.
  const [tab, setTab] = useState<ResultsTab>('champions')

  const comparison = useAsync(`${from}..${to}`, async (): Promise<ComparisonData> => {
    // All four files at once. Each is cached, so going back to a patch is instant.
    const [oldChampions, newChampions, oldItems, newItems] = await Promise.all([
      fetchChampions(from),
      fetchChampions(to),
      fetchItems(from),
      fetchItems(to),
    ])
    return {
      champions: diffPatches(oldChampions, newChampions),
      items: diffItems(toShopItems(oldItems), toShopItems(newItems)),
    }
  })

  return (
    <>
      <PatchPicker
        patches={patches}
        from={from}
        to={to}
        onChange={(nextFrom, nextTo) => setRange({ from: nextFrom, to: nextTo })}
      />

      {/* Always on the page, so screen readers announce it when the text changes. */}
      <p className="status" role="status">
        {comparison.status === 'loading' && `Comparing patch ${patchLabel(from)} with ${patchLabel(to)}…`}
        {/* Hidden on screen: the summary under the heading already says this. */}
        {comparison.status === 'ready' && <span className="visually-hidden">{summarize(comparison.data)}</span>}
      </p>

      {comparison.status === 'error' && (
        <LoadError message="Couldn’t load the patch data." onRetry={comparison.retry} />
      )}
      {comparison.status === 'ready' && (
        <Results comparison={comparison.data} from={from} to={to} tab={tab} onTabChange={setTab} />
      )}
    </>
  )
}

function LoadError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="load-error" role="alert">
      <p>{message} Check your connection and try again.</p>
      <button type="button" onClick={onRetry}>
        Try again
      </button>
    </div>
  )
}
