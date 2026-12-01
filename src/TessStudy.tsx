import { useEffect, useMemo, useRef, useState } from 'react'
import type { KeyboardEvent } from 'react'
import AssetDownload from './AssetDownload'
import { assetUrl } from './assetUrl'
import './tess-study.css'

type Sample = {
  time: number[]
  cadence: number[]
  quality: number[]
  sap: number[]
  pdc: number[]
  pixels: number[][]
  mask: number[]
  center: number
}
const base = '/data/tess-photometry/'
const source = 'https://heasarc.gsfc.nasa.gov/docs/tess/data-products.html'
const paper =
  'https://dspace.mit.edu/entities/publication/3cf265cb-667a-4bb9-bc40-0edc8ee1f6f7'
const files = ['window.fits.gz', 'official.csv', 'reproduce.py', 'sources.json']
const median = (values: number[]) => {
  const v = [...values].sort((a, b) => a - b)
  return v.length ? (v[(v.length - 1) >> 1] + v[v.length >> 1]) / 2 : NaN
}
const fmt = (x: number, d = 2) =>
  Number.isFinite(x)
    ? x.toLocaleString('zh-CN', {
        minimumFractionDigits: d,
        maximumFractionDigits: d,
      })
    : '—'
function selection(data: Sample) {
  const params = new URLSearchParams(location.hash.split('?')[1]),
    pixelIds = params.get('pixels'),
    n = Number(params.get('cadence'))
  const frame = data.cadence.indexOf(n)
  const mask =
    pixelIds === null
      ? data.mask
      : [
          ...new Set(
            pixelIds
              .split('.')
              .filter((x) => /^\d+$/.test(x))
              .map(Number)
              .filter((x) => x < 121),
          ),
        ]
  return {
    mask,
    frame: frame >= 0 ? frame : Math.floor(data.time.length / 2),
    corrected: params.get('ref') === 'pdc',
  }
}
function Workbench({ data }: { data: Sample }) {
  const [view, setView] = useState(() => selection(data)),
    [cursor, setCursor] = useState(60)
  const { mask, frame, corrected } = view,
    grid = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const restore = () => setView(selection(data))
    window.addEventListener('hashchange', restore)
    return () => window.removeEventListener('hashchange', restore)
  }, [data])
  function change(patch: Partial<typeof view>) {
    const next = { ...view, ...patch },
      p = new URLSearchParams({
        view: 'tess',
        cadence: String(data.cadence[next.frame]),
      })
    if (
      next.mask.length !== data.mask.length ||
      !next.mask.every((i) => data.mask.includes(i))
    )
      p.set('pixels', next.mask.join('.'))
    if (next.corrected) p.set('ref', 'pdc')
    history.replaceState(history.state, '', '#/research?' + p)
    setView(next)
  }
  const science = useMemo(() => {
    const sum = data.pixels.map((row) => mask.reduce((v, i) => v + row[i], 0))
    const reference = corrected ? data.pdc : data.sap
    const contrast = (values: number[]) => {
      const subset = (inside: boolean) =>
        values.filter((_, i) => {
          const dt = Math.abs(data.time[i] - data.center)
          return data.quality[i] === 0 && (inside ? dt <= 0.025 : dt >= 0.08)
        })
      const outer = median(subset(false)),
        inner = median(subset(true))
      return {
        outer,
        delta: outer > 0 ? (1 - inner / outer) * 100 : NaN,
        rel: values.map((v) => (outer > 0 ? (v / outer - 1) * 100 : NaN)),
      }
    }
    return { sum, local: contrast(sum), ref: contrast(reference), reference }
  }, [data, mask, corrected])
  const row = data.pixels[frame],
    max = Math.max(...row),
    series = [...science.local.rel, ...science.ref.rel].filter(Number.isFinite)
  const lo = Math.min(-1.25, ...series),
    hi = Math.max(0.25, ...series),
    y = (v: number) => 105 - ((v - lo) / (hi - lo)) * 91
  const x = (i: number) =>
    48 +
    (538 * (data.time[i] - data.time[0])) / (data.time.at(-1)! - data.time[0])
  const path = (values: number[]) =>
    values
      .map((v, i) =>
        Number.isFinite(v)
          ? (i === 0 ||
            !Number.isFinite(values[i - 1]) ||
            data.cadence[i] !== data.cadence[i - 1] + 1
              ? 'M'
              : 'L') +
            x(i).toFixed(2) +
            ' ' +
            y(v).toFixed(2)
          : '',
      )
      .join(' ')
  function exportAperture() {
    const header =
      'cadence,BTJD_TDB_d,quality,custom_e_per_s,reference_e_per_s,reference_product,reference_window,inner_window,pixel_indices_row_major'
    const lines = data.time.map((t, i) =>
      [
        data.cadence[i],
        t,
        data.quality[i],
        science.sum[i],
        science.reference[i],
        corrected ? 'PDCSAP' : 'SAP',
        Number(Math.abs(t - data.center) >= 0.08),
        Number(Math.abs(t - data.center) <= 0.025),
        '"' + [...mask].sort((a, b) => a - b).join(' ') + '"',
      ].join(','),
    )
    const href = URL.createObjectURL(
      new Blob([[header, ...lines].join('\n')], {
        type: 'text/csv;charset=utf-8',
      }),
    )
    const link = document.createElement('a')
    link.href = href
    link.download = 'wasp18-custom-aperture.csv'
    link.click()
    setTimeout(() => URL.revokeObjectURL(href), 1000)
  }
  function navigateCell(event: KeyboardEvent<HTMLButtonElement>, i: number) {
    const steps: Record<string, number> = {
      ArrowLeft: -1,
      ArrowRight: 1,
      ArrowUp: 11,
      ArrowDown: -11,
    }
    if (!(event.key in steps)) return
    event.preventDefault()
    const j = Math.max(0, Math.min(120, i + steps[event.key]))
    setCursor(j)
    grid.current
      ?.querySelector<HTMLButtonElement>('[data-pixel="' + j + '"]')
      ?.focus()
  }
  return (
    <section className="tess-console" aria-label="测光工作台">
      <div className="tess-console-top">
        <h2>像元测光台</h2>
        <span>Sector 02　/　Camera 2　/　CCD 2</span>
      </div>
      <div className="tess-tools">
        <div>
          <h3>选取测光孔径</h3>
          <p>亮度表示当前帧的电子率。带框像元计入总和，点击可增减。</p>
          <div
            className="tess-pixels"
            ref={grid}
            role="group"
            aria-label="相机像元，方向键移动，空格选择"
          >
            {Array.from({ length: 121 }, (_, j) => {
              const i = (10 - Math.floor(j / 11)) * 11 + (j % 11),
                w = Math.sqrt(Math.max(0, row[i]) / max),
                selected = mask.includes(i)
              return (
                <button
                  key={i}
                  data-pixel={i}
                  tabIndex={cursor === i ? 0 : -1}
                  aria-label={
                    '列 ' +
                    (1634 + (i % 11)) +
                    ' 行 ' +
                    (463 + Math.floor(i / 11))
                  }
                  aria-pressed={selected}
                  onFocus={() => setCursor(i)}
                  onKeyDown={(e) => navigateCell(e, i)}
                  style={{
                    backgroundColor:
                      'rgb(' +
                      [21 + w * 231, 32 + w * 166, 44 + w * 69]
                        .map(Math.round)
                        .join(',') +
                      ')',
                  }}
                  onClick={() => {
                    setCursor(i)
                    change({
                      mask: selected
                        ? mask.filter((n) => n !== i)
                        : [...mask, i],
                    })
                  }}
                />
              )
            })}
          </div>
          <div className="tess-pixread">
            CCD 列 {1634 + (cursor % 11)} · 行 {463 + Math.floor(cursor / 11)}{' '}
            <b>{fmt(row[cursor])} e⁻/s</b>
          </div>
          <div className="tess-buttons">
            <button onClick={() => change({ mask: data.mask })}>
              恢复官方孔径
            </button>
            <button
              onClick={() =>
                change({ mask: data.mask.filter((i) => i !== 60) })
              }
            >
              去掉中心像元
            </button>
            <button onClick={() => change({ mask: [60] })}>只取中心</button>
          </div>
        </div>
        <div className="tess-trace">
          <h3>一次凌星的亮度记录</h3>
          <p>
            每条曲线以自己在两侧参考窗口的中位数为零点。横轴为距论文中心历元的小时数。
          </p>
          <div className="tess-legend">
            <span>所选像元</span>
            <label>
              档案对照{' '}
              <select
                value={corrected ? 'pdc' : 'sap'}
                onChange={(e) =>
                  change({ corrected: e.target.value === 'pdc' })
                }
              >
                <option value="sap">SAP · 简单孔径</option>
                <option value="pdc">PDCSAP · 系统趋势校正</option>
              </select>
            </label>
          </div>
          <svg
            className="tess-curve"
            viewBox="0 0 604 135"
            role="img"
            aria-label="相对亮度时间序列，中心处下降约百分之一"
          >
            <title>WASP-18 相对亮度变化（%）</title>
            {[lo, 0, hi].map((v) => (
              <g key={v}>
                <path
                  d={'M45 ' + y(v) + 'H586'}
                  stroke="#546466"
                  strokeOpacity=".5"
                />
                <text x="40" y={y(v) + 3} textAnchor="end">
                  {fmt(v, 1)}%
                </text>
              </g>
            ))}
            <path
              d={path(science.ref.rel)}
              fill="none"
              stroke="#8dcfd4"
              strokeWidth="2.4"
            />
            <path
              d={path(science.local.rel)}
              fill="none"
              stroke="#ffc478"
              strokeWidth="1.5"
              strokeDasharray="5 2"
            />
            <path
              d={'M' + x(frame) + ' 10V106'}
              stroke="#f4f0dd"
              strokeDasharray="2 3"
            />
            {[0, Math.floor(data.time.length / 2), data.time.length - 1].map(
              (i) => (
                <text key={i} x={x(i)} y="127" textAnchor="middle">
                  {fmt((data.time[i] - data.center) * 24, 1)} h
                </text>
              ),
            )}
          </svg>
          <label className="tess-slider">
            观测帧{' '}
            <b>
              {data.cadence[frame]} · BTJD {data.time[frame].toFixed(6)}
            </b>
            <input
              type="range"
              min="0"
              max={data.time.length - 1}
              value={frame}
              onChange={(e) => change({ frame: Number(e.target.value) })}
            />
          </label>
          <dl className="tess-values">
            <div>
              <dt>所选 {mask.length} 像元</dt>
              <dd>
                {fmt(science.sum[frame])} <small>e⁻/s</small>
              </dd>
            </div>
            <div>
              <dt>{corrected ? 'PDCSAP' : 'SAP'} 档案值</dt>
              <dd>
                {fmt(science.reference[frame])} <small>e⁻/s</small>
              </dd>
            </div>
            <div>
              <dt>所选孔径窗口降幅</dt>
              <dd>
                {fmt(science.local.delta, 4)} <small>%</small>
              </dd>
            </div>
            <div>
              <dt>档案曲线窗口降幅</dt>
              <dd>
                {fmt(science.ref.delta, 4)} <small>%</small>
              </dd>
            </div>
          </dl>
          <button
            className="tess-export"
            disabled={!mask.length}
            onClick={exportAperture}
          >
            导出所选孔径的 223 帧 CSV
          </button>
        </div>
      </div>
    </section>
  )
}
export default function TessStudy() {
  const [data, setData] = useState<Sample>(),
    [error, fail] = useState(false),
    [attempt, setAttempt] = useState(0)
  useEffect(() => {
    const ac = new AbortController()
    fail(false)
    fetch(assetUrl(base + 'sample.json'), { signal: ac.signal })
      .then((r) => {
        if (!r.ok) throw Error()
        return r.json()
      })
      .then((d) => {
        if (!ac.signal.aborted) setData(d)
      })
      .catch(() => {
        if (!ac.signal.aborted) fail(true)
      })
    return () => ac.abort()
  }, [attempt])
  return (
    <article className="tess-study content-wrap">
      <header className="tess-intro">
        <div>
          <small>TESS　/　空间测光</small>
          <h1>一颗恒星的 28 个像元</h1>
          <p>
            WASP-18 的光斑铺在一小块 CCD 上。用 TESS 发回的 223
            帧观测，亲手圈出测光孔径，看看中心像元怎样影响电子计数和凌星曲线。
          </p>
        </div>
        <figure>
          <img
            src={assetUrl(base + 'tess-deployment.webp')}
            alt="洁净室内，包覆隔热膜的 TESS 航天器向两侧展开太阳翼"
          />
          <figcaption>
            2018.02.21　太阳翼地面展开试验 · NASA / Leif Heimbold
          </figcaption>
        </figure>
      </header>
      {data ? (
        <Workbench data={data} />
      ) : (
        <p role="status">
          {error ? '观测文件读取失败。' : '正在读取像元记录…'}
          {error && (
            <button onClick={() => setAttempt(attempt + 1)}>重试</button>
          )}
        </p>
      )}
      <section className="tess-evidence">
        <div>
          <h2>这次观测能回答什么</h2>
          <h3>两个独立产品，同一组采样编号</h3>
          <p>
            SPOC 的目标像元文件给出 11 × 11
            个已校准、已扣背景的电子率。光变文件另存 SAP 和 PDCSAP。按 CADENCENO
            配对，再逐行核对 TIME。223 帧的质量位均为零，原扇区的 19,737
            行只节取了凌星附近的 7.4 小时。
          </p>
          <h3>拿掉光斑中心，再看归一化</h3>
          <p>
            恢复官方孔径，28 个像元相加，与 SAP 的逐帧最大绝对差为 0.00518 e⁻/s
            以内。去掉中心后总通量明显下降，凌星仍在。每个孔径分别以两侧共 108
            帧的中位数归一化，总电子率的损失和相对变化可以分别检查。
          </p>
          <h3>1.0556% 是怎样量出来的</h3>
          <p>
            采用 Shporer 等人的中心历元 BJD_TDB 2458375.169883。内窗取中心前后
            0.025 天的 36 帧，外窗取距中心至少 0.08 天的 108
            帧。两窗中位数之比给出本段的亮度差。恒星边缘昏暗、背景源稀释和完整轨道相位曲线需要另行建模，仅凭这段数据无法独立测出行星半径。
          </p>
          <p>
            PDCSAP 还经过系统趋势和通量校正。本扇区的 FLFRCSAP 为
            0.94843，CROWDSAP 为
            0.98724。改变像元后应重新评估这两个量，直接沿用档案校正会把另一套孔径的假设带进计算。
          </p>
        </div>
        <aside>
          <h2>复查这段观测</h2>
          <p>
            TIC 100100827 · SPOC DR42
            <br />
            采样 106241–106463 · TDB
          </p>
          {files.map((f, i) => (
            <AssetDownload key={f} href={assetUrl(base + f)}>
              {
                [
                  '像元与光变 FITS 节选',
                  '逐帧官方值及复算 CSV',
                  '独立复算脚本 · Python',
                  '两份原产品地址与 SHA-256',
                ][i]
              }
            </AssetDownload>
          ))}
          <p>
            将 FITS 与脚本放入同一目录，安装 numpy 和 astropy，执行{' '}
            <code>python reproduce.py</code>。加 <code>--upstream</code> 可从
            MAST 原产品重建节选。
          </p>
          <a href={source} target="_blank" rel="noreferrer">
            NASA · TESS 科学产品说明
          </a>
          <a href={paper} target="_blank" rel="noreferrer">
            Shporer 等 · WASP-18 相位曲线
          </a>
          <a
            href="https://exoplanetarchive.ipac.caltech.edu/overview/WASP-18%20b"
            target="_blank"
            rel="noreferrer"
          >
            NASA 系外行星档案 · 中心历元与时标
          </a>
          <a href="#/vehicles?read=vehicle%2Ftess">TESS 飞行器与四相机构型</a>
          <a href="#/knowledge?read=lesson%2Faperture-photometry">
            孔径测光与仪器校正
          </a>
        </aside>
      </section>
    </article>
  )
}
