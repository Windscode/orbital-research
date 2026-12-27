import { canUseNavigationKey } from '../navigationKeys'
import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Crosshair,
  Pause,
  Play,
  RotateCcw,
} from 'lucide-react'
import {
  angularMeasure,
  camera,
  celestial,
  clamp,
  type Frame,
  type XY,
} from './imaging'
import { framing, moonVisible, pixelAt, visible } from './framing'
import {
  count,
  findFrame,
  fmt,
  signed,
  timeLabel,
  type Bindings,
} from './session'
import { fits, picture } from './data'
import { External, Inspector, Metric } from './Common'

const move: Record<string, XY> = {
  ArrowRight: [1, 0],
  ArrowLeft: [-1, 0],
  ArrowDown: [0, 1],
  ArrowUp: [0, -1],
}
function Photograph({ g, v, change, f }: { f: Frame } & Bindings) {
  const crop = framing(f.id, v.crop)
  const [a, b, w] = crop
  const [cursor, set] = useState<XY | null>(null)
  const u = w / 460
  const xy: XY = cursor ?? [Math.round(a + w / 2), Math.round(b + w / 2)]
  function mark(p: XY) {
    set(p)
    change({ points: v.points.length === 1 ? [v.points[0], p] : [p] })
  }
  function key(e: KeyboardEvent<HTMLDivElement>) {
    if (!canUseNavigationKey(e)) return
    if (e.key === 'Enter' || e.key === ' ') {
      mark(xy)
      e.preventDefault()
      return
    }
    if (e.key === 'Escape') {
      set(null)
      change({ points: [] })
      return
    }
    const d = move[e.key]
    if (!d) return
    e.preventDefault()
    const step = e.shiftKey ? 10 : 1
    set([
      clamp(xy[0] + d[0] * step, a, a + w - 1),
      clamp(xy[1] + d[1] * step, b, b + w - 1),
    ])
  }
  const [first, last] = v.points
  const readout = last ? angularMeasure(f, g.sip, first, last) : null
  const scaleMetres = angularMeasure(f, g.sip, [a, b], [a + w / 5, b]).metres
  const nice =
    [10, 20, 50, 100, 200, 500, 1000, 2000]
      .filter((k) => k <= scaleMetres)
      .at(-1) ?? 5
  return (
    <div className="lu-photo-stage">
      <div
        className="lu-photo"
        tabIndex={0}
        role="button"
        aria-label="在露西号影像上选两点。方向键移动，按住 Shift 每次十格，回车选点。"
        onKeyDown={key}
        onPointerMove={(e) => {
          if (e.pointerType === 'mouse')
            set(
              pixelAt(
                crop,
                e.currentTarget.getBoundingClientRect(),
                e.clientX,
                e.clientY,
              ),
            )
        }}
        onPointerLeave={() => set(null)}
        onClick={(e) => {
          if (e.detail > 0)
            mark(
              pixelAt(
                crop,
                e.currentTarget.getBoundingClientRect(),
                e.clientX,
                e.clientY,
              ),
            )
        }}
      >
        <svg
          viewBox={crop.slice(0, 2).join(' ') + ' ' + w + ' ' + w}
          aria-hidden="true"
        >
          <image width={1024} height={1024} href={picture(f.id)} />
          {v.axes && (
            <g
              transform={
                'translate(' +
                (f.nominal[0] + 0.5) +
                ' ' +
                (f.nominal[1] + 0.5) +
                ') scale(' +
                u +
                ')'
              }
              stroke="#ff9353"
              strokeWidth="1.6"
              fill="none"
            >
              <path d="M-24 0H-4M4 0H24M0 -24V-4M0 4V24" />
              <circle r="13" />
            </g>
          )}
          {last && (
            <line
              x1={first[0] + 0.5}
              x2={last[0] + 0.5}
              y1={first[1] + 0.5}
              y2={last[1] + 0.5}
              stroke="#7df2e0"
              strokeWidth={u * 1.5}
            />
          )}
          {v.points.map(([x, y], i) => (
            <g
              key={i}
              transform={
                'translate(' +
                (x + 0.5) +
                ' ' +
                (y + 0.5) +
                ') scale(' +
                u +
                ')'
              }
            >
              <circle r="4.5" stroke="#13191c" strokeWidth="2" fill="#7df2e0" />
              <text
                x={x < a + w * 0.9 ? 9 : -21}
                y={y > b + w * 0.08 ? -9 : 22}
                fill="#7df2e0"
                stroke="#101a1c"
                strokeWidth="3"
                paintOrder="stroke"
                fontSize="17"
                fontWeight="700"
              >
                {i ? 'B' : 'A'}
              </text>
            </g>
          ))}
          {cursor && (
            <g
              transform={
                'translate(' +
                (xy[0] + 0.5) +
                ' ' +
                (xy[1] + 0.5) +
                ') scale(' +
                u +
                ')'
              }
              stroke="#8ae1d2"
              fill="none"
            >
              <path d="M-16 0H-3M3 0H16M0 -16V-3M0 3V16" />
              <circle r="9" />
            </g>
          )}
        </svg>
        <span
          className="lu-scale"
          style={{ width: (20 * nice) / scaleMetres + '%' }}
        >
          {nice} m
        </span>
        <small>
          {cursor ? 'x ' + xy[0] + '  y ' + xy[1] : w + ' × ' + w + ' px'}
        </small>
        {v.axes && !visible(f.nominal, crop) && <i>预测点在裁切框外</i>}
      </div>
      <output className="lu-touch" aria-live="polite">
        {readout ? (
          <>
            {fmt(readout.pixels, 1)} px　{fmt(readout.metres, 1)} m
          </>
        ) : first ? (
          'A (' + first.join(', ') + ')　再选一点'
        ) : (
          '点图量距离'
        )}
      </output>
      <span className="lu-stamp">
        {f.id} <small>{signed(f.time, 1)} s</small>
      </span>
      {f.saturated > 0 && <span className="lu-sat">橙色为饱和</span>}
    </div>
  )
}
function ContactStrip({
  g,
  v,
  select,
}: { select: (i: number) => void } & Bindings) {
  const wrap = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const list = wrap.current
    const el = list?.querySelector<HTMLButtonElement>('[aria-pressed=true]')
    if (list && el) {
      const left = el.offsetLeft - list.scrollLeft
      if (left < 0 || left + el.offsetWidth > list.clientWidth)
        list.scrollLeft =
          el.offsetLeft - (list.clientWidth - el.offsetWidth) / 2
    }
  }, [v.frame])
  return (
    <div
      ref={wrap}
      className="lu-film"
      role="group"
      aria-label="按拍摄顺序选帧"
    >
      {g.frames.map((f, i) => (
        <button
          aria-label={'第 ' + f.id + ' 帧 ' + timeLabel(f) + ' UTC'}
          key={f.id}
          title={timeLabel(f) + ' UTC'}
          aria-pressed={f.id === v.frame}
          onClick={() => select(i)}
        >
          <img
            src={picture(f.id)}
            alt=""
            loading="lazy"
            width="60"
            height="60"
          />
          <span>{f.id}</span>
        </button>
      ))}
    </div>
  )
}
function Comparison({ g, v, change }: Bindings) {
  return (
    <div className="lu-pair">
      {[3613, 3682].map((id, i) => {
        const f = findFrame(g, id),
          [x, y, w] = framing(id, 'selam')
        return (
          <button
            key={id}
            aria-pressed={v.frame === id}
            onClick={() => {
              change({ frame: id, crop: 'selam', points: [] })
              document
                .querySelector<HTMLElement>('.lu-photo-stage')
                ?.scrollIntoView({ block: 'nearest' })
            }}
          >
            <svg viewBox={[x, y, w, w].join(' ')} aria-hidden="true">
              <image width="1024" height="1024" href={picture(id)} />
            </svg>
            <span>
              {i ? '两瓣分开' : '轮廓重叠'}
              <small>
                #{id}　{(f.rangeKm * 4.9335e-3).toFixed(1)} m/px
              </small>
            </span>
          </button>
        )
      })}
    </div>
  )
}
function Measure({ v, g, change, f }: { f: Frame } & Bindings) {
  const [a, b] = v.points
  const m = b && angularMeasure(f, g.sip, a, b)
  const [ra, dec] = celestial(camera(f, g.sip).sight(a))
  return (
    <div className="lu-ruler">
      <div className="lu-between">
        <h2>{b ? '画面内的两点' : '再选一个端点'}</h2>
        <button className="lu-plain" onClick={() => change({ points: [] })}>
          <RotateCcw />
          清除
        </button>
      </div>
      <p className="lu-readout">
        A ({a.join(', ')})　 {b && 'B (' + b.join(', ') + ')'}
      </p>
      {b ? (
        <>
          <strong>
            {fmt(m.metres, 1)} <small>m</small>
          </strong>
          <p>
            投到主星距离的横向间隔。图上 {fmt(m.pixels, 2)} 像素，两条视线夹角{' '}
            {fmt(m.arcsec, 2)}″。
          </p>
          <p>
            按 TAN-SIP 三阶畸变模型换算，和只用线性 CD 矩阵相比相差{' '}
            {signed(100 * (m.metres - m.linearMetres), 1)}{' '}
            cm。像素选取和物距假设会带来更大误差。
          </p>
        </>
      ) : (
        <>
          <strong>{fmt(ra, 5)}°</strong>
          <p>A 点赤经，赤纬 {signed(dec, 5)}°。由 FITS 世界坐标变换求得。</p>
        </>
      )}
      <p>
        像元中心从 (0, 0)
        开始。两点默认同距，无从判断前后深度。再次点图开始下一次测量。
      </p>
    </div>
  )
}
function Context(props: Bindings & { f: Frame }) {
  const { v, g, f, change } = props
  return (
    <Inspector>
      {v.points.length ? (
        <Measure {...props} />
      ) : (
        <>
          <span className="lu-kicker">DINKINESH　/　SELAM</span>
          <h2>
            为什么飞远了，
            <br />
            反而看清了两瓣？
          </h2>
          <p>
            离得最近时，卫星 Selam
            的两瓣几乎前后重合。约六分钟后，侧面露了出来。点开两张局部图，看看视角改变了什么。
          </p>
          <Comparison {...props} />
          <p className="lu-caption">
            两幅各自放大。内外两瓣的论文直径估计分别为 212 ± 21 m、234 ± 23 m。
          </p>
        </>
      )}
      <dl className="lu-metrics">
        <Metric name="距主星" value={fmt(f.rangeKm, 1)} unit="km" />
        <Metric name="相位角" value={fmt(f.phase, 1) + '°'} />
        <Metric
          name="中心采样"
          value={fmt(f.rangeKm * 4.9335e-3, 2)}
          unit="m/px"
        />
      </dl>
      <button
        className="lu-go"
        onClick={() =>
          change({ section: 'stereo', pick: f.windows ? f.id : v.pick })
        }
      >
        用九帧估算两星间距 <ArrowRight />
      </button>
    </Inspector>
  )
}
export default function Flyby(props: Bindings) {
  const { v, g, change } = props
  const [playing, play] = useState(false)
  const at = g.frames.findIndex((f) => f.id === v.frame),
    f = g.frames[at],
    last = g.frames.length - 1
  const selam = moonVisible(f.id)
  function select(i: number, run = false) {
    play(run && i < last)
    change({
      frame: g.frames[i].id,
      points: [],
      crop:
        v.crop === 'selam' && !moonVisible(g.frames[i].id) ? 'focus' : v.crop,
    })
  }
  useEffect(() => {
    if (!playing || at === last) return
    const id = setTimeout(() => select(at + 1, true), 750)
    return () => clearTimeout(id)
  }, [playing, at])
  const paused = {
    ...props,
    change: (patch: Parameters<typeof change>[0]) => {
      play(false)
      change(patch)
    },
  }
  return (
    <>
      <div className="lu-hero">
        <section className="lu-dark">
          <div className="lu-bar">
            <div className="lu-segment">
              {(['focus', 'wide', 'selam'] as const).map((mode, i) => (
                <button
                  key={mode}
                  disabled={mode === 'selam' && !selam}
                  aria-pressed={v.crop === mode}
                  onClick={() => paused.change({ crop: mode, points: [] })}
                >
                  {['主体', '整幅', '卫星'][i]}
                </button>
              ))}
            </div>
            <button
              className="lu-overlay"
              aria-pressed={v.axes}
              onClick={() => paused.change({ axes: !v.axes })}
            >
              <Crosshair />
              轨道预测点
            </button>
          </div>
          <Photograph {...paused} key={f.id + v.crop} f={f} />
          <div className="lu-player">
            <button
              aria-label="上一帧"
              disabled={at === 0}
              onClick={() => select(at - 1)}
            >
              <ChevronLeft />
            </button>
            <button
              aria-label={playing ? '暂停飞掠' : '逐帧播放'}
              onClick={() => {
                if (at === last) select(0, true)
                else play(!playing)
              }}
            >
              {playing ? <Pause /> : <Play />}
            </button>
            <button
              aria-label="下一帧"
              disabled={at === last}
              onClick={() => select(at + 1)}
            >
              <ChevronRight />
            </button>
            <input
              type="range"
              aria-label="影像序号"
              aria-valuetext={'第 ' + f.id + ' 帧，' + timeLabel(f) + ' UTC'}
              min={1}
              max={last + 1}
              value={at + 1}
              onChange={(e) => select(+e.target.value - 1)}
            />
            <time>
              {timeLabel(f)} <span>UTC</span>
            </time>
          </div>
        </section>
        <Context {...paused} f={f} />
        <ContactStrip {...props} select={select} />
      </div>
      <div className="lu-tip">
        <span>点图选两点量间距。方向键可微调，按回车落点。</span>
        <span>24 次曝光各 2 ms · 逐帧等时播放，拍摄间隔不等</span>
      </div>
      <div className="lu-reading">
        <section>
          <h3>
            {f.saturated ? '这一帧有饱和像元' : '同样是亮点，亮度可以比较吗？'}
          </h3>
          <p>
            {f.saturated
              ? '除缺测行外，饱和位标记了 ' +
                count(f.saturated) +
                ' 个像元。饱和还可能让同一列的拖影校正失真。'
              : '各帧单独拉伸，过亮的区域可能只是显示到顶。第 3622、3625 帧才有标成橙色的饱和像元。'}
            这一幅将 10 到 {f.high} DN
            映射到黑白，再用平方根提亮暗部。首两行缺测，显示为黑。
          </p>
          <div>
            <External href={fits(f.file)}>#{f.id} 科学产品</External>
            <button onClick={() => change({ section: 'ccd' })}>
              从原始读数开始 <ArrowRight />
            </button>
          </div>
        </section>
        <section>
          <h3>十字为什么偏离了主星？</h3>
          <p>
            轨道和相机姿态记录将主星几何方向投到 ({fmt(f.nominal[0], 1)},{' '}
            {fmt(f.nominal[1], 1)})。补偿单程光时和恒星光行差后，预测点仅移动{' '}
            {fmt(
              Math.hypot(
                f.apparent[0] - f.nominal[0],
                f.apparent[1] - f.nominal[1],
              ),
              1,
            )}{' '}
            px。影像配准还受指向和目标光照等影响，不能直接把预测点当作轮廓中心。
          </p>
          <button onClick={() => change({ section: 'pointing', t: f.time })}>
            在三维模型上看这一刻 <ArrowRight />
          </button>
        </section>
      </div>
    </>
  )
}
