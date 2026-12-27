import { useEffect, useMemo, useState } from 'react'
import {
  ArrowUpRight,
  Check,
  Copy,
  Download,
  LocateFixed,
  RotateCcw,
} from 'lucide-react'
import { usePublicData } from '../usePublicData'
import { assetUrl } from '../assetUrl'
import AssetDownload from '../AssetDownload'
import { sceneData } from './data'
import {
  address,
  compare,
  coordinates,
  extents,
  hour,
  measure,
  order,
  pairs,
  pointSample,
  profileCsv,
  settings,
  type Catalog,
  type Field,
  type Point,
  type Settings,
} from './brightness'
import { frame, ThermalMap } from './ThermalMap'
import TerrainPanel from './TerrainPanel'
import { Profile } from './Profile'
import './themis.css'

const labels = { local: '独立色阶', same: '同一温标', delta: '查看差值' }
export function temperature(v: number, places = 2) {
  return Number.isFinite(v) ? v.toFixed(places) + ' K' : '无数据'
}
const initial = () => settings(location.hash)
function Archive({
  c,
  f,
  p,
  slot,
}: {
  c: Catalog
  f: Field
  p: Point
  slot: string
}) {
  const s = f.info,
    v = pointSample(c, f, p)
  return (
    <article className="tm-archive">
      <header>
        <b>
          {slot}　{s.id}
        </b>
        <span>整景中时　{s.observed.slice(0, 19).replace('T', ' ')} UTC</span>
      </header>
      <dl>
        <div>
          <dt>太阳黄经 Ls</dt>
          <dd>{s.ls.toFixed(3)}°</dd>
        </div>
        <div>
          <dt>景中心地方太阳时</dt>
          <dd>{hour(s.solar)}</dd>
        </div>
        <div>
          <dt>原件行 / 列</dt>
          <dd>
            {v.line.toLocaleString('en-US')} /{' '}
            {v.sample.toLocaleString('en-US')}
          </dd>
        </div>
        <div>
          <dt>8 位数值 DN</dt>
          <dd>{v.dn || '0 · 空值'}</dd>
        </div>
      </dl>
      <code>
        {v.dn
          ? v.dn +
            ' × ' +
            s.scale +
            ' + ' +
            s.offset +
            ' = ' +
            temperature(v.k, 6)
          : '跳过空值，不使用比例因子与偏移量'}
      </code>
      <p>景中心太阳入射角 {s.incidence.toFixed(3)}°</p>
      <p>
        波段 9 · 12.57 μm　/　{((s.samples * s.lines) / 1e6).toFixed(2)}{' '}
        百万像元　/　v{s.version}
      </p>
      <footer>
        <a href={s.url} target="_blank" rel="noreferrer">
          PDS 原件 <ArrowUpRight size={14} />
        </a>
        <a
          href={
            'https://ode.rsl.wustl.edu/mars/productfiles.aspx?product_id=' +
            s.id +
            '&product_idGeo=' +
            s.product
          }
          target="_blank"
          rel="noreferrer"
        >
          ODE 记录 <ArrowUpRight size={14} />
        </a>
        <AssetDownload href={assetUrl('/data/themis/' + s.id + '.bin')}>
          局部 DN <Download size={14} />
        </AssetDownload>
      </footer>
    </article>
  )
}
function Bench({ data }: { data: Awaited<ReturnType<typeof sceneData.load>> }) {
  const { catalog: c, scenes } = data
  const [s, set] = useState(initial),
    [view, setView] = useState(() => frame(s))
  const [copied, mark] = useState(''),
    [fallback, show] = useState('')
  const { pair, mode, side } = s
  const m = useMemo(
    () => compare(scenes[pair.a], scenes[pair.b]),
    [scenes, pair],
  )
  const a = m.a,
    b = m.b,
    delta = mode === 'delta',
    shared = mode === 'same'
  const stat = measure(c, m, s, side),
    pos = coordinates(c, s)
  useEffect(() => {
    const read = () => {
      const next = initial()
      set(next)
      setView(frame(next))
      mark('')
      show('')
    }
    window.addEventListener('hashchange', read)
    return () => window.removeEventListener('hashchange', read)
  }, [])
  function update(changes: Partial<Settings>) {
    const next = { ...s, ...changes }
    set(next)
    mark('')
    show('')
    if (
      next.x < view.x ||
      next.x >= view.x + view.width ||
      next.y < view.y ||
      next.y >= view.y + view.height
    )
      setView(frame(next, view.zoom))
    history.replaceState(history.state, '', address(next))
  }
  async function copy() {
    const url = new URL(address(s), location.href).href
    try {
      await navigator.clipboard.writeText(url)
      mark(url)
    } catch {
      show(url)
    }
  }
  function download() {
    const csv = profileCsv(c, m, s)
    const url = URL.createObjectURL(
      new Blob([csv], { type: 'text/csv;charset=utf-8' }),
    )
    const link = document.createElement('a')
    link.href = url
    link.download =
      'THEMIS-' +
      a.info.id +
      '-' +
      b.info.id +
      '-row' +
      s.y +
      '-' +
      s.side +
      'px.csv'
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  const select = (p: Point) => update(p)
  const midnight = pair.key === 'predawn'
  const domain = m.domain
  const difRange: [number, number] =
    domain[0] < 0 && domain[1] > 0
      ? [-Math.max(-domain[0], domain[1]), Math.max(-domain[0], domain[1])]
      : domain
  const choose = (n: number) => setView(frame(s, n))
  const presets = midnight
    ? [
        [91, 81, '西部'],
        [185, 157, '东南部'],
      ]
    : [
        [115, 93, '西南侧'],
        [125, 85, '东北侧'],
      ]
  return (
    <section className="tm-bench">
      <header className="tm-title">
        <div>
          <small>2001 MARS ODYSSEY　/　THEMIS · IR 9</small>
          <h2>火星台地的昼夜</h2>
        </div>
        <div className="tm-actions">
          <button onClick={download}>
            <Download size={15} />
            剖面 CSV
          </button>
          <button onClick={copy}>
            {copied ? <Check size={15} /> : <Copy size={15} />}
            {copied ? '已复制测点' : '复制测点'}
          </button>
        </div>
        {fallback && (
          <input
            readOnly
            aria-label="测点网址"
            value={fallback}
            onFocus={(e) => e.target.select()}
          />
        )}
      </header>
      <div className="tm-tools">
        <select
          aria-label="选择火星观测组合"
          value={pair.key}
          onChange={(e) =>
            update({
              pair: pairs.find((p) => p.key === e.target.value) ?? pairs[0],
            })
          }
        >
          {pairs.map((p) => (
            <option key={p.key} value={p.key}>
              {p.title}
            </option>
          ))}
        </select>
        <div role="group" aria-label="色阶">
          {order.map((id) => (
            <button
              key={id}
              aria-pressed={id === mode}
              onClick={() => update({ mode: id })}
            >
              {labels[id]}
            </button>
          ))}
        </div>
        <div role="group" aria-label="以测点为中心放大">
          {[1, 2, 4].map((n) => (
            <button
              key={n}
              aria-pressed={view.zoom === n}
              onClick={() => choose(n)}
            >
              {n}×
            </button>
          ))}
        </div>
        <button
          className="tm-reset"
          onClick={() => {
            const d = settings('')
            update(d)
            setView(frame(d))
          }}
          aria-label="重置火星视图"
          title="恢复初始视图"
        >
          <RotateCcw size={15} />
          <span>重置</span>
        </button>
      </div>
      <div className="tm-grid">
        <div className="tm-duo">
          <ThermalMap
            catalog={c}
            field={a}
            slot="A"
            values={a.k}
            ramp={shared ? 'unified' : midnight ? 'cold' : 'warm'}
            domain={shared ? m.joint : a.domain}
            point={s}
            select={select}
            view={view}
            side={side}
          />
          <ThermalMap
            catalog={c}
            field={b}
            slot={delta ? 'Δ' : 'B'}
            values={delta ? m.delta : b.k}
            ramp={
              delta
                ? difRange[0] < 0
                  ? 'changed'
                  : 'warm'
                : shared
                  ? 'unified'
                  : 'cold'
            }
            domain={delta ? difRange : shared ? m.joint : b.domain}
            point={s}
            select={select}
            view={view}
            side={side}
          />
          <p className="tm-tip">
            点选两图中的任意位置。
            {shared
              ? '两图同色同值。'
              : delta
                ? '右图显示各点的 A − B。'
                : '两图各自拉伸，比较时请读色标。'}
            <span>
              <i />
              无数据
            </span>
          </p>
        </div>
        <section className="tm-read">
          <header>
            <LocateFixed size={16} />
            <span>
              {pos.lat.toFixed(4)}° N　{pos.lon.toFixed(4)}° E
            </span>
          </header>
          <div className="tm-diff" aria-live="polite" aria-atomic="true">
            <span>{side === 1 ? '亮温差' : '配对均值之差'}　A − B</span>
            <strong>
              {stat.count
                ? (stat.delta > 0 ? '+' : '') + stat.delta.toFixed(2)
                : '—'}{' '}
              <em>{stat.count ? 'K' : '无配对'}</em>
            </strong>
          </div>
          <div className="tm-read-pair">
            {[a, b].map((f, i) => (
              <div key={f.info.id}>
                <span>
                  {i ? 'B' : 'A'}　{hour(f.info.solar)}
                  {side > 1 ? ' 均值' : ''}
                </span>
                <b>
                  {temperature(
                    side === 1 ? pointSample(c, f, s).k : i ? stat.b : stat.a,
                  )}
                </b>
              </div>
            ))}
          </div>
          <label className="tm-window">
            采样范围
            <select
              value={side}
              onChange={(e) => update({ side: Number(e.target.value) })}
            >
              {extents.map((n) => (
                <option value={n} key={n}>
                  {n === 1 ? '单个网格点' : n + ' × ' + n + ' 均值'}
                </option>
              ))}
            </select>
          </label>
          <p>
            {side > 1 ? '配对均值　' : '共同有效　'}
            {stat.count} / {stat.total} 点{' '}
            {side > 1 && stat.count > 0 && (
              <span>
                　差值 {stat.min.toFixed(1)} 至 {stat.max.toFixed(1)} K
              </span>
            )}
          </p>
          {(['x', 'y'] as const).map((axis) => (
            <label className="tm-slider" key={axis}>
              {axis === 'x' ? '向东' : '向南'}
              <input
                type="range"
                aria-label={
                  axis === 'x' ? '横向测点（西向东）' : '纵向测点（北向南）'
                }
                min={0}
                max={axis === 'x' ? 240 : 180}
                value={s[axis]}
                onChange={(e) => update({ [axis]: Number(e.target.value) })}
              />
              <output>{s[axis]}</output>
            </label>
          ))}
          <div className="tm-presets">
            <button onClick={() => select({ x: 120, y: 90 })}>图心</button>
            {presets.map(([x, y, label]) => (
              <button
                key={label}
                onClick={() => {
                  const p = { x: Number(x), y: Number(y) }
                  update({ ...p, side: 11 })
                  setView(frame(p, 2))
                }}
              >
                {label}
              </button>
            ))}
          </div>
        </section>
      </div>
      <div className="tm-lower">
        <Profile catalog={c} match={m} point={s} select={select} side={side} />
        <article className="tm-reading">
          <h3>
            {midnight
              ? '两个凌晨，为什么还有温差？'
              : '台地两侧的亮温差一样大吗？'}
          </h3>
          <p>
            {midnight
              ? '两景的地方时只差约 ' +
                Math.round(Math.abs(a.info.solar - b.info.solar) * 60) +
                ' 分钟，太阳黄经却相差 ' +
                Math.abs(a.info.ls - b.info.ls).toFixed(1) +
                '°。季节、尘埃和观测几何都可能改变读数。用它来检验“相同钟点就能直接比较”的假设。'
              : '依次点西南侧和东北侧，对比约 1.1 km 宽窗口的均值。午后日照会突出坡向差异，凌晨的冷暖还受材料蓄热能力影响。两景隔了数天，差值不能直接当成一个火星日的降温幅度。'}
          </p>
          <p>
            全图共 {m.count.toLocaleString('en-US')} 个配对点，占{' '}
            {((100 * m.count) / m.delta.length).toFixed(1)}%。
          </p>
        </article>
      </div>
      <TerrainPanel catalog={c} match={m} point={s} update={update} />
      <section className="tm-evidence">
        <header>
          <h3>回到原始像元</h3>
          <p>以下只读十字线中心。行列号从 1 起算，零值跳过。</p>
        </header>
        <div>
          <Archive c={c} f={a} p={s} slot="A" />
          <Archive c={c} f={b} p={s} slot="B" />
        </div>
        <details>
          <summary>投影、色阶与测量边界</summary>
          <p>
            火星北半球 Cydonia Mensae 一带。影像取自 {c.archive}，波段 9
            的亮温是与该波段辐亮度相符的黑体温度，地表发射率和大气也会参与成像。只凭两次测量，无法唯一确定地表热惯量。
          </p>
          <p>
            显示网格以 40.75° N、350.54° E
            为中心，采用行星中心纬度和东经。按图心纬度展开，241 × 181
            点，标称间距 100 m。先回到每幅图的正弦投影，再按 ISIS 2
            的首像元中心偏移取最近像元。未做地物控制点精配准，标称网格间距不代表定位精度。时间与入射条件以
            ODE 整景记录为准。
            <a
              href="https://isis.astrogeology.usgs.gov/Isis2/html/key_defs.html"
              target="_blank"
              rel="noreferrer"
            >
              ISIS 2 投影定义 ↗
            </a>
          </p>
          <p>
            2002 年和 2003 年的两景凌晨观测，景中心太阳入射角分别为 90.333° 和
            91.848°，接近日出。整景中心与选点可以相隔数个纬度，局部坡度、遮挡与各行采样时刻都会改变日照条件。请勿据此断言选点没有阳光直射。
          </p>
          <p>
            独立色阶以各景有效样本第 1 至 99
            百分位为界，向外取整。统一温标合并两端，差值跨零时使用对称色标。超限颜色截断，数字保留原值。邻域均值只用两景都有效的显示点，图边裁切。读数小数位用于复算，不代表仪器测温精度。
          </p>
          <p>
            两个日期或季节的亮温之差只描述这里的采样。想估计热惯量还要建模辐射平衡、表面坡度、颗粒尺度、反照率、尘埃与季节变化，并检查观测匹配。
          </p>
        </details>
        <footer>
          <span>NASA / JPL / ASU　·　P. R. Christensen 等</span>
          <a
            href="https://doi.org/10.17189/1520259"
            target="_blank"
            rel="noreferrer"
          >
            PDS 产品集 <ArrowUpRight size={14} />
          </a>
          <a
            href="https://pds-imaging.jpl.nasa.gov/software/geometry.pdf"
            target="_blank"
            rel="noreferrer"
          >
            格式说明 · 34–35 页 <ArrowUpRight size={14} />
          </a>
          <a
            href="https://themis.asu.edu/zoom-20021031a"
            target="_blank"
            rel="noreferrer"
          >
            ASU 对该区域的解读 <ArrowUpRight size={14} />
          </a>
          <AssetDownload href={assetUrl('/data/themis/catalog.json')}>
            目录与校验值 <Download size={14} />
          </AssetDownload>
          <AssetDownload href={assetUrl('/repro/themis_pair.py')}>
            Python 复算 <Download size={14} />
          </AssetDownload>
        </footer>
      </section>
      <nav className="tm-next" aria-label="沿着火星观测继续">
        <a href="#/vehicles?model=odyssey">
          查看“奥德赛”号探测器 <ArrowUpRight size={16} />
        </a>
        <a href="#/resources?bench=mars-ode">
          用 Mars ODE 检索原件 <ArrowUpRight size={16} />
        </a>
        <a href="#/resources?bench=jmars">
          在 JMARS 筛选足迹 <ArrowUpRight size={16} />
        </a>
      </nav>
    </section>
  )
}
export default function ThemisWorkbench() {
  const { data, error, retry } = usePublicData(sceneData)
  if (!data)
    return (
      <p className="lab-status" role="status">
        {error ? (
          <>
            有观测数据未能读取。<button onClick={retry}>重试</button>
          </>
        ) : (
          '正在读取五次 THEMIS 亮温观测…'
        )}
      </p>
    )
  return <Bench data={data} />
}
