import { createContext, lazy, Suspense, useContext, useState } from 'react'
import type { ResearchMedia } from './media'
import { cachedResource } from './cachedResource'
export const photoIndex = cachedResource(
  async () => (await import('./media')).mediaItems,
)
const ArchiveDialog = lazy(() =>
  import('./VisualMedia').then((m) => ({ default: m.ArchiveDialog })),
)
type Selection = { item: ResearchMedia; collection?: ResearchMedia[] }
const Context = createContext<
  (item: ResearchMedia, collection?: ResearchMedia[]) => void
>(() => {})
export function useMediaViewer() {
  return useContext(Context)
}
export function MediaProvider({ children }: { children: React.ReactNode }) {
  const [selection, setSelection] = useState<Selection | null>(null)
  return (
    <Context.Provider
      value={(item, collection) => setSelection({ item, collection })}
    >
      {children}
      {selection && (
        <Suspense fallback={<p role="status">正在打开影像…</p>}>
          <ArchiveDialog
            item={selection.item}
            collection={selection.collection}
            onClose={() => setSelection(null)}
          />
        </Suspense>
      )}
    </Context.Provider>
  )
}
