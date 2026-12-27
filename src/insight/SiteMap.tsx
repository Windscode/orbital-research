import { useState } from 'react'
import { ArrowRight, ArrowLeftRight, Download } from 'lucide-react'
import { saveCsv } from '../research/Exports'
import { plateEdge } from './outline'
import { locations, reference, separation, surveyCsv, toSite } from './geometry'
import type { Landing, Point, V } from './geometry'
import type { Settings } from './state'
import type { Change } from './Inspector'
import { decimal, signed } from './Traces'

const records = Object.keys(locations) as Point[]
export const vehicle = (part: string) => '#/vehicles?model=insight&part=' + part
const scale = 88
const X = (v: V) => 290 + v[1] * scale,
  Y = (v: V) => 212 - v[0] * scale
const xy = (v: V) => X(v) + ',' + Y(v)
const arc = Array.from({ length: 10 }, (_, i) => (i * Math.PI) / 5)
function SurveyMap({
  d,
  a,
  b,
  select,
}: {
  d: Landing
  a: Point
  b: Point
  select: (k: Point) => void
}) {
  const ground = (p: Point) => reference(d, p).listed
  const here = (x: number, z: number, h = 0) => toSite(d, [-z, x, 0.9561 - h])
  const deck = plateEdge.map(([x, z]) => xy(here(x, z))).join(' ')
  const labels: [Point, string, number, number][] = [
    ['seisGround', 'SEIS', -111, 20],
    ['wtsGround', 'WTS', -114, -39],
    ['hp3Ground', 'HP³', 75, 4],
    ['shoulder', 'IDA', -109, 24],
    ['riseEast', 'RISE', 76, 20],
  ]
  const from = ground(a),
    to = ground(b)
  const armPath = (
    ['shoulder', 'elevation', 'elbow', 'wrist', 'scoop'] as const
  )
    .map((j) => xy(toSite(d, d.mechanicalCoordinates[j])))
    .join(' ')
  const xs = Array.from({ length: 7 }, (_, i) => i - 3)
  const ys = [-2, -1, 0, 1, 2]
  return (
    <svg
      viewBox="0 0 640 426"
      className="is-map"
      role="group"
      aria-label="洞察号着陆区俯视图。北向上、东向右，选标签可替换测量点。"
    >
      <g stroke="#274452" fill="none">
        {xs.map((x) => (
          <path key={x} d={'M' + (290 + x * scale) + ' 17v378'} />
        ))}
        {ys.map((y) => (
          <path key={y} d={'M16 ' + (212 - y * scale) + 'h604'} />
        ))}
        <path
          d="M290 16v380M16 212h604"
          stroke="#4c6772"
          strokeDasharray="5 5"
        />
      </g>
      <g fill="#bccfd3" fontSize="16">
        <text x="18" y="25">
          N
        </text>
        <path
          d="M24 70V36m-6 10 6-10 6 10"
          fill="none"
          stroke="#d9e0dc"
          strokeWidth="2"
        />
        <text x="591" y="202">
          E
        </text>
        <path
          d="M486 379v6h88v-6"
          fill="none"
          stroke="#d9e0dc"
          strokeWidth="2"
        />
        <text x="530" y="375" textAnchor="middle">
          1 m
        </text>
      </g>
      {[-1, 1].map((s) => {
        const centre = here(s * 1.925, -0.166, -0.099)
        const ring = (radius: number) =>
          arc.map((angle) =>
            here(
              s * (1.925 + radius * Math.cos(angle)),
              -0.166 + radius * Math.sin(angle),
              -0.099,
            ),
          )
        return (
          <g key={s}>
            <path
              d={'M' + xy(centre) + 'L' + xy(here(0.747 * s, -0.166, -0.079))}
              stroke="#9e9273"
              strokeWidth="9"
            />
            <polygon
              points={ring(1.075).map(xy).join(' ')}
              stroke="#cd9965"
              fill="#234761"
              strokeWidth="2"
            />
            {ring(1.075).map((v, i) => (
              <path
                key={i}
                d={'M' + xy(v) + 'L' + xy(centre)}
                stroke="#aa9876"
                strokeWidth="1.2"
              />
            ))}
            {[0.24, 0.44, 0.64, 0.84].map((r) => (
              <polygon
                key={r}
                points={ring(r).map(xy).join(' ')}
                stroke="#5b7a87"
                strokeWidth="1"
                fill="none"
              />
            ))}
            <circle cx={X(centre)} cy={Y(centre)} r="6" fill="#dfb586" />
          </g>
        )
      })}
      <polygon points={deck} stroke="#c4b99e" strokeWidth="2" fill="#435862" />
      <polygon
        points={plateEdge
          .map(([x, z]) => xy(here(0.87 * x, 0.87 * z)))
          .join(' ')}
        stroke="#9bacaa"
        fill="none"
        strokeDasharray="2 3"
      />
      <circle
        cx={X(ground('wtsGround'))}
        cy={Y(ground('wtsGround'))}
        r="31"
        fill="#4d5c5d"
        stroke="#c3bda9"
        strokeWidth="2"
      />
      <circle
        cx={X(ground('seisGround'))}
        cy={Y(ground('seisGround'))}
        r="15"
        fill="#82634e"
        stroke="#ffe0bc"
        strokeDasharray="3 3"
      />
      <rect
        x={X(ground('hp3Ground')) - 12}
        y={Y(ground('hp3Ground')) - 15}
        width="24"
        height="30"
        rx="4"
        fill="#635846"
        stroke="#e4c398"
      />
      <polyline
        points={armPath}
        stroke="#e4a565"
        fill="none"
        strokeLinejoin="round"
        strokeWidth="7"
      />
      {records.map((key) => (
        <circle
          key={key}
          cx={X(ground(key))}
          cy={Y(ground(key))}
          r="2.75"
          fill="#bdd6dd"
        />
      ))}
      {labels.map(([key, label, dx, dy]) => {
        const x = X(ground(key)),
          y = Y(ground(key)),
          tx = x + dx,
          ty = y + dy
        return (
          <g
            key={key}
            className="is-pick"
            role="button"
            tabIndex={0}
            aria-label={'在图上选择' + locations[key][0]}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                select(key)
              }
            }}
            onClick={() => select(key)}
          >
            <path
              d={'M' + x + ' ' + y + 'L' + tx + ' ' + ty}
              stroke="#92aeba"
              strokeDasharray="4 3"
            />
            <g transform={'translate(' + tx + ' ' + ty + ')'}>
              <g className="is-map-label">
                <rect
                  x="-43"
                  y="-21"
                  rx="4"
                  width="86"
                  height="42"
                  fill="#14303d"
                  stroke="#567680"
                />
                <text
                  x="0"
                  y="7"
                  fill="#f4f0e1"
                  textAnchor="middle"
                  fontSize="20"
                >
                  {label}
                </text>
              </g>
            </g>
          </g>
        )
      })}
      <g pointerEvents="none">
        <path
          d={'M' + xy(from) + 'L' + xy(to)}
          stroke="#fff9eb"
          strokeWidth="2"
        />
        <circle
          cx={X(from)}
          cy={Y(from)}
          r="10"
          stroke="#ffb771"
          strokeWidth="3"
          fill="none"
        />
        <circle
          cx={X(to)}
          cy={Y(to)}
          r="5"
          fill="#efffff"
          stroke="#163040"
          strokeWidth="1.5"
        />
      </g>
    </svg>
  )
}

const pairs: [Point, Point, string][] = [
  ['seisGround', 'wtsGround', '仪器与罩体'],
  ['shoulder', 'seisGround', '肩部到仪器'],
  ['seisGround', 'hp3Ground', '仪器到探针'],
]
function PointChoice({
  which,
  value,
  choose,
}: {
  which: 'A' | 'B'
  value: Point
  choose: (p: Point) => void
}) {
  return (
    <label className="is-point">
      <b>{which}</b>
      <select
        aria-label={'测量点 ' + which}
        value={value}
        onChange={(e) => choose(e.target.value as Point)}
      >
        {records.map((key) => (
          <option value={key} key={key}>
            {locations[key][0]}
          </option>
        ))}
      </select>
    </label>
  )
}

function Closure({ d, a, b }: { d: Landing; a: Point; b: Point }) {
  const [choice, C] = useState<'A' | 'B'>('A')
  const point = choice === 'A' ? a : b
  const { sm, ida, idaListed, listed, site, closure } = reference(d, point)
  return (
    <section className="is-reading">
      <div>
        <small>01　/　参考点</small>
        <h2>数到毫米，能信到哪一位？</h2>
        <p>
          <a href={d.survey.source} target="_blank" rel="noreferrer">
            Golombek 等，表 2
          </a>{' '}
          给出 21 个点在三个坐标系中的位置。吊点和地面参考点各有定义。SEIS
          和罩体分别部署，二者的地面参考点水平相隔约 6.5 cm。
        </p>
        <p>
          从表中 SM 坐标减去肩部原点，再反转 X、Y 得到机械臂坐标 IDA。按偏航
          180.495°、俯仰 −2.684°、滚转 −2.934° 变换到当地北、东、下坐标 Site。
        </p>
        <p>
          全表分量的最大回算差为{' '}
          {decimal(d.survey.largestCoordinateResidualM * 1000, 3)}{' '}
          mm。这个量检验坐标约定与舍入，实际定位精度约为{' '}
          {d.survey.estimatedAccuracyM * 100}{' '}
          cm。图上罩体、甲板和太阳翼为结构示意。
        </p>
      </div>
      <div className="is-compare">
        <div className="is-toggle">
          {(['A', 'B'] as const).map((k) => (
            <button key={k} aria-pressed={choice === k} onClick={() => C(k)}>
              核对 {k}
            </button>
          ))}
          <a href={vehicle(locations[point][1])}>
            看三维部件 <ArrowRight size={14} />
          </a>
        </div>
        <table>
          <caption>{locations[point][0]} · m</caption>
          <thead>
            <tr>
              <th>坐标系</th>
              <th>X / 北</th>
              <th>Y / 东</th>
              <th>Z / 下</th>
            </tr>
          </thead>
          <tbody>
            {(
              [
                ['SM 原表', sm],
                ['IDA 原表', idaListed],
                ['IDA 回算', ida],
                ['Site 原表', listed],
                ['Site 回算', site],
              ] as const
            ).map(([key, row]) => (
              <tr key={key}>
                <th scope="row">{key}</th>
                {row.map((n, i) => (
                  <td key={i}>{decimal(n, 4)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        <p>
          该点两次变换与原表的最大分量差为 {decimal(closure * 1000, 3)}{' '}
          mm。北、东、下只对应 Site 行。
        </p>
      </div>
    </section>
  )
}
export function SiteMap({
  d,
  state: { from: a, to: b },
  change,
}: {
  d: Landing
  state: Settings
  change: Change
}) {
  const [target, T] = useState<'A' | 'B'>('B')
  const { delta, horizontal, total } = separation(d, a, b)
  const close = horizontal < 0.1
  return (
    <>
      <section className="is-panel is-site" aria-label="着陆区测量图">
        <div className="is-geo">
          <div className="is-sheet">
            <div className="is-label">
              <span>埃律西昂平原 · 俯视</span>
              <b>Site / N–E</b>
            </div>
            <SurveyMap
              d={d}
              a={a}
              b={b}
              select={(point) =>
                change(target === 'A' ? { from: point } : { to: point })
              }
            />
            <div className="is-label">
              <span>点图上标签设置</span>
              <div className="is-select" role="group" aria-label="图上选点">
                {(['A', 'B'] as const).map((k) => (
                  <button
                    key={k}
                    aria-pressed={target === k}
                    onClick={() => T(k)}
                  >
                    {k} 点
                  </button>
                ))}
              </div>
            </div>
          </div>
          <div className="is-distance">
            <div className="is-label">
              <span>两点的水平距离</span>
              <button onClick={() => change({ from: b, to: a })}>
                <ArrowLeftRight size={15} />
                交换两点
              </button>
            </div>
            <strong>
              {decimal(horizontal * (close ? 1000 : 1), close ? 2 : 4)}{' '}
              <small>{close ? 'mm' : 'm'}</small>
            </strong>
            <div className="is-geo-nums">
              {delta.map((n, i) => (
                <span key={i}>
                  {['北', '东', '下'][i]} / m<b>{signed(n, 4)}</b>
                </span>
              ))}
            </div>
            <PointChoice
              which="A"
              value={a}
              choose={(from) => change({ from })}
            />
            <PointChoice which="B" value={b} choose={(to) => change({ to })} />
            <div className="is-presets">
              {pairs.map(([from, to, label]) => (
                <button
                  key={label}
                  aria-pressed={a === from && b === to}
                  onClick={() => change({ from, to })}
                >
                  {label}
                </button>
              ))}
            </div>
            <p>
              {a === b
                ? '两个选项指向同一参考点。'
                : '从 A 到 B，空间直距 ' + decimal(total, 4) + ' m。'}
              以原表的 Site 坐标作差，垂直方向向下为正。
            </p>
          </div>
        </div>
      </section>
      <div className="is-annotations">
        <p>
          橙环为 A，白点为
          B。三维模型中的甲板有倾角，实际竖直方向按当地坐标系确定。HP³
          标的是支架最初部署时的位置。
        </p>
        <div>
          <button onClick={() => saveCsv('insight-survey', surveyCsv(d))}>
            <Download size={15} />
            21 个参考点 · CSV
          </button>
        </div>
      </div>
      <Closure d={d} a={a} b={b} />
    </>
  )
}
