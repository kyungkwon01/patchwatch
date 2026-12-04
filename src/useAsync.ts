import { useEffect, useState } from 'react'

export type AsyncState<T> =
  | { status: 'loading' }
  | { status: 'error'; error: Error }
  | { status: 'ready'; data: T }

/**
 * Runs `load` whenever `key` changes and reports loading, error or ready.
 *
 * The result is stored with the key it belongs to. If the stored key isn't
 * the current one, the answer for the current key hasn't arrived yet, so the
 * state is "loading". That's worked out during render, so there's no extra
 * setState call just to say "loading".
 *
 * If the key changes while a request is still running, the old answer is
 * ignored when it arrives, so a slow response can't replace a newer one.
 *
 * `load` should be a function of `key` alone: it isn't a dependency.
 */
export function useAsync<T>(key: string, load: () => Promise<T>): AsyncState<T> & { retry: () => void } {
  const [result, setResult] = useState<{ key: string; state: AsyncState<T> } | null>(null)
  // Bumped by retry() to run the same key again.
  const [attempt, setAttempt] = useState(0)
  const requestKey = `${key}#${attempt}`

  useEffect(() => {
    let current = true
    load().then(
      (data) => current && setResult({ key: requestKey, state: { status: 'ready', data } }),
      (error: unknown) =>
        current &&
        setResult({
          key: requestKey,
          state: { status: 'error', error: error instanceof Error ? error : new Error(String(error)) },
        }),
    )
    return () => {
      current = false
    }
    // Only requestKey: load is a new function every render but asks for
    // the same thing as long as the key is the same.
  }, [requestKey])

  const state: AsyncState<T> = result?.key === requestKey ? result.state : { status: 'loading' }
  return { ...state, retry: () => setAttempt((n) => n + 1) }
}
