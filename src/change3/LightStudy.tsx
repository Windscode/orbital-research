import { ChevronLeft, ChevronRight } from 'lucide-react'
import { calibrate, driftExample, type Calibration, type Controls } from './optics'

type Measures = ReturnType<typeof calibrate>
function Chart({
  measures: { rows, mean },
  run,
  select,
}: {
  measures: Measures
  run: number
  select: (i: number) => void
}) {
  const scale = (n: number) => 157 + (n - 17.1) * 405
  return (
    <div className="ce3-plate ce3-phot">
      <div className="ce3-legend">
        <span>
          <i />
          逐组零点
        </span>
        <span>
          <i />
          15 组均值
        </span>
        <span>单位　等</span>
      </div>
      <svg
        viewBox="0 0 514 508"
        role="img"
        aria-label={
          '七颗标准星的十五组零点，按表三顺序排列。均值 ' +
          mean.toFixed(3) +
          ' 等，短线表示单组仪器星等的误差。'
        }
      >
        <text x="12" y="26" fill="#c1d8df" fontSize="16">
          组
        </text>
        <text x="55" y="26" fill="#c1d8df" fontSize="16">
          HD 编号
        </text>
        {[17.1, 17.3, 17.5, 17.7, 17.9].map((n) => (
          <g key={n}>
            <text x={scale(n)} y={26} fill="#b5d0d7" fontSize="17" textAnchor="middle">
              {n.toFixed(1)}
            </text>
            <path d={'M' + scale(n) + ' 36V490'} stroke="#446273" strokeWidth={1} />
          </g>
        ))}
        {rows.map(({ star: { hd }, number, zp, scatter }, index) => {
          const active = run === number,
            y = index * 30 + 53
          const x = scale(zp),
            lo = scale(zp - scatter),
            hi = scale(zp + scatter)
          return (
            <g
              className="ce3-target"
              key={number}
              transform={'translate(0 ' + y + ')'}
              onClick={() => select(number)}
            >
              <rect width="514" y="-15" height="30" fill={active ? '#34556b' : 'transparent'} />
              {index > 0 && rows[index - 1].star.hd !== hd && (
                <path d="M0-15H514" stroke="#34515e" />
              )}
              <g fill={active ? '#ffcf92' : '#d3e3ec'} fontSize="17">
                <text x={13} y={6}>
                  {String(number).padStart(2, '0')}
                </text>
                <text x={55} y={6}>
                  {hd}
                </text>
              </g>
              <path
                d={'M' + lo + ' -4v8m0-4H' + hi + 'm0-4v8'}
                fill="none"
                stroke="#abe2df"
                strokeWidth={1.6}
              />
              <circle cx={x} cy={0} r={active ? 6 : 4} fill="#77e6d9" />
              {active && <circle cx={x} cy={0} r={11} stroke="#ecfff9" fill="none" />}
            </g>
          )
        })}
        <path
          d={'M' + scale(mean) + ' 33V491'}
          strokeDasharray="5 4"
          stroke="#f7bd71"
          strokeWidth={2}
          pointerEvents="none"
        />
      </svg>
      <div className="ce3-plate-foot">
        按表 3 顺序排列。线段只含单组仪器星等的误差，未计入星谱模型的不确定度。
      </div>
    </div>
  )
}

function Drift({ c, state, change }: { c: Calibration } & Controls) {
  const row = c.runs[state.run - 1]
  const star = c.stars[row.star]
  const single = row.single[c.exposures.indexOf(state.exp)]
  const group = row.group[c.minutes.indexOf(state.span)]
  const { amplitudes, leak } = driftExample(group)
  return (
    <section className="ce3-drift">
      <div>
        <small>星像移动　/　HD {star.hd}</small>
        <h2>一次曝光很短，一组照片却能分出杂散光</h2>
        <p>
          转镜相对月面固定，星像随月球自转逐渐离开原来的像元，仪器内部分杂散光图样却相对稳定。处理某一帧时，团队用同组其余帧的逐像元中值估计背景。
        </p>
        <p>
          把 {row.date} 的 <b>12:00 UTC 作为试算起点</b>，以每像元 4.76″
          换算角移。论文只给日期和 2 至 10
          秒的曝光范围，单组实际的起止时刻、曝光时长及帧数不详。这里固定恒星的 J2000
          方向，不恢复当时的图像。
        </p>
        <p>
          若改在同一 UTC 日内每隔 3 小时开始，共取 8 次，30 分钟的位移介于{' '}
          {row.day[0].toFixed(3)} 和 {row.day[1].toFixed(3)} 像元。
        </p>
      </div>
      <div className="ce3-drift-box">
        <div className="ce3-window">
          <span>曝光 / 秒</span>
          <b>{single.toFixed(3)} 像元</b>
        </div>
        <div className="ce3-choose" role="group" aria-label="假设曝光秒数">
          {c.exposures.map((exp) => (
            <button key={exp} aria-pressed={state.exp === exp} onClick={() => change({ exp })}>
              {exp}
            </button>
          ))}
        </div>
        <div className="ce3-window">
          <span>整组 / 分钟</span>
          <b>{group.toFixed(2)} 像元</b>
        </div>
        <div className="ce3-choose" role="group" aria-label="假设整组分钟数">
          {c.minutes.map((span) => (
            <button
              key={span}
              aria-pressed={state.span === span}
              onClick={() => change({ span })}
            >
              {span}
            </button>
          ))}
        </div>
        <svg
          viewBox="0 0 400 127"
          role="img"
          aria-label="同一像元的高斯星像响应示意。第六帧在星像中心，用其他十帧估计该像元的中值。"
        >
          {amplitudes.map((v, i) => (
            <g key={i}>
              <rect
                x={15 + i * 35}
                y={92 - 77 * v}
                width="20"
                height={Math.max(1.5, v * 77)}
                fill={i === 5 ? '#bd6432' : '#217679'}
              />
              <text x={25 + i * 35} y="117" fontSize="16" fill="#365764" textAnchor="middle">
                {i + 1}
              </text>
            </g>
          ))}
          <path
            d={'M5 ' + (92 - leak * 77) + 'H395'}
            strokeWidth="2"
            strokeDasharray="4 4"
            stroke="#773e21"
          />
        </svg>
        <p aria-live="polite">
          取 11 帧，舍去橙色第 6 帧后，背景中仍有约{' '}
          <b>{leak < 0.0001 ? '不到 0.01' : (leak * 100).toFixed(2)}%</b>{' '}
          的峰值。虚线画出这个中值。
        </p>
        <p>
          示意按匀速、等间隔和半高全宽 2
          像元的高斯星像计算同一位置的相对强度。忽略曝光内拖动和噪声，改变单次曝光只影响上方位移。
        </p>
      </div>
    </section>
  )
}

export function LightStudy({
  calibration: c,
  state,
  change,
}: Controls & { calibration: Calibration }) {
  const { set, run } = state
  const measures = calibrate(c, set)
  const { rows, mean, sd } = measures
  const active = rows[run - 1]
  const delta = active.zp - (25 - active.reducedB)
  const select = (run: number) => change({ run })
  return (
    <>
      <div className="ce3-grid">
        <Chart measures={measures} run={run} select={select} />
        <div className="ce3-console">
          <small>2013.12　—　2014.05　/　7 颗标准星</small>
          <h2>换一套星谱，零点会变多少？</h2>
          <div className="ce3-choose" role="group" aria-label="预期星等的星谱来源">
            <button aria-pressed={set === 'B'} onClick={() => change({ set: 'B' })}>
              B　全模型
            </button>
            <button aria-pressed={set === 'A'} onClick={() => change({ set: 'A' })}>
              A　拼接实测谱
            </button>
          </div>
          <div className="ce3-total" aria-live="polite">
            <b>
              {mean.toFixed(3)}
              <span> 等</span>
            </b>
            <span>
              15 组均值
              <br />
              样本标准差 {sd.toFixed(3)} 等
            </span>
          </div>
          <div className="ce3-step">
            <button disabled={run === 1} onClick={() => select(run - 1)} aria-label="上一组">
              <ChevronLeft />
            </button>
            <label>
              <select
                aria-label="标准星观测组"
                value={run}
                onChange={(e) => select(+e.target.value)}
              >
                {rows.map((r) => (
                  <option key={r.number} value={r.number}>
                    {String(r.number).padStart(2, '0')} · HD {r.star.hd} · {r.date}
                  </option>
                ))}
              </select>
            </label>
            <button disabled={run === 15} onClick={() => select(run + 1)} aria-label="下一组">
              <ChevronRight />
            </button>
          </div>
          <dl className="ce3-readings">
            <div>
              <dt>预期星等 · {active.star.type}</dt>
              <dd>{active.reference.toFixed(2)}</dd>
            </div>
            <div>
              <dt>仪器星等</dt>
              <dd>
                {active.m25.toFixed(2)} ± {active.scatter.toFixed(2)}
              </dd>
            </div>
          </dl>
          <div className="ce3-eq">
            25 ＋ {active.reference.toFixed(2)} − {active.m25.toFixed(2)} ＝{' '}
            <b>{active.zp.toFixed(2)} 等</b>
          </div>
          <p className="ce3-note">
            {set === 'A'
              ? 'A 在 320 nm 以下使用 IUE 的紫外实测光谱，长波端接理论光谱。'
              : 'B 在 200 至 800 nm 采用 ATLAS9 模型，按消光与 V 波段亮度校准。'}
            {run === 7
              ? '表 3 这一行的误差印为 0.30 等，按原值保留。'
              : set === 'B' && Math.abs(delta) > 0.005
                ? '用印出的星等重算，与表 3 第三列反推的零点相差 0.01 等。'
                : ''}
          </p>
        </div>
      </div>
      <Drift c={c} state={state} change={change} />
      <details className="ce3-math">
        <summary>为什么加上 25？标准差代表什么？</summary>
        <p>
          团队在量取仪器星等时先设临时零点 25 等。以预期星等减去仪器星等，再加回
          25，就得到该组零点。计算只用王等表 2、3
          印出的星等，保留同一颗星被多次观测的各组记录，等权求均值，样本标准差的分母为 14。
        </p>
        <p>
          两套结果分别复现论文的 A 组 17.54 ± 0.09、B 组 17.52 ± 0.07
          等。散布同时受像面、标准星与星谱模型影响，不能当作单次曝光的光子噪声。后续 18
          个月论文汇集 17 颗标准星、51 组观测，得到 17.53 ± 0.05
          等，作为独立阅读对照，没有加进这里的 15 组。
        </p>
        <p>
          相对响应示意将星像中心与当前像元的间隔记作 d，取 exp(−ln(2) · d²)。中点帧之外 10
          个值按大小排序，中央两个取均值。论文实际还做了背景水平统一、平场校正、源提取和孔径测光。这里未取得单次曝光和原始星谱拟合文件。
        </p>
      </details>
    </>
  )
}
