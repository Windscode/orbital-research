import { useMemo, useState } from 'react'
import { ArrowDownToLine, Check, Copy, RotateCcw } from 'lucide-react'
import { assetUrl } from '../assetUrl'
import { cachedResource } from '../cachedResource'
import { usePublicData } from '../usePublicData'
import { checkSky, contacts, start, end, type SkyData } from './geometry'
import { expose, trace } from './optics'
import {
  baseline,
  formatTime,
  pct,
  table,
  saveTable,
  parseView,
  viewHref,
  type View,
} from './view'
import { type Change, SkyFigure } from './SkyFigure'
import { Timeline, phaseName } from './Timeline'
import {
  Options,
  ExposureSettings,
  GeometrySettings,
  StopSettings,
  Results,
  TimeComparison,
  modes,
} from './Readouts'
import { Evidence, Files } from './Evidence'
import './eclipse.css'

const ephemeris = cachedResource(async () => {
  const r = await fetch(assetUrl('/data/eclipse/skies.json'))
  if (!r.ok) throw Error('星历文件不可用')
  return checkSky((await r.json()) as SkyData)
})

function Bench({ d, initial }: { d: SkyData; initial: View }) {
  const [v, set] = useState(initial)
  const [copy, reply] = useState<'idle' | 'done' | 'manual'>('idle')
  const { station, correction, shape } = v
  const times = useMemo(
    () => contacts(d, { station, correction, shape }),
    [d, station, correction, shape],
  )
  const curve = useMemo(
    () => trace(d, { station, correction, shape }, start, end, 30),
    [d, station, correction, shape],
  )
  const result = useMemo(
    () => expose(d, v, v.t),
    [
      d,
      v.t,
      station,
      correction,
      shape,
      v.x,
      v.y,
      v.length,
      v.shutter,
      v.mount,
    ],
  )
  const { sky, now } = result
  const address = new URL(viewHref(v), location.href).href
  const change: Change = (delta) => {
    const next = { ...v, look: 'sky' as const, ...delta }
    set(next)
    reply('idle')
    history.replaceState(history.state, '', viewHref(next))
  }
  const props = { v, change, d, result, times }
  async function copyView() {
    try {
      await navigator.clipboard.writeText(address)
      reply('done')
    } catch {
      reply('manual')
    }
  }
  const Settings =
    v.mode === 'stop'
      ? StopSettings
      : v.mode === 'shutter'
        ? ExposureSettings
        : GeometrySettings
  return (
    <>
      <div className="le-topbar">
        <Options
          value={v.mode}
          name="月面日食实验步骤"
          items={modes}
          onPick={(mode) => change({ mode })}
        />
        <div className="le-actions">
          <button onClick={() => change(baseline)}>
            <RotateCcw size={15} />
            复位
          </button>
          <button onClick={copyView}>
            {copy === 'done' ? <Check size={15} /> : <Copy size={15} />}
            {copy === 'done' ? '已复制' : '复制视图'}
          </button>
          <button onClick={() => saveTable(table(v, result, d), v.t)}>
            <ArrowDownToLine size={16} />
            曝光 CSV
          </button>
        </div>
      </div>
      {copy === 'manual' && (
        <input
          className="le-copy"
          aria-label="手动复制实验链接"
          readOnly
          value={address}
          onFocus={(e) => e.currentTarget.select()}
        />
      )}
      <div className="le-bench" id="le-bench" tabIndex={-1}>
        <div className="le-optics">
          <SkyFigure sky={sky} v={v} change={change} fraction={now.plain[0]} />
          <div className="le-bands">
            <span>
              {phaseName(sky, times)}　<b>{pct(now.plain[0])}</b> 可见
            </span>
            <Options
              value={v.band}
              name="日面亮度模型"
              items={[
                ['uniform', '均匀'],
                ['blue', '445.5 nm'],
                ['red', '669.5 nm'],
              ]}
              onPick={(band) => change({ band })}
            />
          </div>
        </div>
        <Timeline {...props} curve={curve} />
        <aside className="le-setup">
          <Settings {...props} />
          <Results {...props} />
        </aside>
      </div>
      <div className="le-boundary">
        <b>几何重建</b>
        <span>
          深色轮廓为地球，虚圆为太阳。画面朝向
          {v.station === 'lander' ? '测站天顶' : '站址径向'}
          ，只计算直射光。色阶仅供辨认，不含折射、散射与日冕。
        </span>
        <span>
          {formatTime(v.t)} UTC · {v.length} mm · {v.shutter} s ·{' '}
          {v.mount === 'fixed' ? '固定' : '跟随'} · 偏轴 ({v.x}′, {v.y}′)
        </span>
      </div>
      <TimeComparison {...props} />
      <Evidence d={d} v={v} change={change} />
    </>
  )
}

export default function LunarEclipse({ hash }: { hash: string }) {
  const { data, error, retry } = usePublicData(ephemeris)
  return (
    <article className="le-case" aria-labelledby="le-heading">
      <header className="le-header">
        <small>月面光学　/　2025.03.14　UTC</small>
        <h2 id="le-heading">月球上的日食</h2>
        <p>
          在蓝色幽灵号的着陆点，太阳从地球背后露出一弯细弧。假如能看到两成日面，仪器能收到两成光吗？
        </p>
      </header>
      {data ? (
        <Bench key={hash} d={data} initial={parseView(hash)} />
      ) : error ? (
        <div className="le-notice">
          <p role="alert">
            未能读取或核对观测文件。可以重试，也可以下载资料离线复算。
          </p>
          <button onClick={retry}>重新加载</button>
          <Files />
        </div>
      ) : (
        <p className="le-notice" role="status">
          正在读取太阳、地球与观测站的相对位置…
        </p>
      )}
    </article>
  )
}
