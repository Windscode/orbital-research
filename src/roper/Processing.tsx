import { start, stepNs, width } from './archive'
import { depthAt, frequencies, light, sampleAt, windowAt } from './signal'
import { type Controls, type Experiment, sign, plus } from './Radargram'

function Pulse({ p, v }: Pick<Controls, 'p' | 'v'>) {
  const ref = p.ref
  const lag = p.offsets[v.index],
    record = p.line.records[v.index]
  const offset = v.aligned ? lag : 0
  const y = (a: number) => Math.max(7, Math.min(139, 75 - 150 * a))
  const x = (i: number) => 20 + (i - 72) * 11.9
  const path = (f: (index: number) => number) =>
    Array.from(
      { length: 33 },
      (_, i) => (i ? 'L' : 'M') + x(i + 72).toFixed(1) + ' ' + y(f(i + 72)).toFixed(2),
    ).join(' ')
  const value = (i: number) => p.raw[v.index * width + i - offset]
  return (
    <svg
      viewBox="0 0 424 172"
      role="img"
      aria-label={
        '第 22 火星日的参考归一实部峰位为 86。原记录 ' +
        record.record +
        ' 的峰位为 ' +
        (86 - lag) +
        '，按当前设置显示在 ' +
        (86 - lag + offset) +
        '。'
      }
    >
      <path d="M20 75H401" stroke="#a5b4b5" strokeDasharray="3 3" />
      {[72, 80, 88, 96, 104].map((i) => (
        <g key={i}>
          <path d={'M' + x(i) + ' 15V138'} stroke="#d1dcdc" />
          <text x={x(i)} y={160} textAnchor="middle">
            {i}
          </text>
        </g>
      ))}
      <path d={'M' + x(86) + ' 12V138'} stroke="#799695" strokeDasharray="2 2" />
      <path d={path((i) => ref[i])} stroke="#1a6f77" fill="none" strokeWidth="2.5" />
      <path
        d={path(value)}
        stroke="#a84b24"
        fill="none"
        strokeWidth="2"
        strokeDasharray="4 3"
      />
      <circle
        r="3.3"
        fill="#a84b24"
        cx={x(86 - lag + offset)}
        cy={y(value(86 - lag + offset))}
      />
    </svg>
  )
}

function FilterFigure() {
  const x = (f: number) => 20 + 3.8 * f,
    y = (w: number) => 135 - 117 * w
  return (
    <svg
      viewBox="0 0 424 172"
      role="img"
      aria-label="两条对称余弦过渡窗。论文的全通段为 50 到 70 MHz，程序参数将上限延至 80 MHz。"
    >
      <rect x={x(15)} y={13} width={x(95) - x(15)} height={122} fill="#e7efed" />
      {[0, 20, 40, 60, 80, 100].map((i) => (
        <g key={i}>
          <path d={'M' + x(i) + ' 13V135'} stroke="#c0cece" />
          <text x={x(i)} y={160} textAnchor="middle">
            {i}
          </text>
        </g>
      ))}
      <path d="M20 135H400M20 18H400" stroke="#9cafaf" strokeDasharray="2 3" />
      {(['paper', 'code'] as const).map((kind) => (
        <g key={kind}>
          <path
            d={Array.from(
              { length: 401 },
              (_, i) =>
                (i ? 'L' : 'M') +
                x(i / 4).toFixed(2) +
                ' ' +
                y(windowAt(i / 4, kind)).toFixed(2),
            ).join(' ')}
            stroke={kind === 'paper' ? '#1a6f77' : '#a84b24'}
            fill="none"
            strokeWidth="2.5"
            strokeDasharray={kind === 'code' ? '5 3' : undefined}
          />
          {frequencies[kind].map((f) => (
            <circle
              key={f}
              cx={x(f)}
              cy={y(windowAt(f, kind))}
              r="3"
              fill={kind === 'paper' ? '#1a6f77' : '#a84b24'}
            />
          ))}
        </g>
      ))}
    </svg>
  )
}

export function Processing({ p, v, wave, change }: Experiment) {
  const row = p.line.records[v.index]
  const lag = p.offsets[v.index],
    shown = v.aligned ? lag : 0
  const q = (a: Float64Array) => sampleAt(a, v.index, v.sample) * 1e6
  const c = wave.metrics.find((t) => v.sample >= t.lo && v.sample < t.hi)!
  const centered = depthAt(v.sample, v.epsilon, v.delay)
  return (
    <section className="rp-analysis" aria-labelledby="rp-process">
      <div className="rp-heading">
        <h2 id="rp-process">同一道回波，改动哪一步？</h2>
        <p>
          单独改变一个处理条件，回到剖面查看差异。下表的两个带通版本始终共用同样的对齐、归一化和背景设置。
        </p>
      </div>
      <div className="rp-pair">
        <div>
          <small>01　/　对齐 · 道内样点索引</small>
          <h3>峰值落在第几个样点？</h3>
          <Pulse p={p} v={v} />
          <div className="rp-key">
            <span>实线 · Sol 22 参考道</span>
            <span>虚线 · 记录 {row.record}</span>
          </div>
          <div className="rp-band" role="group" aria-label="互相关对齐">
            <button aria-pressed={!v.aligned} onClick={() => change({ aligned: false })}>
              保留原位置
            </button>
            <button aria-pressed={v.aligned} onClick={() => change({ aligned: true })}>
              互相关对齐
            </button>
          </div>
          <p>
            取每道前 500 点，在 ±100 个样点内搜索绝对互相关峰。Sol {v.sol} 的 {p.n} 道全部
            {lag ? '向右移 1 点即可对齐' : '无需移动'}。上图先比较实部形状，只作单位范数缩放。
          </p>
          <p>
            当前样点 {v.sample} 来自原数组的索引 <b>{v.sample - shown}</b>。
            {lag
              ? '若保持同一峰位，校正前后走时相差 2.5 ns。'
              : '切换到 Sol 288 再关掉对齐，可看到一格偏移。'}{' '}
            强峰可以作为计时参照，不能直接标作地表。
          </p>
        </div>
        <div>
          <small>02　/　带通 · 频率 MHz</small>
          <h3>两套频率拐点</h3>
          <FilterFigure />
          <div className="rp-key">
            <span>实线 · 论文</span>
            <span>虚线 · 代码 v1</span>
          </div>
          <div className="rp-corners">
            <span>论文　15 / 50 / 70 / 95</span>
            <span>代码　20 / 50 / 80 / 100</span>
          </div>
          <p>
            阴影为仪器 15–95 MHz
            的工作频带。两组参数来自同一篇论文的正文和配套代码。它们只改变保留哪些频率，窗函数延至
            100 MHz 也不会增加仪器带宽。
          </p>
          <p>
            统一采用对称余弦过渡和 8192 点 FFT。当前样点换用代码拐点后，归一幅值由{' '}
            <b>{sign(q(wave.paper))}</b> 变为 <b>{sign(q(wave.code))}</b>，差{' '}
            <b>{plus(q(wave.diff))} ×10⁻⁶</b>。三项均按百万分之一读数。
          </p>
        </div>
      </div>
      <div className="rp-pair rp-proc">
        <div>
          <small>03　/　归一与背景</small>
          <h3>强直达波会遮住什么？</h3>
          <div className="rp-band" role="group" aria-label="逐道归一">
            <button aria-pressed={!v.projection} onClick={() => change({ projection: false })}>
              单位范数
            </button>
            <button aria-pressed={v.projection} onClick={() => change({ projection: true })}>
              向参考道投影
            </button>
          </div>
          <p>
            {v.projection
              ? '按正文对参考波形求投影系数，再除以参考道范数。当前道在单位范数结果上乘 ' +
                row.scale[v.aligned ? 4 : 3].toFixed(6) +
                '。'
              : '按 v1 代码，以全长 6000 个实数的平方和开方作除数。每道能量调成一致后，形状的差异更显眼。'}
          </p>
          <div className="rp-band" role="group" aria-label="去背景设置">
            <button aria-pressed={!v.background} onClick={() => change({ background: false })}>
              保留背景
            </button>
            <button aria-pressed={v.background} onClick={() => change({ background: true })}>
              减 30 道均值
            </button>
          </div>
          <p>
            {v.background
              ? '以当前道前 15 道、当前道和后 14 道作局部背景，靠近两端时平移整个窗口。若反射界面近乎水平，真实信号也会被减弱。'
              : '相邻各道都会出现的强波留在图中。此时对比增强的条纹不宜直接解释为连续地层。'}
          </p>
        </div>
        <div>
          <small>04　/　整段测线 · 增益前</small>
          <h3>改变滤波参数的影响有多大？</h3>
          <table className="rp-table">
            <caption>各窗内的均方根幅值，单位 ×10⁻⁶</caption>
            <thead>
              <tr>
                <th scope="col">窗 / ns</th>
                <th scope="col">论文</th>
                <th scope="col">代码</th>
                <th scope="col">相对差</th>
              </tr>
            </thead>
            <tbody>
              {wave.metrics.map((z) => (
                <tr key={z.lo} className={z === c ? 'rp-active' : ''}>
                  <th scope="row">
                    {(z.lo - start) * stepNs}–{(z.hi - start) * stepNs}
                  </th>
                  <td>{(z.a * 1e6).toFixed(2)}</td>
                  <td>{(z.b * 1e6).toFixed(2)}</td>
                  <td>{(z.relative * 100).toFixed(2)}%</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p>
            相对差取两幅剖面逐点相减后的均方根，除以论文窗的均方根。即使两列总强度接近，同一位置的幅值仍可能不同。
          </p>
          <p>
            着色行覆盖所选样点。三个窗口都用固定的 212.5 ns
            时零，左闭右开。下方试调时零只改变走时刻度和深度换算。
          </p>
        </div>
      </div>
      <div className="rp-depth">
        <div>
          <small>05　/　传播假设</small>
          <h2>把双程走时换成深度</h2>
          <p>
            假设地下均匀、反射近似垂直，并把收发端视作地面同一点。取相对介电常数 εᵣ，传播速度为
            c / √εᵣ。双程距离除以二，得到该样点的等效深度。
          </p>
          <div className="rp-formula">
            <b>{centered.depth === null ? '没有正走时' : centered.depth.toFixed(2) + ' m'}</b>
            <span>
              {centered.depth === null
                ? '所选样点不晚于假定时零。'
                : centered.speed.toFixed(5) + ' m/ns × ' + sign(centered.t, 1) + ' ns ÷ 2'}
            </span>
          </div>
          <p>
            在当前介电假设下，一个样点对应约 {centered.increment.toFixed(3)}{' '}
            m。采样间隔与可分开的最小地层厚度是两个量。带宽、介质损耗和波形重叠都会限制分辨率。
          </p>
        </div>
        <div>
          <label className="rp-kicker" htmlFor="rp-eps">
            相对介电常数 εᵣ<b>{v.epsilon.toFixed(1)}</b>
          </label>
          <input
            id="rp-eps"
            type="range"
            min="2"
            max="8"
            step=".1"
            value={v.epsilon}
            onChange={(e) => change({ epsilon: +e.target.value })}
          />
          <div className="rp-ticks">
            <span>2.0</span>
            <button onClick={() => change({ epsilon: 4.4 })}>论文假设 4.4</button>
            <span>8.0</span>
          </div>
          <label className="rp-kicker" htmlFor="rp-delay">
            假定时零<b>{((start + v.delay) * stepNs).toFixed(1)} ns</b>
          </label>
          <input
            id="rp-delay"
            type="range"
            min="-8"
            max="8"
            value={v.delay}
            aria-valuetext={((start + v.delay) * stepNs).toFixed(1) + ' 纳秒'}
            onChange={(e) => change({ delay: +e.target.value })}
          />
          <div className="rp-ticks">
            <span>−20 ns</span>
            <button onClick={() => change({ delay: 0 })}>系统值 212.5 ns</button>
            <span>+20 ns</span>
          </div>
          <p>
            两根低频天线实际相距 1.034 m。空气中横跨该间距约需 {(1.034 / light).toFixed(2)}{' '}
            ns。这里只作尺度比较，没有扣除空气段或另作天线相位中心校正。
          </p>
        </div>
      </div>
    </section>
  )
}
