import { useEffect, useRef, useState } from 'react'
import { ChevronDown, Pause, Play, RotateCcw } from 'lucide-react'
import samples from '../../public/data/lro/orbit.json'
import { clamp, clockText, observation, passage, type Events } from './geometry'
import { canUseNavigationKey } from '../navigationKeys'
import { replayTime } from './replay'
import './player.css'

export const orbit = samples
export const nominal = passage(orbit)
export function queryNumber(
  key: string,
  fallback: number,
  min: number,
  max: number,
) {
  const raw = new URLSearchParams(location.hash.split('?')[1]).get(key)
  return raw?.trim() && Number.isFinite(+raw) ? clamp(+raw, min, max) : fallback
}
export function usePassPlayer(offset = 0) {
  const [time, setTime] = useState(() => replayTime(location.hash, orbit))
  const [speed, setSpeed] = useState(120)
  const [playing, setPlaying] = useState(false)
  const panel = useRef<HTMLDivElement>(null)
  function seek(t: number) {
    setTime(clamp(t, 0, orbit.span))
    setPlaying(false)
  }
  function toggle() {
    if (time >= orbit.span) setTime(0)
    setPlaying((v) => !v)
  }
  useEffect(() => {
    function reset(event: HashChangeEvent) {
      setPlaying(false)
      const before = event.oldURL
        ? replayTime(new URL(event.oldURL).hash, orbit)
        : null
      const after = replayTime(location.hash, orbit)
      if (before !== after) setTime(after)
    }
    window.addEventListener('hashchange', reset)
    return () => window.removeEventListener('hashchange', reset)
  }, [])
  useEffect(() => {
    if (!playing) return
    let frame = 0,
      prev = performance.now()
    const tick = (now: number) => {
      if (now - prev >= 32) {
        if (document.querySelector('dialog[open]')) {
          setPlaying(false)
          return
        }
        const dt = (now - prev) * 0.001 * speed
        setTime((t) => Math.min(orbit.span, t + dt))
        prev = now
      }
      frame = requestAnimationFrame(tick)
    }
    const hide = () => {
      if (document.hidden) setPlaying(false)
    }
    const watcher = new IntersectionObserver((entries) => {
      if (!entries[0].isIntersecting) setPlaying(false)
    })
    if (panel.current) watcher.observe(panel.current)
    frame = requestAnimationFrame(tick)
    document.addEventListener('visibilitychange', hide)
    return () => {
      cancelAnimationFrame(frame)
      document.removeEventListener('visibilitychange', hide)
      watcher.disconnect()
    }
  }, [playing, speed])
  useEffect(() => {
    if (time >= orbit.span) setPlaying(false)
  }, [time])
  return {
    time,
    speed,
    setSpeed,
    seek,
    toggle,
    playing,
    panel,
    point: observation(orbit, time, offset),
  }
}

export type Player = ReturnType<typeof usePassPlayer>
export function PassPlayer({
  player: p,
  events = nominal,
}: {
  player: Player
  events?: Events
}) {
  const [tip, setTip] = useState<number | null>(null)
  const utc = clockText(orbit, p.time, 1)
  const pc = (t: number) => (100 * t) / orbit.span + '%'
  return (
    <div className="pass-player" role="group" aria-label="LRO 星历回放">
      <button
        className="flight-play"
        type="button"
        aria-label={p.playing ? '暂停环月回放' : '播放环月轨迹'}
        onClick={p.toggle}
        title={p.playing ? '暂停' : '开始回放'}
      >
        {p.playing ? (
          <Pause size={18} fill="currentColor" />
        ) : (
          <Play size={17} fill="currentColor" style={{ marginLeft: 2 }} />
        )}
      </button>
      <div className="pass-time">
        <time
          dateTime={new Date(
            Date.parse(orbit.utc) + p.time * 1000,
          ).toISOString()}
        >
          {utc}
        </time>{' '}
        UTC
      </div>
      <div className="pass-ruler">
        <div className="pass-line" />
        <span
          className="pass-occultation sun-band"
          aria-hidden="true"
          style={{
            left: pc(events.sun.ingress),
            width: pc(events.sun.duration),
          }}
        />
        <span
          className="pass-occultation earth-band"
          aria-hidden="true"
          style={{
            left: pc(events.earth.ingress),
            width: pc(events.earth.duration),
          }}
        />
        <div className="pass-progress" style={{ width: pc(p.time) }} />
        <div className="pass-ticks" aria-hidden="true">
          {Array.from({ length: 9 }, (_, i) => (
            <span key={i}>{clockText(orbit, i * 900).slice(0, 5)}</span>
          ))}
        </div>
        <input
          aria-label="环月回放时刻"
          aria-description="金色为日心遮挡，蓝色为地心遮挡。方向键每步 0.1 秒，按住 Shift 每步 1 秒。"
          aria-valuetext={utc + ' UTC'}
          type="range"
          min="0"
          max={orbit.span}
          step={0.1}
          value={p.time}
          onKeyDown={(e) => {
            if (!canUseNavigationKey(e)) return
            if (
              !e.shiftKey ||
              !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(
                e.key,
              )
            )
              return
            e.preventDefault()
            p.seek(
              Math.round(p.time * 10) / 10 +
                (['ArrowRight', 'ArrowUp'].includes(e.key) ? 1 : -1),
            )
          }}
          onPointerMove={(e) => {
            const r = e.currentTarget.getBoundingClientRect()
            if (e.pointerType === 'mouse')
              setTip(
                Math.round(
                  orbit.span *
                    clamp((e.clientX - r.left - 7) / (r.width - 14), 0, 1),
                ),
              )
          }}
          onPointerLeave={() => setTip(null)}
          onChange={(e) => p.seek(e.currentTarget.valueAsNumber)}
        />
        {tip !== null && (
          <span
            className="pass-tip"
            style={{ left: pc(clamp(tip, 400, 6800)) }}
          >
            {clockText(orbit, tip)}
          </span>
        )}
      </div>
      <label className="pass-speed">
        <select
          aria-label="选择回放倍速"
          value={p.speed}
          onChange={(e) => p.setSpeed(+e.target.value)}
        >
          {[1, 10, 30, 60, 120, 300].map((v) => (
            <option key={v} value={v}>
              {v}×
            </option>
          ))}
        </select>
        <ChevronDown aria-hidden size={15} />
      </label>
      <button
        type="button"
        className="pass-reset"
        aria-label="回到星历起点"
        title="回到 00:30 UTC"
        onClick={() => p.seek(0)}
      >
        <RotateCcw size={18} />
      </button>
    </div>
  )
}
