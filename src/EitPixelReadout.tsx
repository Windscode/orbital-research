import { useEffect, useState } from 'react'
import { loadEitPixels } from './eitPixels'
type Reader = (x: number, y: number) => number | null
type Props = {
  url: string
  xy: [number, number]
  choose: (value: [number, number]) => void
  hasZero: boolean
}
export default function EitPixelReadout({ url, xy, choose, hasZero }: Props) {
  const [reader, setReader] = useState<Reader | null>(null)
  const [error, setError] = useState(false)
  const [draft, setDraft] = useState(xy.map(String))
  useEffect(() => setDraft(xy.map(String)), [xy])
  useEffect(() => {
    const request = new AbortController()
    loadEitPixels(url, request.signal)
      .then((read) => {
        if (!request.signal.aborted) setReader(() => read)
      })
      .catch(() => {
        if (!request.signal.aborted) setError(true)
      })
    return () => request.abort()
  }, [url])
  const value = reader?.(...xy)
  return (
    <div className="soho-probe">
      <strong>原始像元</strong>
      <p>点图定位，或输入 FITS 列、行。左下角为 (1, 1)。</p>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          choose([Number(draft[0]), Number(draft[1])])
        }}
      >
        {['列', '行'].map((label, i) => (
          <label key={label}>
            {label}
            <input
              required
              type="number"
              min="1"
              max="1024"
              step="1"
              value={draft[i]}
              onChange={(e) =>
                setDraft(draft.map((v, j) => (i === j ? e.target.value : v)))
              }
            />
          </label>
        ))}
        <button type="submit">读取</button>
      </form>
      <output aria-live="polite">
        {error
          ? '此浏览器未能读取原幅。可下载本帧运行核对脚本。'
          : reader
            ? '(' + xy.join(', ') + ')　' + value + ' DN'
            : '正在读取压缩 FITS…'}
      </output>
      {hasZero && (
        <button type="button" onClick={() => choose([769, 481])}>
          定位一个零值像元
        </button>
      )}
    </div>
  )
}
