import { useEffect, useState } from 'react'
import type { cachedResource } from './cachedResource'

// Resources are module-level singletons. A pending import may be shared across
// navigations, but its resolution must never reset filters on an unmounted page.
export function useOptionalResource<T>(
  cache: ReturnType<typeof cachedResource<T>>,
  active: boolean,
) {
  const [data, setData] = useState<T | undefined>(() => cache.peek())
  const [error, setError] = useState(false)
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    if (!active || data !== undefined) return
    let current = true
    setError(false)
    cache.load().then(
      (value) => {
        if (current) setData(() => value)
      },
      () => {
        if (current) setError(true)
      },
    )
    return () => {
      current = false
    }
  }, [active, attempt, cache, data])
  return {
    data,
    loading: active && data === undefined && !error,
    failed: active && error,
    retry: () => setAttempt((n) => n + 1),
  }
}
