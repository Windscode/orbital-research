import { useEffect, useId, useState } from 'react'
import { assetUrl } from './assetUrl'
import {
  bearingSelection,
  branches,
  crossings,
  opticalStats,
  runLabels,
  runs,
} from './ProjectBearingData'
import type {
  Branch,
  Gauge,
  Histories,
  Optics,
  Run,
  SourceId,
} from './ProjectBearingData'

const directory = '/data/project-bearing/'
const asset = (name: string) => assetUrl(directory + name)
const article = 'https://doi.org/10.1016/j.dib.2024.110127'
const dataset = 'https://doi.org/10.3929/ethz-b-000636803'
const figureRights = 'https://creativecommons.org/licenses/by/4.0/'
const dataRights = 'https://rightsstatements.org/page/InC-NC/1.0/'
const phase: Record<Branch, string> = {
  pre_peak: '峰前上升段',
  post_peak: '峰后下降段',
}
const format = (v: number | null, places = 3) =>
  v === null ? '缺测' : v.toFixed(places)
const figures = [
  {
    name: 'instrument',
    label: '双相机与散斑',
    alt: '试验机前方的两台相机和装有双孔钢板的夹具，两张相片并列。',
    caption:
      '作者用两台相机跟踪钢板表面的散斑。右图是双孔试件，本页提取的是同一试验计划中的单孔连接。',
  },
  {
    name: 'fixture',
    label: '夹具与试件',
    alt: '论文对单、双及四螺栓试件和加载夹具的工程示意图。',
    caption:
      '夹具对不同孔数的试件施加载荷。读曲线时需先选试件族 SB，再选钢号 S355J2N 的 10/15 构型。',
  },
  {
    name: 'mesh',
    label: '作者的有限元模型',
    alt: '原论文给出的有限元网格、孔壁和销的接触区域图。',
    caption:
      '论文将销与孔壁划为接触表面。图中网格来自作者的 Abaqus 模型；网站叠加的 CalculiX 曲线另有独立输入。',
  },
]
function change(name: string, value: string) {
  const p = new URLSearchParams(location.hash.split('?')[1])
  p.set('section', 'bearing-test')
  p.set(name, value)
  location.hash = '/project?' + p.toString()
}
function PlateFigures() {
  const [current, setCurrent] = useState(0)
  const item = figures[current]
  return (
    <figure className="pc-plate-figure">
      <div className="pc-plate-image">
        <img src={asset(item.name + '.webp')} alt={item.alt} />
      </div>
      <div role="group" aria-label="试验插图">
        {figures.map((f, i) => (
          <button
            type="button"
            key={f.name}
            aria-pressed={current === i}
            onClick={() => setCurrent(i)}
          >
            {f.label}
          </button>
        ))}
      </div>
      <figcaption>
        {item.caption}{' '}
        <small>
          Studer 与 Taras，2024。原图节选、转换为 WebP。{' '}
          <a href={article}>原论文</a> · <a href={figureRights}>CC BY 4.0</a>
        </small>
      </figcaption>
    </figure>
  )
}
function ForcePlot({
  histories,
  run,
  branch,
  load,
}: {
  histories: Histories
  run: Run
  branch: Branch
  load: number
}) {
  const clip = useId()
  const rows = histories.curves
  const series: { id: SourceId; color: string; label: string }[] = [
    { id: 'abaqus', color: '#966639', label: '论文 Abaqus' },
    { id: run, color: '#973a36', label: '项目 CalculiX' },
    { id: 'experiment', color: '#12695e', label: '背侧位移计' },
  ]
  const x = (n: number) => 63 + n * 20,
    y = (n: number) => 254 - n * 1.6
  return (
    <div className="pc-force">
      <figure>
        <svg
          role="img"
          viewBox="0 0 610 294"
          aria-label="力与位移曲线。图中水平虚线为所选载荷，下表给出交点。"
        >
          <defs>
            <clipPath id={clip}>
              <rect x={x(-0.45)} y="31" width="531" height="226" />
            </clipPath>
          </defs>
          {[0, 40, 80, 120].map((v) => (
            <g key={v}>
              <line x1="54" x2="584" y1={y(v)} y2={y(v)} />
              <text x="45" y={y(v) + 4} textAnchor="end">
                {v}
              </text>
            </g>
          ))}
          {[0, 5, 10, 15, 20, 25].map((v) => (
            <g key={v}>
              <line x1={x(v)} x2={x(v)} y1="32" y2="254" />
              <text x={x(v)} y="274" textAnchor="middle">
                {v}
              </text>
            </g>
          ))}
          <text x="54" y="21">
            力 / kN
          </text>
          <text x="584" y="290" textAnchor="end">
            位移 / mm
          </text>
          <g clipPath={'url(#' + clip + ')'}>
            <path
              d={'M54 ' + y(load) + 'H584'}
              stroke="#39453c"
              strokeDasharray="4 5"
              fill="none"
            />
            {series.map((s) => (
              <polyline
                key={s.id}
                points={rows[s.id]
                  .map((p) => x(p[1]).toFixed(2) + ',' + y(p[2]).toFixed(2))
                  .join(' ')}
                stroke={s.color}
                strokeWidth={s.id === 'experiment' ? 2.6 : 2}
                strokeDasharray={s.id === 'abaqus' ? '7 4' : undefined}
                fill="none"
              />
            ))}
            {series.map((s) => {
              const hit = crossings(rows[s.id], load, branch)[0]
              return (
                hit && (
                  <circle
                    key={s.id}
                    cx={x(hit.x)}
                    cy={y(load)}
                    r="4.5"
                    fill={s.color}
                    stroke="#fff"
                    strokeWidth="1.8"
                  />
                )
              )
            })}
          </g>
        </svg>
        <figcaption>
          {series
            .slice()
            .reverse()
            .map((s) => (
              <span key={s.id}>
                <i style={{ background: s.color }} />
                {s.label}
              </span>
            ))}
        </figcaption>
      </figure>
      <div className="pc-plate-table">
        <table>
          <caption>
            {load} kN · {phase[branch]}首个交点
          </caption>
          <thead>
            <tr>
              <th scope="col">记录</th>
              <th scope="col">位移 / mm</th>
              <th scope="col">CSV 行 / 计算增量</th>
            </tr>
          </thead>
          <tbody>
            {series
              .slice()
              .reverse()
              .map((s) => {
                const hits = crossings(rows[s.id], load, branch),
                  h = hits[0]
                return (
                  <tr key={s.id}>
                    <th scope="row">{s.label}</th>
                    <td>{h ? h.x.toFixed(3) : '未包围'}</td>
                    <td>
                      {h ? (h.lo === h.hi ? h.lo : h.lo + '–' + h.hi) : '—'}
                      {hits.length > 1 && '（共 ' + hits.length + ' 次）'}
                    </td>
                  </tr>
                )
              })}
          </tbody>
        </table>
      </div>
    </div>
  )
}
function GaugeMap({ gauges, selected }: { gauges: Gauge[]; selected: Gauge }) {
  const pts = new Map<string, [number, number]>()
  for (const g of gauges) {
    pts.set(g.a, [g.ax, g.ay])
    pts.set(g.b, [g.bx, g.by])
  }
  const x = (v: number) => 260 + v * 4.6,
    y = (v: number) => 40 - v * 3.1
  return (
    <svg
      className="pc-gauge-map"
      role="img"
      viewBox="0 0 520 170"
      aria-label={
        '试件表面测点坐标示意，所选端点 ' + selected.a + ' 至 ' + selected.b
      }
    >
      {[0, -25].map((v) => (
        <g key={v}>
          <line
            x1="28"
            x2="492"
            y1={y(v)}
            y2={y(v)}
            stroke="#869995"
            strokeDasharray="3 4"
          />
          <text x="24" y={y(v) + 4} textAnchor="end">
            {v}
          </text>
        </g>
      ))}
      {[-40, -20, 0, 20, 40].map((v) => (
        <g key={v}>
          <line x1={x(v)} x2={x(v)} y1="29" y2="126" stroke="#d5dbd6" />
          <text x={x(v)} y="146" textAnchor="middle">
            {v}
          </text>
        </g>
      ))}
      {Array.from(pts, ([name, p]) => (
        <circle key={name} cx={x(p[0])} cy={y(p[1])} r="2.5" fill="#66847b" />
      ))}
      <line
        x1={x(selected.ax)}
        y1={y(selected.ay)}
        x2={x(selected.bx)}
        y2={y(selected.by)}
        stroke="#a93937"
        strokeWidth="4"
      />
      {[
        [selected.ax, selected.ay],
        [selected.bx, selected.by],
      ].map(([xx, yy], i) => (
        <circle
          key={i}
          cx={x(xx)}
          cy={y(yy)}
          r="5"
          fill="white"
          stroke="#a93937"
          strokeWidth="2.5"
        />
      ))}
      <text x="14" y="17">
        y / mm
      </text>
      <text x="502" y="160" textAnchor="end">
        x / mm
      </text>
    </svg>
  )
}
function DataReader({
  histories,
  optics,
  params,
}: {
  histories: Histories
  optics: Optics
  params: URLSearchParams
}) {
  const { run, branch, load, gauge, face } = bearingSelection(params)
  const selected = optics[branch][gauge],
    stats = opticalStats(optics[branch], run, face)
  const observation = selected.observed,
    model = selected.faces[run][face]
  return (
    <>
      <section className="pc-plate-block">
        <header>
          <h3>沿反力曲线找回原始读数</h3>
          <p>
            先选载荷和峰值的一侧，再查两条相邻记录。试验噪声可以产生多个交点，表内保留首个按所选方向穿越的交点与累计次数。图中展示约前
            26 mm；下载文件保留完整行程。
          </p>
        </header>
        <div className="pc-plate-controls">
          <label>
            CalculiX 构建 / 位移步长
            <select
              aria-label="CalculiX 构建 / 位移步长"
              value={run}
              onChange={(e) => change('run', e.target.value)}
            >
              {runs.map((k) => (
                <option key={k} value={k}>
                  {runLabels[k]}
                </option>
              ))}
            </select>
          </label>
          <label>
            受力阶段
            <select
              aria-label="受力阶段"
              value={branch}
              onChange={(e) => change('branch', e.target.value)}
            >
              {branches.map((k) => (
                <option key={k} value={k}>
                  {phase[k]}
                </option>
              ))}
            </select>
          </label>
          <label>
            载荷 / kN
            <select
              aria-label="载荷 / kN"
              value={load}
              onChange={(e) => change('load', e.target.value)}
            >
              {Array.from({ length: 26 }, (_, i) => i + 105).map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </label>
        </div>
        <ForcePlot
          histories={histories}
          run={run}
          branch={branch}
          load={load}
        />
        <p className="pc-plate-note">
          实验记录背侧位移计测得的钢板相对夹具位移；Abaqus
          使用作者发布的位移列；CalculiX 取夹持端位移，将首过 2 kN
          的位置设为零。三条曲线的横坐标有不同的测量定义。若最后一行仍高于所选下降段载荷，表中显示“未包围”。
        </p>
      </section>
      <section className="pc-plate-block">
        <header>
          <h3>在散斑图上量两点间的伸长</h3>
          <p>
            数字图像相关（DIC）从双相机照片重建表面点的位置。取两个标点之间的三维弦长，相对于
            1.1615 kN 的参考帧计算伸长率。表面接近破坏时，一部分散斑会失去跟踪。
          </p>
        </header>
        <div className="pc-plate-controls">
          <label>
            光学记录 · 固定 120 kN
            <select
              aria-label="光学记录 · 固定 120 kN"
              value={branch}
              onChange={(e) => change('branch', e.target.value)}
            >
              {branches.map((k) => (
                <option key={k} value={k}>
                  {phase[k]}
                </option>
              ))}
            </select>
          </label>
          <label>
            测段端点
            <select
              aria-label="测段端点"
              value={gauge + 1}
              onChange={(e) => change('gauge', e.target.value)}
            >
              {optics[branch].map((g, i) => (
                <option key={i} value={i + 1}>
                  {i + 1} · {g.a} → {g.b}
                </option>
              ))}
            </select>
          </label>
          <label>
            模型表面
            <select
              aria-label="模型表面"
              value={face ? 'plus' : 'minus'}
              onChange={(e) => change('face', e.target.value)}
            >
              <option value="minus">z = 0 mm</option>
              <option value="plus">z = 7.5 mm</option>
            </select>
          </label>
        </div>
        <div className="pc-gauges">
          <figure>
            <GaugeMap gauges={optics[branch]} selected={selected} />
            <figcaption>
              孔净截面和孔下方两排标点，图中高亮所选弦段的平面投影。
            </figcaption>
          </figure>
          <dl>
            <div>
              <dt>参考弦长</dt>
              <dd>{selected.length.toFixed(3)} mm</dd>
            </div>
            <div>
              <dt>实测伸长率</dt>
              <dd>
                {observation === null
                  ? '缺测'
                  : format(observation * 100) + ' %'}
              </dd>
            </div>
            <div>
              <dt>模型伸长率</dt>
              <dd>{model === null ? '缺测' : format(model * 100) + ' %'}</dd>
            </div>
            <div>
              <dt>工作表行</dt>
              <dd>{selected.frame.join('–')}</dd>
            </div>
          </dl>
        </div>
        <p className="pc-plate-note">
          {phase[branch]}可比较 {stats.valid} / {stats.total} 段。
          {stats.total - stats.valid > 0
            ? '其余 ' +
              (stats.total - stats.valid) +
              ' 段未取得完整读数，按缺测保留。'
            : ''}
          所选模型表面对可比较段的均方根误差为 {format(stats.rms)}{' '}
          个百分点。两侧模型表面均可选；摄影坐标与网格面的对应关系尚未独立标定。
        </p>
      </section>
      <section className="pc-plate-block">
        <header>
          <h3>把步长效应与构建差异分开看</h3>
          <p>
            四次归档运行共用 5,288 个实体单元和 880
            个销表面片，孔壁与销采用无摩擦法向接触。两份构建分别在
            Windows（2.23）与
            Ubuntu（2.21）运行，因而版本与运行环境共同变化。这里的步长指夹持端位移增量上限。
          </p>
        </header>
        <div className="pc-plate-table">
          <table>
            <caption>四次计算的完整行程</caption>
            <thead>
              <tr>
                <th>构建 / 步长</th>
                <th>峰值 / kN</th>
                <th>120 kN 峰后位移 / mm</th>
                <th>就位后夹持端功 / J</th>
              </tr>
            </thead>
            <tbody>
              {runs.map((k) => (
                <tr key={k}>
                  <th scope="row">{runLabels[k]}</th>
                  <td>{histories.runs[k].peak_kN.toFixed(4)}</td>
                  <td>{histories.runs[k].post_peak_travel_mm.toFixed(3)}</td>
                  <td>
                    {histories.runs[k].post_seating_grip_work_J.toFixed(2)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p>
          以 2.23 构建为例，缩短步长使峰值少了 0.413 kN，峰后 120 kN
          的位置提前了 0.377 mm，夹持端功少了 10.13
          J。只有两档步长且网格固定，这组结果可以量化步长敏感度，尚不足以确定离散误差阶次。
        </p>
      </section>
    </>
  )
}
export default function ProjectBearingStudy({
  params,
}: {
  params: URLSearchParams
}) {
  const [input, setInput] = useState<{
    histories: Histories
    optics: Optics
  } | null>(null)
  const [error, setError] = useState(false),
    [retry, setRetry] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    async function load<T>(name: string): Promise<T> {
      const response = await fetch(asset(name), { signal: controller.signal })
      if (!response.ok) throw new Error(String(response.status))
      return response.json()
    }
    setError(false)
    Promise.all([
      load<Histories>('histories.json'),
      load<Optics>('optical.json'),
    ])
      .then(([histories, optics]) => setInput({ histories, optics }))
      .catch(() => {
        if (!controller.signal.aborted) setError(true)
      })
    return () => controller.abort()
  }, [retry])
  return (
    <article className="pc-plate">
      <header className="pc-plate-lead">
        <div>
          <p className="pc-dateline">AerospaceSimUE · 地面结构对照试验</p>
          <h2>同一块钢板，两次经过 120 kN</h2>
          <p>
            螺栓压住孔壁，连接板随试验机缓缓移动。峰前，背侧位移计走过 6.272
            mm；峰后再经过同样的载荷，它已经走了 20.383
            mm。只核对最大承载力，会漏掉孔壁屈服后这段长行程。
          </p>
          <p>
            苏黎世联邦理工学院公开了建筑钢连接的曲线、散斑测量和 Abaqus
            输入。项目选取单孔 S355J2N 钢板，在外部 CalculiX
            中建立对照。本文读取归档输出，与原试验交叉检查。
          </p>
        </div>
        <PlateFigures />
      </header>
      {input ? (
        <DataReader {...input} params={params} />
      ) : error ? (
        <p role="alert">
          未能读取试验数据。
          <button onClick={() => setRetry((n) => n + 1)}>重新读取</button>
        </p>
      ) : (
        <p role="status">正在读取力曲线与光学测段…</p>
      )}
      <section className="pc-plate-block pc-plate-sources">
        <h3>原始资料与独立复算</h3>
        <p>
          运行记录对应工程修订 <code>cefe0fe2</code>。力曲线文件保留 4,695
          对试验值、117
          对作者计算值及四组原生计算增量。试验样件为室温建筑钢连接；本页未进行新求解或飞行结构验证。
        </p>
        <p>
          <a href={dataset}>ETH 试验数据与输入文件</a> ·{' '}
          <a href={article}>Studer 与 Taras 的论文与图注</a> ·{' '}
          <a href={dataRights}>数据使用条件（非商业）</a>
        </p>
        <div>
          <a href={asset('histories.json')} download>
            下载力曲线 JSON
          </a>
          <a href={asset('optical.json')} download>
            下载 218 段光学记录 JSON
          </a>
          <a href={asset('verify.py')} download>
            下载 Python 核对脚本
          </a>
        </div>
        <p>
          将三个文件放在同一目录运行 <code>python verify.py</code>。添加{' '}
          <code>--upstream</code> 可从 ETH 下载原始
          ZIP，核对摘要并逐行检查试验和论文模拟两列。
        </p>
      </section>
    </article>
  )
}
