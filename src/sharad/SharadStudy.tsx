import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ArrowDown, RotateCcw } from 'lucide-react'
import FlightDeck from './FlightDeck'
import Evidence from './Evidence'
import RadarPlate from './RadarPlate'
import PairComparison from './PairComparison'
import { decodeRadar } from './radar'
import type { RadarTrace, RadarStudy } from './radar'
import {
  angles,
  clamp,
  clockText,
  decodeFlight,
  instantParam,
  interpolate,
  nearestTrace,
  readInstant,
} from './roll'
import type { FlightRecord } from './roll'
import { file } from './traceFormat'
import './sharad.css'

type Timeline = { f: FlightRecord; rows: RadarTrace[]; study: RadarStudy }
function withinStudy() {
  const [path, q] = location.hash.split('?')
  const p = new URLSearchParams(q)
  return (
    path === '#/research' &&
    p.get('view') === 'sharad' &&
    !p.has('read') &&
    !p.has('model')
  )
}

function Reader({ f, rows, study }: Timeline) {
  const [ms, set] = useState(() => readInstant(location.hash, f))
  const [playing, run] = useState(false)
  const [rate, speed] = useState(60)
  const [runId, restart] = useState(0)
  const manual = (t: number) => {
    run(false)
    set(clamp(Math.round(t), 0, f.duration))
  }
  const select = (i: number) => manual(f.times[i])
  useEffect(() => {
    const update = () => {
      run(false)
      if (withinStudy()) set(readInstant(location.hash, f))
    }
    const hide = () => {
      if (document.hidden) run(false)
    }
    window.addEventListener('hashchange', update)
    document.addEventListener('visibilitychange', hide)
    const watcher = new MutationObserver(() => {
      if (document.querySelector('dialog[open]')) run(false)
    })
    watcher.observe(document.body, {
      subtree: true,
      attributes: true,
      attributeFilter: ['open'],
    })
    return () => {
      window.removeEventListener('hashchange', update)
      document.removeEventListener('visibilitychange', hide)
      watcher.disconnect()
    }
  }, [f])
  const current = useRef(ms)
  useLayoutEffect(() => {
    current.current = ms
  }, [ms])
  useEffect(() => {
    if (!playing) return
    const start = current.current
    let id = 0
    const epoch = performance.now()
    let prev = epoch
    const step = (stamp: number) => {
      if (stamp - prev >= 1000 / 30) {
        prev = stamp
        const value = Math.round(start + (stamp - epoch) * rate)
        set(Math.min(value, f.duration))
        if (value >= f.duration) {
          run(false)
          return
        }
      }
      id = requestAnimationFrame(step)
    }
    id = requestAnimationFrame(step)
    return () => cancelAnimationFrame(id)
  }, [playing, rate, f, runId])
  function writeTime(time: number) {
    if (!withinStudy()) return
    const params = new URLSearchParams(location.hash.split('?')[1])
    params.delete('trace')
    params.delete('t')
    params.set(...(instantParam(f, time) as [string, string]))
    const hash = '#/research?' + params
    if (hash !== location.hash) history.replaceState(history.state, '', hash)
  }
  useEffect(() => {
    if (!playing) {
      writeTime(ms)
      return
    }
    const leaving = (event: MouseEvent) => {
      if (event.target instanceof Element && event.target.closest('a[href]')) {
        writeTime(current.current)
        run(false)
      }
    }
    document.addEventListener('click', leaving, true)
    return () => document.removeEventListener('click', leaving, true)
  }, [playing, playing ? 0 : ms, f])
  function rewind() {
    set(240000)
    restart((n) => n + 1)
    run(true)
  }
  function toggle() {
    if (ms === f.duration) set(0)
    run(!playing)
  }
  const i = nearestTrace(f.times, ms)
  const active = i >= 0
  const position = active ? i : ms < f.times[0] ? 0 : rows.length - 1
  const first = angles(interpolate(f, f.times[0]))
  const n = rows[position]
  return (
    <article className="vlr">
      <FlightDeck
        f={f}
        ms={ms}
        setTime={manual}
        playing={playing}
        toggle={toggle}
        rewind={rewind}
        rate={rate}
        setRate={speed}
      />
      <div className="vlr-width vlr-intro">
        <div>
          <span>雷达天线在机身的哪一面？</span>
          <p>
            SHARAD 浅层雷达使用一根约 10
            米长的偶极天线，装在相机平台的背面。机身和太阳翼会改变电磁波的收发方向。在火星遮住太阳的这段时间里，MRO
            维持约 120° 的滚转姿态，用雷达扫过约{' '}
            {Math.round(study.distanceKm).toLocaleString('en-US')} 公里的地表。
          </p>
        </div>
        <div>
          <span>机身转到位，两翼还在动</span>
          <p>
            第一迹时，电池面法线离机身 −Y 轴还有 {first.px.toFixed(2)}° 和{' '}
            {first.mx.toFixed(2)}°。到
            <button
              onClick={() => {
                select(1582)
                document.getElementById('vlr-one')?.scrollIntoView()
              }}
            >
              第 1,583 迹
            </button>
            ，两个偏角才同时小于 1°。这是读图用的阈值。迎面看可以分清相机侧的 +Z
            轴和指向火心的虚线。
          </p>
        </div>
      </div>
      {!active && (
        <div className="vlr-boundary vlr-width">
          <p>
            {clockText(f, ms)} UTC · 当前在雷达采集时段之外。下方保留
            {position ? '最后' : '第'}一迹。
          </p>
          <button onClick={() => select(position)}>
            对齐到 {n.utc.slice(11, 23)}
            <ArrowDown size={14} />
          </button>
        </div>
      )}
      <RadarPlate
        f={f}
        rows={rows}
        study={study}
        column={position}
        active={!playing}
        select={select}
      />
      <PairComparison
        study={study}
        rows={rows}
        f={f}
        position={position}
        select={select}
      />
      <Evidence study={study} f={f} />
    </article>
  )
}

export default function SharadStudy() {
  const [pass, set] = useState<Timeline>()
  const [bad, failed] = useState(false)
  const [attempt, retry] = useState(0)
  useEffect(() => {
    const ac = new AbortController()
    async function request(path: string) {
      const response = await fetch(file(path), { signal: ac.signal })
      if (!response.ok) throw new Error(path)
      return response
    }
    Promise.all([
      request('roll.json').then((r) => r.json()),
      request('study.json').then((r) => r.json()),
      request('traces.bin').then((r) => r.arrayBuffer()),
    ])
      .then(([data, study, buf]) => {
        if (ac.signal.aborted) return
        const rows = decodeRadar(buf)
        if (
          rows.length !== study.count ||
          study.startUtc !== rows[0].utc ||
          study.endUtc !== rows.at(-1)!.utc
        )
          throw new Error('不匹配的版本')
        set({ f: decodeFlight(data, rows), rows, study })
      })
      .catch(() => {
        if (!ac.signal.aborted) failed(true)
      })
    return () => ac.abort()
  }, [attempt])
  return pass ? (
    <Reader {...pass} />
  ) : (
    <section className="vlr-load">
      <p role="status">
        {bad
          ? '未能读取完整的雷达和姿态数据。'
          : '正在对齐轨道器姿态和 6,292 条雷达回波…'}
      </p>
      {bad && (
        <button
          onClick={() => {
            failed(false)
            retry(attempt + 1)
          }}
        >
          <RotateCcw size={15} />
          重新加载
        </button>
      )}
    </section>
  )
}
