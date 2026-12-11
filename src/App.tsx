import { useRef, useState } from 'react'
import { BackToTop } from './components/BackToTop'
import { PatchPicker } from './components/PatchPicker'
import { Results, summarize, type Comparison as ComparisonData, type ResultsTab } from './components/Results'
import { fetchChampions, fetchItems, fetchPatches, patchLabel } from './ddragon'
import { diffPatches } from './diff'
import { diffItems, toShopItems } from './items'
import { useAsync } from './useAsync'

export default function App() {
  const patches = useAsync('patches', fetchPatches)
  const heading = useRef<HTMLHeadingElement>(null)

  return (
    <div className="app">
      <header className="app-header">
        <div className="app__inner">
          {/* tabIndex -1: focusable from code (Back to top), but not in the Tab order. */}
          <h1 ref={heading} tabIndex={-1}>
            <Logo />
            Patchwatch
          </h1>
          <p>
            See what changed between any two League of Legends patches: champion base stats and ability cooldowns,
            costs and ranges, plus item costs, stats and effects. Ability damage isn’t in Riot’s public data, so it
            isn’t shown.
          </p>
        </div>
      </header>

      <main className="app__inner">
        {patches.status === 'loading' && <p className="status">Loading the patch list…</p>}
        {patches.status === 'error' && (
          <LoadError message="Couldn’t load the patch list." onRetry={patches.retry} />
        )}
        {patches.status === 'ready' && <Comparison patches={patches.data} />}
      </main>

      <BackToTop target={heading} />

      <footer className="app-footer app__inner">
        <p>
          Data from Riot’s Data Dragon. Patchwatch isn’t endorsed by Riot Games and doesn’t reflect the views or
          opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot
          Games, and all associated properties are trademarks or registered trademarks of Riot Games, Inc.
        </p>
      </footer>
    </div>
  )
}

/** The same mark as the favicon: a rising-and-falling line on a blue tile. Decorative. */
function Logo() {
  return (
    <svg className="app-header__logo" viewBox="0 0 32 32" width={32} height={32} aria-hidden="true">
      <rect width="32" height="32" rx="7" fill="#3254ce" />
      <path
        d="M8 20l6-6 4 4 6-7"
        fill="none"
        stroke="#fff"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

/** The picker and the results. Only shown once the patch list has loaded. */
function Comparison({ patches }: { patches: string[] }) {
  // Starts on the most recent patch and the one before it.
  const [range, setRange] = useState({ from: patches[1], to: patches[0] })
  const { from, to } = range
  // Kept here, not in Results, so the open tab survives a change of patches.
  // It's also kept in the address (#items), so a reload or a shared link
  // opens the same tab.
  const [tab, setTab] = useState<ResultsTab>(tabFromHash)

  function changeTab(next: ResultsTab) {
    setTab(next)
    // replaceState, not a new history entry: Back should leave the page, not flip tabs.
    history.replaceState(null, '', next === 'champions' ? location.pathname + location.search : '#items')
  }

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
        <Results comparison={comparison.data} from={from} to={to} tab={tab} onTabChange={changeTab} />
      )}
    </>
  )
}

/** "#items" opens the Items tab; anything else opens Champions. */
function tabFromHash(): ResultsTab {
  return location.hash === '#items' ? 'items' : 'champions'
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
