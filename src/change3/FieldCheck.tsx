import { ChevronDown } from 'lucide-react'
import { compareGeometry, triples, type GeometryResult } from './fieldGeometry'
import type { Controls, Field, Pair } from './optics'
import './fieldCheck.css'

const number = (i: number) => String(i).padStart(2, '0')
const signed = (x: number) => (x > 0 ? '+' : x < 0 ? '−' : '') + Math.abs(x).toFixed(3) + '″'
const labelLocations: Pair[] = [
  [0, 0],
  [48, 40],
  [233, 70],
  [175, 19],
  [89, 224],
  [172, 129],
]

function Detector({ pixels, ids }: { pixels: Pair[]; ids: readonly number[] }) {
  const positions = pixels.map(([i, j]): Pair => [34 + (j * 210) / 1024, 28 + (i * 210) / 1024])
  const points = ids.map((index) => positions[index].join(',')).join(' ')
  const tri = ids.length === 3
  return (
    <svg
      viewBox="0 0 278 260"
      role="img"
      aria-label={
        '表 1 像素位置。突出' +
        ids.map(number).join('、') +
        (tri ? ' 号星围成的三角形。' : ' 号星的连线。')
      }
    >
      <rect width={278} height={260} fill="#0c2232" />
      <g stroke="#3e647a" fill="none">
        <rect x={34} y={28} width={210} height={210} />
        {[1, 2, 3].map((i) => (
          <path
            key={i}
            d={'M34 ' + (28 + i * 52.5) + 'h210M' + (34 + i * 52.5) + ' 28v210'}
            strokeDasharray="2 4"
          />
        ))}
      </g>
      <g fill="#a7c8d8" fontSize={13}>
        <text x={34} y={19}>
          列 J →
        </text>
        <text x={10} y={214}>
          行
        </text>
        <text x={12} y={229}>
          I
        </text>
        <path d="M16 234v12m-4-5 4 5 4-5" fill="none" stroke="#a7c8d8" />
      </g>
      {tri ? (
        <polygon
          points={points}
          fill="#ffc584"
          fillOpacity={0.19}
          stroke="#ffc584"
          strokeWidth={1.8}
        />
      ) : (
        <polyline points={points} fill="none" stroke="#ffc584" strokeWidth={2} />
      )}
      {positions.map(([x, y], i) => {
        if (!i) return null
        const [a, b] = labelLocations[i],
          active = ids.includes(i)
        return (
          <g key={i}>
            <path
              d={'M' + x + ' ' + y + ' L' + a + ' ' + b}
              stroke={active ? '#ffc584' : '#6c95a8'}
              strokeDasharray="2 2"
            />
            <circle
              cx={x}
              cy={y}
              r={active ? 4.7 : 3.5}
              fill={active ? '#ffc584' : '#0c2232'}
              stroke={active ? '#ffdda5' : '#74e9dd'}
              strokeWidth={1.5}
            />
            <rect x={a - 13} y={b - 10} width={26} height={20} rx={3} fill="#0c2232" />
            <text
              x={a}
              y={b + 5}
              textAnchor="middle"
              fontSize={15}
              fontWeight={600}
              fill={active ? '#ffc584' : '#cce5ed'}
            >
              {number(i)}
            </text>
          </g>
        )
      })}
    </svg>
  )
}

function PairStudy({ state, change, data }: { data: GeometryResult } & Controls) {
  const { pairs, pixels } = data
  const active = pairs.find((p) => p.id === state.pair) ?? pairs[pairs.length - 1]
  const limit = Math.max(1, Math.ceil(Math.max(...pairs.map((p) => Math.abs(p.delta)))))
  return (
    <div className="ce3-pair-study">
      <div>
        <small>1　/　转镜前后</small>
        <h3>一面平镜会改变两束光的夹角吗？</h3>
        <p>
          平镜改变整束光的方向，保持光线之间的夹角。先固定论文的像面参数和坐标矩阵。如果只要调两个转轴就能重现表
          4，每对星在反射前后的角距应该相等。
        </p>
        <div className="ce3-pair-active">
          <Detector pixels={pixels} ids={[active.i, active.j]} />
          <div aria-live="polite" aria-atomic="true">
            <b>
              {number(active.i)} — {number(active.j)}
            </b>
            <dl className="ce3-readings">
              <div>
                <dt>反射前 · 表 4 推回</dt>
                <dd>{active.paper.toFixed(3)}″</dd>
              </div>
              <div>
                <dt>反射后 · 表 1 像面</dt>
                <dd>{active.image.toFixed(3)}″</dd>
              </div>
              <div>
                <dt>前减后</dt>
                <dd>{signed(active.delta)}</dd>
              </div>
            </dl>
          </div>
        </div>
        <p>
          两侧都在望远镜坐标系里算夹角。表 4 的赤经、赤纬先转成单位方向，再经月固系与表 3
          的矩阵转入镜前。镜后则由行列号和表 2 的参数反解。
        </p>
      </div>
      <div className="ce3-baselines">
        <div className="ce3-pair-title">
          <span>选一对星</span>
          <span>角距差 / ″</span>
        </div>
        <div className="ce3-delta-row ce3-delta-axis" aria-hidden="true">
          <span />
          <span>
            <i>−{limit}</i>
            <i>0</i>
            <i>+{limit}</i>
          </span>
          <span />
        </div>
        <div role="group" aria-label="两束光的角距差">
          {pairs.map((p) => {
            const fraction = (Math.abs(p.delta) / limit) * 50
            return (
              <button
                type="button"
                className="ce3-delta-row"
                key={p.id}
                aria-pressed={state.pair === p.id}
                onClick={() => change({ pair: p.id })}
              >
                <span>
                  {number(p.i)}–{number(p.j)}
                </span>
                <span className="ce3-delta-scale" aria-hidden="true">
                  <i
                    style={{
                      left: (p.delta > 0 ? 50 : 50 - fraction) + '%',
                      width: fraction + '%',
                      background: p.delta > 0 ? 'var(--rust)' : 'var(--sea)',
                    }}
                  />
                </span>
                <span>{signed(p.delta)}</span>
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}

const scale = 1e8
const interval = (v: GeometryResult['fromSky']) =>
  (Math.floor(v.lo * scale) / scale).toFixed(8) +
  ' … ' +
  (Math.ceil(v.hi * scale) / scale).toFixed(8)
function RangePlot({ fromImage, fromSky, gap }: GeometryResult) {
  const limits = [fromSky, fromImage]
  const lo = Math.floor(Math.min(...limits.map((v) => v.lo)) * 10000 - 0.25) / 10000
  const hi = Math.ceil(Math.max(...limits.map((v) => v.hi)) * 10000 + 0.25) / 10000
  const pos = (x: number) => ((x - lo) / (hi - lo)) * 100
  return (
    <div className="ce3-range" aria-live="polite" aria-atomic="true">
      {limits.map((v, i) => (
        <div key={i} className="ce3-range-row">
          <span>
            {i ? '表 1 · 像面' : '表 4 · 天球方向'}
            <b>{v.value.toFixed(8)}</b>
          </span>
          <div aria-hidden="true">
            <i style={{ left: pos(v.lo) + '%', width: pos(v.hi) - pos(v.lo) + '%' }} />
          </div>
          <code>{interval(v)}</code>
        </div>
      ))}
      <p>
        同一横轴，色段给出允许范围。
        {gap > 0 ? (
          <>
            两段之间仍空出约 <b>{gap.toFixed(7)}</b>。
          </>
        ) : (
          <>两段有重叠，这项检验不能排除共用变换。</>
        )}
      </p>
    </div>
  )
}

function RatioStudy({
  data,
  state,
  change,
  field,
}: { data: GeometryResult; field: Field } & Controls) {
  const tri = state.tri - 1
  const full = state.round === 'last'
  return (
    <section className="ce3-ratio-study" aria-label="五点交比及印刷舍入">
      <div className="ce3-pair-study">
        <div>
          <small>2　/　五点交比</small>
          <h3>用四个三角形，绕开姿态标定</h3>
          <p>
            将 01 号星分别连向另外四颗星，取这四条线的交比绝对值。用 D
            表示三个点的行列式绝对值。点选下方任一项，在像面上看对应的三角形。
          </p>
          <div className="ce3-ratio-choice" role="group" aria-label="交比使用的四个行列式">
            {triples.map((t, i) => (
              <button
                key={i}
                type="button"
                aria-pressed={tri === i}
                onClick={() => change({ tri: i + 1 })}
              >
                D{t.join('')}
              </button>
            ))}
          </div>
          <div className="ce3-pair-active">
            <Detector pixels={data.pixels} ids={triples[tri]} />
            <div aria-live="polite" aria-atomic="true">
              <b>D{triples[tri].join('')}</b>
              <dl className="ce3-readings">
                <div>
                  <dt>像面 · 两倍面积 / 像元²</dt>
                  <dd>{data.imageTerms[tri].value.toFixed(4)}</dd>
                </div>
                <div>
                  <dt>天球 · 三个单位方向</dt>
                  <dd>{data.skyTerms[tri].value.toFixed(11)}</dd>
                </div>
              </dl>
            </div>
          </div>
          <p className="ce3-ratio-eq">R = (D123 × D145) / (D125 × D134)</p>
          <p>
            若五点共用同一个可逆 3 × 3 矩阵，每个 D
            都乘以矩阵行列式的绝对值。分子与分母各有两项，各点出现次数也相同。因此矩阵和各自归一化的倍数都会约掉，R
            应当不变。
          </p>
        </div>
        <div>
          <small>印刷精度　/　逐坐标</small>
          <h3>把舍入也算进去</h3>
          <p>
            表 1 的行、列印到 0.01 像元，表 4 的赤经、赤纬印到
            0.000001°。先各允许末位半格的偏差，也可以放宽到一整格。
          </p>
          <div className="ce3-choose" role="group" aria-label="表格末位容许偏差">
            <button
              type="button"
              aria-pressed={!full}
              onClick={() => change({ round: 'half' })}
            >
              ± 半个末位
            </button>
            <button type="button" aria-pressed={full} onClick={() => change({ round: 'last' })}>
              ± 一个末位
            </button>
          </div>
          <RangePlot {...data} />
          {data.gap > 0 && (
            <p>
              两段范围不相交。若一次曝光中的五颗星共用同一套几何变换，那么只换转镜角度、坐标矩阵或线性像面参数，仍不能同时复现五个刊值。
            </p>
          )}
        </div>
      </div>
      <details className="ce3-math ce3-proof">
        <summary>核对原始行列、赤经赤纬与区间算法</summary>
        <table>
          <caption>按论文表 1 次序编号，赤经赤纬取表 4 的解算列</caption>
          <thead>
            <tr>
              <th>星</th>
              <th>行 / 列</th>
              <th>赤经 / 赤纬（°）</th>
            </tr>
          </thead>
          <tbody>
            {field.points.slice(1).map(({ input }, i) => (
              <tr key={i}>
                <th>{number(i + 1)}</th>
                <td>
                  <span>{input[0].toFixed(2)}</span> <span>{input[1].toFixed(2)}</span>
                </td>
                <td>
                  <span>{input[4].toFixed(6)}</span> <span>{input[5].toFixed(6)}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <p>
          像面取向量（行，列，1），天球取（cos δ cos α，cos δ sin α，sin δ）。
          {state.ab === 'on'
            ? '当前在天球方向上补回经典光行差。'
            : '当前直接用刊出的天球方向。'}
          算交比时不需要转到月固系，也没有用图心。表 1 的参考赤经赤纬与星表匹配都不参与。
        </p>
        <p>
          设每点的两个坐标误差都不超过 h。像面误差向量长度最多为 ε = √2 h。令 P 为三角形周长，则
          D 的误差不超过 εP + 3ε²。把三个点的扰动展开，一次项以对边长为系数，二次项共有三项。
        </p>
        <p>
          天球侧将 h 换成弧度。弦长不超过球面路径长度，故方向向量的误差也不超过 √2
          h。若补光行差，再乘以 (1 + |v|/c)²。此时 P 取三对单位向量叉积长度之和，D 的误差上限是
          εP + 3ε² + ε³。
        </p>
        <p>
          下限取分子的两个最小值和分母的两个最大值，上限反过来算。显示时端点向外取整。范围只覆盖上述舍入假设，未加入观测噪声、质心提取误差或未知的逐星改正。
        </p>
      </details>
    </section>
  )
}

export function FieldCheck({ state, field, change }: Controls & { field: Field }) {
  const open = state.check !== 'off'
  const ratio = state.check === 'ratio'
  const ab = state.ab === 'on'
  const data = open ? compareGeometry(field, ab, state.round === 'last') : null
  return (
    <section className="ce3-check">
      <button
        type="button"
        aria-expanded={open}
        aria-controls="ce3-check-body"
        className="ce3-reveal"
        onClick={() => change({ check: open ? 'off' : 'pairs' })}
      >
        <span>只调转镜，就能对齐整幅星场吗？</span>
        <ChevronDown aria-hidden="true" />
      </button>
      <div id="ce3-check-body" hidden={!open}>
        {data && (
          <>
            <div className="ce3-test-controls">
              <p>
                单独比较 01 至 05 号星的像面位置和
                <a href="https://doi.org/10.13203/j.whugis20150162">原论文表 4</a>
                的解算列。图心和上方的解算方式均不参与。这里不另作逐星的自行、视差或引力偏折改正。
              </p>
              <div
                className="ce3-choose"
                role="group"
                aria-label="对表 4 的解算位置应用经典光行差"
              >
                <button type="button" aria-pressed={ab} onClick={() => change({ ab: 'on' })}>
                  补回光行差
                </button>
                <button type="button" aria-pressed={!ab} onClick={() => change({ ab: 'off' })}>
                  忽略光行差
                </button>
              </div>
            </div>
            <PairStudy state={state} change={change} data={data} />
            <button
              type="button"
              className="ce3-reveal"
              aria-expanded={ratio}
              aria-controls="ce3-ratio-body"
              onClick={() => change({ check: ratio ? 'pairs' : 'ratio' })}
            >
              <span>如果连共用矩阵也改呢？检验五点交比</span>
              <ChevronDown aria-hidden="true" />
            </button>
            <div id="ce3-ratio-body" hidden={!ratio}>
              {ratio && <RatioStudy field={field} data={data} state={state} change={change} />}
            </div>
            <p className="ce3-caution">
              这项检查只看五颗星的相对位置，不能解释图心约 1 134″
              的差距。原文还涉及逐星修正。未取得当时的具体修正量、未舍入坐标和完整程序，无法据此判定差异出在哪一步。
            </p>
          </>
        )}
      </div>
    </section>
  )
}
