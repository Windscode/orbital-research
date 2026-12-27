import { canUseNavigationKey } from './navigationKeys'
import { useRef } from 'react'
import { ArrowLeft, Camera, Move } from 'lucide-react'
import {
  seatTargets,
  lookAtSeatTarget,
  aimedTarget,
  changeSeat,
  turnCabin,
  type CabinPose,
} from './cabinPath'
import './cabin.css'

interface Props {
  seated?: boolean
  pose: CabinPose
  change: (value: CabinPose) => void
}
export function CabinLook({ pose, change, seated }: Props) {
  const drag = useRef<{ x: number; y: number; pose: CabinPose } | null>(null)
  return (
    <div
      className="cabin-look"
      tabIndex={0}
      role="group"
      aria-label={
        seated
          ? '乘员视角。拖动或使用方向键环顾，按 Home 看向控制台。'
          : '舱内视场。拖动或使用方向键环顾，按 Home 看向后舱。'
      }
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
        if (!canUseNavigationKey(e)) return
        const yaw =
          e.key === 'ArrowRight' ? 10 : e.key === 'ArrowLeft' ? -10 : 0
        const pitch = e.key === 'ArrowUp' ? 8 : e.key === 'ArrowDown' ? -8 : 0
        if (!yaw && !pitch && e.key !== 'Home') return
        e.preventDefault()
        change(
          e.key === 'Home'
            ? seated
              ? lookAtSeatTarget(pose.depth, '仪表板')
              : { ...pose, yaw: 0, pitch: 0 }
            : turnCabin(pose, pose.yaw + yaw, pose.pitch + pitch),
        )
      }}
    >
      <span>
        {seated
          ? ['左席', '中席', '右席'][pose.depth / 50] + ' · 示意视点'
          : '舱内布局示意'}
      </span>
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
  seated,
}: { exit: () => void; save: () => void } & Props) {
  if (seated) {
    const target = aimedTarget(pose)
    return (
      <div className="cabin-track cabin-seated">
        <div role="group" aria-label="乘员观察方向">
          {seatTargets.slice(0, 4).map((name) => (
            <button
              key={name}
              aria-pressed={target === name}
              onClick={() => change(lookAtSeatTarget(pose.depth, name))}
            >
              {name}
            </button>
          ))}
          <button onClick={exit}>
            <ArrowLeft size={15} />
            返回舱外
          </button>
          <button aria-label="保存舱内视图" onClick={save}>
            <Camera size={16} />
          </button>
        </div>
        <div role="group" aria-label="选择观察座位">
          {['左席', '中席', '右席'].map((name, i) => (
            <button
              key={name}
              aria-pressed={pose.depth === 50 * i}
              onClick={() => change(changeSeat(pose, 50 * i))}
            >
              {name}
            </button>
          ))}
          <button
            aria-pressed={target === '潜望镜'}
            onClick={() => change(lookAtSeatTarget(pose.depth, '潜望镜'))}
          >
            看潜望镜
          </button>
        </div>
        <p>
          视点随座位切换。座椅、眼位和面板按公开照片估计，屏幕未载入飞行数据。
        </p>
      </div>
    )
  }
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
