import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowUpRight, Check, Copy, Download } from 'lucide-react'
import { cachedResource } from '../cachedResource'
import { assetUrl } from '../assetUrl'
import { usePublicData } from '../usePublicData'
import AssetDownload from '../AssetDownload'
import {
  pairs,
  hour,
  type Catalog,
  type Match,
  type Settings,
} from './brightness'
import { terrainAt, sunAt, decodeTerrain } from './terrain'
import { ReliefMap } from './ReliefMap'
import { HorizonDiagram, deg } from './HorizonDiagram'
import { openPlate, plateAddress, type Slot } from './sightLine'
import './terrain.css'

type Checks = Array<{
  x: number
  y: number
  lights: Array<{ id: string; horizon128: number; blocker128Km: number }>
}>
const model = cachedResource(async () => {
  const response = await fetch(assetUrl('/data/themis/terrain.json'))
  if (!response.ok) throw Error('无法读取 MOLA 数据')
  const raw = await response.json()
  const terrain = await decodeTerrain(raw)
  return { terrain, checks: raw.checks as Checks }
})
type Props = {
  catalog: Catalog
  match: Match
  point: Settings
  update: (p: Partial<Settings>) => void
}
const presets = [
  { label: '西南坡 · 午后', x: 115, y: 93, pair: pairs[0], slot: 'a' },
  { label: '东北坡 · 午后', x: 125, y: 85, pair: pairs[0], slot: 'a' },
  { label: '东北坡 · 日出前后', x: 125, y: 85, pair: pairs[1], slot: 'b' },
  { label: '图心 · 日出前后', x: 120, y: 90, pair: pairs[1], slot: 'b' },
] as const
function Panel({
  data,
  catalog,
  match,
  point,
  update,
}: Props & { data: Awaited<ReturnType<typeof model.load>> }) {
  const { terrain: t, checks } = data
  const { x, y, pair } = point
  const [slot, watch] = useState<Slot>(
    () => openPlate(location.hash) ?? (pair.key === 'summer' ? 'b' : 'a'),
  )
  const [copied, ok] = useState(''),
    [manual, show] = useState(false)
  const ref = useRef<HTMLElement>(null)
  const site = useMemo(
    () => terrainAt(t, catalog, { x, y }),
    [t, catalog, x, y],
  )
  const [a, b] = [match.a.info, match.b.info]
  const info = match[slot].info
  const sky = useMemo(
    () => ({ a: sunAt(t, site, a.id), b: sunAt(t, site, b.id) }),
    [t, site, a, b],
  )
  const sun = sky[slot]
  const control = checks
    .find((r) => r.x === x && r.y === y)
    ?.lights.find((l) => l.id === info.id)
  const href = plateAddress(point, slot)
  const url = new URL(href, location.href).href
  useEffect(() => {
    let task = 0
    const follow = () => {
      const target = openPlate(location.hash)
      if (target) {
        watch(target)
        task = requestAnimationFrame(() =>
          ref.current?.scrollIntoView({ block: 'start' }),
        )
      }
    }
    follow()
    window.addEventListener('hashchange', follow)
    return () => {
      window.removeEventListener('hashchange', follow)
      cancelAnimationFrame(task)
    }
  }, [])
  function change(p: Partial<Settings>, s: Slot = slot) {
    update(p)
    watch(s)
    history.replaceState(history.state, '', plateAddress({ ...point, ...p }, s))
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(url)
      ok(url)
      show(false)
    } catch {
      show(true)
    }
  }
  const tilt = site.fine.slope
  const angle = site.fine.aspect
  return (
    <section className="mr-body" ref={ref} aria-label="MOLA 地形与局部太阳方向">
      <header>
        <div>
          <small>MARS GLOBAL SURVEYOR　/　MOLA</small>
          <h3>同一座台地，两侧怎样受光？</h3>
        </div>
        <button onClick={copy}>
          {copied === url ? (
            <>
              <Check size={15} />
              已复制
            </>
          ) : (
            <>
              <Copy size={15} />
              复制日照测点
            </>
          )}
        </button>
        {manual && (
          <input
            readOnly
            aria-label="日照测点网址"
            value={url}
            onFocus={(e) => e.currentTarget.select()}
          />
        )}
      </header>
      <p className="mr-guide">
        比较午后两坡的太阳入射角，再看清晨远山能否挡住太阳。测点与热图十字线中心同步。
      </p>
      <div className="mr-presets" role="group" aria-label="地形对照点">
        {presets.map((p) => (
          <button
            key={p.label}
            onClick={() =>
              change({ x: p.x, y: p.y, pair: p.pair, side: 11 }, p.slot)
            }
            aria-pressed={
              p.x === x && p.y === y && p.pair === pair && p.slot === slot
            }
          >
            {p.label}
          </button>
        ))}
      </div>
      <div className="mr-plot">
        <ReliefMap
          terrain={t}
          catalog={catalog}
          point={point}
          match={match}
          select={change}
        />
        <section className="mr-point">
          <header>
            <b>
              测点　{x}, {y}
            </b>
            <span>
              {site.lat.toFixed(4)}° N　{site.lon.toFixed(4)}° E
            </span>
          </header>
          <div className="mr-hero">
            <div>
              <span>高程</span>
              <b>{Math.round(site.elevationM)} m</b>
            </div>
            <div>
              <span>坡度</span>
              <b>{deg(tilt)}</b>
            </div>
            <div>
              <span>下坡方位</span>
              <b>{angle === null ? '—' : deg(angle, 1)}</b>
            </div>
          </div>
          <p>
            原生格约 {Math.round(site.eastM)} × {Math.round(site.northM)}{' '}
            m。最近一格
            {site.shots
              ? '记录了 ' + site.shots + ' 次激光测量。'
              : '没有激光测量，采用插值。'}
            {site.measuredWeight === 0
              ? '参与插值的四格均无实测点。'
              : '有测量的邻格合占插值权重的 ' +
                (site.measuredWeight * 100).toFixed(1) +
                '%。'}
          </p>
          <table>
            <thead>
              <tr>
                <th scope="col">拟合范围</th>
                <th scope="col">3 × 3 格</th>
                <th scope="col">5 × 5 格</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row">有测量的格子</th>
                <td>{site.fine.measured} / 9</td>
                <td>{site.wide.measured} / 25</td>
              </tr>
              <tr>
                <th scope="row">坡度</th>
                <td>{deg(tilt)}</td>
                <td>{deg(site.wide.slope)}</td>
              </tr>
              <tr>
                <th scope="row">拟合残差 RMS</th>
                <td>{site.fine.rmsM.toFixed(1)} m</td>
                <td>{site.wide.rmsM.toFixed(1)} m</td>
              </tr>
              <tr>
                <th scope="row">A　入射角</th>
                <td>{deg(sky.a.incidence)}</td>
                <td>{deg(sky.a.wideIncidence)}</td>
              </tr>
              <tr>
                <th scope="row">B　入射角</th>
                <td>{deg(sky.b.incidence)}</td>
                <td>{deg(sky.b.wideIncidence)}</td>
              </tr>
            </tbody>
          </table>
          <p>
            上方坡度和方位取 3 × 3 格。换一个范围，{slot.toUpperCase()}{' '}
            的入射角变化 {deg(Math.abs(sun.incidence - sun.wideIncidence))}
            。入射角超过 90° 时太阳中心在拟合坡面背侧。
          </p>
        </section>
      </div>
      <div className="mr-switch">
        <div role="group" aria-label="选择太阳位置的观测时刻">
          {(['a', 'b'] as const).map((key) => (
            <button
              key={key}
              aria-pressed={slot === key}
              onClick={() => change({}, key)}
            >
              {key.toUpperCase()}　
              {match[key].info.observed.slice(0, 10).replaceAll('-', '.')}
            </button>
          ))}
        </div>
        <p>
          {info.id}　·　整景中时 {info.observed.slice(11, 19)} UTC
        </p>
      </div>
      <dl className="mr-facts">
        <div>
          <dt>当地真太阳时</dt>
          <dd>{hour(sun.solarHour)}</dd>
        </div>
        <div>
          <dt>太阳高度</dt>
          <dd>{deg(sun.altitude, 3)}</dd>
        </div>
        <div>
          <dt>太阳方位</dt>
          <dd>{deg(sun.azimuth, 2)}</dd>
        </div>
        <div>
          <dt>入射角 · 3 × 3</dt>
          <dd>{deg(sun.incidence)}</dd>
        </div>
        <div>
          <dt>地平线仰角</dt>
          <dd>{deg(sun.horizon, 3)}</dd>
        </div>
        <div>
          <dt>最高点距离</dt>
          <dd>{sun.blockerKm.toFixed(1)} km</dd>
        </div>
      </dl>
      <HorizonDiagram
        t={t}
        site={site}
        sun={sun}
        id={info.id}
        control={control}
      />
      <details>
        <summary>高程、坡度与太阳位置怎样计算</summary>
        <p>
          MGS 的 MOLA 激光高度计给出三层格网。图中高程来自
          MEGT，相对火星参考等位面。半径 MEGR 用于计算坡度和地平线。测量数 MEGC
          用来识别没有激光回波的插值格。当前点最近的原生格在 MEGT44N270HB 第{' '}
          {site.line} 行、第 {site.sample}{' '}
          列。激光覆盖图按最近格着色，地形和半径在四个邻格之间双线性插值。
        </p>
        <p>
          把相邻格的平均半径对当地东、北坐标做等权平面拟合，求法线和最大下坡方向。太阳入射角从坡面法线量起，方位角从正北向东计。RMS
          衡量邻域偏离平面的程度，无法代替测高精度。三维图的横向间距沿用 100 m
          的标称热图网格，只用于定位。垂直夸张和阴影不参与计算，切面下沿仅为绘图边界。
        </p>
        <p>
          太阳方向采用 DE421、pck00010 与 naif0012，在 IAU_MARS 下用 CN+S
          计算火心视方向，再扣除选点位置。取太阳半径 695,700
          km。真太阳时按选点与日下点经差计算。各处都用同一个整景参考时刻，不掌握原件每行的曝光时刻。
        </p>
        <p>
          沿太阳中心方位的大圆，先在 0.2–12 km 取每度 128 格的半径，每隔 200 m
          计算一点，再到 12.5–100 km 取每度 32 格的半径，步长 500
          m。计入行星曲率。地平线取最高仰角，可为负值。未覆盖 200 m
          内的遮挡，也未模拟大气折射、漫射和有限日面的可见面积。
        </p>
        <p>
          五个位置、五景共 25 条剖面另用每度 128 格全程复算，插值步长 1
          m。与页面双分辨率相比，最大仰角差约 0.1245°，有 1
          条的余角符号改变。步长只影响取样密度，不能增加测高分辨率。这些差值描述选定样本，不能当作所有位置的误差上限。
        </p>
        <footer>
          <a
            href="https://pds-geosciences.wustl.edu/missions/mgs/megdr.html"
            target="_blank"
            rel="noreferrer"
          >
            MOLA 格网目录 <ArrowUpRight size={14} />
          </a>
          <a
            href="https://pds-geosciences.wustl.edu/mgs/mgs-m-mola-5-megdr-l3-v1/mgsl_300x/"
            target="_blank"
            rel="noreferrer"
          >
            PDS3 原件 <ArrowUpRight size={14} />
          </a>
          <AssetDownload href={assetUrl('/data/themis/terrain.json')}>
            地形与 25 组对照 <Download size={14} />
          </AssetDownload>
          <AssetDownload href={assetUrl('/repro/themis_terrain.py')}>
            MOLA 与 SPICE 复算 <Download size={14} />
          </AssetDownload>
        </footer>
      </details>
    </section>
  )
}
export default function TerrainPanel(props: Props) {
  const { data, error, retry } = usePublicData(model)
  if (!data)
    return (
      <p className="mr-status" role="status">
        {error ? (
          <>
            地形数据未能读取，上方的亮温数据仍可使用。
            <button onClick={retry}>重新读取</button>
          </>
        ) : (
          '正在读取 MOLA 地形…'
        )}
      </p>
    )
  return <Panel {...props} data={data} />
}
