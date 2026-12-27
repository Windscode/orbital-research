import { useMemo, useEffect, useRef } from 'react'
import { ArrowRight, Download } from 'lucide-react'
import {
  alternatives,
  clip,
  download,
  fmt,
  signed,
  nameOf,
  type Bind,
  type PhaseBind,
  type State,
} from './session'
import { phaseMap, fraction, summary, type ImageResult } from './wave'
import { useImage } from './compute'
import { drawStar, radiusInCells, profileCsv, growth } from './display'
import { SegmentControl, testPhrase } from './PhaseControl'

const spans = { wide: '衍射芒', core: '放大核心', same: '固定角宽' }
const percent = (v: number, d = 2) => fmt(100 * v, d) + '%'
function Plate({
  s,
  image,
  title,
  stamp,
  rms,
  error,
}: {
  s: State
  image?: ImageResult
  title: string
  stamp: string
  rms: number
  error?: boolean
}) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    if (image && ref.current) drawStar(ref.current, image, s)
  }, [s.span, s.depth, image])
  const width = image ? (2 * radiusInCells(image, s.span) + 1) * image.step : 0
  const diameter = (2 * s.radius) / 1000
  const energy = image ? fraction(image, s.radius / 1000) : undefined
  const scale =
    [1, 0.5, 0.2, 0.1, 0.05, 0.02].find((d) => d < 0.31 * width) ?? 0.01
  return (
    <figure className="wb-plate">
      <figcaption>
        <b>{title}</b>
        <small>{stamp}</small>
      </figcaption>
      <div className="wb-star" aria-busy={!image && !error}>
        {image ? (
          <>
            <canvas
              ref={ref}
              role="img"
              aria-label={
                title +
                '的单色点扩散函数，图宽 ' +
                fmt(width, 3) +
                ' 角秒，圈内占 ' +
                percent(energy!)
              }
            />
            <svg viewBox="0 0 400 400" aria-hidden="true">
              <circle
                cx="200"
                cy="200"
                r={(200 * diameter) / width}
                fill="none"
                stroke="#121c25"
                strokeWidth="2.8"
                opacity=".72"
              />
              <circle
                cx="200"
                cy="200"
                r={(200 * diameter) / width}
                fill="none"
                stroke="#8afafa"
                strokeWidth="1.4"
              />
              <path
                fill="none"
                stroke="#e0e9ef"
                strokeWidth="1.6"
                d={'M17 378v-6m0 3h' + (400 * scale) / width + 'm0 3v-6'}
              />
              <text x="15" y="363" fill="#f8f9fa" fontSize="15">
                {scale}″
              </text>
            </svg>
            {diameter > width && (
              <span className="wb-outside">测光圈超出画面</span>
            )}
          </>
        ) : (
          <span className="wb-processing">
            {error ? '衍射计算失败' : '计算星像…'}
          </span>
        )}
      </div>
      <dl>
        <div>
          <dt>波前 RMS</dt>
          <dd>
            {fmt(rms, 1)}
            <small> nm</small>
          </dd>
        </div>
        <div>
          <dt>相对峰值</dt>
          <dd>{image ? fmt(image.peak, 4) : '—'}</dd>
        </div>
        <div>
          <dt>圈内能量</dt>
          <dd>{energy !== undefined ? percent(energy) : '—'}</dd>
        </div>
      </dl>
    </figure>
  )
}
function PlotControls({ s, set }: Bind) {
  const edited = s.mode !== 'after' && s.mode !== 'ideal'
  return (
    <aside className="wb-tune">
      <label className="wb-select">
        对照组
        <select
          value={s.mode}
          onChange={(e) => set({ mode: e.target.value as State['mode'] })}
        >
          {(Object.keys(alternatives) as State['mode'][]).map((m) => (
            <option value={m} key={m}>
              {alternatives[m]}
            </option>
          ))}
        </select>
      </label>
      {edited && <SegmentControl s={s} set={set} />}
      <p>{testPhrase({ s })}</p>
      {s.mode === 'piston' && (
        <label className="wb-slider">
          增加光程 <b>{signed(s.piston, 0)} nm</b>
          <input
            aria-label="光程增量，纳米"
            type="range"
            min={-2000}
            max={2000}
            step="1"
            value={s.piston}
            onChange={(e) => set({ piston: +e.target.value })}
          />
        </label>
      )}
      <div className="wb-knob">
        <label className="wb-slider">
          波长 <b>{fmt(s.wave / 1000, 3)} μm</b>
          <input
            aria-label="波长，纳米"
            type="range"
            min="700"
            max="5000"
            step="1"
            value={s.wave}
            onChange={(e) => set({ wave: +e.target.value })}
          />
        </label>
        <div className="wb-strip">
          {[700, 1000, 2000, 4400].map((wave) => (
            <button
              key={wave}
              aria-pressed={s.wave === wave}
              onClick={() => set({ wave })}
            >
              {fmt(wave / 1000, 1)}
            </button>
          ))}
        </div>
      </div>
      <label className="wb-slider">
        测光半径 <b>{fmt(s.radius / 1000, 3)}″</b>
        <input
          aria-label="测光半径，毫角秒"
          type="range"
          min="20"
          max="400"
          value={s.radius}
          onChange={(e) => set({ radius: +e.target.value })}
        />
      </label>
      <div className="wb-strip">
        {(Object.keys(spans) as State['span'][]).map((span) => (
          <button
            key={span}
            onClick={() => set({ span })}
            aria-pressed={s.span === span}
          >
            {spans[span]}
          </button>
        ))}
      </div>
      <button
        className="wb-link"
        onClick={() => set({ view: 'pupil', map: 'change' })}
      >
        查 {nameOf(s.id)} 的光程差 <ArrowRight />
      </button>
    </aside>
  )
}
function growthPath(p: ImageResult) {
  const curve = growth(p)
  const x = (r: number) => 45 + r * 1.25
  const y = (e: number) => 177 - e * 162
  return (
    'M45 ' +
    fmt(y(curve[0][1]), 2) +
    curve
      .slice(1)
      .map(([r, e]) => 'H' + fmt(x(r), 2) + 'V' + fmt(y(e), 2))
      .join('') +
    'H545'
  )
}
function Energy({ a, b, s, set }: { a: ImageResult; b: ImageResult } & Bind) {
  const pa = useMemo(() => growthPath(a), [a]),
    pb = useMemo(() => growthPath(b), [b])
  const ea = fraction(a, s.radius / 1000),
    eb = fraction(b, s.radius / 1000),
    x = 45 + s.radius * 1.25
  return (
    <div className="wb-growth">
      <div className="wb-head">
        <h3>包围能量</h3>
        <button
          className="wb-link"
          onClick={() => download('psf-' + s.wave + 'nm', profileCsv(a, b, s))}
        >
          <Download />
          径向与轴向数据
        </button>
      </div>
      <p className="wb-key">
        <span>调镜前</span>
        <span>{alternatives[s.mode]}</span>
        <b>{signed((eb - ea) * 100, 2)} 个百分点</b>
      </p>
      <svg
        viewBox="0 0 569 217"
        role="img"
        aria-label={
          '包围能量随半径增大而增加，当前半径下调镜前 ' +
          percent(ea) +
          ' ，对照组 ' +
          percent(eb)
        }
        onClick={(e) => {
          const el = e.currentTarget,
            p = el.getScreenCTM()
          if (!p) return
          const t = new DOMPoint(e.clientX, e.clientY).matrixTransform(
            p.inverse(),
          )
          set({ radius: clip(Math.round((t.x - 45) / 1.25), 20, 400) })
        }}
      >
        <g textAnchor="end" fontSize="14" fill="#5c6a77">
          {[0, 0.25, 0.5, 0.75, 1].map((e) => (
            <g key={e}>
              <path
                d={'M45 ' + (177 - e * 162) + 'h500'}
                stroke="#c0cdd4"
                strokeWidth=".8"
              />
              <text x="38" y={182 - e * 162}>
                {percent(e, 0)}
              </text>
            </g>
          ))}
        </g>
        {[0, 100, 200, 300, 400].map((v) => (
          <text
            key={v}
            textAnchor="middle"
            x={45 + 1.25 * v}
            y="201"
            fontSize="14"
            fill="#455e73"
          >
            {v / 1000}″
          </text>
        ))}
        <path
          d={pa}
          fill="none"
          stroke="#ae5426"
          strokeWidth="2.3"
          strokeDasharray="5 2"
        />
        <path d={pb} fill="none" stroke="#007675" strokeWidth="2.2" />
        <path d={'M' + x + ' 12V177'} stroke="#23394a" strokeDasharray="2 3" />
        <circle
          cx={x}
          cy={177 - ea * 162}
          r="5"
          fill="#ae5426"
          stroke="white"
        />
        <circle
          cx={x}
          cy={177 - eb * 162}
          r="4"
          fill="#007675"
          stroke="white"
        />
      </svg>
      <p>
        横轴是以光轴为圆心的测光半径。点击曲线图可改变半径。每当一圈格点的中心落进圆内，曲线就跳一级。分母为整幅
        1024² 网格的强度之和。
      </p>
    </div>
  )
}
export default function WavePair({ s, set, data, fits }: PhaseBind) {
  const bench = useRef<HTMLDivElement>(null)
  function example(change: Partial<State>) {
    set(change)
    bench.current?.focus({ preventScroll: true })
    bench.current?.scrollIntoView({ behavior: 'instant', block: 'start' })
  }
  const { mode, id, piston, wave } = s
  const candidate = useMemo(
    () => phaseMap(data, { mode, id, wave, piston }, fits[id - 1]),
    [data, mode, id, piston, fits],
  )
  const { before, labels, meta } = data
  const pre = useImage({ opd: before, labels, wave, key: 'before_' + wave })
  const test = useImage({
    opd: candidate,
    labels,
    wave,
    key: [mode, wave, id, piston].join('_'),
  })
  const rms = useMemo(
    () => summary(candidate, labels, wave).rms,
    [candidate, labels, wave],
  )
  const [A, B] = meta.sources
  const edited = mode !== 'ideal' && mode !== 'after'
  const title = alternatives[mode] + (edited ? ' · ' + nameOf(id) : '')
  const repeat = mode === 'piston' && s.piston !== 0 && s.piston % wave === 0
  return (
    <>
      <div
        className="wb-work"
        ref={bench}
        tabIndex={-1}
        role="region"
        aria-label="星像对照结果"
      >
        <div className="wb-bench">
          <div className="wb-duo">
            <Plate
              s={s}
              title="调镜前"
              stamp={A.utc.slice(11, 19) + ' UTC'}
              image={pre.image}
              error={pre.error}
              rms={A.rmsNm}
            />
            <Plate
              s={s}
              title={title}
              stamp={
                mode === 'after' ? B.utc.slice(11, 19) + ' UTC' : '假设试验'
              }
              image={test.image}
              error={test.error}
              rms={rms}
            />
          </div>
          <div className="wb-darklegend">
            <span>对数强度</span>
            <b>
              10<sup>−{s.depth}</sup>
            </b>
            <i />
            <b>1</b>
            <label>
              显示范围
              <input
                type="range"
                aria-label="显示强度的数量级"
                min="3"
                max="7"
                value={s.depth}
                onChange={(e) => set({ depth: +e.target.value })}
              />
            </label>
          </div>
        </div>
        <PlotControls s={s} set={set} />
      </div>
      <div className="wb-notes">
        {pre.image && test.image ? (
          <Energy a={pre.image} b={test.image} s={s} set={set} />
        ) : (
          <p role="status">
            {pre.error || test.error
              ? '无法完成强度积分，请重载页面。'
              : '计算圈内能量…'}
          </p>
        )}
        <div>
          <h3>
            {repeat
              ? '为什么波前变了，星像却重合？'
              : '波长越短，同一处起伏越显眼'}
          </h3>
          <p>
            一处 100 nm 的光程差，在当前波长下是 {fmt(100 / wave, 3)}{' '}
            个周期。把相位写成 2π × 光程差 /
            波长，就能看出单片增加整波长时，相干叠加的结果保持不变。有限带宽会破坏这个条件。
          </p>
          <div className="wb-examples">
            <button
              onClick={() =>
                example({
                  mode: 'piston',
                  piston: 1000,
                  wave: 1000,
                  id: 15,
                  span: 'core',
                })
              }
            >
              试加一个波长
            </button>
            <button
              onClick={() =>
                example({ mode: 'swap', id: 15, wave: 700, span: 'same' })
              }
            >
              短波只换 B5-15
            </button>
            <button
              onClick={() =>
                example({ mode: 'ideal', wave: 2000, span: 'wide' })
              }
            >
              查看零像差衍射
            </button>
          </div>
          <p>
            这两幅图按单色点源计算，颜色表示强度。相对峰值取全网格最高采样值，除以同一口径零像差时的峰值。每格{' '}
            {pre.image ? fmt(pre.image.step * 1000, 2) : '…'}{' '}
            毫角秒。放大只改变显示范围。
          </p>
        </div>
      </div>
      <details className="wb-method">
        <summary>怎样从在轨测量走到模拟星像？</summary>
        <p>
          两次测量都保留了 NIRCam 仪器项。取公共口径的{' '}
          {meta.count.toLocaleString('en-US')}{' '}
          个格点，光程差按原始零点算均方根，未减均值。调镜前为 {fmt(A.rmsNm, 4)}{' '}
          nm，调镜后为 {fmt(B.rmsNm, 4)} nm，与文件头 RMS_WFE 相差均小于 0.001
          nm。STPSF 示例另有边缘处理和重采样，口径处理的差异应在比较前对齐。
        </p>
        <p>
          把 256² 网格中的有效格点赋为单位振幅，乘以光程差给出的复相位，零填充到
          1024²，做二维傅里叶变换并取模方。每个波长都沿用同一份测量。图的横纵方向对应口径采样列与行的空间频率，未投影到天空。
        </p>
        <p>
          模型不包含滤镜、色散、探测器采样、指向抖动或宽带积分。换片与增加光程是数值试验，不能直接反推镜片位移或调镜指令。实际测光可接着看{' '}
          <a href="#/research?view=tess">TESS 的孔径与背景扣除</a>。
        </p>
      </details>
    </>
  )
}
