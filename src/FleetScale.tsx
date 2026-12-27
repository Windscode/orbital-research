import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
} from 'react'
import {
  ArrowRight,
  ArrowUpRight,
  ArrowUpDown,
  BookOpen,
  Box,
  ChevronDown,
  Crosshair,
  AlignCenterHorizontal,
  AlignStartHorizontal,
  Ruler,
  X,
} from 'lucide-react'
import type { VehicleActions } from './VehicleAtlas'
import { assetUrl } from './assetUrl'
import {
  fixed,
  layout,
  pairWith,
  presets,
  coordinate,
  readScale,
  scaleHash,
  slide,
  stepCursor,
  wings,
  type Pair,
  type ScaleView,
} from './wingScale'
import './fleet-scale.css'

const readParams = () => new URLSearchParams(location.hash.split('?')[1])
const state = () => readScale(readParams())
type Board = ReturnType<typeof layout>
type Plate = Board['plates'][number]
const number = (x: number) => String(fixed(x)).replace('-', '−')
const studyFor: Record<string, [string, string]> = {
  'mars-express': ['research?view=hrsc', '沿飞行方向查看九条线阵'],
  mro: ['research?view=sharad&trace=1583', '滚转时，太阳翼如何跟随'],
  bepicolombo: [
    'research?view=bepi&shape=mosif&plane=XY',
    '对照结构点和实形网格',
  ],
  'osiris-rex': [
    'research?view=bennu&section=flight&t=5100000',
    '看双翼收成 Y 形',
  ],
  maven: ['research?view=momag&frame=py&row=278', '换到翼尖磁强计坐标系'],
  juice: ['research?view=rpwi', '从四个探针还原电场'],
  insight: ['resources?task=mars-seis', '读取火星地震记录'],
  'tiangong-2': ['lab?experiment=refuel', '计算组合体的质心偏移'],
  tianzhou: ['lab?experiment=refuel', '天舟与天宫对接后'],
}

function ScalePlate({
  plate,
  index,
  axis,
}: {
  plate: Plate
  index: number
  axis: number
}) {
  const {
    record: item,
    width,
    ratio,
    start,
    height,
    structural,
    reference,
  } = plate
  const key = index ? 'B' : 'A'
  return (
    <div className="ws-plate">
      <div className="ws-caption">
        <span>
          <b>{key}</b>
          {item.name}
        </span>
        <span>
          {structural ? '角点' : '标称'}　<strong>{number(width)}</strong> m
        </span>
      </div>
      <div className="ws-stage">
        <div
          className="ws-object"
          style={{
            marginLeft: (start / axis) * 100 + '%',
            width: ratio * 100 + '%',
          }}
        >
          <img
            src={assetUrl('/images/scale-v26/' + item.id + '.webp')}
            width="1600"
            height={height}
            alt={item.display + '展开太阳翼，横向跨度' + number(width) + '米'}
            draggable={false}
          />
          <i />
        </div>
      </div>
      {reference && (
        <div className="ws-reference" aria-hidden="true">
          <i
            data-located={!!reference.located}
            style={{
              marginLeft: (reference.start / axis) * 100 + '%',
              width: (reference.span / axis) * 100 + '%',
            }}
          />
        </div>
      )}
    </div>
  )
}

function ScaleBoard({
  data,
  view,
  adjust,
}: {
  data: Board
  view: ScaleView
  adjust: (v: Partial<ScaleView>, push?: boolean) => void
}) {
  const { axis, ticks, zero, cursor, plates, freeHeight, small, big, stops } =
    data
  const { anchor, align } = view
  const active = useRef<number | null>(null)
  const [preview, setPreview] = useState<number | null>(null)
  const pos = preview ?? cursor
  const x = number(pos - zero)
  const distance = anchor === null ? '' : number(Math.abs(pos - anchor))
  const pct = (value: number) => (value / axis) * 100 + '%'
  const locate = (e: PointerEvent<HTMLElement>) => {
    const { left, width } = e.currentTarget.getBoundingClientRect()
    return slide(axis, stops, e.clientX - left, width)
  }
  const finish = () => {
    setPreview(null)
    active.current = null
  }
  const pin = () => adjust({ anchor: anchor === null ? pos : null })
  const snapTo = (p: Pick<Plate, 'start' | 'end'>) =>
    adjust({ anchor: coordinate(p.start), cursor: coordinate(p.end) })
  return (
    <div className="ws-board">
      <div className="ws-toolbar">
        <div className="ws-switch" role="group" aria-label="对齐方式">
          <button
            aria-pressed={align === 'mid'}
            onClick={() => adjust({ align: 'mid', anchor: null, cursor: null })}
          >
            <AlignCenterHorizontal />
            中心
          </button>
          <button
            aria-pressed={align === 'left'}
            onClick={() =>
              adjust({ align: 'left', anchor: null, cursor: null })
            }
          >
            <AlignStartHorizontal />
            左端
          </button>
        </div>
        <div className="ws-position" aria-live="off">
          <Crosshair size={14} />
          <b>{x}</b> m
        </div>
      </div>
      <div className="ws-canvas">
        <div
          className="ws-scale"
          style={
            {
              '--ws-limit': 1 / freeHeight,
              '--ws-step': pct(1),
            } as CSSProperties
          }
        >
          <div className="ws-axis" aria-hidden="true">
            {ticks.map((n, i) => (
              <span style={{ left: pct(n) }} key={i}>
                {number(n - zero)}
              </span>
            ))}
            <small>m</small>
          </div>
          <div className="ws-grids" aria-hidden="true">
            {ticks.map((n) => (
              <i
                style={{ left: pct(n) }}
                key={n}
                className={zero === n ? 'ws-zero' : ''}
              />
            ))}
          </div>
          {plates.map((p, i) => (
            <ScalePlate plate={p} index={i} key={p.record.id} axis={axis} />
          ))}
          {anchor !== null && (
            <div
              className="ws-bracket"
              style={{
                left: pct(Math.min(anchor, pos)),
                width: pct(Math.abs(anchor - pos)),
              }}
            />
          )}
          <div className="ws-reticle" style={{ left: pct(pos) }} />
          <div
            className="ws-handle"
            role="slider"
            tabIndex={0}
            aria-label="移动翼展标尺游标"
            aria-describedby="ws-hint"
            aria-valuemin={-zero}
            aria-valuemax={axis - zero}
            aria-valuenow={fixed(pos - zero)}
            aria-valuetext={
              x +
              ' 米' +
              (anchor !== null ? '，距固定点 ' + distance + ' 米' : '')
            }
            onKeyDown={(e) => {
              if (e.altKey || e.ctrlKey || e.metaKey) return
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                pin()
                return
              }
              const next = stepCursor(axis, pos, e.key, e.shiftKey)
              if (next !== null) {
                e.preventDefault()
                adjust({ cursor: next })
              }
            }}
            onPointerDown={(e) => {
              if (e.button !== 0 || !e.isPrimary) return
              e.currentTarget.setPointerCapture(e.pointerId)
              active.current = e.pointerId
              setPreview(locate(e))
            }}
            onPointerMove={(e) => {
              if (active.current === e.pointerId) setPreview(locate(e))
            }}
            onPointerCancel={finish}
            onLostPointerCapture={finish}
            onPointerUp={(e) => {
              if (active.current !== e.pointerId) return
              adjust({ cursor: locate(e) })
              finish()
            }}
          />
        </div>
      </div>
      <div className="ws-reader">
        <button className="ws-pin" onClick={pin}>
          {anchor === null ? (
            <>
              <Ruler />
              固定此点
            </>
          ) : (
            <>
              <X />
              撤下定点
            </>
          )}
        </button>
        {anchor === null ? (
          <span>
            翼展相差 <b>{number(big.width - small.width)}</b> m
          </span>
        ) : (
          <span>
            间距 <b>{distance}</b> m
          </span>
        )}
        <div>
          {plates.map((p, i) => (
            <button
              key={i}
              aria-label={'量取' + p.record.display + '的翼展'}
              onClick={() => snapTo(p)}
            >
              量 {i ? 'B' : 'A'}
            </button>
          ))}
        </div>
      </div>
      {plates.some((p) => p.reference) && (
        <div className="ws-second">
          {plates.map(
            ({ record, reference }, i) =>
              reference && (
                <button
                  key={record.id}
                  onClick={() => snapTo(reference)}
                  aria-label={'量取' + record.name + '的' + reference.label}
                  aria-pressed={
                    anchor === coordinate(reference.start) &&
                    cursor === coordinate(reference.end)
                  }
                >
                  <span>
                    {i ? 'B' : 'A'} · {reference.label}
                  </span>
                  <b>{reference.span} m</b>
                </button>
              ),
          )}
          <p>
            {plates.some((p) => p.reference?.located) &&
              '青线两点标出探头参考位置。'}
            {plates.some((p) => p.reference && !p.reference.located) &&
              '虚线是从左对齐的独立参考尺，端点没有对应到部件。'}
            选取读数可量全长。
          </p>
        </div>
      )}
      <p id="ws-hint">
        拖动橙线读数，靠近翼端自动吸附。方向键移 0.1 m，按住 Shift 移 0.01
        m。回车固定或撤下定点。
      </p>
    </div>
  )
}

function WingRecord({
  plate,
  index,
  onRead,
  onModel,
}: VehicleActions & { plate: Plate; index: number }) {
  const { record: r } = plate
  const study = studyFor[r.id]
  return (
    <article>
      <h3>
        <span>{index ? 'B' : 'A'}</span>
        {r.display}
      </h3>
      <div className="ws-sources">
        <a href={r.url} target="_blank" rel="noreferrer">
          <strong>{r.span} m</strong>
          <span>{r.source}</span>
          <ArrowUpRight />
        </a>
        {r.alternate && (
          <a href={r.alternate.url} target="_blank" rel="noreferrer">
            <strong>{r.alternate.span} m</strong>
            <span>{r.alternate.source}</span>
            <ArrowUpRight />
          </a>
        )}
        {r.corners && (
          <a href={r.corners.url} target="_blank" rel="noreferrer">
            <strong>{r.corners.span} m</strong>
            <span>{r.corners.source}</span>
            <ArrowUpRight />
          </a>
        )}
      </div>
      <p>
        {r.measure}。{r.feature} {r.corners?.description}
      </p>
      {plate.reference && (
        <p className="ws-delta">
          两个数相差{' '}
          <strong>{number(100 * plate.reference.difference)} cm</strong>
          ，相当于图示跨度的{' '}
          <strong>{fixed(plate.reference.fraction, 2)}%</strong>。
        </p>
      )}
      <div className="ws-links">
        <button onClick={() => onModel(r)}>
          <Box />
          三维构型
        </button>
        <button onClick={() => onRead(r)}>
          <BookOpen />
          型号档案
        </button>
        {study && (
          <a href={'#/' + study[0]}>
            {study[1]} <ArrowRight />
          </a>
        )}
      </div>
    </article>
  )
}

export default function FleetScale(actions: VehicleActions) {
  const [view, setView] = useState(state)
  const demo = useRef<HTMLDivElement>(null)
  const info = layout(view)
  const { small, big, plates, hasCorners } = info
  useEffect(() => {
    const sync = () => setView(state())
    window.addEventListener('hashchange', sync)
    window.addEventListener('popstate', sync)
    return () => {
      window.removeEventListener('hashchange', sync)
      window.removeEventListener('popstate', sync)
    }
  }, [])
  function adjust(changes: Partial<ScaleView>, push = false) {
    const next = { ...view, ...changes }
    const href = scaleHash(next, readParams())
    setView(next)
    if (location.hash === href) return
    if (push) location.hash = href
    else history.replaceState(history.state, '', href)
  }
  function choose(pair: Pair, swap = false) {
    adjust(
      swap ? { pair } : { pair, cursor: null, anchor: null, corners: false },
      true,
    )
  }

  return (
    <section className="ws" aria-labelledby="ws-title">
      <div ref={demo} className="ws-demo">
        <div className="ws-side">
          <header>
            <span className="ws-label">SOLAR ARRAYS　/　{wings.length} 型</span>
            <h2 id="ws-title">两翼之间</h2>
            <p>比较两种航天器展开太阳翼后的总宽度。</p>
          </header>
          <div className="ws-choose">
            {plates.map(({ record: r, width }, i) => (
              <label key={i}>
                <span>{i ? 'B' : 'A'}</span>
                <div>
                  <b>{r.display}</b>
                  <small>{r.name}</small>
                </div>
                <strong>{number(width)} m</strong>
                <ChevronDown />
                <select
                  aria-label={i ? '下方陈列型号' : '上方陈列型号'}
                  value={r.id}
                  onChange={(e) =>
                    choose(pairWith(view.pair, i, e.target.value))
                  }
                >
                  {wings.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.display} · {w.name}　{w.span} m
                    </option>
                  ))}
                </select>
              </label>
            ))}
            <button
              aria-label="对调上下两个型号"
              onClick={() => choose([view.pair[1], view.pair[0]], true)}
            >
              <ArrowUpDown />
            </button>
          </div>
          <div className="ws-result" role="status">
            <strong>
              {(big.width / small.width).toFixed(2)}
              <small> 倍</small>
            </strong>
            <span>
              {big.record.display}与{small.record.display}的翼展之比
            </span>
          </div>
          {hasCorners && (
            <div className="ws-basis">
              <div className="ws-switch" role="group" aria-label="翼展量取依据">
                <button
                  aria-pressed={!view.corners}
                  onClick={() =>
                    adjust({ corners: false, anchor: null, cursor: null })
                  }
                >
                  手册标称
                </button>
                <button
                  aria-pressed={view.corners}
                  onClick={() =>
                    adjust({ corners: true, anchor: null, cursor: null })
                  }
                >
                  结构角点
                </button>
              </div>
              <p>
                {plates
                  .filter((p) => p.record.corners)
                  .map(({ record: r }) => (
                    <span key={r.id}>
                      {r.name} 的角点跨度比标称值
                      {r.corners!.span > r.span ? '大' : '小'}{' '}
                      {Number(
                        (Math.abs(r.span - r.corners!.span) * 100).toFixed(2),
                      )}{' '}
                      cm。
                    </span>
                  ))}
                {plates.some((p) => !p.record.corners) &&
                  '另一型号沿用标称值。'}
              </p>
            </div>
          )}
        </div>
        <ScaleBoard view={view} data={info} adjust={adjust} />
      </div>
      <nav className="ws-presets" aria-label="翼展配对">
        <span>换一组</span>
        {presets.map(([pair, name]) => (
          <button
            key={name}
            onClick={() => {
              choose(pair)
              requestAnimationFrame(() =>
                demo.current?.scrollIntoView({
                  block: 'start',
                  behavior: 'instant',
                }),
              )
            }}
            aria-pressed={pair.every((id) => view.pair.includes(id))}
          >
            {name}
          </button>
        ))}
      </nav>
      <div className="ws-evidence">
        <h2>跨度怎样量</h2>
        <p>
          每幅图都由本站三维模型正投影生成，保留图像纵横比。横向按两翼端点的公开跨度标定，中心指两端的中点。实物近似值与结构点各有定义，图中其余细节只作示意。
        </p>
      </div>
      <div className="ws-notes">
        {plates.map((p, i) => (
          <WingRecord key={p.record.id} plate={p} index={i} {...actions} />
        ))}
      </div>
      <details className="ws-method">
        <summary>
          模型朝向与读数精度 <ChevronDown />
        </summary>
        <p>
          屏幕从左向右对应本站模型的 +X 方向。天宫二号、天舟一号和 MAVEN 从 +Z
          看，火星快车从 −Y
          看，天问二号沿翼面法线方向看，贝皮科伦坡号正对转移模块的翼面，其余从
          +Y
          看。若两翼有夹角，图示为展开构型沿横轴的跨度。不能由这个长度倒推受光面积或发电功率。
        </p>
        <p>
          切到结构角点时，以面板参考点代替手册跨度，保留边缘细框。标尺会吸附到端点或零点，取点读数可保留到毫米位。小数位反映换算精度，原件中的约数和构型假设仍然适用。
        </p>
      </details>
    </section>
  )
}
