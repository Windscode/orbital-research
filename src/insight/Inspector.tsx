import { useMemo, useRef, useState } from 'react'
import { ArrowRight, Download, RotateCcw } from 'lucide-react'
import { saveCsv } from '../research/Exports'
import {
  instrumentAnalysis,
  bands,
  transfer,
  windowStats,
  utcAt,
} from './signal'
import type { Band, Phase, Analysis } from './signal'
import { Traces, Horizontal, decimal, degrees, signed } from './Traces'
import type { SeisArchive } from '../marsSeisArchive'
import { defaults, exportMotion, phaseTime } from './state'
import type { Settings } from './state'

export type Change = (patch: Partial<Settings>) => void
const choices: [Phase, number, number, string][] = [
  ['P', -60, 15, '震前参照'],
  ['P', 0, 15, 'P 波初至'],
  ['P', 20, 15, 'P 后 20 秒'],
  ['S', 0, 15, 'S 波初至'],
]
const label: Record<Band, string> = { high: '0.30–1.00', low: '0.167–0.50' }
function Controls({ state: s, change }: { state: Settings; change: Change }) {
  return (
    <div className="is-controls">
      <div className="is-select" role="group" aria-label="目录拾取">
        <span>起算点</span>
        {(['P', 'S'] as const).map((phase) => (
          <button
            key={phase}
            aria-pressed={phase === s.phase}
            onClick={() => change({ phase })}
          >
            {phase} 波
          </button>
        ))}
      </div>
      <div className="is-select" role="group" aria-label="滤波通带">
        <span>通带 / Hz</span>
        {(['high', 'low'] as const).map((band) => (
          <button
            key={band}
            aria-pressed={band === s.band}
            onClick={() => change({ band })}
          >
            {label[band]}
          </button>
        ))}
      </div>
      <div className="is-select" role="group" aria-label="仪器校正">
        <span>校正</span>
        <button
          aria-pressed={s.response === 'full'}
          onClick={() => change({ response: 'full' })}
        >
          四级响应
        </button>
        <button
          aria-pressed={s.response === 'gain'}
          onClick={() => change({ response: 'gain' })}
        >
          仅灵敏度
        </button>
      </div>
    </div>
  )
}

function Instrument({ analysis }: { analysis: Analysis }) {
  const [frequency, F] = useState(0.3)
  return (
    <section className="is-response">
      <header>
        <div>
          <small>XB · ELYSE · 02</small>
          <h2>三根倾斜的摆，怎样还原地速？</h2>
        </div>
        <label>
          查看响应
          <select
            value={frequency}
            onChange={(e) => F(+e.target.value)}
            aria-label="查看频率响应"
          >
            {[0.1, 0.167, 0.3, 0.5, 1, 1.2].map((f) => (
              <option key={f} value={f}>
                {f} Hz
              </option>
            ))}
          </select>
        </label>
      </header>
      <div className="is-matrices">
        <div>
          <h3>先把计数换成速度</h3>
          <table>
            <thead>
              <tr>
                <th>轴</th>
                <th>灵敏度</th>
                <th>幅值</th>
                <th>相位</th>
              </tr>
            </thead>
            <tbody>
              {analysis.channels.map((c) => {
                const [x, y] = transfer(c, frequency)
                return (
                  <tr key={c.axis}>
                    <th scope="row">{c.axis}</th>
                    <td>{decimal(c.sensitivity / 1e9, 4)}</td>
                    <td>{decimal(Math.hypot(x, y) / 1e9, 4)}</td>
                    <td>{decimal((Math.atan2(y, x) * 180) / Math.PI)}°</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          <p>
            灵敏度取自 0.1 Hz
            的元数据，后两列按所选频率计算。前两项增益的单位均为 counts /
            (nm/s)。对照「仅灵敏度」时，用一个实常数替代随频率变化的幅值和相位。
          </p>
        </div>
        <div>
          <h3>再从仪器轴解算当地三个方向</h3>
          <table>
            <thead>
              <tr>
                <th>分量</th>
                {analysis.channels.map((c) => (
                  <th key={c.axis}>{c.axis}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {analysis.rotation.map((row, i) => (
                <tr key={i}>
                  <th scope="row">{['Z 上', 'N 北', 'E 东'][i]}</th>
                  {row.map((v, j) => (
                    <td key={j}>{decimal(v, 4)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          <p>
            每一行是三个校正后通道的权重。用各轴方位和倾角组成方向余弦矩阵，再求逆。StationXML
            的倾角向下为正，输出的 Z 轴向上为正。
          </p>
        </div>
      </div>
      <details>
        <summary>查看方向角与处理顺序</summary>
        <p>
          {analysis.channels
            .map(
              (c) => c.axis + ' 方位 ' + c.azimuth + '°、倾角 ' + c.dip + '°',
            )
            .join('。')}
          。方位从北顺时针量起。任一仪器轴在 Z、N、E 上的投影依次为 −sin δ、cos
          δ cos α、cos δ sin α，其中 α 为方位角，δ 为倾角。
        </p>
        <ol>
          <li>
            读入 195 条 miniSEED 记录。三轴各 9,600
            点，同一秒内起采时刻略有不同。按各记录的时间戳线性插值到 UTC
            02:21:00.050 至 02:28:59.950 的 20 Hz 公共网格，共 9,599 点。
          </li>
          <li>
            在整段记录上去线性趋势，两端各用 24 秒余弦渐变，补零至 16,384
            点后做傅里叶变换。频域除以仪器响应并乘余弦过渡带。模拟级用弧度每秒的零极点，数字级计入增益和两组对称的
            241 点抽取滤波器，按中心对齐。
          </li>
          <li>
            变换回时域并换算为 nm/s 后按表中权重相加。窗口左闭右开。主轴由窗口内
            N、E 各自扣均值后的协方差矩阵给出。均方根则直接取所示速度，水平量用
            N² + E² 的平均再开方。
          </li>
        </ol>
        <p>
          只处理当前台站、仪器历元和两个频带。插值和滤波都会改变瞬态的形状，双向时间影响也可能把强信号带到拾取之前。此处没有人工剔除毛刺。
        </p>
      </details>
    </section>
  )
}

function Comparison({
  analysis,
  picks,
  duration,
  change,
  phase,
  lag,
  current,
}: {
  analysis: Analysis
  picks: Record<Phase, number>
  duration: number
  change: Change
  phase: Phase
  lag: number
  current: Band | null
}) {
  const experiments = useMemo(
    () =>
      [
        { lag, duration, tag: '所选窗', phase },
        { lag: 0, duration: 15, tag: 'P 初至', phase: 'P' as const },
        { lag: 0, duration: 30, tag: 'P 长窗', phase: 'P' as const },
        { lag: 20, duration: 15, tag: '晚一段', phase: 'P' as const },
        { lag: 0, duration: 15, tag: 'S 初至', phase: 'S' as const },
      ].filter(
        (r, i, a) =>
          i ===
          a.findIndex(
            (o) =>
              o.lag === r.lag &&
              o.duration === r.duration &&
              o.phase === r.phase,
          ),
      ),
    [phase, duration, lag],
  )
  return (
    <div className="is-compare">
      <table>
        <caption>水平主轴方位 · 四级响应</caption>
        <thead>
          <tr>
            <th>时间窗 / s</th>
            <th>0.30–1.00 Hz</th>
            <th>0.167–0.50 Hz</th>
          </tr>
        </thead>
        <tbody>
          {experiments.map(({ lag: l, duration: d, phase: p, tag }) => (
            <tr key={tag}>
              <th scope="row">
                {p} {l < 0 ? '−' : '+'}
                {Math.abs(l)} 至 {signed(l + d)}
              </th>
              {(['high', 'low'] as const).map((band) => {
                const summary = windowStats(
                  analysis.compute(band, 'full').zne,
                  picks[p] + l,
                  d,
                )
                return (
                  <td key={band}>
                    <button
                      aria-pressed={tag === '所选窗' && band === current}
                      title={tag + ' · 查看这组波形'}
                      onClick={() =>
                        change({
                          phase: p,
                          lag: l,
                          duration: d,
                          band,
                          response: 'full',
                          at: 60,
                        })
                      }
                    >
                      {degrees(summary.angle)} <ArrowRight size={12} />
                    </button>
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <p>点方位读数可切到相应时窗和通带，校正恢复为四级响应。</p>
    </div>
  )
}
export default function Inspector({
  archive,
  state: s,
  change,
}: {
  archive: SeisArchive
  state: Settings
  change: Change
}) {
  const panel = useRef<HTMLElement>(null)
  const jump: Change = (patch) => {
    change(patch)
    panel.current?.focus({ preventScroll: true })
    panel.current?.scrollIntoView({ block: 'start' })
  }
  const analysis = useMemo(() => instrumentAnalysis(archive), [archive])
  const data = analysis.compute(s.band, s.response)
  const pick = archive.picks[s.phase === 'P' ? 0 : 1]
  const time = phaseTime(pick.utc),
    start = time + s.lag
  const stats = useMemo(
    () => windowStats(data.zne, start, s.duration),
    [data, start, s.duration],
  )
  const cursor = stats.lo + s.at
  const choose = (i: number) => change({ at: i - stats.lo })
  const hit = s.lag <= 0 && s.lag + s.duration >= 0
  const [a, b, c, d] = bands[s.band]
  const noise = useMemo(
    () => windowStats(data.zne, phaseTime(archive.picks[0].utc) - 60, 15),
    [archive, data],
  )
  return (
    <>
      <section
        ref={panel}
        tabIndex={-1}
        aria-label="地速与水平主轴"
        className="is-panel"
      >
        <Controls state={s} change={change} />
        <div className="is-records">
          <Traces
            data={data}
            stats={stats}
            cursor={cursor}
            choose={choose}
            pick={{ ...pick, time }}
          />
          <Horizontal data={data} stats={stats} cursor={cursor} />
        </div>
        <div className="is-adjust">
          <label>
            <span>
              起点相对 {s.phase} 波 <b>{signed(s.lag)} s</b>
            </span>
            <input
              type="range"
              min={-60}
              max={50}
              value={s.lag}
              aria-label="起点偏移"
              aria-valuetext={signed(s.lag) + ' 秒'}
              onChange={(e) => change({ lag: +e.target.value })}
            />
          </label>
          <label>
            <span>
              时间窗 <b>{s.duration} s</b>
            </span>
            <input
              type="range"
              min={5}
              max={45}
              value={s.duration}
              aria-label="时间窗长度"
              aria-valuetext={s.duration + ' 秒'}
              onChange={(e) => change({ duration: +e.target.value })}
            />
          </label>
          <div className="is-presets">
            {choices.map(([phase, lag, duration, text]) => (
              <button
                key={text}
                aria-pressed={
                  s.phase === phase && s.lag === lag && s.duration === duration
                }
                onClick={() => change({ phase, lag, duration, at: 60 })}
              >
                {text}
              </button>
            ))}
          </div>
        </div>
      </section>
      <div className="is-annotations">
        <div>
          <p>
            {s.phase} 波的人工拾取为 <b>{pick.utc.slice(11, -1)} UTC</b>
            ，目录给出 ±{pick.plus} 秒。
            {hit ? '色带标出落在图内的部分。' : '拾取时刻在选窗外。'}
            横轴按相对拾取的秒数读。点波形或移动滑块，每步 0.05 秒。
          </p>
          <p>
            水平图以北为
            0°，顺时针量角。橙线经过样本均值，沿变化最大的方向。方差占比越接近
            100%，轨迹越窄。主轴的两端相差 180°，仅凭它无法判断波从哪一端来。
          </p>
        </div>
        <div>
          <button
            onClick={() =>
              saveCsv(
                'insight-s0173a-' + s.phase + '-' + s.band + '-' + s.response,
                exportMotion(s, data, stats, pick.utc),
              )
            }
          >
            <Download size={16} />
            导出 {stats.samples} 点 · CSV
          </button>
          <button onClick={() => change(defaults)}>
            <RotateCcw size={15} />
            重置
          </button>
        </div>
      </div>
      <section className="is-reading">
        <div>
          <small>01　/　时间与频率</small>
          <h2>多看 15 秒，方向还一样吗？</h2>
          <p>
            取 P 波到达后的前 15 秒，试试把窗口延长到 30
            秒。两种通带的主轴会转过不同的角度。文献记录了 P 波后约 20 至 25
            秒的非地震瞬变，低频结果尤其容易受它影响。
          </p>
          <p>
            两个通带分别参考{' '}
            <a
              href="https://arxiv.org/pdf/2204.12959#page=32"
              target="_blank"
              rel="noreferrer"
            >
              Zenhäusern 等的图 S4
            </a>{' '}
            和{' '}
            <a
              href="https://jupiter.ethz.ch/~akhan/amir/Publications_files/Clinton_etal20.pdf#page=12"
              target="_blank"
              rel="noreferrer"
            >
              Clinton 等的图 8
            </a>
            。这里采用这份归档的 P、S
            人工拾取和自选余弦过渡带，未复现论文的极化处理或定位结果。
          </p>
          <p>
            当前通带 {b}–{c} Hz，两侧从 {a} Hz 渐入，到 {d} Hz 降至零。
            {s.response === 'full'
              ? '逐频校正幅度与相位。'
              : '当前只除以各自的标称灵敏度，保留了相位响应。'}
          </p>
        </div>
        <Comparison
          analysis={analysis}
          picks={{
            P: phaseTime(archive.picks[0].utc),
            S: phaseTime(archive.picks[1].utc),
          }}
          phase={s.phase}
          lag={s.lag}
          duration={s.duration}
          current={s.response === 'full' ? s.band : null}
          change={jump}
        />
      </section>
      <div className="is-numbers">
        <div>
          <span>竖直峰值 · nm/s</span>
          <strong>{decimal(stats.peakZ, 3)}</strong>
          <button onClick={() => jump({ at: stats.peak - stats.lo })}>
            {utcAt(stats.peak)} UTC <ArrowRight size={12} />
          </button>
        </div>
        <div>
          <span>竖直均方根 · nm/s</span>
          <strong>{decimal(stats.rmsZ, 3)}</strong>
          <span>震前参照 {decimal(noise.rmsZ, 3)}</span>
        </div>
        <div>
          <span>水平均方根 · nm/s</span>
          <strong>{decimal(stats.rmsH, 3)}</strong>
          <span>震前参照 {decimal(noise.rmsH, 3)}</span>
        </div>
        <div>
          <span>水平协方差 · (nm/s)²</span>
          <strong>{decimal(stats.ne, 3)}</strong>
          <span>
            北、东方差 {decimal(stats.nn, 2)} / {decimal(stats.ee, 2)}
          </span>
        </div>
      </div>
      <p className="is-caveat">
        参照窗固定为 P 前 60 至 45
        秒，采用同一通带和响应。竖直峰值取绝对值。角度小数便于核算算法，实际分辨能力还受信噪比、拾取误差和窗长影响。
      </p>
      <Instrument analysis={analysis} />
    </>
  )
}
