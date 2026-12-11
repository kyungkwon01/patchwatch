// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { useRef } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { BackToTop, SHOW_AFTER } from './BackToTop'

function Page() {
  const heading = useRef<HTMLHeadingElement>(null)
  return (
    <>
      <h1 ref={heading} tabIndex={-1}>
        Top
      </h1>
      <BackToTop target={heading} />
    </>
  )
}

function scrollTo(y: number) {
  Object.defineProperty(window, 'scrollY', { value: y, configurable: true })
  fireEvent.scroll(window)
}

afterEach(() => {
  cleanup()
  scrollTo(0)
  vi.restoreAllMocks()
})

describe('BackToTop', () => {
  it('stays hidden near the top of the page', () => {
    render(<Page />)
    scrollTo(SHOW_AFTER)
    expect(screen.queryByRole('button', { name: /back to top/i })).toBeNull()
  })

  it('appears once the page has scrolled far down, and hides again near the top', () => {
    render(<Page />)
    scrollTo(SHOW_AFTER + 1)
    expect(screen.getByRole('button', { name: 'Back to top' })).toBeTruthy()
    scrollTo(10)
    expect(screen.queryByRole('button', { name: 'Back to top' })).toBeNull()
  })

  it('scrolls to the top and moves focus to the heading', () => {
    const scroll = vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
    render(<Page />)
    scrollTo(SHOW_AFTER + 500)
    fireEvent.click(screen.getByRole('button', { name: 'Back to top' }))

    expect(scroll).toHaveBeenCalledWith(expect.objectContaining({ top: 0 }))
    expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'Top' }))
  })
})
