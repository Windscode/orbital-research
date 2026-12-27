import { useEffect, useMemo, useState } from 'react'
import {
  ArrowDownToLine,
  ArrowUpRight,
  ChevronRight,
  Crosshair,
} from 'lucide-react'
import AssetDownload from '../AssetDownload'
import { assetUrl } from '../assetUrl'
import { BenchActions } from '../relay/BenchControls'
import { baseline, recordSize, type Site } from '../relay/ground'
import {
  canUpdate,
  experimentAddress,
  parseThermal,
  receptionAddress,
} from './address'
import {
  conductances,
  defaults,
  fitAt,
  invert,
  observations,
  receive,
  recordsCsv,
  type Settings,
  type Row,
  type Result,
} from './thermal'
import { SolutionPlot, Thermogram } from './Plots'
import '../relay/bench.css'
import './inference.css'

type Update = (patch: Partial<Settings>) => void
const sites: [string, Site][] = [
  ['基准站', baseline],
  ['高塔', { ...baseline, mast: 36 }],
  ['慢速', { ...baseline, rate: 64 }],
  ['断电 3 秒', { ...baseline, interrupt: true }],
]
const sameSite = (a: Site, b: Site) =>
  a.mast === b.mast &&
  a.rate === b.rate &&
  a.mask === b.mask &&
  a.interrupt === b.interrupt
const short = (v: number) => v.toFixed(2)
const limits = (lo: number, hi: number) =>
  lo === hi ? short(lo) : short(lo) + '–' + short(hi)
function ranges(r: Result | null) {
  return r?.bands.length
    ? r.bands.map((b) => limits(b.gMin, b.gMax)).join('、') + ' W/K'
    : r
      ? '没有可行档'
      : '未选读数'
}
function explain(result: Result, clock: Settings['clock'], q: Settings['q']) {
  if (!result.count)
    return (
      '没有一组参数能同时解释这些温度。最小的最大偏差仍有 ' +
      result.best.error.toFixed(4) +
      ' K，超过半格 ' +
      q / 2 +
      ' K。' +
      (clock === 'received'
        ? '换回采样时刻再试。'
        : '检查温度、时刻和模型假设。')
    )
  if (clock === 'received')
    return '把收齐时刻当成采样时刻，这些温度依然能被拟合。把两种时刻的热导范围对照一下。'
  if (result.bands.length > 1)
    return (
      '可行热导分成 ' +
      result.bands.length +
      ' 段。两段之间的热导找不到同一个功率解释全部读数。选择 A + B 检查另一侧的温度。'
    )
  if (result.count === conductances.length)
    return '每一档热导都能找到功率来解释读数。试着再选一份关机后的记录。'
  if (result.count === 1)
    return '当前网格只剩一个可行点。相邻两档相距 0.01 W/K，更细的网格可能找到其他解。'
  return (
    '仍有 ' +
    result.count +
    ' 档热导可以解释读数。下方可对照两种时钟，或试着细化温度分度。'
  )
}
function Selector<T extends string | number>({
  label,
  value,
  choices,
  pick,
}: {
  label: string
  value: T
  choices: readonly (readonly [T, string])[]
  pick: (v: T) => void
}) {
  return (
    <div role="group" aria-label={label} className="ti-selector">
      <span>{label}</span>
      <div>
        {choices.map(([v, title]) => (
          <button key={v} aria-pressed={v === value} onClick={() => pick(v)}>
            {title}
          </button>
        ))}
      </div>
    </div>
  )
}
function Packets({
  state,
  update,
  rows,
  used,
}: {
  state: Settings
  update: Update
  rows: Row[]
  used: number[]
}) {
  const packets = state.packets
  function select(id: number) {
    const current = packets ?? used
    update({
      packets: current.includes(id)
        ? current.filter((i) => i !== id)
        : [...current, id].sort((a, b) => a - b),
    })
  }
  return (
    <section className="ti-received" aria-label="选择温度记录">
      <header>
        <h3>地面收齐 {rows.filter((r) => r.values).length} / 8</h3>
        <div>
          <button
            onClick={() => update({ packets: [4] })}
            aria-pressed={packets?.join('') === '4'}
          >
            只用第 4 包
          </button>
          <button
            onClick={() => update({ packets: [4, 6] })}
            aria-pressed={packets?.join('') === '46'}
          >
            第 4、6 包
          </button>
          <button
            onClick={() => update({ packets: null })}
            aria-pressed={packets === null}
          >
            全部收齐的包
          </button>
        </div>
      </header>
      <div className="ti-packets">
        {rows.map((row) => (
          <button
            key={row.id}
            type="button"
            aria-pressed={used.includes(row.id)}
            disabled={!row.values}
            onClick={() => select(row.id)}
            aria-label={
              '第 ' +
              row.id +
              ' 包，采样 ' +
              row.sample +
              ' 秒，' +
              (row.values
                ? '收齐 ' +
                  row.received +
                  ' 秒，A ' +
                  row.values.A +
                  ' K，B ' +
                  row.values.B +
                  ' K'
                : '未收齐')
            }
          >
            <span>
              <i /> 0{row.id}
            </span>
            <strong>{row.sample} s</strong>
            <small>
              {row.received !== null
                ? '收到 ' + row.received.toFixed(1) + ' s'
                : row.dropped
                  ? '未入队'
                  : row.sent
                    ? '只收到一部分'
                    : '未送达'}
            </small>
            <b>{row.values ? row.values.A.toFixed(1) + ' K' : '—'}</b>
            {state.channels === 'AB' && (
              <b>{row.values ? row.values.B.toFixed(1) + ' K' : '—'}</b>
            )}
          </button>
        ))}
      </div>
      <div className="ti-note">
        <p>
          上方大字为采样时刻。点击已收齐的包加入或移出拟合。
          {state.channels === 'A'
            ? '当前只用加热端 A。'
            : '温度依次为 A、B 两端。'}
        </p>
        <a href={receptionAddress(state, 8, 36)}>
          在接收台核对字节 <ArrowUpRight size={14} />
        </a>
      </div>
    </section>
  )
}
function ClockCheck({
  sample,
  received,
  clock,
  update,
  used,
  rows,
}: {
  sample: Result | null
  received: Result | null
  clock: Settings['clock']
  update: Update
  used: number[]
  rows: Row[]
}) {
  const chosen =
    rows.find((r) => r.id === 4 && used.includes(4)) ??
    rows.find((r) => used.includes(r.id))
  return (
    <section className="ti-clocks">
      <div>
        <h3>能拟合就说明时间对了吗？</h3>
        <p>
          {chosen && chosen.received !== null
            ? '第 ' +
              chosen.id +
              ' 包在 ' +
              chosen.sample +
              ' 秒测温，在 ' +
              chosen.received.toFixed(1) +
              ' 秒收齐，晚了 ' +
              (chosen.received - chosen.sample).toFixed(1) +
              ' 秒。'
            : '先选择一份完整记录。'}
          接收队列改变数据到达地面的时刻，传感器的读数仍属于采样那一刻。
        </p>
        <button
          onClick={() =>
            update({
              site: baseline,
              packets: [4],
              channels: 'AB',
              q: 0.5,
              clock: 'received',
            })
          }
        >
          试一次能拟合的错时刻 <ChevronRight size={15} />
        </button>
      </div>
      <div role="group" aria-label="两种时间解释">
        {(['sample', 'received'] as const).map((c) => {
          const r = c === 'sample' ? sample : received
          return (
            <button
              aria-pressed={c === clock}
              key={c}
              onClick={() => update({ clock: c })}
            >
              <span>{c === 'sample' ? '用采样时刻' : '误用收齐时刻'}</span>
              <strong>{ranges(r)}</strong>
              <small>
                {r
                  ? '最小最大偏差 ' + r.best.error.toFixed(4) + ' K'
                  : '没有读数'}
              </small>
            </button>
          )
        })}
      </div>
    </section>
  )
}

function Methods({
  rows,
  state,
  used,
}: {
  rows: Row[]
  state: Settings
  used: number[]
}) {
  return (
    <div className="ti-method">
      <details>
        <summary>逐包检查采样、收齐与温度</summary>
        <div
          role="region"
          tabIndex={0}
          aria-label="地面温度包记录"
          className="ti-sheet"
        >
          <table>
            <thead>
              <tr>
                {[
                  '包',
                  '采样 / s',
                  '收齐 / s',
                  '延后 / s',
                  '实收 / B',
                  'A / K',
                  'B / K',
                  '纳入',
                ].map((label) => (
                  <th scope="col" key={label}>
                    {label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <th scope="row">
                    <a href={receptionAddress(state, r.id, r.received ?? 36)}>
                      {r.id} ↗
                    </a>
                  </th>
                  <td>{r.sample}</td>
                  <td>{r.received?.toFixed(1) ?? '—'}</td>
                  <td>
                    {r.received === null
                      ? '—'
                      : (r.received - r.sample).toFixed(1)}
                  </td>
                  <td>{r.sent.toLocaleString('en-US')}</td>
                  <td>{r.values?.A.toFixed(1) ?? '—'}</td>
                  <td>{r.values?.B.toFixed(1) ?? '—'}</td>
                  <td>{used.includes(r.id) ? state.channels : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p>
          每包 {recordSize.toLocaleString('en-US')}{' '}
          字节。两路温度只是包内的两个假设字段。发射机断电只改变传输，飞行器上的加热和采样按原计划继续。未收齐时只记字节数，两个温度都留空。
        </p>
      </details>
      <details>
        <summary>查看合成输入、推导和独立复算</summary>
        <h4>用总能量与温差分别求解</h4>
        <p>
          两端初温均为 300 K，各有热容 C = 50 J/K。A 端以 P = 80 W 加热 18
          秒，热导 G = 2 W/K。之后两端只相互换热。设 u 为 t 与 18
          秒中较小者，温升平均值为 Pu/(2C)。
        </p>
        <p className="ti-equation">
          T<sub>A</sub> − T<sub>B</sub> = P/(2G) × [1 − exp(−2Gu/C)] × exp[−2G(t
          − u)/C]
        </p>
        <p>
          两端温度等于初温加平均温升，再分别加、减一半温差。前 18 秒 A
          端更热，停止加热后总储能保持 1,440 J，温差以 12.5
          秒为时间常数衰减。这里不含对外辐射、仪表延迟、偏置或随机噪声。
        </p>
        <h4>用每个读数约束功率</h4>
        <p>
          固定一档热导，用 1 W 求每个时刻、每个测点的响应 f，单位为
          K/W。读数温升 d 经过四舍五入，允许模型温升在 d ± q/2 之内，q
          是温度分度。将两端除以正数 f，得到功率区间。将所有区间与 40 至 120 W
          取交集。两条分界都计入，这是一项保守的相容性判定。
        </p>
        <p>
          热导从 0.10 到 8.00 W/K 每隔 0.01 计算一档，共 791
          档。图中用线连接相邻档，断开的部分不作插值。每段功率范围只给出上下限，热导与功率仍须配对。虚线选择令各读数中最大绝对偏差最小的功率。没有可行参数时仍保留这条曲线供排查。该范围不表示统计置信度。
        </p>
        <p>
          网页按解析式生成温度，独立 Python
          脚本按四阶龙格–库塔法积分，并用二分法复核最小偏差。脚本附基准站的 60
          组时钟、分度、测点与包组合。自选站点的收齐时间另由接收实验计算。
        </p>
        <div className="ti-files">
          <AssetDownload href={assetUrl('/repro/thermal_inference.py')}>
            <ArrowDownToLine size={15} /> Python 复算
          </AssetDownload>
          <AssetDownload
            href={assetUrl('/data/thermal-inference/control.json')}
          >
            <ArrowDownToLine size={15} /> 60 组对照
          </AssetDownload>
          <a
            href="https://github.com/Windscode/orbital-research/blob/main/docs/THERMAL_INFERENCE_V29.md"
            target="_blank"
            rel="noreferrer"
          >
            复算笔记 ↗
          </a>
        </div>
      </details>
      <details>
        <summary>与 AerospaceSimUE 的关系和参考资料</summary>
        <p>
          核对了个人工程中的热网络更新与地面收件处理。热连接两端的交换功率符号相反，记录器和接收端也有各自的状态。这里把这两个问题接在一起，独立编写一项反演练习。输入、测点和热导搜索都属网站算例，未调用
          UE 或使用私人试飞记录。
        </p>
        <p>
          G 是两节点间等效热导，单位 W/K。材料导热系数的单位是
          W/(m·K)。接触压力、夹层和几何都会改变等效热导，不能据一个拟合值直接判断表面粗糙度。
        </p>
        <div className="ti-files">
          <a
            href="https://ecss.nl/item/?glossary_id=145"
            target="_blank"
            rel="noreferrer"
          >
            ECSS · 热数学模型 ↗
          </a>
          <a
            href="https://www.nasa.gov/smallsat-institute/sst-soa/thermal-control/"
            target="_blank"
            rel="noreferrer"
          >
            NASA · 接触热导 §7.2.3 ↗
          </a>
          <a
            href="https://www.bipm.org/documents/20126/2071204/JCGM_100_2008_E.pdf/cb0ef43f-baa5-11cf-3f85-4dcd86f77bd6#page=76"
            target="_blank"
            rel="noreferrer"
          >
            JCGM · 数字示值分辨力 F.2.2.1 ↗
          </a>
        </div>
      </details>
    </div>
  )
}

export default function ThermalInference() {
  const [state, change] = useState(() => parseThermal(location.hash))
  useEffect(() => {
    const restore = () => {
      if (canUpdate(location.hash)) change(parseThermal(location.hash))
    }
    window.addEventListener('hashchange', restore)
    return () => window.removeEventListener('hashchange', restore)
  }, [])
  const update: Update = (patch) => {
    const next = { ...state, probe: null, ...patch }
    if (canUpdate(location.hash))
      history.replaceState(history.state, '', experimentAddress(next))
    change(next)
  }
  const { site, q, channels, packets, clock } = state
  const rows = useMemo(() => receive(site, q), [site, q])
  const clocks = useMemo(() => {
    const solve = (mode: Settings['clock']) => {
      const data = observations(rows, { channels, packets, clock: mode })
      return { data, result: invert(data, q) }
    }
    return { sample: solve('sample'), received: solve('received') }
  }, [rows, q, channels, packets])
  const { data, result } = clocks[clock]
  const used = data.filter((d) => d.sensor === 'A').map((d) => d.packet)
  const fit = result ? fitAt(result, state.probe) : null
  const station = sites.findIndex((s) => sameSite(s[1], site))
  return (
    <section className="ti-lab" aria-labelledby="ti-title">
      <header className="ti-intro">
        <div>
          <span>热控与遥测　/　独立合成实验</span>
          <h2 id="ti-title">只凭温度，能反推出热导吗？</h2>
          <p>
            相连的两块材料，只有 A 端加热。18
            秒后关闭热源。试着用关机前后各一份记录，同时推断加热功率和两端热导。
          </p>
        </div>
        <BenchActions
          href={experimentAddress(state)}
          reset={() => update(defaults)}
          makeCsv={() => recordsCsv(rows, state)}
          name="thermal-received"
        />
      </header>
      <div className="ti-controls">
        <Selector
          label="温度通道"
          choices={
            [
              ['A', '只用 A'],
              ['AB', 'A + B'],
            ] as const
          }
          value={channels}
          pick={(channels) => update({ channels })}
        />
        <Selector
          label="时刻"
          choices={
            [
              ['sample', '采样'],
              ['received', '收齐'],
            ] as const
          }
          value={clock}
          pick={(clock) => update({ clock })}
        />
        <Selector
          label="分度"
          choices={
            [
              [0.1, '0.1 K'],
              [0.5, '0.5 K'],
              [1, '1 K'],
            ] as const
          }
          value={q}
          pick={(q) => update({ q })}
        />
      </div>
      <div className="ti-pair">
        <Thermogram fit={fit} rows={rows} data={data} state={state} />
        {result && fit ? (
          <SolutionPlot
            result={result}
            fit={fit}
            probe={(probe) => update({ probe })}
          />
        ) : (
          <p role="status" className="ti-empty">
            {rows.some((r) => r.values)
              ? '所选包里没有可用读数。请在下方选择已收齐的包。'
              : '本次没有收齐任何记录。试着换回基准站。'}
          </p>
        )}
      </div>
      {result && fit && (
        <>
          <div className="ti-count" role="status">
            <strong>
              {result.count} <small>/ 791 档可行</small>
            </strong>
            <p>{explain(result, clock, q)}</p>
          </div>
          <div className="ti-bands">
            {result.bands.map((b, i) => (
              <button
                key={b.gMin}
                onClick={() =>
                  update({
                    probe: b.part[Math.floor((b.part.length - 1) / 2)].g,
                  })
                }
                aria-pressed={fit.g >= b.gMin && fit.g <= b.gMax}
              >
                <span>
                  {result.bands.length > 1
                    ? '第 ' + (i + 1) + ' 段'
                    : '可行范围'}
                  　·　{b.part.length} 档
                </span>
                <strong>{limits(b.gMin, b.gMax)} W/K</strong>
                <small>功率上下限 {limits(b.pMin, b.pMax)} W</small>
              </button>
            ))}
            <div className="ti-inspect">
              <span>
                当前试算　·　
                {fit.feasible ? '符合全部读数' : '超出分度允许范围'}
              </span>
              <strong>
                {short(fit.g)} W/K　{short(fit.power)} W
              </strong>
              <small>
                最大偏差 {fit.error.toFixed(4)} K　允许 ±{q / 2} K
              </small>
              <button
                type="button"
                onClick={() => update({ probe: null })}
                title="回到全网格中偏差最小的一组"
                aria-label="回到偏差最小的一组"
              >
                <Crosshair size={18} />
              </button>
            </div>
          </div>
        </>
      )}
      <Packets rows={rows} state={state} update={update} used={used} />
      <div className="ti-station">
        <Selector
          label="过站条件"
          choices={sites.map(([title], i) => [i, title] as const)}
          value={station}
          pick={(i) => update({ site: sites[i][1] })}
        />
        <p>
          {station < 0 ? '来自接收台　' : ''}
          {site.mast} m　/{'　'}
          {site.mask}°　/　{site.rate} kbit/s
          {site.interrupt ? '　/　16–19 秒断电' : ''}
        </p>
      </div>
      <ClockCheck
        sample={clocks.sample.result}
        received={clocks.received.result}
        {...{ clock, update, used, rows }}
      />
      <Methods {...{ rows, state, used }} />
      <nav className="ti-files" aria-label="相关入口">
        <a href="#/project?section=architecture-study&stage=heat">
          检查热量平衡 <ArrowUpRight size={15} />
        </a>
        <a href="#/knowledge?read=lesson%2Fobservability">
          参数可辨识性 <ArrowUpRight size={15} />
        </a>
        <a href="#/project?section=recording-comparison">
          对读三代板卡归档 <ArrowUpRight size={15} />
        </a>
      </nav>
    </section>
  )
}
