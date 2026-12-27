import { useEffect, useState } from 'react'
import {
  ArrowUpRight,
  Check,
  CircleAlert,
  Maximize2,
  Minimize2,
} from 'lucide-react'
import {
  experimentFor,
  illumination,
  identifier,
  originalView,
  plateUrl,
} from './array'
import { BenchActions, Param } from '../relay/BenchControls'
import { assetUrl } from '../assetUrl'
import {
  trace,
  idealAperture,
  idealLimit,
  materials,
  type Illumination,
  type Medium,
  type Trace,
} from './ray'
import {
  arnoldRows,
  beamCSV,
  beamUrl,
  defaults,
  examples,
  readBeam,
  report,
} from './settings'
import { Entrance, OpticalDrawing } from './OpticalDrawing'
import LimitDiagram from './LimitDiagram'
import '../relay/bench.css'
import './optics.css'

const angle = (v: number) => v.toFixed(2) + '°'
const eventNames = {
  entry: '入射面',
  plane: '背面',
  exit: '出射面',
  wall: '侧壁',
  edge: '交棱',
  trapped: '端面全反射',
}
function outcome(ray: Trace) {
  switch (ray.events.at(-1)!.kind) {
    case 'edge':
      return [
        '光线碰到交棱',
        '棱线上没有唯一的法线。移动入射点，避开这条边界。',
      ]
    case 'wall':
      return [
        '光线碰到侧壁',
        '这条光路到达了圆柱侧壁。这里只跟踪三个背面，不继续计算支架或侧壁的杂散光。',
      ]
    case 'trapped':
      return [
        '光线未能穿出端面',
        '回到圆形端面时的角度太大，仍发生全反射。跟踪在这里停止。',
      ]
  }
  if (!ray.complete)
    return [
      '未经过三个背面',
      '这条光路提前离开了端面。它没有走完角反射器的三次反射。',
    ]
  return ray.total
    ? [
        '三面均为全反射',
        ray.deviation! > 0.0001
          ? '出射方向略偏离原路的反向。关闭二面角偏置，比较同一入射点的返回方向。'
          : '三个相互垂直的背面依次翻转光线方向的三个分量。出射光与入射光平行反向，位置可以不同。',
      ]
    : [
        '一个背面出现透射',
        '部分光能可以透过背面。图中继续跟踪镜面反射分支，线条亮度不表示剩余功率。',
      ]
}

function Angles({ ray }: { ray: Trace }) {
  const planes = ray.events.filter((e) => e.kind === 'plane')
  return (
    <div className="cc-angles">
      <b>
        反射顺序<small>临界角 {angle(ray.critical)}</small>
      </b>
      {[0, 1, 2].map((i) => {
        const m = planes[i]
        if (!m)
          return (
            <div key={i} className="cc-miss">
              <span>{i + 1}　—</span>
              <small>未到达</small>
            </div>
          )
        return (
          <div key={i} data-pass={m.total}>
            <span>
              {'ABC'[m.face!]}　{angle(m.angle!)}
            </span>
            <small>
              {m.total ? <Check size={14} /> : <CircleAlert size={14} />}
              {m.total ? '全反射' : '有透射'}
            </small>
          </div>
        )
      })}
    </div>
  )
}

function Readouts({ beam, ray }: { beam: Illumination; ray: Trace }) {
  const { inside, fraction } = idealAperture(
    beam.incidence,
    materials[beam.medium].index,
  )
  const miss = ray.deviation
  return (
    <section className="cc-summary">
      <dl>
        {[
          ['入射后的折射角', angle(inside)],
          ['理想回射区占比', (100 * fraction).toFixed(2) + '%'],
          ['玻璃内几何路程', ray.length.toFixed(2) + ' mm'],
          [
            '与原路反向的夹角',
            miss === undefined
              ? '未回射'
              : (miss < 1e-7 ? '0' : miss.toFixed(3)) + '″',
          ],
        ].map(([label, value]) => (
          <div key={label}>
            <dt>
              {beam.medium === 'ir' ? label.replace('玻璃', '锗') : label}
            </dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <details className="cc-details">
        <summary>逐点检查光线坐标和路程</summary>
        <p>
          原点是三背面的公共顶点，z 轴指向圆形端面中心。所有长度以 mm
          计，累计列只加几何路程。背面入射角从局部法线量起。
        </p>
        <div
          className="cc-table"
          role="region"
          aria-label="光路追迹坐标表"
          tabIndex={0}
        >
          <table>
            <thead>
              <tr>
                {['交点', 'x', 'y', 'z', '累计', '背面入射角'].map((c) => (
                  <th key={c}>{c}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {ray.events.map((e, i) => (
                <tr key={i}>
                  <th scope="row">
                    {eventNames[e.kind]}
                    {e.face !== undefined && ' ' + 'ABC'[e.face]}
                  </th>
                  {e.point.map((value, j) => (
                    <td key={j}>{value.toFixed(5)}</td>
                  ))}
                  <td>{e.length.toFixed(5)}</td>
                  <td>
                    {e.angle === undefined ? '—' : e.angle.toFixed(5) + '°'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </section>
  )
}

function Methods() {
  return (
    <section className="cc-methods">
      <figure>
        <img
          loading="lazy"
          src={assetUrl('/images/plates/lageos-glass.webp')}
          alt="从第二半球极点拆下一枚熔石英角反射器和压环，露出下方的安装孔"
        />
        <figcaption>
          第二半球的极点 · 本站模型拆解图。压环和配合间隙为示意。
        </figcaption>
      </figure>
      <article>
        <small>03　/　飞行器与地面观测</small>
        <h3>为什么要把直角改动 1.25 角秒？</h3>
        <p>
          激光从地面往返一次的时间里，测站和卫星已经发生相对位移。严格反向的光束在接收时可能偏离望远镜。LAGEOS
          的熔石英棱镜将三个二面角都略微放大，改变返回光的角分布，补偿速度像差。切换到标称偏置，看同一束光偏了几角秒。
        </p>
        <p>
          一条射线只能解释几何方向。422 枚熔石英和 4
          枚锗棱镜处在不同位置，实际回波还受到照明、偏振、衍射、速度与测站计时方式的影响。
        </p>
        <div className="cc-links">
          <a href="#/vehicles?model=lageos-1">
            拆解整星 <ArrowUpRight size={15} />
          </a>
          <a href="#/lab?experiment=laser-ranging">
            三座测站的回波 <ArrowUpRight size={15} />
          </a>
          <a href="#/knowledge?read=lesson%2Flaser-epochs">
            测距时标 <ArrowUpRight size={15} />
          </a>
        </div>
      </article>
      <details className="cc-details">
        <summary>几何推导、数据出处与适用边界</summary>
        <h4>口径与法线</h4>
        <p>
          按 Arnold 的
          <a href={report + '#page=8'} target="_blank" rel="noreferrer">
            角锥规格
          </a>
          ，口径半径 r = 19.05 mm，顶点到端面距离 h = 27.8384
          mm。熔石英标称二面角 90° + 1.25″，锗为 90°，规格容差均为
          ±0.5″。图中投影采用一枚局部参考棱镜，α 取零。整星模型各枚 α 按
          <a href={report + '#page=12'} target="_blank" rel="noreferrer">
            图 3 和表 2
          </a>
          旋转。
        </p>
        <p>
          从端面外向里看，光源方位从 +x 逆时针量起，三条真实棱的投影在
          90°、210°、−30°。A、B、C
          表示分别与这三条棱相对的背面。若三个二面角都是 90° +
          δ，则任意两个内法线的点积为 sin δ，法线的 z 分量为 √((1 + 2 sin δ) /
          3)。
        </p>
        <h4>折射、镜面反射和裁切</h4>
        <p>
          取外部折射率为 1，内部为 n。斯涅尔定律给出进入角锥后的角度 ψ =
          arcsin(sin φ /
          n)。逐段求光线与三背面、圆柱侧壁和端面的最近交点。碰到背面时按 d′ = d
          − 2(d · k)k 翻转法向分量。与法线的夹角大于 arcsin(1/n)
          时标记为全反射。
        </p>
        <p>
          理想直角下，将三次反射沿镜面展开，出口圆盘相对入口平移 2h tan ψ。令 u
          = min(1, h tan ψ / r)，则两圆交集占入口面积的比例为 2[arccos u − u√(1
          −
          u²)]/π。绿色面积和截止曲线均按理想直角计算，不含入射投影余弦、菲涅耳损耗或压环遮挡。启用偏置时，单条射线仍按实际选定的二面角计算。
        </p>
        <p>
          没有合成六种反射顺序间的相干相位、远场衍射、热变形或星上整阵波形。进一步参阅{' '}
          <a
            href="https://tmurphy.physics.ucsd.edu/papers/ao-52-2-117.pdf"
            target="_blank"
            rel="noreferrer"
          >
            Murphy 与 Goodrow（2013）的偏振和远场模型
          </a>
          。
        </p>
        <h4>与公开表格逐项比对</h4>
        <p>
          几何计算以外部入射角为自变量，找任一背面首次达到临界条件的角度，再与几何回射区消失时的角度取较小值。下表复列{' '}
          <a href={report + '#page=27'} target="_blank" rel="noreferrer">
            NASA-CR-157182 表 3
          </a>
          ，单位为度。+30° 一行由口径决定。
        </p>
        <div
          className="cc-table"
          tabIndex={0}
          role="region"
          aria-label="报告表 3 与计算值对照"
        >
          <table>
            <thead>
              <tr>
                <th>方位</th>
                <th>532 nm 原表</th>
                <th>计算</th>
                <th>694.3 nm 原表</th>
                <th>计算</th>
              </tr>
            </thead>
            <tbody>
              {arnoldRows.map(([a, g, r]) => (
                <tr key={a}>
                  <th scope="row">{a}</th>
                  <td>{g.toFixed(3)}</td>
                  <td>{idealLimit(a, 1.461).angle.toFixed(5)}</td>
                  <td>{r.toFixed(3)}</td>
                  <td>{idealLimit(a, 1.455).angle.toFixed(5)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </section>
  )
}

export default function CornerCube() {
  const [wide, enlarge] = useState(false)
  const [beam, set] = useState(() => readBeam(location.hash))
  const [origin, remember] = useState(() => originalView(location.hash))
  const initial = origin ? illumination(origin) : null
  const sameView = initial && beamUrl(beam) === beamUrl(initial)
  const update = (p: Partial<Illumination>) => set((old) => ({ ...old, ...p }))
  useEffect(() => {
    const sync = () => {
      set(readBeam(location.hash))
      remember(originalView(location.hash))
    }
    window.addEventListener('hashchange', sync)
    return () => window.removeEventListener('hashchange', sync)
  }, [])
  const ray = trace(beam)
  const [headline, reason] = outcome(ray)
  const mat = materials[beam.medium]
  const href = beamUrl(beam)
  return (
    <article className="cc-lab">
      <header>
        <div>
          <h2>角反射器的光路</h2>
          {origin && initial ? (
            <p className="cc-origin">
              <a href={plateUrl(origin)}>
                ← LAGEOS-1　{identifier(origin.site)}
              </a>
              <span>
                {sameView
                  ? '沿图中视线入射，入射点取自端面内的示例。'
                  : '参数已调整。'}
              </span>
              {!sameView && (
                <button onClick={() => set(initial)}>恢复所选光束</button>
              )}
            </p>
          ) : (
            <p>
              跟踪一束光穿过 LAGEOS-1 的棱镜，看看三个背面如何把光送回去。{' '}
              <a href="#/vehicles?exhibit=index&plate=sphere">
                在球面选一枚棱镜 ↗
              </a>
            </p>
          )}
        </div>
        <BenchActions
          href={origin && sameView ? experimentFor(origin) : href}
          reset={() => set(initial ?? defaults)}
          makeCsv={() => beamCSV(beam)}
          name="orbital-corner-cube"
        />
      </header>
      <div className="cc-bench">
        <div className="cc-plate" data-expanded={wide}>
          <div className="cc-caption">
            <span>01　/　单枚棱镜</span>
            <button
              type="button"
              aria-expanded={wide}
              onClick={() => enlarge(!wide)}
            >
              {wide ? (
                <>
                  <Minimize2 size={14} />
                  并排
                </>
              ) : (
                <>
                  <Maximize2 size={14} />
                  放大
                </>
              )}
            </button>
            <b>
              {mat.wave}　·　n = {mat.index.toFixed(3)}
            </b>
          </div>
          <div className="cc-optic">
            <OpticalDrawing beam={beam} ray={ray} />
            <Entrance beam={beam} ray={ray} update={update} />
          </div>
          <Angles ray={ray} />
        </div>
        <section className="cc-setup">
          <div className="cc-examples">
            {examples.map((e) => (
              <button
                key={e.label}
                aria-pressed={beamUrl(e.state) === href}
                onClick={() => set(e.state)}
              >
                {e.label}
              </button>
            ))}
          </div>
          <label className="cc-material">
            材料与波长
            <select
              value={beam.medium}
              onChange={(e) => {
                const medium = e.currentTarget.value as Medium
                update({ medium, nominal: medium !== 'ir' && beam.nominal })
              }}
            >
              {Object.entries(materials).map(([key, m]) => (
                <option key={key} value={key}>
                  {m.name} · {m.wave}
                </option>
              ))}
            </select>
          </label>
          <Param
            label="外部入射角 φ"
            unit="°"
            value={beam.incidence}
            min={0}
            max={70}
            step={0.1}
            set={(incidence) => update({ incidence })}
          />
          <Param
            label="光源方位角 θ"
            unit="°"
            value={beam.azimuth}
            min={-30}
            max={90}
            step={0.1}
            set={(azimuth) => update({ azimuth })}
          />
          <label className="cc-offset">
            <input
              type="checkbox"
              disabled={beam.medium === 'ir'}
              checked={beam.nominal}
              onChange={(e) => update({ nominal: e.target.checked })}
            />
            {beam.medium === 'ir'
              ? '锗的标称二面角为直角'
              : '采用石英标称二面角偏置 +1.25″'}
          </label>
          <div className="cc-result" data-return={ray.total}>
            <h3 role="status">{headline}</h3>
            <p>{reason}</p>
          </div>
        </section>
      </div>
      <Readouts beam={beam} ray={ray} />
      <LimitDiagram beam={beam} update={update} />
      <Methods />
    </article>
  )
}
