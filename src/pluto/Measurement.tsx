import { thresholds } from './archive'
import { fmt, signed, type Panel } from './Frame'
import { pixelFacts, pointing, project } from './geometry'
import { level, sampleRadius, type Transect } from './limb'

export function PointControl({ a, v, change }: Panel) {
  if (!a.frame.interval)
    return (
      <p className="pl-note">7 月 13 日这次曝光没有星场校正记录，采用常规姿态核和表观方向。</p>
    )
  const modes = [
    ['state', '常规姿态', 'CN+S'],
    ['sky', '星场校正', 'CN'],
    ['extra', '星场校正', 'CN+S'],
  ] as const
  return (
    <div className="pl-point">
      <div className="pl-toggles" role="group" aria-label="投影方向">
        {modes.map(([key, label, ab]) => (
          <button key={key} aria-pressed={v.sky === key} onClick={() => change({ sky: key })}>
            {label}
            <small>{ab}</small>
          </button>
        ))}
      </div>
      <p className="pl-note">
        {v.sky === 'state'
          ? '用飞船常规姿态。光行时迭代收敛后，再计入观测者运动引起的恒星光行差。'
          : v.sky === 'sky'
            ? '对这次曝光，星场校正核配合不另加恒星光行差的方向，和 Gaia 星位最吻合。'
            : '维持星场校正核，在投影时再加恒星光行差。对照两列结果，检查是否重复修正。'}
      </p>
    </div>
  )
}

function Brightness({ line, threshold }: { line: Transect; threshold: number }) {
  const values = line.profile,
    edge = level(line, threshold)
  const n = values.length - 1
  const X = (ratio: number) => 39 + ratio * 325
  const Y = (height: number) => 111 - (91 * (height - line.low)) / (line.high - line.low)
  const first = sampleRadius(line, 0),
    last = sampleRadius(line, n)
  const length = last - first
  const cross = X((line.crossing - first) / length)
  const yy = Y(edge)
  const curve = values.map((d, i) => X(i / n).toFixed(2) + ',' + Y(d).toFixed(2)).join(' ')
  return (
    <figure className="pl-cut">
      <figcaption>
        从盘内向外读亮度<span>阈值 {fmt(edge, 1)} DN</span>
      </figcaption>
      <svg
        viewBox="0 0 386 141"
        role="img"
        aria-label={
          '剖面计数由 ' +
          fmt(line.high) +
          ' 降到 ' +
          fmt(line.low) +
          ' DN，交点在前次边缘外 ' +
          signed(line.crossing - line.previous, 2) +
          ' 像素'
        }
      >
        <path d="M39 20H364M39 111H364M201.5 12V116" fill="none" stroke="#caD6d8" />
        <polyline points={curve} fill="none" stroke="#214561" strokeWidth="2.5" />
        <path
          d={'M39 ' + yy + 'H364 M' + cross + ' 12V116'}
          stroke="#b45416"
          strokeDasharray="4 3"
          fill="none"
        />
        <circle cx={cross} cy={yy} r="4.7" fill="#c85b19" stroke="#fff" strokeWidth="1.5" />
        <g fill="#526474" fontSize="12.5" fontFamily="var(--mono)">
          <text x="34" y="25" textAnchor="end">
            {Math.round(line.high)}
          </text>
          <text x="34" y="113" textAnchor="end">
            {Math.round(line.low)}
          </text>
          <text x="39" y="133">
            {signed(-length / 2, 0)}
          </text>
          <text x="201.5" y="133" textAnchor="middle">
            0
          </text>
          <text x="366" y="133" textAnchor="end">
            {signed(length / 2, 0)} px
          </text>
        </g>
      </svg>
      <div className="pl-caption">
        <span>以第二轮圆周为 0</span>
        <span>
          {line.used ? '参与拟合' : '偏差过大，已剔除'} ·{' '}
          {signed(line.crossing - line.previous, 2)} px
        </span>
      </div>
    </figure>
  )
}

export function LimbPanel({ a, v, change, fit }: Panel) {
  const line = fit.lines[v.angle + 80]
  const near = a.frame.frame === '75p'
  return (
    <div className="pl-panel">
      <div className="pl-overline">
        用亮缘拟合半径 <span>采用 {fit.keep} / 161 条剖面</span>
      </div>
      <div className="pl-result" aria-live="polite">
        <strong>
          {fmt(fit.km)} <small>km</small>
        </strong>
        <span>
          {fit.radius.toFixed(2)} px<small>拟合残差 {fit.rms.toFixed(2)} px</small>
        </span>
      </div>
      <p className="pl-subhead">在明暗落差的哪个位置取边缘</p>
      <div className="pl-toggles" role="group" aria-label="亮缘局部对比度阈值">
        {thresholds.map((t) => (
          <button
            aria-pressed={v.threshold === t}
            key={t}
            onClick={() => change({ threshold: t })}
          >
            {t}%
          </button>
        ))}
      </div>
      <Brightness line={line} threshold={v.threshold} />
      <label className="pl-slider">
        剖面方向
        <input
          type="range"
          min="-80"
          max="80"
          step="1"
          value={v.angle}
          onChange={(e) => change({ angle: +e.target.value })}
          aria-label="与太阳投影方向的夹角"
        />
        <output>{signed(v.angle, 0)}°</output>
      </label>
      <p className="pl-note">
        零度指向太阳在画面中的方向。顺时针为正。改变方向查看一条剖面，改变阈值重算全部剖面。
      </p>
      <div className="pl-compare">
        {near ? (
          <>
            <b>同一曝光，论文量得 1,187.8 km</b>
            <p>
              Nimmo 等用样条插值、人工筛选和 50% 阈值。这里用双线性插值和自动筛选，当前相差{' '}
              {signed(fit.km - 1187.8)} km。
            </p>
          </>
        ) : (
          <>
            <b>这一帧与论文合成图的网格不同</b>
            <p>
              单幅图每像素约 {fmt(a.frame.distanceKm / a.camera.focalPx, 2)}{' '}
              km。论文把多帧错位采样合成一幅，每格约 6.29 km。这里保留第一次曝光。
            </p>
          </>
        )}
      </div>
    </div>
  )
}

export function PixelPanel(props: Panel) {
  const { a, v, change } = props
  const { dn, hit } = pixelFacts(a, v.sky, v.x, v.y)
  const [cx, cy] = project(a.camera, pointing(a.frame, v.sky))
  const move = (x: number, y: number) => change({ x: Math.round(x), y: Math.round(y) })
  const arc = (x: number | null | undefined) => (x == null ? '越过边缘' : fmt(x, 3) + ' km')
  return (
    <div className="pl-panel">
      <div className="pl-overline">
        选定像元{' '}
        <span>
          列 {v.x} · 行 {v.y}
        </span>
      </div>
      <div className="pl-result">
        <strong>
          {Number.isFinite(dn) ? fmt(dn, 2) : '缺测'} <small>DN</small>
        </strong>
        <span>
          {hit ? '与球面相交' : '球面以外'}
          <small>{Number.isFinite(dn) ? '质量码 0' : '质量码 32'}</small>
        </span>
      </div>
      <div className="pl-toggles" role="group" aria-label="像元位置示例">
        <button onClick={() => move(cx, cy)}>预测盘心</button>
        <button onClick={() => move(cx + props.fit.radius * 0.9, cy)}>靠近边缘</button>
        <button onClick={() => change({ x: 0, y: 0, full: true })}>缺测样例</button>
      </div>
      <label className="pl-slider">
        列坐标
        <input
          type="range"
          value={v.x}
          onChange={(e) => change({ x: +e.target.value })}
          min="0"
          max="1023"
        />
        <output>{v.x}</output>
      </label>
      <label className="pl-slider">
        行坐标
        <input
          type="range"
          value={v.y}
          onChange={(e) => change({ y: +e.target.value })}
          min="0"
          max="1023"
        />
        <output>{v.y}</output>
      </label>
      <dl className="pl-readings" aria-live="polite">
        <div>
          <dt>至球面视距</dt>
          <dd>{hit ? fmt(hit.range, 1) + ' km' : '—'}</dd>
        </div>
        <div>
          <dt>视线与法线夹角</dt>
          <dd>{hit ? fmt(hit.emission, 2) + '°' : '—'}</dd>
        </div>
        <div>
          <dt>左右边界间弧长</dt>
          <dd>{hit ? arc(hit.width) : '—'}</dd>
        </div>
        <div>
          <dt>上下边界间弧长</dt>
          <dd>{hit ? arc(hit.height) : '—'}</dd>
        </div>
      </dl>
      <p className="pl-note">
        固定半径 {fmt(a.manifest.radiusKm)}{' '}
        km，在像元中心两侧各移半格，取近端交点间的球面弧长。越接近盘缘，同样的角度覆盖越长的地面。
        {hit ? '' : '若图上仍有亮度，比较预测与拟合的盘心偏移。'}
      </p>
      <PointControl {...props} />
    </div>
  )
}
