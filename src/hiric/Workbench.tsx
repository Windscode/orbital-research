import { ChevronDown } from 'lucide-react'
import {
  epochs,
  observe,
  norm,
  observerName,
  plot,
  position,
  scale,
  stamp,
  type Epoch,
  type Observer,
  type Result,
  type View,
} from './geometry'

export type Context = { e: Epoch; v: View; r: Result; change: (patch: Partial<View>) => void }
export const fmt = (x: number, n = 2) => x.toFixed(n)
export const plus = (x: number, n = 1) => {
  const mag = fmt(Math.abs(x), n)
  return (Number(mag) === 0 ? '' : x < 0 ? '−' : '+') + mag
}
export const km = (x: number) => Math.round(x).toLocaleString('en-US')
export const day = (e: Epoch) => e.utcMinute.slice(5, 10).replace('-', '.')
export const utc = (e: Epoch, t: number) => stamp(e, t).slice(11, Number.isInteger(t) ? 19 : 23)
export const name = (v: View) => observerName[v.observer]

function Sky({ e, v, r, change }: Context) {
  const { coords, lines, bounds, x, y, zoom } = plot(e, r)
  const [mx, my] = coords(r.start, 'mars')
  const [ox, oy] = coords(r.start, 'spacecraft')
  const [sx, sy] = coords(r.start, v.observer)
  const [ex, ey] = coords(r.end, v.observer)
  const unit = zoom > 7 ? 5 : 10
  const order: Observer[] = v.observer === 'spacecraft' ? ['mars', 'spacecraft'] : ['spacecraft', 'mars']
  const trail = (id: Observer) => {
    const [a, b] = coords(r.start, id)
    const [u, w] = coords(r.end, id)
    const angle = (Math.atan2(w - b, u - a) * 180) / Math.PI
    const selected = id === v.observer
    const col = id === 'mars' ? '#99d7ee' : '#ffb372'
    return (
      <g key={id}>
        <path
          d={'M' + bounds.map((q) => coords(q, id).join(' ')).join(' L')}
          fill="none"
          stroke={col}
          strokeOpacity=".25"
          strokeWidth="2"
          strokeDasharray="4 7"
        />
        <line
          x1={a}
          y1={b}
          x2={u}
          y2={w}
          stroke="#0b202e"
          strokeWidth={selected ? 10 : 6}
          strokeLinecap="round"
        />
        <line
          x1={a}
          y1={b}
          x2={u}
          y2={w}
          stroke={col}
          strokeWidth={selected ? 5 : 3.5}
          strokeDasharray={selected ? '' : '9 5'}
          strokeLinecap="round"
        />
        {Math.hypot(u - a, w - b) > 23 && (
          <path
            d="M0 0 L-13 -7 L-10 0 L-13 7 Z"
            transform={'translate(' + u + ' ' + w + ') rotate(' + angle + ')'}
            fill={col}
          />
        )}
        {Math.hypot(u - a, w - b) <= 23 && <circle cx={u} cy={w} r={3.2} fill={col} />}
      </g>
    )
  }
  const marker = (id: Observer) => {
    const [u, w] = coords(r.start, id)
    const col = id === 'mars' ? '#99d7ee' : '#ffb372'
    return (
      <g key={id} transform={'translate(' + u + ' ' + w + ')'}>
        {v.observer === id && (
          <circle r="15" stroke={col} strokeWidth="1.6" fill={col} fillOpacity=".15" />
        )}
        {id === 'mars' ? (
          <circle r="7" fill="#112938" stroke={col} strokeWidth="3.5" />
        ) : (
          <path d="M0 -9 L9 0 L0 9 L-9 0 Z" stroke={col} strokeWidth="3.4" fill="#112938" />
        )}
        <circle r="2" fill={col} />
      </g>
    )
  }
  return (
    <figure className="hi-sky">
      <div className="hi-sky-caption">
        <h2>天球轨迹</h2>
        <span>ICRF　·　几何推算</span>
      </div>
      <div className="hi-legend" role="group" aria-label="选择观察位置">
        {(['spacecraft', 'mars'] as const).map((id) => (
          <button
            key={id}
            className={'hi-observer hi-' + id}
            aria-pressed={v.observer === id}
            onClick={() => change({ observer: id })}
          >
            <i />
            {observerName[id]}
          </button>
        ))}
        <span>
          同刻视差 <b>{fmt(r.start.parallax)}″</b>
        </span>
      </div>
      <div className="hi-frame">
        <svg
          viewBox="0 0 600 342"
          role="img"
          aria-label={
            day(e) +
            '，天问一号与火星中心的天球视差为 ' +
            fmt(r.start.parallax) +
            ' 角秒。从' +
            name(v) +
            '看，' +
            v.span +
            ' 秒内预计移动 ' +
            fmt(r.selected.angle) +
            ' 角秒。'
          }
        >
          <g className="hi-grid" strokeWidth="1">
            {lines.map((k) => (
              <g key={k} stroke={k === 0 ? '#416276' : '#253f51'}>
                <line x1={x(k)} x2={x(k)} y2="342" />
                <line y1={y(k)} y2={y(k)} x2="600" />
              </g>
            ))}
          </g>
          {order.map(trail)}
          <line
            x1={mx}
            y1={my}
            x2={ox}
            y2={oy}
            stroke="#e6ebef"
            strokeWidth="2.5"
            strokeDasharray="3 6"
          />
          {order.map(marker)}
          {Math.hypot(ex - sx, ey - sy) <= 23 && (
            <g>
              <line x1={sx} y1={sy} x2={ex} y2={ey} stroke="white" strokeWidth="1.6" />
              <circle cx={ex} cy={ey} r="2.5" fill="white" stroke="#102633" strokeWidth=".8" />
            </g>
          )}
          <path
            d={'M29 311 v10 M29 316 h' + zoom * unit + ' M' + (29 + zoom * unit) + ' 311 v10'}
            stroke="#bed3df"
            strokeWidth="2"
            fill="none"
          />
          <path
            d="M563 70 v-44 m-4 7 4 -7 4 7 M563 70 h-44 m7 -4 -7 4 7 4"
            stroke="#bdd6e4"
            strokeWidth="2"
            fill="none"
          />
        </svg>
        <span className="hi-north">北</span>
        <span className="hi-east">东</span>
        <span className="hi-ruler">{unit}″</span>
      </div>
      <figcaption>
        圆点与菱形为同刻起点，白色虚线连接两个视点所见的彗星。粗线为所选轨迹，淡线延伸至试算范围两端。每格
        5″，图中未使用原始影像。
      </figcaption>
    </figure>
  )
}

function Scan({ e, v, r, change }: Context) {
  const { selected, ray } = r
  const zoom = selected.sweep < 1
  return (
    <section className="hi-scan">
      <div className="hi-scan-head">
        <h2>{name(v)}视角</h2>
        <span>{utc(e, v.offset)} UTC</span>
      </div>
      <div className="hi-result">
        <div>
          <span>预计像移</span>
          <strong>
            {fmt(selected.sweep, 3)} <small>px</small>
          </strong>
        </div>
        <div>
          <span>平均角速度</span>
          <strong>
            {fmt(selected.rate)} <small>″/min</small>
          </strong>
        </div>
      </div>
      <div className="hi-tape" aria-label={zoom ? '每格 0.1 个像元' : '每格 1 个像元'}>
        <div>
          <i style={{ width: selected.sweep * (zoom ? 100 : 10) + '%' }} />
        </div>
        <div>
          {[0, 2, 4, 6, 8, 10].map((i) => (
            <span key={i}>{zoom ? i / 10 : i}</span>
          ))}
        </div>
      </div>
      <p>
        按运动方向展开，<b>每格 {zoom ? '0.1' : '1'} 个像元</b>。以 1.94″/px 折算，{v.span} s 内扫过{' '}
        {fmt(selected.angle, 3)}″。
      </p>
      <div className="hi-slider">
        <label htmlFor="hi-span">
          间隔 <output>{fmt(v.span)} s</output>
        </label>
        <input
          type="range"
          id="hi-span"
          min={1.34}
          max={30}
          step={0.01}
          value={v.span}
          aria-valuetext={fmt(v.span) + ' 秒'}
          onChange={(ev) => change({ span: Math.round(ev.currentTarget.valueAsNumber * 100) / 100 })}
        />
        <div className="hi-picks">
          {([1.34, 15, 30] as const).map((t) => (
            <button key={t} aria-pressed={v.span === t} onClick={() => change({ span: t })}>
              {t === 1.34 ? '最长单帧 ' : t === 30 ? '整段 ' : ''}
              {t} s
            </button>
          ))}
        </div>
      </div>
      <dl className="hi-dl">
        <div>
          <dt>观测距离</dt>
          <dd>{km(ray.km)} km</dd>
        </div>
        <div>
          <dt>单程光行时</dt>
          <dd>{fmt(ray.delay, 3)} s</dd>
        </div>
        <div>
          <dt>赤经</dt>
          <dd>{fmt(ray.ra, 5)}°</dd>
        </div>
        <div>
          <dt>赤纬</dt>
          <dd>{plus(ray.dec, 5)}°</dd>
        </div>
      </dl>
    </section>
  )
}

function RelativeMotion({ e, v, r, change }: Context) {
  const d = r.drift
  const fixed = observe(e, { ...v, offset: 0, span: 30 }).drift.orbitOnly
  const x = 112 - 395 * d.east
  const y = 106 - 395 * d.north
  return (
    <details className="hi-note hi-drift">
      <summary>
        为什么论文写的是约 0.24″？
        <ChevronDown />
      </summary>
      <div>
        <figure>
          <svg
            viewBox="0 0 224 145"
            role="img"
            aria-label={
              '视差向量的东向变化 ' + plus(d.east, 4) + ' 角秒，北向变化 ' + plus(d.north, 4) + ' 角秒'
            }
          >
            <path d="M12 106 H212 M112 122 V6" stroke="#7a929f" strokeWidth="1.3" />
            {[39.5, 79].map((a) => (
              <path
                key={a}
                d={'M' + (112 - a) + ' 106 a' + a + ' ' + a + ' 0 0 1 ' + 2 * a + ' 0'}
                fill="none"
                stroke="#91a8b5"
                strokeDasharray="3 4"
              />
            ))}
            <path d={'M112 106 H' + x + ' V' + y} fill="none" stroke="#305d7c" strokeDasharray="3 2" />
            <line x1="112" y1="106" x2={x} y2={y} stroke="#a34d16" strokeWidth="3" />
            <circle cx={x} cy={y} r="4" fill="#b04d12" />
            <g fontSize="12" fill="#233e4f">
              <text x="8" y="99">
                东
              </text>
              <text x="119" y="15">
                北
              </text>
              <text x="108" y="138">
                0
              </text>
              <text x="141" y="123">
                0.1″
              </text>
              <text x="182" y="123">
                0.2″
              </text>
            </g>
          </svg>
          <figcaption>
            东向 {plus(d.east, 4)}″　北向 {plus(d.north, 4)}″
          </figcaption>
        </figure>
        <section>
          <h3>把两条轨迹移到同一起点</h3>
          <p>
            当前间隔 {v.span} 秒，两个终点在天球切平面上相距 <b>{fmt(d.total, 4)}″</b>
            。这项计算保留运动方向。若只比较各自移动的角距离，两者相差 {fmt(d.lengthDifference, 4)}″。
          </p>
          <p>
            论文第 II.2 节估计，轨道器运动在 30 秒内引入约 0.24″
            的视差。本站把彗星相对火星的位置固定在表列时刻，只改变轨道器位置，{day(e)} 的 30 秒结果为{' '}
            <b>{fmt(fixed, 4)}″</b>。原文未列逐段计算细节，这里保留数值差异。
          </p>
          {(v.offset !== 0 || v.span !== 30) && (
            <button onClick={() => change({ offset: 0, span: 30 })}>回到表列起点，比较 30 秒</button>
          )}
        </section>
      </div>
    </details>
  )
}

export function Workbench(ctx: Context) {
  const { e, v, r, change } = ctx
  const which = epochs.indexOf(v.epoch)
  return (
    <>
      <div className="hi-work">
        <Sky {...ctx} />
        <Scan {...ctx} />
      </div>
      <div className="hi-clock">
        <section className="hi-slider">
          <label htmlFor="hi-offset">
            相对表列分钟的起点偏移 <output>{plus(v.offset, 0)} s</output>
          </label>
          <input
            type="range"
            id="hi-offset"
            min={-30}
            max={30}
            step={1}
            value={v.offset}
            aria-valuetext={plus(v.offset, 0) + ' 秒，起点 ' + utc(e, v.offset) + ' UTC'}
            onChange={(ev) => change({ offset: ev.currentTarget.valueAsNumber })}
          />
          <div className="hi-picks">
            {[-30, 0, 30].map((t) => (
              <button key={t} aria-pressed={t === v.offset} onClick={() => change({ offset: t })}>
                {t === 0 ? '表列时间' : plus(t, 0) + ' s'}
              </button>
            ))}
          </div>
        </section>
        <div>
          <h3>若起点改变，目标方向偏移 {fmt(r.selected.clock, 3)} px</h3>
          <p>
            论文表 1 将时间列到分钟。取 {e.utcMinute.slice(11)}:00 UTC 为计算参考，前后 30
            秒用于试算时刻敏感性。首帧的实际秒数和每帧间隔未在表中给出。
          </p>
        </div>
      </div>
      <div className="hi-reading">
        <h3>
          {which === 1 ? '两条轨迹几乎重合' : which === 0 ? '视差大于整段像移' : '两个地点，两个起点'}
        </h3>
        <p>
          同一时刻，两个视点给出相差 <b>{fmt(r.start.parallax / scale, 2)} px</b> 的目标方向。
          {v.span} s 内，彗星从天问一号看移动 {fmt(r.spacecraft.sweep, 3)} px，从火星中心看移动{' '}
          {fmt(r.mars.sweep, 3)} px，两者只差 <b>{fmt(r.drift.lengthDifference / scale, 4)} px</b>。
        </p>
      </div>
      <RelativeMotion {...ctx} />
    </>
  )
}

export function Baseline({ e, r, v }: Context) {
  const { start } = r
  const radius = norm(start.mso)
  const f = 170 / 16000
  const x = 66 + f * start.radial,
    y = 131 - f * start.transverse
  const off = start.parallax / scale
  const grid = position(e, 0)
  const flags = e.bad05ms.length
  return (
    <div className="hi-baseline">
      <div className="hi-geometry">
        <h3>轨道器在哪儿</h3>
        <svg
          viewBox="0 0 332 169"
          role="img"
          aria-label={
            '轨道器距火星中心 ' +
            km(radius) +
            ' 千米，垂直于视线方向的距离为 ' +
            km(start.transverse) +
            ' 千米。'
          }
        >
          <defs>
            <radialGradient id="hi-mars-lit" cx=".78" cy=".22" r=".97">
              <stop offset="0" stopColor="#e4a777" />
              <stop offset=".72" stopColor="#b65933" />
              <stop offset="1" stopColor="#633728" />
            </radialGradient>
          </defs>
          <circle cx={66} cy={131} r={35.99} fill="url(#hi-mars-lit)" />
          <path
            d="M66 131 H309 m-8 -4 8 4 -8 4"
            fill="none"
            stroke="#698696"
            strokeDasharray="4 3"
            strokeWidth="1.3"
          />
          <path d={'M66 131 L' + x + ' ' + y + ' V131'} fill="none" stroke="#193b53" strokeWidth="1.8" />
          <path d={'M' + x + ' 131 V' + y} stroke="#b5521d" strokeWidth="3" fill="none" />
          <circle cx="66" cy="131" r="3.8" fill="#122c42" />
          <path
            d="M0 -6 L6 0 L0 6 L-6 0 Z"
            transform={'translate(' + x + ' ' + y + ')'}
            fill="#172f45"
          />
          <g fontSize="13" fill="#2c4c5e">
            <text x="7" y="85">
              火星
            </text>
            <text x={x} y={y - 13} textAnchor="middle">
              天问一号
            </text>
            <text x="309" y="153" textAnchor="end">
              向彗星
            </text>
            <text x={x + 11} y={y + (131 - y) * 0.5 + 5} fill="#95420f">
              {km(start.transverse)} km
            </text>
          </g>
        </svg>
        <p>
          把火星中心到轨道器的 {km(radius)} km 分成沿视线和垂直于视线的两段。橙线长{' '}
          {km(start.transverse)} km，对应约 {fmt(off, 2)} 个像元的视差。图示平面随视线旋转。
        </p>
      </div>
      <div>
        <h3>从磁强计日表取轨道位置</h3>
        <p>
          中科大 MOMAG 团队在每秒一条的磁场产品中附有轨道器位置。取火星太阳轨道坐标系（MSO），+X
          指向太阳，+Z 沿火星公转轨道北法线，+Y 补成右手系。
        </p>
        <table className="hi-position">
          <thead>
            <tr>
              <th>UTC</th>
              {['X', 'Y', 'Z'].map((a) => (
                <th key={a}>{a} / km</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {(
              [
                [0, grid],
                [v.offset, start.mso],
              ] as const
            ).map(([t, p], i) => (
              <tr key={i}>
                <th>
                  {i ? '试算' : '参考'}
                  <small>{utc(e, t)}</small>
                </th>
                {p.map((x, j) => (
                  <td key={j}>{fmt(x, 1)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        <p>
          参考点由 {utc(e, e.positions[3][0] / 1000)} 和 {utc(e, e.positions[3][1] / 1000)} UTC 的两条 00
          记录插值。 在 −30 至 +60 s 的 90 条记录中，
          {flags ? '排除了 ' + flags + ' 条 05 标记记录' : '质量标记均为 00'}。本站按 10
          秒取位置节点，与其余有效记录相比，最大位置差约 {fmt(e.maxGridErrorM, 2)} m。
        </p>
      </div>
    </div>
  )
}
