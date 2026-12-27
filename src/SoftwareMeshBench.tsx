import { canUseNavigationKey } from './navigationKeys'
import { useEffect, useRef, useState } from 'react'
import { Box, Download, RotateCcw, Slice, Grip } from 'lucide-react'
import { assetUrl } from './assetUrl'
import AssetDownload from './AssetDownload'
import {
  drawOpticalMesh,
  readOpticalMesh,
  type OpticalMesh,
} from './softwareMesh'

const initialView = { yaw: -0.54, pitch: 0.59 }
const folder = '/data/tool-atlas/'

export default function SoftwareMeshBench({
  openTool,
}: {
  openTool: () => void
}) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [mesh, setMesh] = useState<OpticalMesh | null>(null)
  const [failure, setFailure] = useState(false)
  const [cut, setCut] = useState(true)
  const [view, setView] = useState(initialView)
  const [retry, setRetry] = useState(0)
  const drag = useRef<{
    x: number
    y: number
    yaw: number
    pitch: number
  } | null>(null)
  useEffect(() => {
    const controller = new AbortController()
    fetch(assetUrl(folder + 'optical-ring.mesh'), { signal: controller.signal })
      .then((r) => {
        if (!r.ok) throw Error()
        return r.arrayBuffer()
      })
      .then((b) => {
        if (!controller.signal.aborted) setMesh(readOpticalMesh(b))
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailure(true)
      })
    return () => controller.abort()
  }, [retry])
  useEffect(() => {
    const target = canvas.current
    if (!mesh || !target) return
    let frame = 0
    function schedule() {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() =>
        drawOpticalMesh(target!, mesh!, cut, view.yaw, view.pitch),
      )
    }
    schedule()
    const observer = new ResizeObserver(schedule)
    observer.observe(target)
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
    }
  }, [mesh, cut, view])
  function turn(yaw: number, pitch: number) {
    setView({ yaw, pitch: Math.max(-1.25, Math.min(1.3, pitch)) })
  }
  return (
    <figure className="sw-mesh">
      <div className="sw-mesh-toolbar">
        <div>
          <span>样件视图</span>
          <b>Gmsh 4.14.1</b>
        </div>
        <div role="group" aria-label="网格显示">
          <button
            type="button"
            disabled={!mesh}
            aria-pressed={!cut}
            onClick={() => setCut(false)}
          >
            <Box size={13} />
            外表面
          </button>
          <button
            type="button"
            disabled={!mesh}
            aria-pressed={cut}
            onClick={() => setCut(true)}
          >
            <Slice size={13} />
            剖切
          </button>
        </div>
      </div>
      <div className="sw-viewport">
        {!mesh && (
          <img
            src={assetUrl(folder + 'optical-ring.webp')}
            alt="Gmsh 生成的光学转接环表面网格"
            width="1050"
            height="680"
          />
        )}
        <canvas
          ref={canvas}
          tabIndex={mesh ? 0 : -1}
          role="img"
          aria-label={
            '光学转接环' +
            (cut ? '的纵剖截面' : '的外表面') +
            '。可拖动旋转，键盘方向键改变视角，Home 复位。'
          }
          onPointerDown={(e) => {
            if (!mesh || e.button !== 0) return
            drag.current = { x: e.clientX, y: e.clientY, ...view }
            e.currentTarget.setPointerCapture(e.pointerId)
          }}
          onPointerMove={(e) => {
            if (drag.current) {
              const v = drag.current
              turn(
                v.yaw + (e.clientX - v.x) * 0.012,
                v.pitch + (e.clientY - v.y) * 0.009,
              )
            }
          }}
          onPointerUp={() => {
            drag.current = null
          }}
          onPointerCancel={() => {
            drag.current = null
          }}
          onLostPointerCapture={() => {
            drag.current = null
          }}
          onKeyDown={(e) => {
            if (!canUseNavigationKey(e)) return
            if (
              ![
                'Home',
                'ArrowLeft',
                'ArrowRight',
                'ArrowUp',
                'ArrowDown',
              ].includes(e.key)
            )
              return
            e.preventDefault()
            if (e.key === 'Home') setView(initialView)
            else
              turn(
                view.yaw +
                  (e.key === 'ArrowRight'
                    ? 0.18
                    : e.key === 'ArrowLeft'
                      ? -0.18
                      : 0),
                view.pitch +
                  (e.key === 'ArrowUp'
                    ? 0.16
                    : e.key === 'ArrowDown'
                      ? -0.16
                      : 0),
              )
          }}
        />
        <span className="sw-mesh-caption">
          光学仪器转接环<span>教学几何 · mm</span>
        </span>
        <div className="sw-viewport-foot">
          <span>
            <Grip size={13} />
            {cut ? '截面 Y = +1 mm' : '拖动旋转'}
          </span>
          <button
            type="button"
            aria-label="复位转接环视角"
            onClick={() => setView(initialView)}
          >
            <RotateCcw size={13} />
            复位
          </button>
        </div>
      </div>
      <figcaption>
        <div>
          <b>{(mesh?.cellCount ?? 5408).toLocaleString('en-US')}</b>四面体 <i />{' '}
          <b>{(mesh?.nodeCount ?? 1761).toLocaleString('en-US')}</b>节点
        </div>
        {failure ? (
          <button
            type="button"
            onClick={() => {
              setFailure(false)
              setRetry((r) => r + 1)
            }}
          >
            重载网格
          </button>
        ) : (
          <button type="button" onClick={openTool}>
            Gmsh 档案
          </button>
        )}
        <AssetDownload href={assetUrl(folder + 'optical-ring.geo')}>
          <Download size={13} />
          几何 .geo
        </AssetDownload>
        <AssetDownload href={assetUrl(folder + 'optical-ring.msh')}>
          <Download size={13} />
          网格 .msh
        </AssetDownload>
      </figcaption>
    </figure>
  )
}
