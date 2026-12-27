import { useEffect, useRef, useState } from 'react'
import { Download, ExternalLink, Focus } from 'lucide-react'
import { assetUrl } from './assetUrl'
import { readSamcamFits, type SamcamPlane } from './samcamFits'
import type { ContactSample } from './bennuData'
import './pixel-plate.css'

export default function SamcamPixelPlate({
  sample,
  time,
}: {
  sample: ContactSample
  time: string
}) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [plane, setPlane] = useState<SamcamPlane | null>(null)
  const [failed, setFailed] = useState(false)
  const [retry, setRetry] = useState(0)
  const [point, setPoint] = useState({ col: 512, row: 512 })
  const [sqrt, setSqrt] = useState(true)
  useEffect(() => {
    const ctrl = new AbortController()
    setFailed(false)
    fetch(assetUrl(sample.file), { signal: ctrl.signal })
      .then((r) => {
        if (!r.ok) throw new Error(String(r.status))
        return r.arrayBuffer()
      })
      .then((b) => {
        if (!ctrl.signal.aborted) setPlane(readSamcamFits(b))
      })
      .catch(() => {
        if (!ctrl.signal.aborted) setFailed(true)
      })
    return () => ctrl.abort()
  }, [sample.file, retry])
  useEffect(() => {
    const target = canvas.current?.getContext('2d')
    if (!target || !plane) return
    const { width, height, pixel } = plane
    const image = target.createImageData(width, height)
    for (let screenY = 0; screenY < height; screenY++) {
      for (let x = 0; x < width; x++) {
        const offset = (screenY * width + x) * 4
        const fraction = Math.min(1, Math.max(0, pixel(x + 1, height - screenY) / 0.06))
        const value = Math.round(255 * (sqrt ? Math.sqrt(fraction) : fraction))
        image.data[offset] = value
        image.data[offset + 1] = value
        image.data[offset + 2] = value
        image.data[offset + 3] = 255
      }
    }
    target.putImageData(image, 0, 0)
  }, [plane, sqrt])
  return (
    <section className="pixel-plate">
      <div className="pixel-figure">
        {plane ? (
          <button
            className="pixel-canvas"
            aria-label="选择 SamCam 原始像元，方向键逐像元移动"
            onPointerDown={(e) => {
              const r = e.currentTarget.getBoundingClientRect()
              setPoint({
                col: Math.max(
                  1,
                  Math.min(
                    plane.width,
                    Math.floor(((e.clientX - r.left) / r.width) * plane.width) + 1,
                  ),
                ),
                row: Math.max(
                  1,
                  Math.min(
                    plane.height,
                    plane.height - Math.floor(((e.clientY - r.top) / r.height) * plane.height),
                  ),
                ),
              })
            }}
            onKeyDown={(e) => {
              if (e.altKey || e.metaKey || e.ctrlKey || e.shiftKey || e.nativeEvent.isComposing) return
              const [dx, dy] = (
                {
                  ArrowUp: [0, 1],
                  ArrowDown: [0, -1],
                  ArrowLeft: [-1, 0],
                  ArrowRight: [1, 0],
                } as Record<string, number[]>
              )[e.key] || [0, 0]
              if (!dx && !dy) return
              e.preventDefault()
              e.stopPropagation()
              setPoint((p) => ({
                col: Math.max(1, Math.min(plane.width, p.col + dx)),
                row: Math.max(1, Math.min(plane.height, p.row + dy)),
              }))
            }}
          >
            <canvas ref={canvas} width={plane.width} height={plane.height} />
            <i
              style={{
                left: ((point.col - 0.5) / plane.width) * 100 + '%',
                top: ((plane.height - point.row + 0.5) / plane.height) * 100 + '%',
              }}
            />
          </button>
        ) : (
          <p role="status">
            {failed ? '原始文件暂时无法读取。' : '正在读取 4.2 MB 的标定 FITS…'}
            {failed && <button onClick={() => setRetry((n) => n + 1)}>重试</button>}
          </p>
        )}
      </div>
      <div className="pixel-notes">
        <small>SamCam / Level 2　{time}</small>
        <h3>像元读数</h3>
        <p>点图选择一颗像元，方向键逐格移动。行列从 1 开始，第一行位于图像下方。</p>
        <dl>
          <div>
            <dt>列 / 行</dt>
            <dd>
              {point.col} / {point.row}
            </dd>
          </div>
          <div>
            <dt>无量纲反射因子 I/F</dt>
            <dd data-pixel-value>{plane ? plane.pixel(point.col, point.row).toFixed(8) : '…'}</dd>
          </div>
        </dl>
        <div className="pixel-presets">
          <button onClick={() => setPoint({ col: 1, row: 1 })}>首个像元</button>
          <button onClick={() => setPoint({ col: 512, row: 512 })}>
            <Focus size={14} />
            图像中央
          </button>
        </div>
        <div className="pixel-presets" role="group" aria-label="像元亮度显示">
          <button aria-pressed={!sqrt} onClick={() => setSqrt(false)}>
            线性显示
          </button>
          <button aria-pressed={sqrt} onClick={() => setSqrt(true)}>
            平方根显示
          </button>
        </div>
        <p className="pixel-note">
          显示范围 0–0.06 I/F。更改亮度映射保留上面的浮点读数。曝光{' '}
          {plane ? plane.exposureMs.toFixed(3) : '…'} ms。
        </p>
        <div className="pixel-sources">
          <a href={assetUrl(sample.file)} download>
            <Download size={14} />
            FITS 原件
          </a>
          <a href={assetUrl(sample.labelFile)} download>
            归档 XML
          </a>
          <a href={sample.registryUrl} target="_blank" rel="noreferrer">
            PDS 资料 <ExternalLink size={12} />
          </a>
        </div>
      </div>
    </section>
  )
}
