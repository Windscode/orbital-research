import {
  useMemo,
  useRef,
  useState,
  useEffect,
  type PointerEvent as PE,
} from 'react'
import { ArrowRight, Download } from 'lucide-react'
import { webbSegments } from './reference'
import {
  displays,
  fmt,
  nameOf,
  signed,
  download,
  nodeCSV,
  type PhaseBind,
  type State,
} from './session'
import { drawMap, extent, outline, phaseAt, waveCell } from './display'
import { SegmentControl } from './PhaseControl'
export default function Pupil({ s, set, data, fits }: PhaseBind) {
  const [hover, show] = useState(-1)
  const canvas = useRef<HTMLCanvasElement>(null)
  const mapRef = useRef<HTMLDivElement>(null)
  function reveal(patch: Partial<State>) {
    set(patch)
    mapRef.current?.focus({ preventScroll: true })
    mapRef.current?.scrollIntoView({ block: 'start', behavior: 'instant' })
  }
  const { id, map } = s
  const fit = fits[id - 1]
  const border = useMemo(() => outline(fit, data.labels), [fit, data])
  const portions = useMemo(
    () => fits.slice().sort((a, b) => b.energy - a.energy),
    [fits],
  )
  useEffect(() => {
    if (canvas.current) drawMap(canvas.current, data, fits, map)
  }, [map, data, fits])
  const over = data.labels[hover]
  const top = portions[0]
  const name = nameOf(id)
  const [cx, cy] = webbSegments[id - 1].center
  const scale = extent(map)
  const probe = (ev: PE<HTMLDivElement>) => {
    const b = ev.currentTarget.getBoundingClientRect()
    return waveCell(
      (ev.clientX - b.left) / b.width,
      (ev.clientY - b.top) / b.height,
    )
  }
  return (
    <>
      <div
        className="wb-work wb-pupillayout"
        ref={mapRef}
        tabIndex={-1}
        role="region"
        aria-label="镜片光程差"
      >
        <div className="wb-bench wb-pupil">
          <div className="wb-strip">
            {(Object.keys(displays) as State['map'][]).map((m) => (
              <button
                key={m}
                aria-pressed={m === map}
                onClick={() => set({ map: m })}
              >
                {displays[m]}
              </button>
            ))}
          </div>
          <div
            className="wb-map"
            onPointerMove={(e) => show(probe(e))}
            onPointerLeave={() => show(-1)}
            onPointerDown={(e) => {
              const cell = probe(e),
                n = data.labels[cell]
              if (n) set({ id: n })
              show(cell)
            }}
          >
            <canvas
              aria-label={
                '18 片主镜的光程差图，' + displays[map] + '，已选 ' + name
              }
              ref={canvas}
              width={256}
              height={256}
            />
            <svg aria-hidden="true" viewBox="0 0 256 256">
              <path stroke="#071623" strokeWidth="2.8" d={border} />
              <path stroke="#f7fbff" strokeWidth="1" d={border} />
              {fits.map((r) => (
                <g
                  key={r.id}
                  transform={
                    'translate(' + (r.cx + 0.5) + ' ' + (255.5 - r.cy) + ')'
                  }
                >
                  <rect
                    x="-7"
                    y="-5"
                    width="14"
                    height="10"
                    rx="2"
                    fill={r.id === id ? '#f5fbfe' : '#081829'}
                    opacity={r.id === id ? 1 : 0.78}
                  />
                  <text
                    fill={r.id === id ? '#061322' : '#f7f8f3'}
                    textAnchor="middle"
                    fontSize="7"
                    y="2.5"
                  >
                    {nameOf(r.id).split('-')[0]}
                  </text>
                </g>
              ))}
              <path
                stroke="#a8bbcb"
                d="M6 235v15h15m-17-13 2-2 2 2m11 11 2 2-2 2"
                fill="none"
                strokeWidth=".7"
              />
              <text x="2" y="232" fontSize="6" fill="#c1d1df">
                V3
              </text>
              <text x="24" y="252" fontSize="6" fill="#c1d1df">
                V2
              </text>
            </svg>
          </div>
          <p className="wb-probe">
            {over ? (
              <>
                {nameOf(over)}　列 {hover % 256}　行 {hover >> 8}　
                {signed(phaseAt(data, fits, map, hover))} nm
              </>
            ) : (
              '选一片主镜，或移动指针逐点读取光程差'
            )}
          </p>
          <div className="wb-darklegend">
            <span>光程差</span>
            <b>−{scale}</b>
            <i />
            <b>+{scale} nm</b>
          </div>
        </div>
        <div className="wb-tune">
          <SegmentControl s={s} set={set} />
          <dl className="wb-values">
            <div>
              <dt>有效格点</dt>
              <dd>
                {fit.n} · {fmt((100 * fit.n) / data.meta.count)}%
              </dd>
            </div>
            <div>
              <dt>调镜前 RMS</dt>
              <dd>{fmt(fit.beforeNm)} nm</dd>
            </div>
            <div>
              <dt>调镜后 RMS</dt>
              <dd>{fmt(fit.afterNm)} nm</dd>
            </div>
            <div>
              <dt>差值 RMS</dt>
              <dd>{fmt(fit.changeNm)} nm</dd>
            </div>
            <div>
              <dt>扣平面后</dt>
              <dd>{fmt(fit.residualNm)} nm</dd>
            </div>
          </dl>
          <p>
            以该片有效格点的重心为原点，前后差值的最佳拟合平面偏移{' '}
            {signed(fit.mean)} nm，沿列和行的斜率分别为 {signed(fit.dx)} 和{' '}
            {signed(fit.dy)} nm/格。
          </p>
          <div className="wb-buttons">
            <button
              className="wb-cta"
              onClick={() => set({ view: 'psf', mode: 'swap' })}
            >
              只换 {name}，重算星像 <ArrowRight />
            </button>
            <button
              className="wb-link"
              onClick={() => set({ view: 'psf', mode: 'planar' })}
            >
              只加平面项 <ArrowRight />
            </button>
            <button
              className="wb-link"
              onClick={() =>
                set({
                  view: 'rays',
                  u: +(cx - 0.22).toFixed(4),
                  v: +cy.toFixed(4),
                })
              }
            >
              从这一片追光 <ArrowRight />
            </button>
          </div>
        </div>
      </div>
      <div className="wb-notes wb-ranks">
        <div>
          <div className="wb-head">
            <h3>光程变化的分布</h3>
            <button
              className="wb-link"
              onClick={() => download('segments', nodeCSV(fits))}
            >
              <Download />
              分片数据
            </button>
          </div>
          <p>每片前后差值的平方和，占全口径差值平方和的比例。</p>
          <div className="wb-bars">
            {portions.map((r) => (
              <button
                aria-pressed={r.id === id}
                key={r.id}
                onClick={() => reveal({ id: r.id })}
              >
                <span>{nameOf(r.id)}</span>
                <i>
                  <b style={{ width: (100 * r.energy) / top.energy + '%' }} />
                </i>
                <span>{fmt(r.energy * 100)}%</span>
              </button>
            ))}
          </div>
        </div>
        <div>
          <h3>变化最大与残差最大，落在不同的镜片上</h3>
          <p>
            <button
              className="wb-intext"
              onClick={() => reveal({ map: 'change', id: 15 })}
            >
              B5-15
            </button>{' '}
            只占口径采样的 {fmt((fits[14].n / data.meta.count) * 100)}
            %，却占变化平方和的 {fmt(fits[14].energy * 100)}
            %。扣掉偏移和倾斜，差值的均方根从 {fmt(
              fits[14].changeNm,
              1,
            )} 降到 {fmt(fits[14].residualNm, 1)}{' '}
            nm，说明大部分变化可以用一个平面描述。
          </p>
          <p>
            调镜后，
            <button
              className="wb-intext"
              onClick={() => reveal({ map: 'after', id: 12 })}
            >
              C3-12
            </button>{' '}
            的片内均方根仍有 {fmt(fits[11].afterNm, 1)}{' '}
            nm。它反映光程差相对于文件零点的大小。仅凭两幅图无法断言局部结构的成因。
          </p>
          <p>
            全口径的差值均方根为 {fmt(data.meta.deltaRms)}{' '}
            nm。两次波前高度相关，直接相减两个 RMS
            得不到这个数。色标在两端截断，数值与导出均保留原始范围。
          </p>
          <p>
            行列从 0
            起算，第一行在下。轮廓沿这次测量的有效采样格绘制。几何光路页另用连续的多边形边界。
          </p>
        </div>
      </div>
    </>
  )
}
