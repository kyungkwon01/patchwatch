import { useRef, type KeyboardEvent, type ReactNode } from 'react'

export interface Tab<Id extends string> {
  id: Id
  label: string
  content: ReactNode
}

interface TabsProps<Id extends string> {
  /** Names the whole set of tabs for screen readers. */
  label: string
  tabs: readonly Tab<Id>[]
  selected: Id
  onSelect: (id: Id) => void
}

/**
 * Tabs following the WAI-ARIA tabs pattern: Tab moves into the tab list and
 * then on to the open panel. Inside the list, the arrow keys, Home and End
 * move between tabs, and moving selects them right away.
 */
export function Tabs<Id extends string>({ label, tabs, selected, onSelect }: TabsProps<Id>) {
  const root = useRef<HTMLDivElement>(null)
  const buttons = useRef<(HTMLButtonElement | null)[]>([])
  const selectedIndex = tabs.findIndex((tab) => tab.id === selected)

  /**
   * The tab list sticks to the top of the screen. If it's stuck when another
   * tab opens, the page is scrolled back to the start of the new panel, so
   * it doesn't open halfway down a list.
   */
  function select(id: Id) {
    onSelect(id)
    if (root.current && root.current.getBoundingClientRect().top < 0) {
      root.current.scrollIntoView?.({ block: 'start' })
    }
  }

  function moveTo(index: number) {
    const wrapped = (index + tabs.length) % tabs.length
    select(tabs[wrapped].id)
    buttons.current[wrapped]?.focus()
  }

  function handleKeyDown(event: KeyboardEvent) {
    const moves: Record<string, number> = {
      ArrowRight: selectedIndex + 1,
      ArrowLeft: selectedIndex - 1,
      Home: 0,
      End: tabs.length - 1,
    }
    if (event.key in moves) {
      event.preventDefault()
      moveTo(moves[event.key])
    }
  }

  return (
    <div className="tabs" ref={root}>
      <div role="tablist" aria-label={label} className="tabs__list" onKeyDown={handleKeyDown}>
        {tabs.map((tab, index) => {
          const isSelected = tab.id === selected
          return (
            <button
              key={tab.id}
              ref={(button) => {
                buttons.current[index] = button
              }}
              type="button"
              role="tab"
              id={`tab-${tab.id}`}
              aria-selected={isSelected}
              aria-controls={`panel-${tab.id}`}
              // Only the open tab is in the Tab order; arrows reach the rest.
              tabIndex={isSelected ? 0 : -1}
              className="tabs__tab"
              onClick={() => select(tab.id)}
            >
              {tab.label}
            </button>
          )
        })}
      </div>
      {tabs.map((tab) => (
        <div
          key={tab.id}
          role="tabpanel"
          id={`panel-${tab.id}`}
          aria-labelledby={`tab-${tab.id}`}
          // Focusable, so keyboard users can reach a panel that starts with text.
          tabIndex={0}
          hidden={tab.id !== selected}
          className="tabs__panel"
        >
          {tab.id === selected && tab.content}
        </div>
      ))}
    </div>
  )
}
