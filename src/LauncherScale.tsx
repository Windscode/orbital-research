import {
  lazy,
  Suspense,
  useEffect,
  useRef,
  useState,
  type PointerEvent,
  type CSSProperties,
} from 'react'
import {
  ArrowDownUp,
  ArrowUpRight,
  BookOpen,
  Box,
  ChevronLeft,
  ChevronRight,
  GalleryHorizontal,
  ScanLine,
} from 'lucide-react'
import type { VehicleActions } from './VehicleAtlas'
import { assetUrl } from './assetUrl'
import {
  launchers,
  examples,
  readSettings,
  launcherHash,
  findLauncher,
  matchExample,
  replaceLauncher,
  nudge,
  clip,
  round,
  heightAt,
  ceiling,
  updateSettings,
  lowerEngines,
  type Pair,
  type Settings,
  type Launcher,
} from './launchers/scale'
import './launcher-scale.css'

const Sections = lazy(() => import('./launchers/Sections'))
const params = () => new URLSearchParams(location.hash.split('?')[1])
const read = () => readSettings(params())
type Adjust = (change: Partial<Settings>, push?: boolean) => void
function LevelInput({
  level,
  adjust,
  axis,
}: {
  level: number
  adjust: Adjust
  axis: number
}) {
  const [value, setValue] = useState<string | null>(null)
  const input = useRef<HTMLInputElement>(null)
  const commit = () => {
    if (value !== null && value.trim() && Number.isFinite(Number(value)))
      adjust({ level: clip(Number(value)) })
    setValue(null)
  }
  return (
    <label className="ls-level">
      距喷口
      <input
        aria-label="距最低喷口的高度，米"
        ref={input}
        type="number"
        inputMode="decimal"
        step=".01"
        min={0}
        max={axis}
        value={value ?? level}
        onBlur={commit}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') input.current?.blur()
          if (e.key === 'Escape') {
            setValue(null)
            e.stopPropagation()
          }
        }}
      />
      m
    </label>
  )
}
function Elevations({
  s,
  adjust,
  items,
  preview,
  setPreview,
}: {
  s: Settings
  preview: number | null
  setPreview: (v: number | null) => void
  adjust: Adjust
  items: Launcher[]
}) {
  const { level, pair, cut, focus } = s
  const columns = cut ? items : launchers
  const axis = ceiling(pair, cut)
  const meters = (h: number) => (h / axis) * 100 + '%'
  const marks = Array.from({ length: axis / 10 + 1 }, (_, i) => 10 * i)
  const canvas = useRef<HTMLDivElement>(null)
  const scroll = useRef<HTMLDivElement>(null)
  const active = useRef<number | null>(null)
  const [sides, setSides] = useState({ left: false, right: false })
  const current = preview ?? level
  const move = (dir: -1 | 1) => {
    const v = scroll.current
    if (v)
      v.scrollBy({
        left: dir * 0.85 * v.clientWidth,
        behavior: matchMedia('(prefers-reduced-motion: reduce)').matches
          ? 'instant'
          : 'smooth',
      })
  }
  useEffect(() => {
    const v = scroll.current!
    const update = () =>
      setSides({
        left: v.scrollLeft > 2,
        right: v.scrollWidth - v.clientWidth - v.scrollLeft > 2,
      })
    const observer = new ResizeObserver(update)
    observer.observe(v)
    update()
    v.addEventListener('scroll', update)
    return () => {
      observer.disconnect()
      v.removeEventListener('scroll', update)
    }
  }, [cut])
  function locate(e: PointerEvent) {
    const { top, height } = canvas.current!.getBoundingClientRect()
    return heightAt(e.clientY - top, height, columns, !e.shiftKey, axis)
  }
  const point = (e: PointerEvent<HTMLElement>) => {
    if (!e.isPrimary || e.button !== 0) return
    active.current = e.pointerId
    e.currentTarget.setPointerCapture(e.pointerId)
    setPreview(locate(e))
  }
  const slide = (e: PointerEvent) => {
    if (active.current === e.pointerId) setPreview(locate(e))
  }
  const clear = () => {
    active.current = null
    setPreview(null)
  }
  const end = (e: PointerEvent) => {
    if (active.current !== e.pointerId) return
    adjust({ level: locate(e) })
    clear()
  }
  const handlers = {
    onPointerDown: point,
    onPointerMove: slide,
    onPointerUp: end,
    onPointerCancel: clear,
    onLostPointerCapture: clear,
  }
  const select = (r: Launcher) => {
    const selected = pair.indexOf(r.id)
    if (selected >= 0) adjust({ level: r.height })
    else {
      const next = replaceLauncher(pair, focus, r.id)
      adjust({ pair: next, focus: focus ? 0 : 1 }, true)
    }
  }
  const wide = sides.left || sides.right
  return (
    <div className="ls-assembly">
      <div className="ls-elevation">
        <div className="ls-y" ref={canvas}>
          <small>m</small>
          {marks.map((m) => (
            <span key={m} style={{ bottom: meters(m) }}>
              {m}
            </span>
          ))}
          <div
            className="ls-scrub"
            role="slider"
            tabIndex={0}
            aria-label="移动火箭高度标尺"
            aria-orientation="vertical"
            aria-describedby="ls-help"
            aria-valuemin={0}
            aria-valuemax={axis}
            aria-valuenow={current}
            aria-valuetext={current + ' 米'}
            {...handlers}
            onKeyDown={(e) => {
              if (e.altKey || e.metaKey || e.ctrlKey) return
              const v = nudge(level, e.key, e.shiftKey, axis)
              if (v === null) return
              e.preventDefault()
              adjust({ level: v })
            }}
          >
            <b style={{ bottom: meters(current) }}>{current}</b>
          </div>
        </div>
        <div className="ls-panes">
          {marks.map((m) => (
            <i key={m} style={{ bottom: meters(m) }} />
          ))}
          <div className="ls-scroll" ref={scroll}>
            <div
              className="ls-stack"
              style={{ '--ls-n': columns.length } as CSSProperties}
            >
              {columns.map((r, i) => {
                const selected = pair.indexOf(r.id)
                const letter = selected === 0 ? 'A' : selected === 1 ? 'B' : ''
                return (
                  <button
                    key={r.id}
                    aria-pressed={selected >= 0}
                    aria-label={
                      r.name +
                      '，' +
                      r.height +
                      ' 米，' +
                      (letter
                        ? '已选 ' + letter + '，将标尺移至箭尖'
                        : '选为 ' + (focus ? 'B' : 'A'))
                    }
                    className="ls-column"
                    data-id={r.id}
                    data-key={letter}
                    onClick={() => select(r)}
                  >
                    <span
                      className="ls-rocket"
                      style={{ height: meters(r.height) }}
                    >
                      <img
                        width="512"
                        height="2080"
                        fetchPriority={selected >= 0 ? 'high' : 'auto'}
                        alt=""
                        draggable={false}
                        src={assetUrl('/images/height-v26/' + r.id + '.webp')}
                      />
                    </span>
                    <span className="ls-name">
                      <span>{letter || String(i + 1).padStart(2, '0')}</span>
                      <strong>{r.name}</strong>
                      <small>{r.height} m</small>
                    </span>
                  </button>
                )
              })}
            </div>
          </div>
          <div
            className="ls-laser"
            style={{ bottom: meters(current) }}
            {...handlers}
          >
            <i />
          </div>
        </div>
      </div>
      {wide && !cut && (
        <div className="ls-pan">
          <button
            onClick={() => move(-1)}
            aria-label="向左浏览火箭"
            disabled={!sides.left}
          >
            <ChevronLeft />
          </button>
          <span>左右滑动查看全部 {columns.length} 型</span>
          <button
            onClick={() => move(1)}
            aria-label="向右浏览火箭"
            disabled={!sides.right}
          >
            <ChevronRight />
          </button>
        </div>
      )}
      {cut && (
        <Suspense
          fallback={
            <div className="ls-pending" role="status">
              准备截面…
            </div>
          }
        >
          <Sections
            key={items.map((r) => r.id).join()}
            items={items}
            level={current}
          />
        </Suspense>
      )}
    </div>
  )
}
function Baseplate({
  r,
  index,
  onModel,
  onRead,
}: { r: Launcher; index: number } & VehicleActions) {
  return (
    <article className="ls-id">
      <div className="ls-underside">
        <img
          src={assetUrl('/images/base-v26/' + r.id + '.webp')}
          width={640}
          height={640}
          loading="lazy"
          alt={
            r.name +
            '尾部沿轴线上望，芯一级与助推器共' +
            lowerEngines(r) +
            '个喷口'
          }
        />
        <p>
          <b>{lowerEngines(r)}</b> 个喷口
        </p>
      </div>
      <div className="ls-callout">
        <span>
          {index ? 'B' : 'A'}　/　{r.badge}
        </span>
        <h3>{r.name}</h3>
        <div>{r.configuration}</div>
        <dl>
          <div>
            <dt>总高</dt>
            <dd>
              {r.height}
              <small> m</small>
            </dd>
          </div>
          <div>
            <dt>芯级直径</dt>
            <dd>
              {r.diameter}
              <small> m</small>
            </dd>
          </div>
        </dl>
        <p>{r.engine}。</p>
      </div>
      <div className="ls-facts">
        <p>{r.note}</p>
        <div className="ls-local">
          <button onClick={() => onModel(r)}>
            <Box />
            三维构型
          </button>
          <button onClick={() => onRead(r)}>
            <BookOpen />
            型号档案
          </button>
        </div>
        {r.sources.map((ref) => (
          <a key={ref.url} target="_blank" rel="noreferrer" href={ref.url}>
            {ref.title}
            <ArrowUpRight />
          </a>
        ))}
      </div>
    </article>
  )
}
function comparison([a, b]: Launcher[]) {
  const high = a.height >= b.height ? a : b
  const short = high === a ? b : a
  const delta = round(high.height - short.height)
  const equal = delta === 0
  return (
    <div className="ls-comparison" role="status">
      <span>{equal ? '两型等高' : high.name + '高出'}</span>
      <b>
        {equal ? high.height : delta}
        <small> m</small>
      </b>
      {!equal && (
        <span>
          约为{short.name}的 {(high.height / short.height).toFixed(2)} 倍
        </span>
      )}
    </div>
  )
}

export default function LauncherScale(actions: VehicleActions) {
  const [view, setView] = useState(read)
  const [preview, setPreview] = useState<number | null>(null)
  const { pair, level, focus, cut } = view
  const items = pair.map(findLauncher)
  const axis = ceiling(pair, cut)
  const active = matchExample(pair)
  const board = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const sync = () => setView(read())
    window.addEventListener('hashchange', sync)
    window.addEventListener('popstate', sync)
    return () => {
      window.removeEventListener('hashchange', sync)
      window.removeEventListener('popstate', sync)
    }
  }, [])
  const adjust: Adjust = (update, push = false) => {
    const next = updateSettings(view, update)
    const href = launcherHash(next, params())
    setView(next)
    if (location.hash === href) return
    if (push) location.hash = href
    else history.replaceState(history.state, '', href)
  }
  const pick = (pair: Pair, level: number) => {
    adjust({ pair, level, focus: 0 }, true)
    board.current?.scrollIntoView({ block: 'start' })
  }
  return (
    <section className="ls" aria-labelledby="ls-title">
      <div className="ls-head" ref={board}>
        <div>
          <h2 id="ls-title">从喷口到箭尖</h2>
          <p>十型运载火箭 · 同一比例，最低喷口对齐</p>
        </div>
        <div className="ls-mode" role="group" aria-label="选择火箭视图">
          <button
            aria-pressed={!cut}
            onClick={() => adjust({ cut: false }, true)}
          >
            <GalleryHorizontal />
            全列
          </button>
          <button
            aria-pressed={cut}
            onClick={() => adjust({ cut: true }, true)}
          >
            <ScanLine />
            横切 A 与 B
          </button>
        </div>
      </div>
      <div className={'ls-stage' + (cut ? ' is-cut' : '')}>
        <div className="ls-topbar">
          <div className="ls-pair">
            {items.map((r, i) => (
              <label key={i}>
                <span>{i ? 'B' : 'A'}</span>
                <select
                  aria-label={i ? '比较火箭 B' : '比较火箭 A'}
                  value={r.id}
                  onChange={(e) =>
                    adjust(
                      {
                        pair: replaceLauncher(pair, i ? 1 : 0, e.target.value),
                        focus: i ? 0 : 1,
                      },
                      true,
                    )
                  }
                >
                  {launchers.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.name} · {v.height} m
                    </option>
                  ))}
                </select>
              </label>
            ))}
            <button
              className="ls-swap"
              aria-label="交换两枚火箭"
              onClick={() => adjust({ pair: [pair[1], pair[0]] }, true)}
            >
              <ArrowDownUp />
            </button>
          </div>
          {comparison(items)}
          <LevelInput level={preview ?? level} axis={axis} adjust={adjust} />
        </div>
        <Elevations
          s={view}
          adjust={adjust}
          items={items}
          preview={preview}
          setPreview={setPreview}
        />
        <div className="ls-key">
          <p id="ls-help">
            拖动橙线，或聚焦左侧标尺用 ↑ ↓ 微调。按住 Shift 每次移动 0.01 m。
          </p>
          {cut ? (
            <div className="ls-stops">
              <span>移到</span>
              {[0, 1, 12, 35, 60, 80, 100]
                .filter((v) => v < axis)
                .map((v) => (
                  <button
                    key={v}
                    aria-pressed={level === v}
                    onClick={() => adjust({ level: v })}
                  >
                    {v} m
                  </button>
                ))}
            </div>
          ) : (
            <div className="ls-stops">
              <span>点选新型号替换</span>
              {(['A', 'B'] as const).map((letter, i) => (
                <button
                  key={letter}
                  aria-pressed={focus === i}
                  onClick={() => adjust({ focus: i ? 1 : 0 })}
                >
                  {letter}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
      <div className="ls-prompts" role="group" aria-label="比较示例">
        {examples.map((ex) => (
          <button
            key={ex.title}
            aria-pressed={ex === active}
            onClick={() => pick(ex.pair, ex.level)}
          >
            {ex.title}
          </button>
        ))}
      </div>
      {active && (
        <aside className="ls-note">
          <span>{active.note}</span>
          <button
            onClick={() => {
              adjust({ level: active.level, cut: true }, true)
              board.current?.scrollIntoView({ block: 'start' })
            }}
          >
            查看 {active.level} m 截面
            <ArrowUpRight />
          </button>
        </aside>
      )}
      <header className="ls-detail-head">
        <h2>从箭底向上看</h2>
        <p>
          两幅底视图各自放大，便于数喷口。统计只含芯一级和助推器。位于后方的整流罩、收拢的支腿和尾翼也可能出现在轮廓里。
        </p>
      </header>
      <div className="ls-bases">
        {items.map((r, i) => (
          <Baseplate key={r.id} r={r} index={i} {...actions} />
        ))}
      </div>
      <footer className="ls-method">
        <h3>这把尺能量到什么？</h3>
        <div>
          <p>
            正投影按档案所列组合体的公开总高换算。最低喷口定为零，朝箭尖为正。型号、整流罩、飞船和发射中止系统都会影响最终高度。图中站位、配色与贮箱外形有示意成分。
          </p>
          <p>
            横切模式按同一水平面逐个截取模型的三角形，以两幅图共用的米制网格显示。取与平面相交且向上延伸的面，略过共面的三角形，所以箭尖和水平封盖没有独立截线。截线
            CSV 记录模型中的 X、Z
            端点，数值位数只为复绘保留。请勿据此判断壁厚、容积、摆角或分离间隙。
          </p>
          <a
            target="_blank"
            rel="noreferrer"
            href="https://github.com/Windscode/orbital-research/blob/main/docs/LAUNCHER_REVIEW_V26.md"
          >
            模型量测方法与逐型依据
            <ArrowUpRight />
          </a>
        </div>
      </footer>
    </section>
  )
}
