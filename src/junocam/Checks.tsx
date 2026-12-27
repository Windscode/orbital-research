import { useMemo } from 'react'
import { ArrowUpRight, Download } from 'lucide-react'
import { assetUrl } from '../assetUrl'
import {
  bands,
  colour,
  labels,
  linear,
  names,
  timings,
  type Data,
  type Timing,
} from './archive'
import { crossing, deviation, metrics, lightTimeCheck } from './geometry'
import { seq, type Props } from './Board'

export function TimingControl({ v, change }: Props) {
  return (
    <div className="jc-clock">
      <span>取样时标</span>
      <nav aria-label="读出时间模型">
        {timings.map((t) => (
          <button key={t} aria-pressed={v.mode === t} onClick={() => change({ mode: t })}>
            {labels[t]}
          </button>
        ))}
      </nav>
    </div>
  )
}
type Series = ReturnType<typeof metrics>
function ResidualChart({ data, v, change }: { data: Series[] } & Props) {
  const mode = timings.indexOf(v.mode)
  const x = (i: number) => 35 + i * 25
  const y = (n: number) => 78 - 2.72 * n
  const points = (s: Series) =>
    s.frames.flatMap((f, i) => (f ? [x(i) + ',' + y(f.mean)] : [])).join(' ')
  const chosen = data[mode].frames[v.i]
  return (
    <figure className="jc-chart">
      <div className="jc-legend">
        <span>读出均值 · 等效像元</span>
        <span>原标签</span>
        <span>{labels[v.mode]}</span>
      </div>
      <svg
        viewBox="0 0 480 190"
        role="img"
        aria-label="前十八次读出的有符号角残差均值，原始标签和所选时标"
      >
        {[20, 10, 0, -10, -20, -30].map((q) => (
          <g key={q}>
            <path d={'M29 ' + y(q) + 'H469'} stroke={q === 0 ? '#758c97' : '#d9e2e6'} />
            <text x={23} y={y(q) + 4} textAnchor="end">
              {q}
            </text>
          </g>
        ))}
        <polyline
          points={points(data[0])}
          fill="none"
          stroke="#9d704d"
          strokeWidth={1.8}
          strokeDasharray="4 3"
        />
        <polyline points={points(data[mode])} fill="none" stroke="#19686b" strokeWidth={2.5} />
        {chosen && <path d={'M' + x(v.i) + ' 13v151'} stroke="#19686b" strokeDasharray="2 2" />}
        {data[mode].frames.map((f, i) =>
          f ? (
            <g key={i}>
              <circle
                cx={x(i)}
                cy={y(f.mean)}
                r={i === v.i ? 5.3 : 3.4}
                stroke="#fff"
                fill="#165b61"
              />
              {(i % 3 === 0 || i === 17) && (
                <text textAnchor="middle" x={x(i)} y="182">
                  {seq(i)}
                </text>
              )}
              <rect
                x={x(i) - 12}
                y="8"
                width="24"
                height="175"
                fill="transparent"
                style={{ cursor: 'pointer' }}
                onClick={() => change({ i })}
              />
            </g>
          ) : null,
        )}
      </svg>
      <figcaption>
        第 {seq(v.i)} 次
        {chosen
          ? '有 ' +
            chosen.n +
            ' 条剖面，均值 ' +
            chosen.mean.toFixed(2) +
            '，均方根 ' +
            chosen.rms.toFixed(2) +
            '。'
          : '没有通过筛选的亮缘，图只画前 18 次。'}
        负号表示测点比预期轮廓更靠近圆心。
      </figcaption>
    </figure>
  )
}
function Profile({ a, v }: Props) {
  const s = a.strips
    .filter((s) => s.i === v.i && s.b === v.b)
    .sort((l, r) => Math.abs(l.y - 67) - Math.abs(r.y - 67))[0]
  if (!s)
    return (
      <div className="jc-profile">
        <h3>
          {seq(v.i)} · {colour[v.b]}带
        </h3>
        <p>这一条带没有符合筛选条件的剖面。可查看第 09 次绿带的示例。</p>
      </div>
    )
  const c = crossing(s, v.level, v.linear)
  const d = deviation(a, a.times.poses[v.mode][s.i], s.b, c.x, s.y)
  const values = Array.from(s.codes, (q) => (v.linear ? linear(q) : q))
  const limit = Math.max(...values)
  const x = (j: number) => 18 + j * 5,
    y = (n: number) => 116 - (90 * n) / limit
  const cx = x(c.x - s.seed + 32)
  return (
    <figure className="jc-profile">
      <div className="jc-split">
        <h3>
          {seq(v.i)} · {colour[v.b]}带第 {s.y} 行
        </h3>
        <span>{d.toFixed(2)} 等效像元</span>
      </div>
      <svg viewBox="0 0 356 146" role="img" aria-label="65 个连续样本与所选亮度阈值的首次交点">
        {[0, c.threshold, limit].map((n, i) => (
          <g key={i}>
            <path
              d={'M18 ' + y(n) + 'H338'}
              stroke={i === 1 ? '#ad6a39' : '#dae2e5'}
              strokeDasharray={i === 1 ? '4 3' : ''}
            />
            <text x={18} y={y(n) - 5}>
              {i === 1 ? '阈值 ' + n.toFixed(1) : n}
            </text>
          </g>
        ))}
        <polyline
          points={values.map((v, j) => x(j) + ',' + y(v)).join(' ')}
          fill="none"
          stroke="#235967"
          strokeWidth="1.8"
        />
        <path d={'M' + cx + ' ' + y(c.threshold) + 'V118'} stroke="#9b4d1a" />
        <circle cx={cx} cy={y(c.threshold)} r="4" fill="#9b4d1a" />
        <text x={18} y={136}>
          {s.seed - 32}
        </text>
        <text x={cx} y={136} textAnchor="middle" fill="#9b4d1a">
          {c.x.toFixed(2)}
        </text>
        <text x={338} y={136} textAnchor="end">
          {s.seed + 32}
        </text>
      </svg>
      <figcaption>
        横轴为感光列坐标，纵轴为{v.linear ? '查表后的线性读数' : '8 位原始码'}
        。交点取相邻样本线性插值。选取最靠近第 67 行的合格剖面。
      </figcaption>
    </figure>
  )
}
export function Edge(p: Props) {
  const { a, v, change } = p
  const data = useMemo(
    () => timings.map((t) => metrics(a, t, v.level, v.linear)),
    [a, v.level, v.linear],
  )
  return (
    <section className="jc-analysis">
      <small>02 / 以亮缘校时</small>
      <h2>把同一批亮缘放回五条时间轴</h2>
      <p>
        按标签从 16:59:21.738 UTC 起，每 371 ms 读一次。仪器核要求起点加 61.88 ms，每次间隔再加
        1 ms。另两组在此基础上将起点前后移动 20 ms，试探时间抖动的影响。
      </p>
      <div className="jc-level">
        <div className="jc-toggle">
          <button aria-pressed={!v.linear} onClick={() => change({ linear: false })}>
            原始码
          </button>
          <button aria-pressed={v.linear} onClick={() => change({ linear: true })}>
            展开后
          </button>
        </div>
        <label>
          亮缘阈值 <strong>{v.level}%</strong>
          <input
            type="range"
            min="30"
            max="70"
            step="1"
            value={v.level}
            onChange={(e) => change({ level: Number(e.target.value) })}
          />
        </label>
        <button
          className="jc-subtle"
          onClick={() => change({ linear: false, level: 50, mode: 'ik', b: 1, i: 8 })}
        >
          复位
        </button>
      </div>
      <div className="jc-scores" aria-label="全部剖面角残差均方根">
        {timings.map((t, k) => (
          <button key={t} aria-pressed={v.mode === t} onClick={() => change({ mode: t })}>
            <span>{labels[t]}</span>
            <b>{data[k].rms.toFixed(3)}</b>
          </button>
        ))}
      </div>
      <p className="jc-note">
        上列为全部 {a.strips.length}{' '}
        条剖面的角残差均方根，单位为等效像元。切换时标同步重算上方三色拼图。调整阈值只改亮缘量测。
      </p>
      <div className="jc-graphs">
        <ResidualChart {...p} data={data} />
        <Profile {...p} />
      </div>
      <details>
        <summary>为什么还会留下几个像元的偏差？</summary>
        <p>
          在每条原始记录中，每隔 8 行从左向右寻找连续 3 个不低于 30
          的码值。截取以首次命中为中心的 65 列，要求前 15 列均值不超过 16、后 15 列中位数至少
          40。筛选与预测轮廓无关。末 10 次读出没有合格剖面。
        </p>
        <p>
          以左侧均值和右侧中位数之间的相对高度作阈值。将首次上升交点按仪器核反畸变五次，再量射线与球心方向的夹角。减去
          asin(2631.2 km / 球心距离)，将弧度差乘焦距{' '}
          {(a.camera.focalMm / a.camera.pixelMm).toFixed(2)}{' '}
          像元。得到的是角偏差折算量，和水平方向相差的列数通常不同。
        </p>
        <p>
          球形轮廓忽略真实地形。反射率、杂散光、光学点扩散、相机安装误差与姿态重建都会移动亮缘。单次
          3.2 ms 曝光期间平台约转 0.038°，量级约 1 个等效像元。±20 ms
          是敏感性试验，不构成置信区间。相邻行共享姿态，733 条剖面也无法独立反演 733
          个时钟偏差。
        </p>
      </details>
    </section>
  )
}
function holdout(c: Data['channels'][number]) {
  const n = c.pairs.filter(([code, , train]) => code && train)
  const lo = Math.max(...n.map(([code, x]) => x / linear(code)))
  const hi = Math.min(...n.map(([code, x]) => (x + 1) / linear(code)))
  const mid = (lo + hi) / 2
  let checked = 0,
    miss = 0
  for (const [code, r, , m] of c.pairs) {
    checked += m
    if (Math.floor(linear(code) * mid) !== r) miss += m
  }
  return { lo, hi, checked, miss }
}
export function Calibration({ a }: Props) {
  const stats = a.channels.map(holdout)
  const n = stats.reduce((s, c) => s + c.checked, 0),
    miss = stats.reduce((s, c) => s + c.miss, 0)
  return (
    <section className="jc-analysis jc-cal">
      <small>03 / 原始码与处理值</small>
      <h2>同一个原始码，三个处理值</h2>
      <p>
        机上先用 SQROOT 表将 12 位线性读数压到 8 位，再用 Huffman 无损编码传回。归档 EDR
        已解码。查表能得到代表值，同一码对应的原始细分差异已经丢失。以三路都出现的码 60
        为例，展开后均为 131。
      </p>
      <div className="jc-lut">
        {bands.map((b) => (
          <div key={b}>
            <h3>
              {colour[b]}带 · {names[b]}
            </h3>
            <b>60 → 131 → {a.rdr[b][60]}</b>
            <span>缩放系数 s 的估计范围</span>
            <strong>
              [{stats[b].lo.toFixed(6)}, {stats[b].hi.toFixed(6)})
            </strong>
          </div>
        ))}
      </div>
      <details>
        <summary>
          {n.toLocaleString('en-US')} 个留出样本，{miss.toLocaleString('en-US')} 个不符
        </summary>
        <p>
          把本次 EDR 与同号 RDR 的全部 17,719,296 个样本按行列配对，含暗列。设展开值为
          L，处理值为 D。若按通道分别向下取整 D = floor(sL)，每组非零样本给出 D/L ≤ s &lt;
          (D+1)/L。用第 01、03、05… 次读出求各通道区间交集，再取区间中点预测第 02、04、06…
          次的处理值。上表边界仅显示六位小数。
        </p>
        <p>
          本页从三路联合计数表复算这项检验。PDS
          给出的行星目标标尺将该日距与曝光下的白色参考面映到
          10,000。区间只描述本产品码值的对应关系，换曝光或太阳距离后不能沿用，也未反演地表反照率。
        </p>
      </details>
    </section>
  )
}
export function Evidence({ a }: Props) {
  const check = useMemo(() => lightTimeCheck(a), [a])
  return (
    <div className="jc-evidence">
      <details>
        <summary>按球心与按表面计算光时，落点差多远？</summary>
        <p>
          网页让一次读出共用指向木卫三中心的光行时。离线脚本另用{' '}
          <a href="https://naif.jpl.nasa.gov/pub/naif/toolkit_docs/C/cspice/sincpt_c.html">
            SPICE sincpt
          </a>{' '}
          对每条射线迭代表面交点和光行时，比较两种方法在木卫三固连系内的直线距离。
        </p>
        <p>
          固定在仪器核时标下，示例点三路实际选中的格点差为{' '}
          {bands
            .map((b) => names[b] + ' ' + (check.controls[b] * 1000).toFixed(1) + ' m')
            .join('，')}
          。靠近亮缘的第 09 次绿带第 67 行，从列 732 到列 710，方法间距从{' '}
          {check.controls[3].toFixed(3)} 增至 {check.controls[4].toFixed(3)} km。
        </p>
        <p>
          固定原始码 50% 阈值，{a.profiles} 条亮缘中，两法均命中球面的有 {check.n}{' '}
          条，落点差中位数 {check.median.toFixed(3)} km，最大 {check.max.toFixed(3)}{' '}
          km。接近切线时小角度变化也会大幅移动交点。这项检验只估量光时近似的影响，所有剖面仍保留在角残差中。
        </p>
      </details>
      <details>
        <summary>观测几何、原表与离线复算</summary>
        <p>
          NASA/JPL-Caltech/SwRI/MSSS · 2021 年 6 月 7 日采集，8 月 31 日生成归档产品。总计 28
          次读出，每次蓝、绿、红依次占 128 行。原表 1,648 × 10,752，按 0 起算取感光列
          23–1630。缩略表从列 25、行 3 开始，每四格取一格。亮缘另保留逐列原码。
        </p>
        <p>
          采用重建轨道和姿态、航天器时钟与 JunoCam 仪器核。视线按光行时和恒星光行差 CN+S
          修正，木卫三采用半径 {a.times.radius} km 的球体。球面经纬度为 IAU_GANYMEDE
          质心经纬度，向东为正。图面沿第 09
          次相机横轴在指向球心后重新投影，图上方不代表北。晨昏线由该次日照近似。亮度显示用 RDR
          值除以 3,000 后开平方或 EDR 除以 145，超出范围截断。
        </p>
        <p>
          标签给出的 {a.times.altitude} km
          为整组采集中点高度。取标签起止时刻的中点，用重建轨道直接求几何高度为{' '}
          {a.times.midAltitude.toFixed(3)} km，差{' '}
          {(a.times.midAltitude - a.times.altitude).toFixed(3)}{' '}
          km。读出时刻则逐次计算，未套用这一高度。飞船时钟 {a.times.clock} 解回的时刻比标签晚{' '}
          {a.times.tickDiffMs.toFixed(3)} ms，未额外叠加到仪器核改正。
        </p>
        <p>
          Michael Caplinger，Juno JunoCam EDR 与 RDR V1.0，NASA PDS，2014。Juno SPICE 档案由
          Semenov 等整理。
        </p>
        <div className="jc-files">
          <a href="https://pds.nasa.gov/ds-view/pds/viewProfile.jsp?dsid=JUNO-J-JUNOCAM-2-EDR-L0-V1.0">
            EDR 数据集
          </a>
          <a href="https://pds.nasa.gov/ds-view/pds/viewProfile.jsp?dsid=JUNO-J-JUNOCAM-3-RDR-L1A-V1.0">
            RDR 数据集
          </a>
          <a href="https://pds-imaging.jpl.nasa.gov/data/juno/JNOJNC_0001/DOCUMENT/JUNO_JNC_EDR_RDR_DPSIS.PDF">
            产品规范与 SQROOT 表
          </a>
          <a href="https://doi.org/10.17189/1520117">Juno SPICE 档案</a>
        </div>
        <ol>
          {a.inputs.map((s) => (
            <li key={s.name}>
              <a href={s.url}>{s.name}</a> · {s.bytes.toLocaleString('en-US')} B
            </li>
          ))}
        </ol>
        <p>
          复算脚本核对 11 个输入的长度和 SHA-256。首次执行需下载约 67
          MB，部署包只含抽样值、定长剖面、计数和姿态表。
        </p>
        <code>python junocam_spin.py --cache juno-cache --out table --write</code>
        <div className="jc-files">
          {[
            ['复算脚本', 'repro/junocam_spin.py'],
            ['姿态与计数表', 'data/junocam/index.json'],
            ['抽样与剖面', 'data/junocam/scan.bin'],
          ].map(([name, path]) => (
            <a key={name} download href={assetUrl('/' + path)}>
              <Download />
              {name}
            </a>
          ))}
        </div>
      </details>
      <nav aria-label="相关研究">
        <a href="#/vehicles?model=juno&part=junocam-ccd">
          拆看 JunoCam 滤片 <ArrowUpRight />
        </a>
        <a href="#/research?view=pluto">
          冥王星的亮缘 <ArrowUpRight />
        </a>
        <a href="#/research?view=lucy">
          露西号的定标 <ArrowUpRight />
        </a>
      </nav>
    </div>
  )
}
