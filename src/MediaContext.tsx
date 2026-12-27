import {
  createContext,
  useCallback,
  useContext,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import { Image as ImageIcon, X } from 'lucide-react'
import type { ResearchMedia } from './media'
import { cachedResource } from './cachedResource'
import { useOptionalResource } from './useOptionalResource'
import LoadBoundary, { Recovery } from './LoadBoundary'
import './media-preview.css'

export const photoIndex = cachedResource(
  async () => (await import('./media')).mediaItems,
)
const archive = cachedResource(async () => {
  const [{ ArchiveImage }, items] = await Promise.all([
    import('./VisualMedia'),
    photoIndex.load(),
  ])
  return { ArchiveImage, items }
})

type Selection = { item: ResearchMedia; collection?: ResearchMedia[]; hash: string }
type OpenMedia = (item: ResearchMedia, collection?: ResearchMedia[]) => void
const Context = createContext<OpenMedia>(() => {})
export function useMediaViewer() {
  return useContext(Context)
}

export function MediaProvider({ children }: { children: React.ReactNode }) {
  const [selection, setSelection] = useState<Selection | null>(null)
  const open = useCallback<OpenMedia>((item, collection) => {
    setSelection({ item, collection, hash: location.hash })
  }, [])
  const close = useCallback(() => setSelection(null), [])
  return (
    <Context.Provider value={open}>
      {children}
      {selection && (
        <MediaWindow key={selection.item.id} selection={selection} onClose={close} />
      )}
    </Context.Provider>
  )
}

// The close control and native focus trap must outlive the asynchronous body.
// Back, Forward or a different route cancels the preview even while it loads.
function MediaWindow({ selection, onClose }: {
  selection: Selection
  onClose: () => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const [id, setId] = useState(selection.item.id)
  const { data, failed } = useOptionalResource(archive, true)
  const collection = selection.collection?.length ? selection.collection : data?.items
  const items = collection?.some((m) => m.id === selection.item.id)
    ? collection
    : [selection.item]
  const index = Math.max(0, items.findIndex((m) => m.id === id))
  const item = items[index]
  const change = (offset: number) =>
    setId(items[(index + offset + items.length) % items.length].id)

  useLayoutEffect(() => {
    const dialog = ref.current
    if (!dialog || location.hash !== selection.hash) {
      onClose()
      return
    }
    const overflow = document.body.style.overflow
    dialog.showModal()
    document.body.style.overflow = 'hidden'
    window.addEventListener('popstate', onClose)
    window.addEventListener('hashchange', onClose)
    window.addEventListener('pagehide', onClose)
    return () => {
      window.removeEventListener('popstate', onClose)
      window.removeEventListener('hashchange', onClose)
      window.removeEventListener('pagehide', onClose)
      dialog.close()
      document.body.style.overflow = overflow
    }
  }, [selection.hash, onClose])

  return (
    <dialog
      ref={ref}
      className="media-lightbox"
      aria-label={'影像详情：' + item.title}
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
      onKeyDown={(e) => {
        if (e.nativeEvent.isComposing || e.defaultPrevented) return
        // Let the document shortcut open search without leaving a hidden preview.
        if ((e.ctrlKey || e.metaKey) && e.key === 'k' && !e.repeat) onClose()
        if (e.altKey || e.metaKey || e.ctrlKey || e.shiftKey || items.length < 2) return
        if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
          e.preventDefault()
          change(e.key === 'ArrowRight' ? 1 : -1)
        }
      }}
    >
      <header>
        <span><ImageIcon size={16} /> ORBITAL / VISUAL ARCHIVE</span>
        <div>
          {data && (
            <span className="mono" aria-live="polite" aria-atomic="true">
              {String(index + 1).padStart(2, '0')} / {String(items.length).padStart(2, '0')}
            </span>
          )}
          <button type="button" className="icon-button" aria-label="关闭影像详情" onClick={onClose}>
            <X size={23} />
          </button>
        </div>
      </header>
      <LoadBoundary scope="dialog" onClose={onClose} resetKey={item.id}>
        {data ? (
          <data.ArchiveImage item={item} change={change} canNavigate={items.length > 1} />
        ) : failed ? (
          <Recovery scope="dialog" onClose={onClose} />
        ) : (
          <p className="preview-loading" role="status">正在打开影像…</p>
        )}
      </LoadBoundary>
    </dialog>
  )
}
