import { ArrowUpRight } from 'lucide-react'
import { FieldCheck } from './FieldCheck'
import {
  fieldPoints,
  modes,
  mirrorAngles,
  plot,
  type Controls,
  type Field,
  type Pair,
  type Solution,
} from './optics'

const labelPoints: Pair[] = [
  [178, 185],
  [152, 283],
  [376, 373],
  [224, 414],
  [337, 80],
  [342, 225],
]
const centre: Pair = [260, 209]
const unit = 275
const tag = (index: number) => (index ? String(index).padStart(2, '0') : '图心')
const signed = (n: number, digits = 2) =>
  (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n).toFixed(digits)

function Plate({
  points,
  active,
  select,
  zoom,
}: {
  points: Solution[]
  active: Solution
  select: (index: number) => void
  zoom: boolean
}) {
  const position = (p: Pair): Pair => {
    const [x, y] = plot(points[0].ref, p)
    return [centre[0] + x * unit, centre[1] + y * unit]
  }
  const [dx, dy] = plot(active.ref, active.result)
  const radius = zoom ? 1.2 : 720
  const grid = Array.from({ length: 9 }, (_, i) => i - 4)
  return (
    <div className="ce3-plate">
      <div className="ce3-legend">
        <span>
          <i />
          参考位置
        </span>
        <span>
          <i />
          解算位置
        </span>
        <span>切平面投影</span>
      </div>
      <svg
        viewBox="0 0 520 500"
        role="img"
        aria-label={
          '星表方向与解算方向，北朝上，东朝左。所选' +
          tag(active.index) +
          '与参考位置相距' +
          active.difference.toFixed(3) +
          '角秒。'
        }
      >
        <defs>
          <radialGradient id="ce3-violet">
            <stop offset="0" stopColor="#28445a" />
            <stop offset="1" stopColor="#0c2232" />
          </radialGradient>
        </defs>
        <rect width="520" height="500" fill="url(#ce3-violet)" />
        <g stroke="#8ab5ce" fill="none">
          {grid.map((i) => (
            <g key={i} opacity={i === 0 ? 0.3 : 0.15}>
              <path
                d={
                  'M0 ' +
                  (centre[1] + (i * unit) / 4) +
                  'h520 M' +
                  (centre[0] + (i * unit) / 4) +
                  ' 0v500'
                }
              />
            </g>
          ))}
          <circle
            cx={centre[0]}
            cy={centre[1]}
            r={unit / 2}
            strokeDasharray="4 6"
            opacity=".35"
          />
          <circle
            cx={centre[0]}
            cy={centre[1]}
            r={unit / 4}
            strokeDasharray="4 6"
            opacity=".35"
          />
        </g>
        <g className="ce3-axis" fill="#adc9d4" textAnchor="middle">
          <path
            d="M405 84h50V34m-5 6l5-6 5 6m-49 39l-6 5 6 5"
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
          />
          <text x="455" y="24">
            N
          </text>
          <text x="389" y="90">
            E
          </text>
          <path
            d="M28 39v10m0-5h68.75m0-5v10"
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
          />
          <text x="62" y="72">
            15′
          </text>
        </g>
        {points.map((p) => {
          const [x, y] = position(p.ref),
            [a, b] = position(p.result)
          const [lx, ly] = labelPoints[p.index],
            selected = p.index === active.index
          return (
            <g
              key={p.index}
              className={'ce3-target' + (selected ? ' is-active' : '')}
              onClick={() => select(p.index)}
            >
              <path
                d={'M' + x + ' ' + y + ' L' + lx + ' ' + ly}
                stroke={selected ? '#f9d29e' : '#819ea8'}
                strokeDasharray="3 4"
              />
              <path
                d={'M' + x + ' ' + y + ' L' + a + ' ' + b}
                stroke="#ffc584"
                strokeWidth={selected ? 2.6 : 1.4}
              />
              <circle
                cx={x}
                cy={y}
                r={p.index === 0 ? 7 : 5.5}
                stroke="#74e9dd"
                strokeWidth={2}
                fill="#0c2631"
              />
              <path d={'M' + a + ' ' + (b - 4) + 'l4 4 -4 4 -4 -4Z'} fill="#ffc483" />
              {selected && (
                <circle cx={a} cy={b} r={12} fill="none" stroke="#ffc483" strokeWidth={1.5} />
              )}
              <circle cx={x} cy={y} r={14} fill="transparent" />
              <g transform={'translate(' + lx + ' ' + ly + ')'}>
                <circle r="31" fill="transparent" />
                <rect
                  x="-26"
                  y="-18"
                  width="52"
                  height="36"
                  rx="5"
                  stroke={selected ? '#ffca86' : '#5c8190'}
                  fill={selected ? '#ffca86' : '#0d2636'}
                />
                <text
                  y="7"
                  textAnchor="middle"
                  fontSize="19"
                  fill={selected ? '#132c39' : '#d8ebf0'}
                >
                  {tag(p.index)}
                </text>
              </g>
            </g>
          )
        })}
        <g transform="translate(90 420)" fill="none">
          <circle r="50" stroke="#749ca8" fill="#0a1f2c" />
          <path d="M-43 0H43M0-43V43" stroke="#537782" />
          <path
            d={'M0 0 L' + [dx, dy].map((n) => (n * 3600 * 44) / radius).join(' ')}
            stroke="#fdc186"
            strokeWidth="2"
          />
          <circle r="6" stroke="#74e9dd" strokeWidth={2} />
          <circle
            cx={(dx * 3600 * 44) / radius}
            cy={(dy * 3600 * 44) / radius}
            r="4"
            fill="#fdc186"
          />
          <text textAnchor="middle" fill="#c4d9e1" y="73" fontSize="18">
            ±{radius}″
          </text>
        </g>
        <text x="495" y="482" fill="#a6c4d2" fontSize="17" textAnchor="end">
          LUT　/　2013.12.18
        </text>
      </svg>
      <div className="ce3-plate-foot">
        只画论文给出的位置。左下放大所选偏差，切换解法时注意标尺。
      </div>
    </div>
  )
}

function Pixel({
  points,
  active,
  select,
}: {
  points: Solution[]
  active: Solution
  select: (i: number) => void
}) {
  return (
    <svg
      className="ce3-chip"
      viewBox="-17 -17 284 284"
      role="img"
      aria-label="CCD 像面坐标。横向是列，向右递增。纵向是行，向下递增。"
    >
      <rect width="250" height="250" fill="#f3f6f6" stroke="#819eab" />
      <path d="M125 0V250M0 125H250" stroke="#bdcfd5" strokeDasharray="4 3" fill="none" />
      {points.map((p) => {
        const x = (p.column / 1024) * 250,
          y = (p.row / 1024) * 250
        const [lx, ly] = [
          [90, 117],
          [65, 44],
          [176, 49],
          [162, 12],
          [129, 217],
          [163, 113],
        ][p.index]
        const selected = p.index === active.index
        return (
          <g key={p.index} className="ce3-target" onClick={() => select(p.index)}>
            <path d={'M' + x + ' ' + y + ' L' + lx + ' ' + ly} stroke="#839ca5" />
            <circle
              cx={x}
              cy={y}
              r={selected ? 4 : 2}
              fill={selected ? '#ad4b1b' : '#126569'}
            />
            <circle cx={lx} cy={ly} r="15" fill="transparent" />
            <text
              x={lx}
              y={ly + 5}
              textAnchor="middle"
              fontSize="14"
              fontWeight={selected ? 700 : 500}
              fill={selected ? '#ad4b1b' : '#235359'}
            >
              {tag(p.index)}
            </text>
          </g>
        )
      })}
      <text x="4" y="14" fontSize="11" fill="#3b5c69">
        列 J →
      </text>
      <text x="5" y="244" fontSize="11" fill="#3b5c69">
        行 I ↓
      </text>
    </svg>
  )
}

export function FieldStudy({ field: f, state, change }: Controls & { field: Field }) {
  const { point, mode } = state
  const rows = fieldPoints(f, mode)
  const active = rows[point]
  const { row, column, near, result, ref, publishedGap, difference } = active
  const anchor = mode === 'anchor'
  const select = (point: number) => change({ point })
  const [az, pitch] = mirrorAngles(f, anchor)
  return (
    <>
      <div className="ce3-grid">
        <Plate points={rows} active={active} select={select} zoom={anchor} />
        <div className="ce3-console">
          <small>2013-12-18　11:50:52 UTC</small>
          <h2>转镜把星光送到了哪里？</h2>
          <div className="ce3-choose" role="group" aria-label="星位解算方式">
            {(Object.keys(modes) as (keyof typeof modes)[]).map((k) => (
              <button key={k} aria-pressed={k === mode} onClick={() => change({ mode: k })}>
                {modes[k]}
              </button>
            ))}
          </div>
          <div className="ce3-choose ce3-index" role="group" aria-label="图心和五个星像">
            {rows.map(({ index: i }) => (
              <button
                key={i}
                aria-label={i ? i + ' 号星' : '图心'}
                aria-pressed={i === point}
                onClick={() => select(i)}
              >
                {tag(i)}
              </button>
            ))}
          </div>
          <div className="ce3-total" aria-live="polite">
            <b>
              {difference.toFixed(3)}
              <span>″</span>
            </b>
            <span>
              {point ? 'TYC ' + near.tyc : 'CCD 图心'}
              <br />
              {anchor && point === 0 ? '约束点，按定义为零' : '距表 1 参考位置'}
            </span>
          </div>
          <table>
            <thead>
              <tr>
                <th>星位</th>
                <th>赤经 / °</th>
                <th>赤纬 / °</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <th>表 1</th>
                <td>{ref[0].toFixed(6)}</td>
                <td>{ref[1].toFixed(6)}</td>
              </tr>
              <tr>
                <th>{modes[mode]}</th>
                <td>{result[0].toFixed(6)}</td>
                <td>{result[1].toFixed(6)}</td>
              </tr>
            </tbody>
          </table>
          <p className="ce3-note">
            {mode === 'direct' ? (
              <>
                沿用论文的转台读数、六个像面参数和九个坐标转换参数。这次直算和表 4 的结果仍相距{' '}
                <b>{publishedGap.toFixed(2)}″</b>。
              </>
            ) : mode === 'paper' ? (
              <>
                直接读取论文表 4。整组解算的赤纬都低于表 1，当前相差{' '}
                <b>{signed(active.north)}″</b>。这里保留刊值，供对照。
              </>
            ) : (
              <>
                用表 1 图心反推镜面法线，其他五点与参考位置都相距不到
                1″。同一帧提供约束与检验，只能说明相对位置吻合。
              </>
            )}
          </p>
        </div>
      </div>
      <section className="ce3-details">
        <div>
          <small>01　/　像面</small>
          <h3>{point ? '第 ' + tag(point) + ' 颗星' : '视场中心'}</h3>
          <p>
            第 <b>{row.toFixed(2)}</b> 行，第 <b>{column.toFixed(2)}</b> 列。每格 13
            微米，整幅有 1024 × 1024 个像元。
          </p>
          <Pixel points={rows} active={active} select={select} />
        </div>
        <div>
          <small>02　/　指向</small>
          <h3>{anchor ? '从图心反求镜面角' : '平镜绕两个轴转动'}</h3>
          <p>
            望远镜固定在着陆器内。镜面法线由方位和俯仰确定，法线的高度角是俯仰角的余角。光在平镜折转后，沿镜筒进入主镜。
          </p>
          <dl className="ce3-readings">
            <div>
              <dt>{anchor ? '反求方位' : '记录方位'}</dt>
              <dd>{signed(az, anchor ? 2 : 0)}″</dd>
            </div>
            <div>
              <dt>{anchor ? '反求俯仰' : '记录俯仰'}</dt>
              <dd>{signed(pitch, anchor ? 2 : 0)}″</dd>
            </div>
          </dl>
          <p>
            {anchor
              ? '这对角度是使图心重合的数学解，不能当作实际转台读数。'
              : '切到“约束图心”，比较需要给两个轴各加多少角度。'}
          </p>
          <a href="#/vehicles?model=change-3&part=lut-mirror">
            拆看指向镜与镜筒
            <ArrowUpRight />
          </a>
        </div>
        <div>
          <small>03　/　星表</small>
          <h3>图心是一颗星吗？</h3>
          <p>
            在 1° 半径内，把 {f.catalogueSize} 条第谷二号星表记录按自行推进至观测时刻，再和表 1
            逐点比对。
          </p>
          <dl className="ce3-readings">
            <div>
              <dt>最近星的原位置</dt>
              <dd>{near.before.toFixed(3)}″</dd>
            </div>
            <div>
              <dt>计入自行后</dt>
              <dd>{near.gap.toFixed(3)}″</dd>
            </div>
          </dl>
          <p>
            {point ? (
              <>
                五个偏离图心的参考点都能匹配到 0.08″ 以内。当前次近的星相距{' '}
                {near.runnerUp.toFixed(1)}″。
              </>
            ) : (
              <>离图心最近的 TYC {near.tyc} 也在 100″ 以外。这一行作为几何参照单独处理。</>
            )}
          </p>
        </div>
      </section>
      <FieldCheck field={f} state={state} change={change} />
      <details className="ce3-math">
        <summary>复算过程与未能解释的偏差</summary>
        <p>
          先把行、列乘以 13 微米，扣去表 2 的平移项，用剩余的 2 × 2
          矩阵求解像面切坐标。归一化方向记为 u，指向镜单位法线记为 n，指向恒星的机内向量为{' '}
          <b>2(u · n)n − u</b>。表 3 的拟合矩阵行列式约为
          1.00910，按原式求逆，直接转置会改变结果。
        </p>
        <p>
          将月固方向转回 J2000，按月球质心相对太阳系质心的速度撤销经典光行差。用 DE421
          及相应的月固坐标系计算，直算的图心和表 4 相距 {rows[0].publishedGap.toFixed(2)}
          ″。换 DE440 后六处只改变约 0.053″。
        </p>
        <p>
          在复算脚本中单独替换一项，再看图心到表 4 的距离。换用 Qi 等表 4 的九个系数后相距 1
          135.27″，略去光行差后相距 1 126.95″，把矩阵求逆改为转置后相距 1 702.20″。
          这些试算都没有消除差距。论文还涉及视差、径向运动和太阳引力偏折等步骤，未取得逐星修正量、完整解算程序和转台实际角度，当前不能锁定偏差来源。
        </p>
        <p>
          “约束图心”只取表 1 第一行，按反射定律求法线，使图心方向和参考值一致。相当于给方位加上{' '}
          {f.deltaMirrorAs[0].toFixed(2)}″，给俯仰加上 {f.deltaMirrorAs[1].toFixed(2)}
          ″。没有用其余五个点拟合这两个角。像面参数沿用论文标定值，不能把此处的相对残差推广为仪器绝对精度。
        </p>
      </details>
    </>
  )
}
