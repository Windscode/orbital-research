import { useEffect, useState } from 'react'
import { ArrowDownToLine, ArrowRight, RotateCcw } from 'lucide-react'
import { assetUrl } from '../assetUrl'
import { juiceRpwiPaper, juiceSensorsMm } from '../juice/reference'
import { activeStudy, addressing, csv, parse } from './address'
import {
  defaultTrial,
  fmt,
  norm,
  probes,
  product,
  solve,
  sub,
  vector,
  type Solution,
  type Trial,
  type Triple,
} from './field'
import ProbePlate from './ProbePlate'
import './rpwi.css'

const directions = ['X', 'Y', 'Z']
const tasks = [
  '四探针依次成对相减，三条基线跨越整个三维空间。若有通道偏差，三条读数仍能精确拟合。',
  'LP2 不接入。LP1、LP3 和 LP4 围成三角形。第一路应等于后两路之和，垂直于三角形的电场没有投影。',
  'LP3 不接入。LP1、LP2 和 LP4 组成另一个平面。现在前两路电压之和应当等于第三路。',
  '三条通道都比较 LP1 和 LP4，只确定沿这条连线的分量。多读两遍也没有新增方向。',
]
type Update = (patch: Partial<Trial>) => void
type Props = { trial: Trial; result: Solution; update: Update }
function Range({
  value,
  name,
  onChange,
  bias = false,
}: {
  value: number
  name: string
  onChange: (v: number) => void
  bias?: boolean
}) {
  const unit = bias ? '毫伏' : '毫伏每米'
  return (
    <label className="rp-range">
      <span>{name}</span>
      <input
        type="range"
        aria-label={name}
        aria-valuetext={fmt(value, 2) + ' ' + unit}
        value={value}
        min={bias ? -2 : -4}
        max={bias ? 2 : 4}
        step={bias ? 0.1 : 0.25}
        onChange={(e) => onChange(Number(e.currentTarget.value))}
      />
      <output>{fmt(value, bias ? 1 : 2)}</output>
    </label>
  )
}
function Controls({ trial: t, result: r, update }: Props) {
  const { mode, bias } = t
  const res = norm(r.residual)
  const drift = r.drift
  return (
    <div className="rp-controls">
      <h2>选择差分模式</h2>
      <div className="rp-toggle" role="group" aria-label="差分模式">
        {([0, 1, 2, 3] as const).map((k) => (
          <button
            key={k}
            aria-pressed={k === mode}
            onClick={() => update({ mode: k })}
          >
            <small>模式 {k}</small>
            <b>{['三维', '平面 A', '平面 B', '单向'][k]}</b>
          </button>
        ))}
      </div>
      <p className="rp-mode">{tasks[mode]}</p>
      <div className="rp-block">
        <h3>
          设定电场 <small>机体系 · mV/m</small>
        </h3>
        {t.truth.map((v, k) => (
          <Range
            key={k}
            value={v}
            name={'E' + directions[k]}
            onChange={(x) => {
              const truth: Triple = [...t.truth]
              truth[k] = x
              update({ truth })
            }}
          />
        ))}
      </div>
      <div className="rp-block">
        <h3>
          给哪里加偏差？ <small>mV</small>
        </h3>
        <div className="rp-toggle rp-bias" role="group" aria-label="偏差位置">
          {(['none', 'lp1', 'channel'] as const).map((v, k) => (
            <button
              key={v}
              aria-pressed={bias === v}
              onClick={() => update({ bias: v })}
            >
              {['不加偏差', '探针 LP1', '通道 CH 1'][k]}
            </button>
          ))}
        </div>
        {bias !== 'none' && (
          <Range
            name="偏差"
            bias
            value={t.offset}
            onChange={(offset) => update({ offset })}
          />
        )}
        <p>
          {bias === 'none'
            ? '试着给 LP1 加 1 mV，再把同样的偏差移到第一条通道。'
            : bias === 'lp1'
              ? '在差分前给 LP1 的等效读数加偏差，所有用到它的通道一起变。'
              : '在差分后只改变 CH 1，另外两路保留原值。'}
        </p>
      </div>
      <dl className="rp-stats">
        <div>
          <dt>独立方向</dt>
          <dd>
            {r.rank}
            <small> / 3</small>
          </dd>
        </div>
        <div>
          <dt>电压残差</dt>
          <dd>
            {fmt(res, 4)} <small>mV</small>
          </dd>
        </div>
        <div>
          <dt>解的偏移</dt>
          <dd>
            {fmt(drift, 4)} <small>mV/m</small>
          </dd>
        </div>
      </dl>
      <p aria-live="polite" aria-atomic="true" className="rp-diagnosis">
        {res > 1e-9
          ? '三路读数相互矛盾，无法同时满足。偏移量比较加偏差前后的最小范数解。'
          : drift > 1e-9
            ? '残差为零，解却移动了 ' +
              fmt(drift, 4) +
              ' mV/m。仅凭这三路电压查不出该偏差。'
            : r.rank < 3
              ? '读数彼此相符，仍有 ' +
                (3 - r.rank) +
                ' 个方向无法确定。下方可以沿这些方向移动解。'
              : '三条独立基线足以还原设定电场，但没有多余读数用于交叉核对。'}
      </p>
    </div>
  )
}

function Components({ trial: t, result: r, update }: Props) {
  const limit = Math.max(
    4,
    ...[...t.truth, ...r.field, ...r.possible].map((v) =>
      Math.ceil(Math.abs(v)),
    ),
  )
  const left = (x: number) => 50 + (50 * x) / limit + '%'
  const fixed = r.rank === 3
  return (
    <section className="rp-components">
      <div className="rp-story">
        <small>可观测性</small>
        <h2>
          {fixed ? '一个解就能说明仪器准确吗？' : '换一个电场，三路读数不变'}
        </h2>
        {fixed ? (
          <p>
            模式 0
            的三条基线独立。每组三路电压只对应一个解。只要偏差非零，这个唯一的解也会偏离设定值。
          </p>
        ) : (
          <p>
            先取长度最短的解，把测不到的分量暂作零。再沿与所有基线垂直的方向加上一个分量。即使新解远离原解，两者给出的三路电压也完全相同。
          </p>
        )}
        {r.blind.map((v, k) => (
          <div key={k} className="rp-unknown">
            <Range
              name={'自由量 ' + (k + 1)}
              value={t.hidden[k]}
              onChange={(x) => {
                const hidden: [number, number] = [...t.hidden]
                hidden[k] = x
                update({ hidden })
              }}
            />
            <p>单位方向（{vector(v, 4)}），滑块单位 mV/m。</p>
          </div>
        ))}
        {fixed ? (
          <button onClick={() => update({ mode: 1, bias: 'none' })}>
            切到模式 1，找另一组解 <ArrowRight />
          </button>
        ) : (
          <p className="rp-same">
            两解相距 <b>{fmt(norm(r.invisible), 4)} mV/m</b>，预测电压之差为{' '}
            <b>{fmt(norm(r.alternative), 5)} mV</b>。
            {norm(r.residual) > 1e-9 ? '两解有同样的非零残差。' : ''}
          </p>
        )}
      </div>
      <figure className="rp-field">
        <figcaption>
          机体系的三个分量 <small>mV/m</small>
        </figcaption>
        <div className="rp-legend">
          <span>
            <i />
            设定
          </span>
          <span>
            <i />
            最短解
          </span>
          {!fixed && (
            <span>
              <i />
              加自由量
            </span>
          )}
        </div>
        <div className="rp-axis" aria-hidden="true">
          <span>−{limit}</span>
          <span>0</span>
          <span>+{limit}</span>
        </div>
        {directions.map((d, k) => (
          <div className="rp-component" key={d}>
            <strong>E{d}</strong>
            <div>
              {[t.truth, r.field, ...(fixed ? [] : [r.possible])].map(
                (v, n) => (
                  <div key={n} className="rp-bar">
                    <span aria-hidden="true">
                      <i
                        style={{
                          left: left(Math.min(v[k], 0)),
                          width: (Math.abs(v[k]) * 50) / limit + '%',
                        }}
                      />
                      <em style={{ left: left(v[k]) }} />
                    </span>
                    <b
                      aria-label={
                        ['设定', '最短解', '加自由量'][n] +
                        ' E' +
                        d +
                        ' ' +
                        fmt(v[k], 4)
                      }
                    >
                      {fmt(v[k], 4)}
                    </b>
                  </div>
                ),
              )}
            </div>
          </div>
        ))}
        <p>
          最短解与设定值相距 {fmt(r.error, 4)}{' '}
          mV/m。其中即使没有偏差，仅凭这组基线也会遗漏 {fmt(r.loss, 4)} mV/m
          的分量。
        </p>
      </figure>
    </section>
  )
}

function Tables({ result: r, trial: t }: { result: Solution; trial: Trial }) {
  const readings = product(r.rows, r.field)
  return (
    <section className="rp-records">
      <small>回代与原件</small>
      <h2>把解代回每条基线</h2>
      <p>
        把基线长度乘以电场沿基线的有符号分量，得到这路电压。这里直接算点积 ΔUᵢⱼ
        = (rᵢ − rⱼ) · E，极性依论文表
        6。正负端指差分通道的接线约定，不能把等效读数直接当作等离子体空间电势。
      </p>
      <table>
        <caption>模式 {t.mode} · 电压与残差，单位 mV</caption>
        <thead>
          <tr>
            <th scope="col">通道</th>
            <th scope="col">无偏</th>
            <th scope="col">加入偏差</th>
            <th scope="col">回代</th>
            <th scope="col">残差</th>
          </tr>
        </thead>
        <tbody>
          {r.pairs.map(([a, b], k) => (
            <tr key={k}>
              <th scope="row">
                CH {k + 1}{' '}
                <small>
                  LP{a + 1}−{b + 1}
                </small>
              </th>
              {[r.ideal[k], r.measured[k], readings[k], r.residual[k]].map(
                (v, i) => (
                  <td key={i}>{fmt(v, 4)}</td>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
      <p>
        三路同权，残差等于带偏差的读数减去回代值。上方电压残差取三路残差的平方和开方。解的偏移只比较加入偏差前后，结果均取最小范数。
      </p>
      <details>
        <summary>探针坐标与表格中相差的 1 mm</summary>
        <div className="rp-code">
          <div>
            <table>
              <caption>表 5 · 机械参考点，机体系 mm</caption>
              <thead>
                <tr>
                  <th scope="col">测点</th>
                  {directions.map((d) => (
                    <th key={d} scope="col">
                      {d}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {probes.map((p) => (
                  <tr key={p}>
                    <th scope="row">{p}</th>
                    {juiceSensorsMm[p].map((v, j) => (
                      <td key={j}>{fmt(v, 0)}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
            <p>
              用四个整毫米坐标逐项相减。LP2 与 LP3 相差 5303 − (−1849) = 7152
              mm。表 5 的间距也是 7152.0 mm，但同表的 Z 差与表 6 的第二行给出
              7153 mm。
            </p>
          </div>
          <div>
            <h3>把两种取法用在相同的设定电场上</h3>
            <p>
              单独拿模式 0 对比，去掉全部偏差。表 6
              的矩阵和本站机械坐标给出的第二路电压相差{' '}
              <b>{fmt(r.representation * 1000, 2)} μV</b>。改变上面的 EZ
              即可重算。
            </p>
            <p>
              用表 6
              的矩阵生成电压，再用同表只印到四位小数的逆矩阵还原，电场与设定值相距{' '}
              <b>{fmt(norm(sub(r.original, t.truth)) * 1000, 4)} μV/m</b>
              。若改用坐标差构成的矩阵求解，差值为{' '}
              <b>{fmt(norm(sub(r.mismatch, t.truth)) * 1000, 4)} μV/m</b>。
            </p>
            <p>
              表中坐标、差分行与逆矩阵的展示精度有限。这项对照不能测出真实探针位置偏差或在轨仪器精度。
            </p>
          </div>
        </div>
      </details>
      <details>
        <summary>为什么先取最短解？哪些物理效应没有计入？</summary>
        <div className="rp-code">
          <p>
            把三条基线叠成矩阵
            M，按行找出可测方向的一组正交单位向量。把解限制在这些方向里，用 QR
            分解求同权最小二乘解。任何垂直于全部基线的附加分量都会保持拟合电压不变，却让向量变长。自由量滑块演示的正是这些分量。
          </p>
          <p>
            此处假设三路同时采样，米级范围内电场均匀，机械位置可代替有效电学位置。真实观测还受航天器充电、尾流、光电子、通道增益和仪器标定影响。各偏差都是人为注入，图中没有使用
            JUICE 遥测。机械坐标与接线转录自 Wahlund 等（2025）表 5、6，按{' '}
            <a
              href="https://creativecommons.org/licenses/by/4.0/"
              target="_blank"
              rel="noreferrer"
            >
              CC BY 4.0
            </a>{' '}
            使用，图版由本站换轴重绘。
          </p>
        </div>
      </details>
    </section>
  )
}
export default function ProbeStudy() {
  const [trial, set] = useState(() => parse(location.hash))
  const result = solve(trial)
  useEffect(() => {
    const sync = () => {
      if (activeStudy(location.hash)) set(parse(location.hash))
    }
    window.addEventListener('popstate', sync)
    window.addEventListener('hashchange', sync)
    return () => {
      window.removeEventListener('popstate', sync)
      window.removeEventListener('hashchange', sync)
    }
  }, [])
  const update: Update = (patch) => {
    if (!activeStudy(location.hash)) return
    const next = { ...trial, ...patch }
    set(next)
    history.replaceState(history.state, '', addressing(next))
  }
  const props = { trial, result, update }
  return (
    <article className="rp-lab">
      <header className="rp-header">
        <div>
          <small>JUICE · RPWI　/　朗缪尔探针</small>
          <h1>三路电压，能测出几个方向？</h1>
          <p>用木星冰卫星探测器的四个探针位置和合成电压，还原三维电场。</p>
        </div>
        <button onClick={() => update(defaultTrial)}>
          <RotateCcw /> 恢复初值
        </button>
      </header>
      <div className="rp-board">
        <ProbePlate
          trial={trial}
          result={result}
          select={(channel) => update({ channel, probe: null })}
          pick={(probe) => update({ probe })}
        />
        <Controls {...props} />
      </div>
      <Components {...props} />
      <Tables result={result} trial={trial} />
      <nav className="rp-notes" aria-label="探针复算与来源">
        <a
          href={'data:text/csv;charset=utf-8,' + encodeURIComponent(csv(trial))}
          download="rpwi-synthetic.csv"
        >
          <ArrowDownToLine />
          本组计算 CSV
        </a>
        <a href={assetUrl('/repro/rpwi_geometry.py')} download>
          <ArrowDownToLine />
          Python 复算
        </a>
        <a href={juiceRpwiPaper} rel="noreferrer" target="_blank">
          仪器论文表 5、6 <ArrowRight />
        </a>
        <a href="#/vehicles?exhibit=scale&pair=landsat-1,juice">
          两翼有多宽 <ArrowRight />
        </a>
        <a href="#/research?guide=vectors">
          连读观测与坐标系 <ArrowRight />
        </a>
      </nav>
    </article>
  )
}
