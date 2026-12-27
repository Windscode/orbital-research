import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Box, ChevronLeft, ChevronRight, ExternalLink, Pause, Play, X } from 'lucide-react'
import { assetUrl } from './assetUrl'
import { exposureHref, type ContactFilm } from './bennuData'
import { cachedResource } from './cachedResource'
import { useOptionalResource } from './useOptionalResource'
import LoadBoundary, { Recovery } from './LoadBoundary'

// The dialog opens with the edition. Only a requested exposure needs the film data.
const sequence = cachedResource<ContactFilm>(
  async () => (await import('../research/bennu-contact-v24.json')).default,
)
const Pixels = lazy(() => import('./SamcamPixelPlate'))
const readingPixels = () => new URLSearchParams(location.hash.split('?')[1]).get('view') === 'pixels'

export default function BennuDarkroom({ initial, close }: { initial: number; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  const { data: film, failed } = useOptionalResource(sequence, true)
  const [index, setIndex] = useState(initial)
  const [playing, setPlaying] = useState(false)
  const [pixelMode, setPixelMode] = useState(readingPixels)
  useEffect(() => {
    const sync = () => {
      setPixelMode(readingPixels())
      setPlaying(false)
    }
    window.addEventListener('hashchange', sync)
    window.addEventListener('popstate', sync)
    window.addEventListener('pagehide', sync)
    return () => {
      window.removeEventListener('hashchange', sync)
      window.removeEventListener('popstate', sync)
      window.removeEventListener('pagehide', sync)
    }
  }, [])
  const last = (film?.frames.length ?? 0) - 1
  const frame = film?.frames[index]
  const displayFrame = (i: number, pixels = false) => {
    const [route, query] = location.hash.split('?')
    const p = new URLSearchParams(query)
    if (route !== '#/home' || !p.has('exposure') || p.get('read') || p.get('model')) return
    p.set('exposure', String(i + 1))
    if (pixels) p.set('view', 'pixels')
    else if (p.get('view') === 'pixels') p.delete('view')
    setPixelMode(pixels)
    setIndex(i)
    history.replaceState(history.state, '', route + '?' + p)
  }
  const togglePixels = (e: React.MouseEvent<HTMLAnchorElement>, show: boolean) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    e.preventDefault()
    setPlaying(false)
    displayFrame(show && film?.sample ? film.sample.frameIndex : index, show)
  }
  const pick = (i: number) => {
    setPlaying(false)
    displayFrame(i)
  }
  useEffect(() => {
    setIndex(initial)
    setPlaying(false)
  }, [initial])
  useLayoutEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    const previous = document.body.style.overflow
    dialog.showModal()
    document.body.style.overflow = 'hidden'
    return () => {
      dialog.close()
      document.body.style.overflow = previous
    }
  }, [])
  useEffect(() => {
    if (!playing) return
    if (index >= last) {
      setPlaying(false)
      return
    }
    // A pushed model or reader does not trigger hashchange. A queued tick must
    // never overwrite its address, even before React cleans up the old room.
    const original = location.hash
    const timer = setTimeout(() => {
      if (location.hash !== original || !ref.current?.open || document.hidden) {
        setPlaying(false)
        return
      }
      displayFrame(index + 1)
    }, 650)
    return () => clearTimeout(timer)
  }, [playing, index, last])
  return (
    <dialog
      ref={ref}
      className="film-room"
      aria-labelledby="film-room-title"
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
      onKeyDown={(e) => {
        if (e.defaultPrevented || e.nativeEvent.isComposing) return
        if ((e.ctrlKey || e.metaKey) && e.key === 'k') setPlaying(false)
        if (
          e.altKey || e.metaKey || e.ctrlKey || e.shiftKey ||
          !frame || pixelMode ||
          e.target instanceof HTMLInputElement ||
          (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')
        ) return
        e.preventDefault()
        pick(Math.max(0, Math.min(last, index + (e.key === 'ArrowLeft' ? -1 : 1))))
      }}
    >
      <div className="film-inner">
        <header>
          <div>
            <small>OSIRIS-REx / SAMCAM</small>
            <h2 id="film-room-title">采样接触序列</h2>
          </div>
          <button className="film-close" aria-label="关闭采样放映室" onClick={close}>
            <X size={21} />
          </button>
        </header>
        <LoadBoundary scope="dialog" onClose={close}>
          {failed || (film && !frame) ? (
            <Recovery scope="dialog" onClose={close} />
          ) : !film || !frame ? (
            <p role="status">正在读取采样连拍…</p>
          ) : (
            <>
              {film.sample && (
                <nav className="film-modes" aria-label="采样资料">
                  <a
                    aria-current={!pixelMode ? 'page' : undefined}
                    href={exposureHref(index)}
                    onClick={(e) => togglePixels(e, false)}
                  >
                    任务连拍
                  </a>
                  <a
                    aria-current={pixelMode ? 'page' : undefined}
                    href={exposureHref(film.sample.frameIndex) + '&view=pixels'}
                    onClick={(e) => togglePixels(e, true)}
                  >
                    读取标定像元
                  </a>
                </nav>
              )}
              {pixelMode && film.sample ? (
                <Suspense fallback={<p role="status">正在打开像元读数…</p>}>
                  <Pixels
                    sample={film.sample}
                    time={film.frames[film.sample.frameIndex].timeLabel + ' UTC'}
                  />
                </Suspense>
              ) : (
                <>
                  <div className="film-room-layout">
                    <figure className="film-screen">
                      <img src={assetUrl(frame.src)} alt={frame.alt} />
                      <figcaption>
                        <span>SamCam</span>
                        <span>
                          {String(index + 1).padStart(2, '0')} / {String(last + 1).padStart(2, '0')}
                        </span>
                      </figcaption>
                    </figure>
                    <div className="film-log">
                      <p className="film-stamp">{frame.timeLabel} UTC</p>
                      <h3>{frame.title}</h3>
                      <p>{frame.caption}</p>
                      <p className="film-attribution">{film.sequence.credit}</p>
                      <div className="film-action-line">
                        <a href={frame.registryUrl} target="_blank" rel="noreferrer">
                          本帧归档记录 <ExternalLink size={14} />
                        </a>
                        <a href={'#/research?view=bennu&frame='+frame.sourceIndex}>
                          同一时刻的三维视线 <ChevronRight size={14}/>
                        </a>
                        <a href="#/vehicles?model=osiris-rex&part=tagsam-arm">
                          <Box size={15} />
                          检查取样臂
                        </a>
                        <a href="#/intelligence?read=briefing%2Fbennu-sample-ledger">
                          返回的样品 <ChevronRight size={14} />
                        </a>
                      </div>
                      <details>
                        <summary>影像方向与时间</summary>
                        <p>{film.sequence.orientation}</p>
                        <p>{film.sequence.timeNote}</p>
                        <a href={film.sequence.sourceUrl} target="_blank" rel="noreferrer">
                          NASA 任务解读
                        </a>
                      </details>
                    </div>
                  </div>
                  <div className="film-transport">
                    <button
                      onClick={() => {
                        if (!playing && index === last) displayFrame(0)
                        setPlaying(!playing)
                      }}
                      aria-label={playing ? '暂停采样连拍' : '播放采样连拍'}
                      aria-pressed={playing}
                    >
                      {playing ? <Pause size={16} /> : <Play size={16} />}
                    </button>
                    <button aria-label="上一帧" disabled={index === 0} onClick={() => pick(index - 1)}>
                      <ChevronLeft size={17} />
                    </button>
                    <input
                      aria-label="采样曝光帧"
                      type="range"
                      min="0"
                      max={last}
                      value={index}
                      aria-valuetext={frame.timeLabel}
                      onChange={(e) => pick(Number(e.target.value))}
                    />
                    <button aria-label="下一帧" disabled={index === last} onClick={() => pick(index + 1)}>
                      <ChevronRight size={17} />
                    </button>
                    <output>
                      {index + 1} / {last + 1}
                    </output>
                  </div>
                  <div className="film-thumbs" role="group" aria-label="选择采样曝光">
                    {film.frames.map((f, i) => (
                      <button
                        aria-pressed={i === index}
                        aria-label={'曝光 ' + (i + 1) + '，' + f.timeLabel}
                        key={f.src}
                        onClick={() => pick(i)}
                      >
                        <img src={assetUrl(f.thumbnail)} alt="" loading="lazy" />
                        <span>{String(i + 1).padStart(2, '0')}</span>
                      </button>
                    ))}
                  </div>
                </>
              )}
            </>
          )}
        </LoadBoundary>
      </div>
    </dialog>
  )
}
