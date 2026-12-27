import { ArrowUpRight, CheckCircle2 } from 'lucide-react'
import { disrBands, disrCalibrationUrl, disrPixel } from './disr'
import {
  attitude,
  disrColor,
  disrNames,
  anchorComparison,
  sweepKm,
  solutionTitles,
  early,
  tiltMark,
  trueDistance,
  type Solution,
  type SurfacePoint,
} from './disrProjection'
import { fix, initialPixel, km, type Bindings } from './disrView'

const solutions = ['level', 'predicted', 'early'] as const
const deg = Math.PI / 180
const here = (angle: number, r: number) => [
  40 + Math.cos(angle * deg) * r,
  58 + Math.sin(angle * deg) * r,
]
const pos = (angle: number, r: number) => here(angle, r).join(',')
const range = (a: number, b: number) =>
  Math.abs(a - b) < 0.1
    ? fix(a, 1)
    : fix(Math.min(a, b), 1) + '–' + fix(Math.max(a, b), 1)
export function PixelGeometry({ t, v, change }: Bindings) {
  const { band, x, y } = v,
    f = t.frames[band]
  const { hit: h, pixel: r, area: k } = tiltMark(f, attitude(t, v.pose), x, y)
  return (
    <>
      <dl className="di-kpis" aria-live="polite" aria-atomic="true">
        <div>
          <dt>
            {band} ({x}, {y})
          </dt>
          <dd>
            {r.dn}
            <small> DN</small>
          </dd>
        </div>
        <div>
          <dt>真北方位</dt>
          <dd>{h ? fix(h.az, 3) + '°' : '—'}</dd>
        </div>
        <div>
          <dt>当地俯角</dt>
          <dd>{h ? fix(h.depression, 3) + '°' : '—'}</dd>
        </div>
        <div>
          <dt>视线斜距</dt>
          <dd>{km(h?.slantKm)}</dd>
        </div>
        <div>
          <dt>星下点至落点</dt>
          <dd>{km(h?.groundKm)}</dd>
        </div>
      </dl>
      <div className="di-bench">
        <div className="di-presets">
          <span>试一试</span>
          <button
            onClick={() => change({ ...initialPixel.MRI, zoom: 'close' })}
          >
            中、高分辨率重叠区
          </button>
          <button
            onClick={() => change({ ...initialPixel.SLI, zoom: 'close' })}
          >
            侧视镜头下缘
          </button>
          <button
            onClick={() => change({ band: 'SLI', x: 63, y: 24, zoom: 'limb' })}
          >
            地平线以上
          </button>
        </div>
        <nav aria-label="投影依据">
          {solutions.map((s) => (
            <button
              key={s}
              aria-pressed={v.pose === s}
              onClick={() => change({ pose: s })}
            >
              {solutionTitles[s]}
            </button>
          ))}
        </nav>
      </div>
      <p className="di-note">
        {k ? (
          <>
            这个像元投到球面后，上下两条边长约 <b>{range(k.top, k.bottom)} m</b>
            ，左右两条边长约 <b>{range(k.left, k.right)} m</b>
            。这给出采样间距的尺度，实际能分清的细节还取决于镜头、雾霾和运动。
          </>
        ) : !h ? (
          '首行和末行均含坏像素。请把原图的选点移到第 1 至 254 行，再读投影。'
        ) : !h.point ? (
          '当前俯角小于球面地平俯角 ' +
          fix(h.horizonDipDeg, 3) +
          '°。照片仍有读数，几何上却找不到地面交点。'
        ) : (
          '像元中心与球面相交，但至少一个角在地平线外，无法给出完整的四边长度。'
        )}
      </p>
    </>
  )
}

export function CameraAngles({ t, v, change }: Bindings) {
  const f = t.frames[v.band],
    pix = disrPixel(f, v.x, v.y)
  // Project the direction onto the instrument's central +X,+Z plane.
  const radial = Math.atan2(-pix.axis[0], pix.axis[2]) / deg
  return (
    <section className="di-optics">
      <header>
        <h3>三路视场为何会重叠</h3>
        <a href="#/vehicles?model=huygens&part=disr">
          看舱体开窗 <ArrowUpRight />
        </a>
      </header>
      <div className="di-windows">
        <svg
          viewBox="0 0 275 259"
          role="img"
          aria-label="下降舱纵剖面上的三个名义视场。仪器前方朝右，向下俯角为正。"
        >
          <path
            d="M14 58H257M40 18V250"
            stroke="#728491"
            strokeDasharray="3 4"
            fill="none"
          />
          <path
            d="M223.99 38.65A185 185 0 0 1 40 243"
            stroke="#43535e"
            strokeDasharray="2 4"
            fill="none"
          />
          <text x="223" y="51">
            +Z
          </text>
          <text x="6" y="35">
            +X
          </text>
          <g strokeWidth="1.2">
            {disrBands.map((b) => {
              const c = t.frames[b],
                a = c.depressionDeg,
                h = c.halfHeightDeg,
                r = 183
              return (
                <g key={b} fill={disrColor[b]} stroke={disrColor[b]}>
                  <path
                    d={
                      'M40 58L' +
                      pos(a - h, r) +
                      'A183 183 0 0 1 ' +
                      pos(a + h, r) +
                      'Z'
                    }
                    fillOpacity={v.band === b ? 0.33 : 0.11}
                  />
                  <path d={'M40 58L' + pos(a, r)} strokeDasharray="3 4" />
                </g>
              )
            })}
          </g>
          {pix.usable && (
            <g stroke="white" strokeWidth="1.8">
              <path d={'M40 58L' + pos(radial, 185)} />
              <circle
                cx={here(radial, 185)[0]}
                cy={here(radial, 185)[1]}
                r="3.8"
                fill="#142430"
              />
            </g>
          )}
          <circle cx="40" cy="58" r="5" fill="#fff" />
          <text x="222" y="126" style={{ fill: disrColor.SLI }}>
            SLI
          </text>
          <text x="146" y="224" style={{ fill: disrColor.MRI }}>
            MRI
          </text>
          <text x="80" y="253" style={{ fill: disrColor.HRI }}>
            HRI
          </text>
        </svg>
        <div>
          {disrBands.map((b) => {
            const c = t.frames[b]
            return (
              <button
                key={b}
                aria-pressed={v.band === b}
                onClick={() =>
                  change({
                    ...initialPixel[b],
                    y: 127,
                    zoom: b === 'SLI' ? 'swath' : 'close',
                  })
                }
              >
                <b style={{ color: disrColor[b] }}>
                  {b} · {c.depressionDeg}°
                </b>
                <span>
                  {+(c.depressionDeg - c.halfHeightDeg).toFixed(1)}° 至{' '}
                  {+(c.depressionDeg + c.halfHeightDeg).toFixed(1)}°
                </span>
              </button>
            )
          })}
        </div>
      </div>
      <p>
        按舱体中心剖面量角。白线是当前视线在剖面内的投影，虚线是光轴。MRI 与 HRI
        在中心列共享 5.6°，但两者的像元大小不同。
      </p>
    </section>
  )
}

const tones = ['#324554', '#046761', '#ad501e']
function OffsetPlot({
  points,
  chosen,
  change,
}: {
  points: Array<SurfacePoint | null | undefined>
  chosen: Solution
  change: Bindings['change']
}) {
  const origin = points[0]
  if (!origin || !points.slice(1).some(Boolean)) return null
  const offsets = points.map(
    (q) => q && { x: q.east - origin.east, y: q.north - origin.north },
  )
  const radius = Math.max(...offsets.map((q) => (q ? Math.hypot(q.x, q.y) : 0)))
  const tick = Math.pow(10, Math.floor(Math.log10(radius)))
  const scale = (radius / tick >= 5 ? 5 : radius / tick >= 2 ? 2 : 1) * tick
  const k = 75 / radius
  return (
    <div className="di-offset">
      <svg
        viewBox="0 0 188 190"
        role="img"
        aria-label="以重建高度的交点为中心，向上为北，向右为东，两条线表示另外两种假设给出的相对位移"
      >
        <g stroke="#9eadb4" strokeWidth="0.85" fill="none">
          <path d="M94 14V174M14 94H174" />
          <circle cx="94" cy="94" r={k * scale} strokeDasharray="3 3" />
          <path
            d={'M14 182v-4h' + k * scale + 'v4'}
            stroke="#384854"
            strokeWidth="1.5"
          />
        </g>
        <g fill="#4e606c" fontSize="12">
          <text x="90" y="11">
            N
          </text>
          <text x="178" y="98">
            E
          </text>
          <text x="102" y="183">
            {scale >= 1 ? scale + ' km' : fix(scale * 1000, 0) + ' m'}
          </text>
        </g>
        {offsets.map(
          (q, i) =>
            q && (
              <g key={i} stroke={tones[i]} fill={tones[i]}>
                <line
                  x1={94}
                  y1={94}
                  x2={94 + q.x * k}
                  y2={94 - q.y * k}
                  strokeWidth={solutions[i] === chosen ? 2.7 : 1.3}
                />
                <circle cx={94 + q.x * k} cy={94 - q.y * k} r="4" />
                {solutions[i] === chosen && (
                  <circle
                    cx={94 + q.x * k}
                    cy={94 - q.y * k}
                    r="8"
                    fill="none"
                    strokeWidth="1.8"
                  />
                )}
              </g>
            ),
        )}
      </svg>
      <div>
        {offsets.map((q, i) => (
          <button
            key={i}
            disabled={!q}
            aria-pressed={solutions[i] === chosen}
            onClick={() => change({ pose: solutions[i] })}
          >
            <b style={{ color: tones[i] }}>
              <i />
              {solutionTitles[solutions[i]]}
            </b>
            <small>
              {!i
                ? '基准落点'
                : q
                  ? (q.x > 0 ? '东 ' : '西 ') +
                    km(Math.abs(q.x)) +
                    ' · ' +
                    (q.y > 0 ? '北 ' : '南 ') +
                    km(Math.abs(q.y))
                  : '无交点'}
            </small>
          </button>
        ))}
      </div>
    </div>
  )
}

export function SolutionComparison({ t, v, change }: Bindings) {
  const marks = solutions.map((s) => {
    const p = attitude(t, s)
    const { hit: h } = tiltMark(t.frames[v.band], p, v.x, v.y)
    return { p, h }
  })
  const baseline = marks[0].h
  const b = baseline?.point
  const diffs = marks.map(({ h }) =>
    b && h?.point ? trueDistance(b, h.point) : null,
  )
  const sweep =
    baseline?.groundKm != null ? sweepKm(t, baseline.groundKm) : null
  const txt = diffs[2] != null ? km(diffs[2]) : null
  return (
    <section className="di-compare">
      <div className="di-summary">
        <p>
          01 <span /> 姿态与高度
        </p>
        <h2>同一个读数，落点能差多远？</h2>
        <p>
          固定 {v.band} 的第 {v.x} 列、第 {v.y}{' '}
          行，比较同一星下点下的三套假设。图中以基准落点为原点，显示投影坐标差。表中两点相距按球面计算。
        </p>
        <OffsetPlot
          points={marks.map((m) => m.h?.point)}
          chosen={v.pose}
          change={change}
        />
        <p className="di-answer">
          {txt ? (
            <>
              采用早期姿态解，落点与基准相距 <strong>{txt}</strong>。
            </>
          ) : (
            '至少一组没有交点，不能给出位移。'
          )}
        </p>
      </div>
      <div className="di-alternatives">
        {marks.map(({ p, h }, i) => (
          <button
            key={p.solution}
            aria-pressed={v.pose === p.solution}
            onClick={() => change({ pose: p.solution })}
          >
            <span>
              <b>
                {v.pose === p.solution && <CheckCircle2 />}
                {solutionTitles[p.solution]}
              </b>
              <small>
                {p.height.toFixed(3)} km · {p.az.toFixed(3)}°
              </small>
            </span>
            <span>
              俯仰 {fix(p.pitch, 1)}°<small>滚转 {fix(p.roll, 1)}°</small>
            </span>
            <span>
              弧长 {km(h?.groundKm)}
              <small>{!i ? '比较基准' : '相距 ' + km(diffs[i])}</small>
            </span>
          </button>
        ))}
        <p>
          基准采用 2011 年轨迹高度和 2013
          年更新的起止方位均值，假定下降舱竖直。机载预测只替换高度。2007
          年解采用任务时 {early[t.id].epoch.toFixed(2)}{' '}
          秒的高度、方位、俯仰和滚转。正俯仰朝下，沿前方看顺时针为正滚转。
        </p>
        <p>
          标签记载曝光期间方位由 {t.azimuthDeg[0].toFixed(2)}° 变为{' '}
          {t.azimuthDeg[1].toFixed(2)}°，东西倾角为 {fix(t.eastTiltDeg[0])}
          °，局部平均转速 {fix(t.rpm)} rpm。
          {sweep != null
            ? '若只让方位变化，基准落点在曝光首尾相距 ' +
              km(sweep) +
              '。实际拖影还受平移、摆动和成像过程影响。'
            : '此处无法估计曝光期间的落点移动。'}
        </p>
      </div>
    </section>
  )
}

export function Calibration({ t, v, change }: Bindings) {
  const i = v.anchor
  const records = anchorComparison(t.frames[v.band], t),
    q = records[i]
  return (
    <section className="di-compare">
      <div className="di-summary">
        <p>
          02 <span /> 光学标定
        </p>
        <h2>镜头边缘偏了多少？</h2>
        <p>
          将理想矩形视场与 3
          号飞行件标定表中的七处方向逐点比较。这一步固定用重建高度和竖直舱体，把镜头的影响单独拿出来。
        </p>
        <a target="_blank" rel="noreferrer" href={disrCalibrationUrl}>
          查原表 2.2-1 · PDF 约 48 MB <ArrowUpRight />
        </a>
      </div>
      <div className="di-cal">
        <nav aria-label="对照成像器">
          {disrBands.map((b) => (
            <button
              key={b}
              aria-pressed={v.band === b}
              onClick={() => change(initialPixel[b])}
            >
              {b} · {disrNames[b]}
            </button>
          ))}
        </nav>
        <div className="di-points">
          <div>
            {records.map((r, k) => (
              <button
                key={r.id}
                aria-label={r.label}
                aria-pressed={i === k}
                onClick={() => change({ anchor: k })}
              >
                {r.label}
              </button>
            ))}
          </div>
          <table>
            <caption>
              {v.band} · {q.label}
            </caption>
            <thead>
              <tr>
                <th>方向</th>
                <th>离轴方位</th>
                <th>俯角</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <th>名义</th>
                <td>{fix(q.nominalYaw)}°</td>
                <td>{fix(q.nominal)}°</td>
              </tr>
              <tr>
                <th>实测</th>
                <td>{fix(q.cal.yawDeg)}°</td>
                <td>{fix(q.cal.depressionDeg)}°</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p>
          {q.distance != null ? (
            <>
              用这两个方向投影，落点相距 <b>{km(q.distance)}</b>。
            </>
          ) : (
            '此处视线没有地面交点。'
          )}
          标定点只用于对照。飞行件的映射还依赖图像预处理，不能据此把整幅原图平移或拉伸。
        </p>
      </div>
    </section>
  )
}
