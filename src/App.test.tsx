// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import { clearCache } from './ddragon'

// A tiny fake Data Dragon: three patches, where Azir's attack range goes up
// and his Q gets cheaper in 16.23, and Jinx's health goes down in 16.22.
const STATS = { hp: 600, attackrange: 525 }

function spell(name: string, cost = 50) {
  const costType = ' {{ abilityresourcename }}'
  return { name, cooldown: [10, 9, 8], cost: [cost, cost, cost], range: [700, 700, 700], costType, image: { full: `${name}.png` } }
}

function champion(id: string, stats: object, spells = [spell('Q'), spell('W'), spell('E'), spell('R')]) {
  return { id, name: id, image: { full: `${id}.png` }, partype: 'Mana', stats: { ...STATS, ...stats }, spells }
}

function championFile(version: string) {
  const latest = version === '16.23.1'
  const azirSpells = [spell('Conquering Sands', latest ? 60 : 70), spell('W'), spell('E'), spell('R')]
  return {
    data: {
      Azir: champion('Azir', { attackrange: latest ? 550 : 525 }, azirSpells),
      Jinx: champion('Jinx', { hp: version === '16.21.1' ? 630 : 610 }),
    },
  }
}

// Doran's Bow drops from 8 to 7 attack damage in 16.23, and its healing
// goes from 3 to 4.
function itemFile(version: string) {
  const latest = version === '16.23.1'
  return {
    data: {
      '1086': {
        name: 'Doran’s Bow',
        description:
          `<stats><attention>${latest ? 7 : 8}</attention> Attack Damage</stats>` +
          `<br>Attacks restore ${latest ? 4 : 3} Health.`,
        image: { full: '1086.png' },
        gold: { total: 450, purchasable: true },
        maps: { '11': true },
      },
    },
  }
}

function fakeFetch(failing: Set<string> = new Set()) {
  return vi.fn(async (url: string) => {
    if ([...failing].some((part) => url.includes(part))) return new Response('', { status: 500 })
    if (url.endsWith('/api/versions.json')) return Response.json(['16.23.1', '16.22.1', '16.21.1'])
    const version = url.match(/cdn\/([\d.]+)\//)![1]
    return Response.json(url.endsWith('item.json') ? itemFile(version) : championFile(version))
  })
}

beforeEach(() => clearCache())
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  history.replaceState(null, '', '/')
})

describe('App', () => {
  it('compares the latest patch with the one before by default', async () => {
    vi.stubGlobal('fetch', fakeFetch())
    render(<App />)

    expect(await screen.findByRole('heading', { name: 'Patch 16.22 → 16.23' })).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Azir' })).toBeTruthy()
    expect(screen.queryByRole('heading', { name: 'Jinx' })).toBeNull()
    expect(screen.getByRole('row', { name: 'Attack range 525 550 +25' })).toBeTruthy()
    expect(screen.getByRole('row', { name: 'Q Conquering Sands Cost (Mana) 70 60 Cheaper' })).toBeTruthy()
    expect(screen.getByText('Buff')).toBeTruthy()
  })

  it('shows each changed ability with its icon from the newer patch', async () => {
    vi.stubGlobal('fetch', fakeFetch())
    const { container } = render(<App />)
    await screen.findByRole('heading', { name: 'Azir' })

    const icons = [...container.querySelectorAll<HTMLImageElement>('.ability-table__icon')]
    expect(icons.map((icon) => icon.src)).toEqual([
      'https://ddragon.leagueoflegends.com/cdn/16.23.1/img/spell/Conquering%20Sands.png',
    ])
    // Decorative: the row already names the ability.
    expect(icons[0].alt).toBe('')
  })

  it('compares the patches the user picks', async () => {
    vi.stubGlobal('fetch', fakeFetch())
    render(<App />)
    const from = (await screen.findByLabelText('From patch')) as HTMLSelectElement

    fireEvent.change(from, { target: { value: '16.21.1' } })

    expect(await screen.findByRole('heading', { name: 'Patch 16.21 → 16.23' })).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Azir' })).toBeTruthy()
    expect(screen.getByRole('row', { name: 'Health 630 610 −20' })).toBeTruthy()
    expect(screen.getByText('Nerf')).toBeTruthy()
  })

  it('shows item changes on the Items tab', async () => {
    vi.stubGlobal('fetch', fakeFetch())
    render(<App />)

    const itemsTab = await screen.findByRole('tab', { name: 'Items (1)' })
    expect(itemsTab.getAttribute('aria-selected')).toBe('false')
    expect(screen.queryByRole('heading', { name: 'Doran’s Bow' })).toBeNull()

    fireEvent.click(itemsTab)
    expect(itemsTab.getAttribute('aria-selected')).toBe('true')
    expect(screen.getByRole('heading', { name: 'Doran’s Bow' })).toBeTruthy()
    expect(screen.getByRole('row', { name: 'Attack Damage 8 7 −1' })).toBeTruthy()

    // Both full lines are shown, with only the changed word marked.
    expect(screen.getByText('Attacks restore', { exact: false, selector: '.effects__line--old' }).textContent).toBe(
      'Before Attacks restore 3 Health.',
    )
    expect(document.querySelector('.effects__line--old del')!.textContent).toBe('3')
    expect(document.querySelector('.effects__line--new ins')!.textContent).toBe('4')
  })

  it('moves between tabs with the arrow keys', async () => {
    vi.stubGlobal('fetch', fakeFetch())
    render(<App />)
    const championsTab = await screen.findByRole('tab', { name: 'Champions (1)' })
    const itemsTab = screen.getByRole('tab', { name: 'Items (1)' })
    // Only the open tab is in the Tab order.
    expect(championsTab.tabIndex).toBe(0)
    expect(itemsTab.tabIndex).toBe(-1)

    fireEvent.keyDown(championsTab, { key: 'ArrowRight' })
    expect(itemsTab.getAttribute('aria-selected')).toBe('true')
    expect(document.activeElement).toBe(itemsTab)

    // Wraps around from the last tab to the first.
    fireEvent.keyDown(itemsTab, { key: 'ArrowRight' })
    expect(championsTab.getAttribute('aria-selected')).toBe('true')
  })

  it('keeps the open tab when the patches change', async () => {
    vi.stubGlobal('fetch', fakeFetch())
    render(<App />)
    fireEvent.click(await screen.findByRole('tab', { name: 'Items (1)' }))

    fireEvent.change(screen.getByLabelText('From patch'), { target: { value: '16.21.1' } })

    expect(await screen.findByRole('heading', { name: 'Patch 16.21 → 16.23' })).toBeTruthy()
    expect(screen.getByRole('tab', { name: 'Items (1)' }).getAttribute('aria-selected')).toBe('true')
  })

  it('only offers "to" patches newer than "from"', async () => {
    vi.stubGlobal('fetch', fakeFetch())
    render(<App />)
    const to = (await screen.findByLabelText('To patch')) as HTMLSelectElement
    // From is 16.22, so only 16.23 is newer.
    expect([...to.options].map((option) => option.value)).toEqual(['16.23.1'])
  })

  it('shows an error with a working retry button', async () => {
    const fetch = fakeFetch(new Set(['16.22.1']))
    vi.stubGlobal('fetch', fetch)
    render(<App />)

    expect((await screen.findByRole('alert')).textContent).toContain('Couldn’t load the patch data.')

    // The server recovers, and Try again makes a fresh request.
    vi.stubGlobal('fetch', fakeFetch())
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByRole('heading', { name: 'Azir' })).toBeTruthy()
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull())
  })

  it('keeps the open tab in the address, and opens it from there', async () => {
    vi.stubGlobal('fetch', fakeFetch())
    render(<App />)
    fireEvent.click(await screen.findByRole('tab', { name: /Items/ }))
    expect(location.hash).toBe('#items')

    fireEvent.click(screen.getByRole('tab', { name: /Champions/ }))
    expect(location.hash).toBe('')

    cleanup()
    history.replaceState(null, '', '/#items')
    render(<App />)
    expect((await screen.findByRole('tab', { name: /Items/ })).getAttribute('aria-selected')).toBe('true')
  })
})
