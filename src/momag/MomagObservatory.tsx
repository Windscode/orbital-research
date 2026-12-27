import { useEffect, useState, useMemo } from 'react'
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  ChevronDown,
  RotateCcw,
} from 'lucide-react'
import { usePublicData } from '../usePublicData'
import { cachedResource } from '../cachedResource'
import { onAddress } from '../research/routes'
import { event } from './source'
import {
  address,
  agreement,
  angleText,
  closest,
  firstFalling,
  limit,
  readView,
  referenceNames,
  series,
  signed,
  timeText,
  type EventData,
  type View,
  type Reference,
  type Station,
} from './observations'
import { Compass, FieldPlot } from './FieldPlot'
import { Evidence, Timing, Sources } from './Evidence'
import './momag.css'

type Controls = { view: View; change: (v: Partial<View>) => void }

// Keep the optional SPICE code and table out of the initial two-station plot.
const flightModule = cachedResource(() => import('../maven/FlightCheck'))
function FlightModule({ data, view, change }: Controls & { data: EventData }) {
  const { data: module, error, retry } = usePublicData(flightModule)
  if (!module || !view.frame)
    return (
      <div role="status" className="mm-flight-status">
        {error ? (
          <button onClick={retry}>几何计算模块未能加载，点此重试</button>
        ) : (
          '正在读取几何计算模块…'
        )}
      </div>
    )
  const FlightCheck = module.default
  return <FlightCheck data={data} index={view.index} frame={view.frame} change={change} />
}

function StationLine({
  name,
  station,
  channel,
}: {
  name: string
  station: Station
  channel: 'tw' | 'mv'
}) {
  return (
    <div className={'mm-station mm-' + channel}>
      <span>{name}</span>
      <time>{timeText(station.time)}</time>
      <strong>{angleText(station.angle, 2)}</strong>
    </div>
  )
}

function Measurements({ data, view, change }: Controls & { data: EventData }) {
  const { measurements: rows } = data
  const { index, reference, pairing } = view
  const plots = useMemo(
    () => ({
      empirical: series(rows, pairing, 'empirical'),
      cf: series(rows, pairing, 'cf'),
      nocf: series(rows, pairing, 'nocf'),
    }),
    [rows, pairing],
  )
  const all = plots[reference]
  const selected = all[index]
  const near = pairing === 'utc'
  const gap = selected.tw.angle === null
  const fits = useMemo(() => agreement(all, rows), [all, rows])
  const windows = useMemo(
    () => ({
      empirical: firstFalling(plots.empirical),
      cf: firstFalling(plots.cf),
      nocf: firstFalling(plots.nocf),
    }),
    [plots],
  )
  const band = windows[reference]
  const choose = (i: number) => change({ index: i })
  const points: [string, number][] = [
    ['转向前', closest(rows, -41000)],
    ['转向中', closest(rows, 9500)],
    ['缺测', closest(rows, 146500)],
    ['约 165 秒', closest(rows, limit)],
  ]
  if (band) points.push(['回落过零', band.after])
  return (
    <>
      <section className="mm-scope" aria-label="时间与磁场方向">
        <div className="mm-head">
          <div className="mm-stations">
            <StationLine name="天问一号" station={selected.tw} channel="tw" />
            <StationLine name="MAVEN" station={selected.mv} channel="mv" />
          </div>
          <div className="mm-align">
            <div className="mm-options" role="group" aria-label="两星配对方法">
              <button aria-pressed={near} onClick={() => change({ pairing: 'utc' })}>
                最近时刻
              </button>
              <button aria-pressed={!near} onClick={() => change({ pairing: 'row' })}>
                相同行号
              </button>
            </div>
            <span>
              天问晚 <b>{selected.offset}</b> ms
            </span>
          </div>
        </div>
        <div className="mm-chart">
          <Compass reading={selected} />
          <FieldPlot rows={rows} readings={all} index={index} select={choose} fall={band} />
        </div>
        <div className="mm-controls">
          <div className="mm-track">
            <output htmlFor="momag-row">{signed(selected.time / 1000, 3)} s</output>
            <button
              onClick={() => choose(index - 1)}
              disabled={index === 0}
              aria-label="前一条 MAVEN 记录"
            >
              <ChevronLeft />
            </button>
            <input
              id="momag-row"
              type="range"
              min={1}
              max={rows.length}
              value={index + 1}
              step={1}
              aria-label="按 MAVEN 记录选择 UTC 时刻"
              aria-valuetext={
                timeText(selected.time) +
                ' UTC，天问一号 ' +
                angleText(selected.tw.angle) +
                '，MAVEN ' +
                angleText(selected.mv.angle)
              }
              onChange={(e) => choose(Number(e.currentTarget.value) - 1)}
            />
            <button
              onClick={() => choose(index + 1)}
              disabled={index === rows.length - 1}
              aria-label="后一条 MAVEN 记录"
            >
              <ChevronRight />
            </button>
          </div>
          <div className="mm-steps" role="group" aria-label="定位到事件时刻">
            {points.map(([name, i]) => (
              <button key={name} aria-pressed={i === index} onClick={() => choose(i)}>
                {name}
              </button>
            ))}
          </div>
        </div>
      </section>
      <section className="mm-choice">
        <div className="mm-models" role="group" aria-label="下图使用的参照">
          <span>下图参照</span>
          {(Object.keys(referenceNames) as Reference[]).map((key) => (
            <button
              key={key}
              aria-label={referenceNames[key]}
              aria-pressed={reference === key}
              onClick={() => change({ reference: key })}
            >
              {key === 'empirical' ? (
                '经验模型'
              ) : (
                <>
                  <i>模拟 · </i>
                  {key === 'cf' ? '含地壳场' : '无地壳场'}
                </>
              )}
            </button>
          ))}
        </div>
        <p className="mm-context" aria-live="polite">
          {gap ? (
            '天问一号这条记录的三个分量均为空，保留缺口。'
          ) : selected.reference === null ? (
            '该时刻的经验参照缺失。观测角仍可计算，差值留空。'
          ) : near ? (
            <>
              {index === 0
                ? '在窗口起点，首个天问样本比 MAVEN 首个样本晚 1.389 秒。'
                : '拖动时间线或点曲线，逐行查看两星的读数。'}{' '}
              上图按各自时刻绘制，下图按 MAVEN 时刻计算。
            </>
          ) : (
            <>
              正在做配对对照。仅换入同行的天问记录，参照仍用作者原表。{fits.n} 个可比点的 MAVEN
              方位与图 2d 相比，均方根误差为 {fits.rms?.toFixed(3)}°。
            </>
          )}
        </p>
      </section>
      <Evidence
        current={selected}
        index={index}
        source={data}
        pairing={pairing}
        stats={fits}
        model={reference}
      />
      <section className="mm-flight">
        <button
          type="button"
          aria-expanded={!!view.frame}
          aria-controls="mm-flight-view"
          onClick={() => change({ frame: view.frame ? undefined : 'sc' })}
        >
          <ChevronDown />
          机身转动会影响磁场方位吗？
          <span>MAVEN　/　SPICE</span>
        </button>
        <div id="mm-flight-view" hidden={!view.frame}>
          {view.frame && <FlightModule data={data} view={view} change={change} />}
        </div>
      </section>
      <Timing windows={windows} view={view} change={change} />
      <Sources data={data} />
    </>
  )
}

function Laboratory(props: Controls) {
  const { data, error, retry } = usePublicData(event)
  if (data) return <Measurements {...props} data={data} />
  return (
    <div className="mm-wait" role="status">
      {error ? (
        <>
          <span>观测表未能载入或校验未通过。</span>
          <button onClick={retry}>重新读取</button>
        </>
      ) : (
        '正在核对两星的时间和磁场读数…'
      )}
    </div>
  )
}
const active = () => new URLSearchParams(location.hash.split('?')[1]).get('view') === 'momag'
export function MomagObservatory() {
  const [view, set] = useState(() => readView(location.hash))
  const [copied, copyState] = useState('')
  const link = new URL(address(view), location.href).href
  useEffect(
    () =>
      onAddress(() => {
        if (active()) {
          set(readView(location.hash))
          copyState('')
        }
      }),
    [],
  )
  const change = (patch: Partial<View>) => {
    const next = { ...view, ...patch }
    if (active()) history.replaceState(history.state, '', address(next, location.hash))
    copyState('')
    set(next)
  }
  async function share() {
    try {
      await navigator.clipboard.writeText(link)
      copyState('yes')
    } catch {
      copyState('manual')
    }
  }
  return (
    <article className="mm-page">
      <nav className="mm-nav" aria-label="磁场研究操作">
        <a href="#/research">
          <ArrowLeft />
          研究专题
        </a>
        <span>TIANWEN-1　/　MAVEN</span>
        <button onClick={() => change({ ...readView(''), frame: undefined })}>
          <RotateCcw />
          复位
        </button>
        <button onClick={share}>
          {copied === 'yes' ? (
            <>
              <Check />
              已复制
            </>
          ) : (
            <>
              <Copy />
              复制视图
            </>
          )}
        </button>
      </nav>
      {copied === 'manual' && (
        <input
          className="mm-copy"
          aria-label="手动复制视图地址"
          value={link}
          readOnly
          onFocus={(e) => e.target.select()}
        />
      )}
      <header className="mm-title">
        <div>
          <small>2021.12.23　UTC　 /　MOMAG × MAG</small>
          <h1>火星磁场转向用了多久？</h1>
          <p>
            23:07:45，天问一号在太阳风中记录到行星际磁场突然转向。另一边，MAVEN
            正穿过火星的感应磁层。把两台磁强计的时钟对齐，看看局地磁场怎样跟上这次变化。
          </p>
        </div>
        <a href="#/vehicles?model=tianwen-1&part=fluxgates">
          查看双探头
          <ArrowUpRight />
        </a>
      </header>
      <Laboratory view={view} change={change} />
    </article>
  )
}
export default MomagObservatory
