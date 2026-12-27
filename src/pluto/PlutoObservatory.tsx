import { useEffect, useMemo, useState } from 'react'
import { ArrowLeft, ArrowUpRight, Check, Copy } from 'lucide-react'
import { usePublicData } from '../usePublicData'
import { onAddress, readView } from '../research/routes'
import { Frame, fmt, type Panel } from './Frame'
import { exposures } from './source'
import { changePluto, plutoAddress, readPluto, type View } from './view'
import { LimbPanel, PixelPanel } from './Measurement'
import { Evidence } from './Evidence'
import { StarField } from './StarField'
import { withMeasuredStars } from './geometry'
import { measureLimb } from './limb'
import './pluto.css'

function Instrument({ a: source, v, change }: Omit<Panel, 'fit'>) {
  const a = useMemo(() => withMeasuredStars(source), [source])
  const fit = useMemo(() => measureLimb(a, v.threshold), [a, v.threshold])
  const p = { a, v, change, fit },
    f = a.frame
  const items = [
    ['归档中点 · UTC', f.utc.slice(11, 23)],
    ['标称曝光', f.exposureMs + ' ms'],
    ['距冥王星中心', fmt(f.distanceKm, 0) + ' km'],
    ['单程光行时', fmt(f.lightTime, 3) + ' s'],
    ['相位角', fmt(f.phaseDeg, 2) + '°'],
    ['中心距处采样', fmt(f.distanceKm / a.camera.focalPx, 3) + ' km/px'],
  ]
  return (
    <>
      <div className="pl-board">
        <Frame {...p} />
        <section className="pl-instrument" aria-label="测量工具">
          <nav className="pl-tools" aria-label="选择测量方法">
            {(
              [
                ['limb', '量亮缘'],
                ['pixel', '查像元'],
                ['stars', '对星场'],
              ] as const
            ).map(([tool, label]) => (
              <button
                key={tool}
                aria-pressed={tool === v.tool}
                onClick={() => change({ tool })}
              >
                {label}
                {tool === 'stars' && <small> 72p</small>}
              </button>
            ))}
          </nav>
          {v.tool === 'stars' ? (
            <StarField {...p} />
          ) : v.tool === 'pixel' ? (
            <PixelPanel {...p} />
          ) : (
            <LimbPanel {...p} />
          )}
        </section>
      </div>
      <dl className="pl-facts">
        {items.map(([key, value]) => (
          <div key={key}>
            <dt>{key}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <p className="pl-credit">
        <span>NASA / JHUAPL / SwRI · LORRI</span>
        <span>{f.stem}</span>
      </p>
      <Evidence {...p} />
      <nav className="pl-links" aria-label="关联研究">
        <a href="#/vehicles?model=new-horizons&part=mirrors">
          新视野号的反射镜组 <ArrowUpRight />
        </a>
        <a href="#/research?view=lucy">
          露西号的 L’LORRI 定标 <ArrowUpRight />
        </a>
        <a href="#/research?view=disr">
          惠更斯号的三扇窗 <ArrowUpRight />
        </a>
      </nav>
    </>
  )
}

export default function PlutoObservatory() {
  const [v, set] = useState(() => readPluto(location.hash))
  const [copied, show] = useState('')
  const { data: loaded, error, retry } = usePublicData(exposures[v.frame])
  const data = exposures[v.frame].peek() ?? loaded
  const link = new URL(plutoAddress(v), location.href).href
  useEffect(
    () =>
      onAddress(() => {
        if (readView() === 'pluto') {
          set(readPluto(location.hash))
          show('')
        }
      }),
    [],
  )
  function change(patch: Partial<View>) {
    const next = changePluto(v, patch)
    if (readView() === 'pluto')
      history.replaceState(history.state, '', plutoAddress(next, location.hash))
    set(next)
    show('')
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(link)
      show('copied')
    } catch {
      show('link')
    }
  }
  return (
    <article className="pl-page">
      <nav className="pl-route" aria-label="新视野号专题">
        <a href="#/research">
          <ArrowLeft />
          研究专题
        </a>
        <small>New Horizons / Pluto　2015.07</small>
        <button onClick={copy}>
          {copied === 'copied' ? (
            <>
              <Check />
              已复制
            </>
          ) : (
            <>
              <Copy />
              复制当前视图
            </>
          )}
        </button>
      </nav>
      {copied === 'link' && (
        <input
          aria-label="手动复制视图地址"
          className="pl-copy"
          readOnly
          value={link}
          onFocus={(e) => e.target.select()}
        />
      )}
      <header className="pl-title">
        <div>
          <h1>冥王星的边缘在哪里？</h1>
          <p>
            新视野号接近冥王星时，长焦相机 LORRI
            记录下明亮的弧线。沿弧线取点，看看亮度阈值怎样改变半径。
          </p>
        </div>
        <nav aria-label="按距离选择曝光">
          {(['75p', '72p'] as const).map((frame) => (
            <button
              key={frame}
              aria-pressed={v.frame === frame}
              onClick={() => change({ frame })}
            >
              <small>{frame === '75p' ? '7 月 13 日 · 75p' : '7 月 12 日 · 72p'}</small>
              <b>{frame === '75p' ? '73.6' : '253.4'} 万 km</b>
            </button>
          ))}
        </nav>
      </header>
      {error ? (
        <div className="pl-wait" role="alert">
          无法校验这次曝光的计数表。<button onClick={retry}>重新读取</button>
        </div>
      ) : data?.frame.frame === v.frame ? (
        <Instrument a={data} v={v} change={change} />
      ) : (
        <div className="pl-wait" role="status">
          正在读取 {v.frame} 的 1,024 × 1,024 个像元…
        </div>
      )}
    </article>
  )
}
