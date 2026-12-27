import { useSyncExternalStore } from 'react'
import type { SyntheticEvent } from 'react'
import { editTrialHash, readTrial } from './benchAddress'
import type { NumericField, Trial, TrialKey } from './benchAddress'

// replaceState does not send hashchange. Notify just the mounted instruments,
// without creating intermediate history entries or resetting page navigation.
const subscriptions = new Set<() => void>()
function subscribe(change: () => void) {
  subscriptions.add(change)
  window.addEventListener('hashchange', change)
  window.addEventListener('popstate', change)
  return () => {
    subscriptions.delete(change)
    window.removeEventListener('hashchange', change)
    window.removeEventListener('popstate', change)
  }
}
export function updateField(patch: Partial<Trial>) {
  const next = editTrialHash(location.hash, patch)
  if (next === location.hash) return
  history.replaceState(history.state, '', next)
  for (const notify of subscriptions) notify()
}
export function useTrialHash() {
  return useSyncExternalStore(subscribe, () => location.hash)
}
export function useField<K extends TrialKey>(key: K) {
  return useSyncExternalStore(subscribe, () => readTrial(location.hash, key))
}
export function useFieldNumber(key: NumericField): [number, (n: number) => void] {
  return [useField(key), n => updateField({ [key]: n })]
}
export function useRawDisclosure() {
  const open = useField('raw') === 1
  return {
    open,
    onToggle(event: SyntheticEvent<HTMLDetailsElement>) {
      const next = event.currentTarget.open
      if (next !== open) updateField({ raw: Number(next) })
    },
  }
}
