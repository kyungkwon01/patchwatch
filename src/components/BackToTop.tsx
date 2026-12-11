import { useEffect, useState, type RefObject } from 'react'

/** How far down the page, in pixels, before the button shows. */
export const SHOW_AFTER = 800

/**
 * A floating "Back to top" button for long result lists. It only appears
 * once the page has scrolled well down. Clicking it scrolls up and moves
 * keyboard focus to `target` (the page heading), so a keyboard user's next
 * Tab starts from the top too, not from the bottom of the list.
 */
export function BackToTop({ target }: { target: RefObject<HTMLElement | null> }) {
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const update = () => setVisible(window.scrollY > SHOW_AFTER)
    update()
    window.addEventListener('scroll', update, { passive: true })
    return () => window.removeEventListener('scroll', update)
  }, [])

  if (!visible) return null

  function goToTop() {
    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' })
    // preventScroll: the scroll above does the moving, smoothly.
    target.current?.focus({ preventScroll: true })
  }

  return (
    <button type="button" className="back-to-top" onClick={goToTop}>
      <span aria-hidden="true">↑</span> Back to top
    </button>
  )
}
