import { useRef } from 'react'
import { ArrowLeft, Camera, Move } from 'lucide-react'
import { turnCabin, type CabinPose } from './cabinPath'
import './cabin.css'

interface Props {
  pose: CabinPose
  change: (value: CabinPose) => void
}
export function CabinLook({ pose, change }: Props) {
  const drag = useRef<{ x: number; y: number; pose: CabinPose } | null>(null)
  return (
    <div
      className="cabin-look"
      tabIndex={0}
      role="group"
      aria-label="舱内视场。拖动或使用方向键环顾，按 Home 看向后舱。"
      onPointerDown={(e) => {
        if (!e.isPrimary || e.button !== 0) return
        e.currentTarget.setPointerCapture(e.pointerId)
        drag.current = { x: e.clientX, y: e.clientY, pose }
      }}
      onLostPointerCapture={() => {
        drag.current = null
      }}
      onPointerMove={(e) => {
        if (!drag.current || !e.isPrimary) return
        const { x, y, pose: p } = drag.current
        change(
          turnCabin(
            p,
            p.yaw + (x - e.clientX) * 0.35,
            p.pitch + (e.clientY - y) * 0.29,
          ),
        )
      }}
      onKeyDown={(e) => {
        const yaw =
          e.key === 'ArrowRight' ? 10 : e.key === 'ArrowLeft' ? -10 : 0
        const pitch = e.key === 'ArrowUp' ? 8 : e.key === 'ArrowDown' ? -8 : 0
        if (!yaw && !pitch && e.key !== 'Home') return
        e.preventDefault()
        change(
          e.key === 'Home'
            ? { ...pose, yaw: 0, pitch: 0 }
            : turnCabin(pose, pose.yaw + yaw, pose.pitch + pitch),
        )
      }}
    >
      <span>舱内布局示意</span>
      <span>
        <Move size={13} />
        拖动或按方向键环顾
      </span>
    </div>
  )
}
export function CabinControls({
  pose,
  change,
  exit,
  save,
}: { exit: () => void; save: () => void } & Props) {
  return (
    <div className="cabin-track">
      <div role="group" aria-label="舱内朝向">
        {(['朝后舱', '看右侧', '回望接口', '看左侧'] as const).map(
          (name, i) => (
            <button
              key={i}
              aria-pressed={
                Math.abs((pose.yaw - i * 90) % 360) < 1 &&
                Math.abs(pose.pitch) < 1
              }
              onClick={() => change(turnCabin(pose, 90 * i, 0))}
            >
              {name}
            </button>
          ),
        )}
        <button onClick={exit}>
          <ArrowLeft size={15} />
          返回舱外
        </button>
        <button aria-label="保存舱内视图" onClick={save}>
          <Camera size={16} />
        </button>
      </div>
      <label>
        对接端
        <input
          aria-label="观察点沿通道的位置"
          type="range"
          min={0}
          max={100}
          value={pose.depth}
          aria-valuetext={'自对接端向舱内移动 ' + pose.depth + '%'}
          onChange={(e) =>
            change({ ...pose, depth: e.currentTarget.valueAsNumber })
          }
        />
        后舱端
      </label>
      <p>相机沿中央通道移动。货包、设备、支架和照明均为功能示意。</p>
    </div>
  )
}
