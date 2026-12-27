import type { KeyboardEvent as ReactKeyEvent } from 'react'

// For local plot, pixel, slider and camera controls only. Leave browser and
// system shortcuts alone. Shift still adjusts the step in several instruments.
export function canUseNavigationKey(event: KeyboardEvent | ReactKeyEvent) {
  const native = 'nativeEvent' in event ? event.nativeEvent : event
  return !(
    event.defaultPrevented ||
    event.altKey ||
    event.ctrlKey ||
    event.metaKey ||
    native?.isComposing ||
    native?.keyCode === 229
  )
}
