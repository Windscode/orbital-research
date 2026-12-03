import { useEffect, useState } from 'react'
import { cachedResource } from './cachedResource'
import { assetUrl } from './assetUrl'
export function publicData<T>(path: string) {
  return cachedResource<T>(async () => {
    const response = await fetch(assetUrl(path))
    if (!response.ok) throw new Error(String(response.status))
    return response.json() as Promise<T>
  })
}
export function usePublicData<T>(resource: ReturnType<typeof publicData<T>>) {
  const [data, setData] = useState<T | undefined>(resource.peek),
    [error, setError] = useState(false),
    [attempt, setAttempt] = useState(0)
  useEffect(() => {
    let active = true
    setData(resource.peek())
    setError(false)
    resource.load().then(
      (v) => {
        if (active) setData(v)
      },
      () => {
        if (active) setError(true)
      },
    )
    return () => {
      active = false
    }
  }, [resource, attempt])
  return { data, error, retry: () => setAttempt((a) => a + 1) }
}
