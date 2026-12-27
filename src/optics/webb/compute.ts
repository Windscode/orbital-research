import { useEffect, useRef, useState } from 'react'
import { diffraction, type ImageResult } from './wave'

type Job = { opd: Float64Array; labels: Uint8Array; wave: number; key: string }
export function useImage(job: Job) {
  const cache = useRef(new Map<string, ImageResult>())
  const pending = useRef<Worker | null>(null)
  const [state, set] = useState<{
    key: string
    image?: ImageResult
    error?: boolean
  }>({ key: '' })
  const { opd, labels, wave, key } = job
  useEffect(
    () => () => {
      pending.current?.terminate()
      pending.current = null
    },
    [],
  )
  useEffect(() => {
    if (cache.current.has(key)) return
    let obsolete = false
    function store(image: ImageResult) {
      if (obsolete) return
      const c = cache.current
      if (c.size >= 4) c.delete(c.keys().next().value!)
      c.set(key, image)
      set({ key, image })
    }
    function fallback() {
      if (obsolete) return
      pending.current?.terminate()
      pending.current = null
      try {
        store(diffraction(opd, labels, wave))
      } catch {
        set({ key, error: true })
      }
    }
    function run() {
      try {
        pending.current ??= new Worker(
          new URL('./fft.worker.ts', import.meta.url),
          { type: 'module' },
        )
        pending.current.onerror = fallback
        pending.current.onmessage = (e) => {
          if (e.data?.key !== key || obsolete) return
          if (e.data.image) store(e.data.image)
          else fallback()
        }
        pending.current.postMessage({ opd, labels, wave, key })
      } catch {
        fallback()
      }
    }
    const token = setTimeout(run, 48)
    return () => {
      obsolete = true
      clearTimeout(token)
    }
  }, [opd, labels, wave, key])
  const image =
    cache.current.get(key) ?? (state.key === key ? state.image : undefined)
  return {
    image,
    waiting: !image && !(state.error && state.key === key),
    error: state.error && state.key === key,
  }
}
