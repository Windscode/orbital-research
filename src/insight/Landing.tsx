import { ArrowRight, Download } from 'lucide-react'
import { publicData, usePublicData } from '../usePublicData'
import { saveCsv } from '../research/Exports'
import {
  armAt,
  armCsv,
  armMoments,
  joints,
  lookDirection,
  subtract,
  toSite,
} from './geometry'
import type { Joint, Landing, V } from './geometry'
import type { Settings } from './state'
import { SiteMap, vehicle } from './SiteMap'
import type { Change } from './Inspector'
import { decimal, signed } from './Traces'
import AssetDownload from '../AssetDownload'
import { assetUrl } from '../assetUrl'

type Props = { state: Settings; change: Change }
const file = '/data/insight/arm.json'
const resource = publicData<Landing>(file)
const dates = (utc: string) => utc.slice(5, 10) + ' · ' + utc.slice(11, 19)

function Arm({ d, state, change }: Props & { d: Landing }) {
  const times = armMoments(d)
  const start = armAt(d, 0),
    end = armAt(d, 1)
  const name = state.joint
  const { fraction, utc } = times[state.moment],
    here = armAt(d, fraction),
    edge = d.kinematics.links[name]
  const pos = here.points[name],
    local = toSite(d, pos)
  const endpoint =
    Math.hypot(...subtract(end.points[name], start.points[name])) * 1000
  const changeNow = subtract(pos, start.points[name]).map((x) => x * 1000)
  const shift = (p: V) => Math.hypot(...subtract(p, start.points[name])) * 1000
  const pretty = (value: number) => decimal(value, 5) + ' mm'
  const labelRecord =
    utc === d.utc
      ? 'P 波拾取时刻'
      : fraction === 0 || fraction === 1
        ? '编码器记录'
        : '插值核对时刻'
  const active = ['shoulder', 'elevation', 'elbow', 'wrist', 'scoop'] as const
  // Project to vertical plane along shoulder-to-wrist horizontal direction.
  const wrist = toSite(d, here.points.wrist),
    length = Math.hypot(wrist[0], wrist[1])
  function XY(p: V) {
    const [n, e, down] = toSite(d, p)
    return [
      73 + ((wrist[0] * n + wrist[1] * e) / length) * 286,
      349 + down * 286,
    ]
  }
  const pt = (key: Joint) => XY(here.points[key])
  const path = (keys: readonly Joint[]) =>
    keys.map((k) => pt(k).join(',')).join(' ')
  const [x, y] = pt(name)
  return (
    <section className="is-arm">
      <header>
        <small>02　/　姿态核 CK 与结构核 SPK</small>
        <h2>那一刻，机械臂有记录吗？</h2>
        <p>
          用 S0173a 的 P 波拾取时刻查询任务姿态核，SPICE
          会返回一组坐标。展开原始编码器记录，能看到相邻两次采样间隔了{' '}
          {decimal(d.sampleSeparationSeconds / 86400, 2)}{' '}
          天。试着在两端与中间时刻之间切换。
        </p>
      </header>
      <div className="is-armgrid">
        <div className="is-profile">
          <div className="is-label">
            <span>机械臂 · 侧投影</span>
            <b>臂展方向 →</b>
          </div>
          <svg
            viewBox="0 0 396 405"
            role="img"
            aria-label={
              '肩、肘、腕在竖直平面内的投影。当前选择' + joints[name] + '。'
            }
          >
            {[0, 0.25, 0.5, 0.75, 1].map((value) => (
              <g key={value}>
                <path
                  d={'M50 ' + (349 - value * 286) + 'H380'}
                  stroke="#365261"
                  strokeDasharray="3 3"
                />
                <text x="4" y={354 - value * 286}>
                  {value.toFixed(2)}
                </text>
              </g>
            ))}
            <text x="4" y="22">
              高 / m
            </text>
            <polyline
              points={path(active)}
              stroke="#afcad2"
              strokeWidth="13"
              strokeLinejoin="round"
              strokeLinecap="round"
              fill="none"
            />
            <polyline
              points={path(['elbow', 'idc', 'wrist'])}
              stroke="#f2bd86"
              strokeWidth="3"
              strokeDasharray="5 4"
              fill="none"
            />
            {(['grapple', 'blade'] as const).map((k) => (
              <polyline
                key={k}
                points={path(['wrist', k])}
                stroke="#9fac9e"
                strokeWidth="4"
                fill="none"
              />
            ))}
            {active.map((k) => (
              <circle
                key={k}
                cx={pt(k)[0]}
                cy={pt(k)[1]}
                r="7"
                fill="#284957"
                stroke="#fff0cf"
                strokeWidth="2"
              />
            ))}
            <circle cx={pt('idc')[0]} cy={pt('idc')[1]} r="6" fill="#f3ca8d" />
            <text x={pt('shoulder')[0]} y="380" textAnchor="middle">
              肩
            </text>
            <text
              x={pt('elbow')[0]}
              y={pt('elbow')[1] - 23}
              textAnchor="middle"
            >
              肘
            </text>
            <text x={pt('wrist')[0] + 20} y={pt('wrist')[1] - 12}>
              腕
            </text>
            <text x={pt('idc')[0] + 29} y={pt('idc')[1] + 4}>
              IDC
            </text>
            <path
              d={'M' + (x + 16) + ' ' + y + 'H376'}
              stroke="#ffab6b"
              strokeDasharray="4 3"
            />
            <circle
              cx={x}
              cy={y}
              r="16"
              fill="none"
              stroke="#ffab6b"
              strokeWidth="3"
            />
          </svg>
          <p>
            以肩部为零高，投影面经过肩、腕两点。端点差在毫米以下，图上按实尺保留。
          </p>
        </div>
        <div className="is-arm-data">
          <div className="is-label">
            <span>{labelRecord}</span>
            <select
              aria-label="机械臂参考点"
              value={name}
              onChange={(e) => change({ joint: e.target.value as Joint })}
            >
              {(Object.keys(joints) as Joint[]).map((k) => (
                <option key={k} value={k}>
                  {joints[k]}
                </option>
              ))}
            </select>
          </div>
          <time dateTime={utc}>{dates(utc)} UTC</time>
          <label>
            <span>
              两条记录之间的钟计数比例 <b>{decimal(fraction * 100, 3)}%</b>
            </span>
            <input
              type="range"
              min="0"
              max={times.length - 1}
              value={state.moment}
              aria-label="机械臂核对时刻"
              aria-valuetext={utc + '，' + labelRecord}
              onChange={(e) => change({ moment: +e.target.value })}
            />
          </label>
          <div className="is-toggle">
            {(
              [
                [0, '5 月 19 日'],
                [3, 'P 波拾取'],
                [7, '5 月 26 日'],
              ] as const
            ).map(([moment, text]) => (
              <button
                key={moment}
                aria-pressed={state.moment === moment}
                onClick={() => change({ moment })}
              >
                {text}
              </button>
            ))}
          </div>
          <table>
            <caption>
              {joints[name]} · NAIF {edge.point}
            </caption>
            <thead>
              <tr>
                <th>坐标</th>
                <th>X / 北</th>
                <th>Y / 东</th>
                <th>Z / 下</th>
              </tr>
            </thead>
            <tbody>
              {(
                [
                  ['SM · m', pos],
                  ['Site · m', local],
                  ['ΔSM · mm', changeNow],
                ] as const
              ).map(([key, row]) => (
                <tr key={key}>
                  <th scope="row">{key}</th>
                  {row.map((v, i) => (
                    <td key={i}>{decimal(v, 4)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          <p>
            相对首条记录，所选时刻差 <b>{pretty(shift(pos))}</b>，两个端点差{' '}
            <b>{pretty(endpoint)}</b>。ΔSM 为同一差值在着陆器三轴上的分量。
          </p>
          <p>
            滑块逐个选择八个核对时刻，时间间隔不等。只有首尾是记录。中间六个时刻均由两端四元数插值得到，无法据此估算火震时的振动或关节定位误差。
          </p>
          <div className="is-actions">
            <button onClick={() => saveCsv('insight-arm', armCsv(d))}>
              <Download size={15} />
              八个时刻 · CSV
            </button>
            <a href={vehicle(name === 'idc' ? 'cameras' : 'ida')}>
              查看三维装配 <ArrowRight size={15} />
            </a>
          </div>
        </div>
      </div>
      <details>
        <summary>追溯编码器记录、姿态方向与杆件尺寸</summary>
        <p>
          查询时刻为 {utc}，采用航天器钟计数计算比例。P 波时刻对应的 SCLK 为{' '}
          {d.sclk}。五组 CK 段中的相邻记录在 {d.bracketUtc.join(' 和 ')}
          。四元数实部在前，把父参考系转到关节系。以短弧插值后，取转置将结构偏置还原到父系，沿杆件逐级相加。
        </p>
        {Object.entries(d.rawCk).map(([key, record]) => (
          <div className="is-ck" key={key}>
            <b>
              {record.reference.replace('INSIGHT_', '')} →{' '}
              {key.replace('INSIGHT_', '')}
            </b>
            {record.quaternionsScalarFirst.map((q, i) => (
              <code key={i}>
                #{record.recordIndicesOneBasedInSegment[i]}　
                {q.map((x) => signed(x, 8)).join('　')}
              </code>
            ))}
          </div>
        ))}
        <p>
          所选点相对 {edge.parent} 的 SPK 偏置为 [
          {edge.offset.map((x) => decimal(x, 4)).join(', ')}] m，基于{' '}
          {edge.frame}
          。相机支座的平移接在腕端，姿态参考却连到肘部。吊索只取固定端，未求解自由悬挂的抓具。
        </p>
      </details>
    </section>
  )
}

function Radiometer({ d }: { d: Landing }) {
  const rays = (['near', 'far'] as const).map((key) => {
    const b = d.radiometer[key],
      axis = lookDirection(d, b.axis)
    return {
      key: nameOf(key),
      bounds: b.boundaries.map((ray) => lookDirection(d, ray)),
      axis,
    }
  })
  function nameOf(k: string) {
    return k === 'near' ? '近场' : '远场'
  }
  // Orthographic projection of a unit direction, seen from above. Radial
  // coordinate cos(depression). No ground-intersection assumption.
  const cx = 216,
    cy = 227,
    r = 190
  const map = ({ local: [n, e] }: ReturnType<typeof lookDirection>) => [
    cx + r * e,
    cy - r * n,
  ]
  return (
    <section className="is-reading">
      <div>
        <small>03　/　仪器核 IK</small>
        <h2>从甲板往下看，是哪一个角？</h2>
        <p>
          HP³ 辐射计给出两束标称视线。图中每个轮廓由 18
          条边界射线组成。把它们从仪器系转到着陆器，再转到当地坐标，得到相对水平面的俯角。
        </p>
        <table>
          <thead>
            <tr>
              <th>视场</th>
              <th>甲板俯角</th>
              <th>当地俯角</th>
              <th>当地方位</th>
            </tr>
          </thead>
          <tbody>
            {rays.map(({ key, axis }) => (
              <tr key={key}>
                <th scope="row">{key}</th>
                <td>{decimal(axis.deck)}°</td>
                <td>{decimal(axis.down)}°</td>
                <td>{decimal(axis.bearing)}°</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p>
          这里没有辐射计光心的测量位置，也没有地面交点和角响应标定。轮廓只能用来讨论朝向和遮挡。
        </p>
        <a className="is-inline" href={vehicle('rad')}>
          在三维模型中找辐射计 <ArrowRight size={14} />
        </a>
      </div>
      <figure className="is-rad">
        <svg
          viewBox="0 0 435 263"
          role="img"
          aria-label="两组标称视场的下半球方向投影。近场离正下方更近，方位均偏北向西。"
        >
          {[0, 30, 60].map((a) => (
            <g key={a}>
              <path
                d={
                  'M' +
                  (cx - r * Math.cos((a * Math.PI) / 180)) +
                  ' ' +
                  cy +
                  'a1 1 0 0 1 ' +
                  2 * r * Math.cos((a * Math.PI) / 180) +
                  ' 0'
                }
                stroke="#4d6976"
                fill="none"
                strokeDasharray={a ? '3 4' : ''}
              />
              <text
                x={cx + r * Math.cos((a * Math.PI) / 180) * 0.84}
                y={cy - r * Math.cos((a * Math.PI) / 180) * 0.54}
                textAnchor="middle"
              >
                {a}°
              </text>
            </g>
          ))}
          <path d="M216 37V227M26 227H406" stroke="#597786" />
          <text x="216" y="24" textAnchor="middle">
            N
          </text>
          <text x="26" y="250" textAnchor="middle">
            W
          </text>
          <text x="406" y="250" textAnchor="middle">
            E
          </text>
          {rays.map(({ key, axis, bounds }, i) => {
            const [x, y] = map(axis),
              color = i ? '#ffb680' : '#82e0d1'
            return (
              <g key={key}>
                <polygon
                  points={bounds.map((v) => map(v).join(',')).join(' ')}
                  stroke={color}
                  fill={color}
                  fillOpacity=".22"
                  strokeWidth="1.8"
                />
                <circle cx={x} cy={y} r="3" fill={color} />
                <text
                  x={x - 41}
                  y={y + 4}
                  textAnchor="end"
                  style={{ fill: color }}
                >
                  {key}
                </text>
              </g>
            )
          })}
        </svg>
        <figcaption>
          从上往下看单位视线。下边中央为正下方，外圆为水平，内弧分别为俯角 30°
          和 60°。
        </figcaption>
      </figure>
    </section>
  )
}
export default function LandingStudy({ state, change }: Props) {
  const { data, error, retry } = usePublicData(resource)
  if (!data)
    return error ? (
      <p role="alert">
        着陆区文件未能读入。<button onClick={retry}>重新读取</button>
      </p>
    ) : (
      <p role="status">正在读取测量表和任务姿态…</p>
    )
  return (
    <>
      <SiteMap d={data} state={state} change={change} />
      <Arm d={data} state={state} change={change} />
      <Radiometer d={data} />
      <details className="is-evidence">
        <summary>获取复算文件与 NAIF 原始产品</summary>
        <p>
          运行 Python 脚本可获取并检查六个 SPICE 文件。坐标表按 Golombek 等表 2
          录入，与 SPK 的结构原点分别保留。原始任务数据来自 NASA/JPL/NAIF。
        </p>
        <code>python insight_arm.py --cache kernels --output insight</code>
        <div className="is-actions">
          <AssetDownload href={assetUrl('/repro/insight_arm.py')}>
            复算脚本 · Python
          </AssetDownload>
          <AssetDownload href={assetUrl(file)}>
            坐标、四元数与核对值 · JSON
          </AssetDownload>
          <a href={data.survey.source} target="_blank" rel="noreferrer">
            着陆区测量论文 ↗
          </a>
        </div>
        <div className="is-kernels">
          {data.usedProducts.map((item) => (
            <a
              key={item.filename}
              target="_blank"
              rel="noreferrer"
              href={item.url}
            >
              {item.filename} ↗
            </a>
          ))}
        </div>
      </details>
    </>
  )
}
