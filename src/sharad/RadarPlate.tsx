import { memo, useState } from 'react'
import { ChevronLeft, ChevronRight, Download, ArrowUp } from 'lucide-react'
import type { RadarStudy, RadarTrace } from './radar'
import { fixedUtc, transcript, clamp } from './roll'
import type { FlightRecord } from './roll'
import {
  cursor,
  file,
  latitude,
  longitude,
  pick,
  saveCsv,
  signed,
} from './traceFormat'
import DelayProfile from './DelayProfile'

type Props = {
  f: FlightRecord
  study: RadarStudy
  rows: RadarTrace[]
  column: number
  active: boolean
  select: (i: number) => void
}
type Layer = 'radar' | 'clutter' | 'pair'
const Surface = memo(function Surface({
  study,
  rows,
}: {
  study: RadarStudy
  rows: RadarTrace[]
}) {
  const { firstLine, lastLine } = study.preview
  const path = (key: 'peakLine' | 'firstLine') =>
    rows
      .map(
        (r, i) =>
          (i ? 'L' : 'M') + (i + 0.5) + ' ' + (r[key] - firstLine + 0.5),
      )
      .join('')
  return (
    <svg
      aria-hidden="true"
      viewBox={'0 0 ' + study.count + ' ' + (lastLine - firstLine + 1)}
      preserveAspectRatio="none"
    >
      <path
        d={path('peakLine')}
        stroke="#ff8654"
        fill="none"
        strokeWidth="1.15"
      />
      <path
        d={path('firstLine')}
        stroke="#6acaff"
        fill="none"
        strokeWidth="1.15"
      />
    </svg>
  )
})

function JumpTo({
  current,
  n,
  select,
}: {
  current: number
  n: number
  select: Props['select']
}) {
  const [value, set] = useState<string | undefined>()
  return (
    <form
      className="vlr-jump"
      onSubmit={(e) => {
        e.preventDefault()
        if (value !== undefined && value !== '')
          select(clamp(Math.round(+value), 1, n) - 1)
        set(undefined)
      }}
    >
      <button
        type="button"
        onClick={() => {
          set(undefined)
          select(current - 1)
        }}
        disabled={!current}
        aria-label="上一迹"
      >
        <ChevronLeft size={15} />
      </button>
      <input
        min={1}
        max={n}
        step={1}
        type="number"
        required
        inputMode="numeric"
        value={value ?? current + 1}
        aria-label="雷达迹号"
        onChange={(e) => set(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') set(undefined)
        }}
      />
      <span>/ {n.toLocaleString('en-US')}</span>
      <button
        type="button"
        onClick={() => {
          set(undefined)
          select(current + 1)
        }}
        disabled={current === n - 1}
        aria-label="下一迹"
      >
        <ChevronRight size={15} />
      </button>
      <button type="submit">跳转</button>
    </form>
  )
}

const Gate = ({
  item,
  study,
  line,
  move,
}: {
  item: RadarTrace
  study: RadarStudy
  line: number
  move: (line: number) => void
}) => {
  const n = item.peakLine - item.nadirLine
  const count = study.peakOffsets[0] + study.peakOffsets[6]
  const inside = Math.abs(line - item.nadirLine) <= 3
  const probe = inside ? line - item.nadirLine + 3 : n + 3
  return (
    <section className="vlr-gate">
      <h3>七格里，哪一格最亮？</h3>
      <p>
        地形模型预测的天底回波在第 {item.nadirLine}{' '}
        行。向前、向后各找三格，取功率最大的那一格。点任意一列读取原值。
      </p>
      <div className="vlr-bars" role="group" aria-label="天底附近七格线性功率">
        {item.gate.map((value, j) => {
          const label = signed(j - 3, 0)
          return (
            <button
              key={j}
              className={j === n + 3 ? 'is-peak' : ''}
              aria-pressed={inside && probe === j}
              aria-label={
                '相对第 ' + label + ' 格，功率 ' + value.toExponential(4)
              }
              onClick={() => move(item.nadirLine + j - 3)}
            >
              <b>{j === n + 3 ? '峰' : j === 3 ? '天底' : ''}</b>
              <span
                style={{
                  height: Math.max(1, (100 * value) / item.signal) + '%',
                }}
              />
              <small>{label}</small>
            </button>
          )
        })}
      </div>
      <div className="vlr-sample">
        <strong>
          {!inside && '窗内峰 · '}第 {item.nadirLine + probe - 3} 行
        </strong>
        <span>
          实测功率 <b>{item.gate[probe].toExponential(5)}</b>
        </span>
        <span>
          模拟值 <b>{item.simGate[probe].toExponential(5)}</b>
        </span>
      </div>
      <p>
        {Math.abs(n) === 3
          ? '这条回波的峰落在搜索窗边缘。'
          : '这条回波的峰落在搜索窗内部。'}
        全景共有 {count.toLocaleString('en-US')} 迹取到边界，占{' '}
        {((count / study.count) * 100).toFixed(1)}
        %。扩大搜索范围也可能选到其他反射。
      </p>
    </section>
  )
}

export default function RadarPlate({
  f,
  study,
  rows,
  column,
  active,
  select,
}: Props) {
  const [layer, setLayer] = useState<Layer>('radar')
  const [marked, mark] = useState(false)
  const pos = column >= 0 ? column : 0
  const item = rows[pos]
  const [probe, inspect] = useState<{ index: number; line: number }>()
  const line = probe?.index === item.index ? probe.line : item.peakLine
  const move = (value: number) => inspect({ index: item.index, line: value })
  const { preview, datumLine } = study
  const peakPercent = cursor(
    item.peakLine - preview.firstLine,
    preview.lastLine - preview.firstLine + 1,
  )
  const x = cursor(pos, study.count)
  const update = (i: number) => select(clamp(i, 0, study.count - 1))
  const setCount = [
    ['radar', '雷达图'],
    ['clutter', '地表模拟'],
    ['pair', '上下对照'],
  ] as const
  return (
    <section id="vlr-radar" className="vlr-plate vlr-width">
      <div className="vlr-section-title">
        <div>
          <span>01 / 共 {study.count.toLocaleString('en-US')} 迹</span>
          <h2>先找出地表</h2>
        </div>
        <p>
          图里每一列都是一次回波剖面。越往下，电波往返用时越长。山坡和陨石坑侧壁也会送回较晚的信号，容易被误认成地下界面。
        </p>
      </div>
      <div className="vlr-toolbar">
        <div className="vlr-buttons" role="group" aria-label="雷达显示方式">
          {setCount.map(([id, label]) => (
            <button
              key={id}
              aria-pressed={layer === id}
              onClick={() => setLayer(id)}
            >
              {label}
            </button>
          ))}
        </div>
        <label>
          <input
            type="checkbox"
            checked={marked}
            onChange={(e) => mark(e.target.checked)}
          />
          叠加判读线
        </label>
        <JumpTo current={pos} n={study.count} select={select} />
      </div>
      {marked && (
        <p className="vlr-marked">
          <span>橙线 · 七格内的实测峰</span>
          <span>蓝线 · 地表模拟首返</span>两条线不一定重合。
        </p>
      )}
      <div className="vlr-images" data-layer={layer}>
        {(['radar', 'clutter'] as const).map((id) =>
          layer === 'pair' || layer === id ? (
            <div
              key={id}
              className="vlr-rgram"
              onClick={(e) =>
                update(
                  pick(
                    e.currentTarget.getBoundingClientRect(),
                    e.clientX,
                    study.count,
                  ),
                )
              }
              onPointerDown={(e) => {
                if (e.pointerType === 'mouse')
                  e.currentTarget.setPointerCapture(e.pointerId)
              }}
              onPointerMove={(e) => {
                if (e.buttons === 1 && e.pointerType === 'mouse')
                  update(
                    pick(
                      e.currentTarget.getBoundingClientRect(),
                      e.clientX,
                      study.count,
                    ),
                  )
              }}
            >
              <img
                draggable={false}
                src={file(preview[id])}
                width={preview.width}
                height={preview.height}
                alt={
                  id === 'radar'
                    ? '沿轨雷达图，北在左，南在右。从平原经过起伏明显的高地。'
                    : '由地形模拟的地表杂波，从左至右与雷达图逐列对齐。'
                }
              />
              <span className="vlr-img-name">
                {id === 'radar' ? 'SHARAD · 实测' : '地表杂波 · 模拟'}
              </span>
              {marked && <Surface study={study} rows={rows} />}
              {[-20, 0, 20].map((t) => (
                <i
                  key={t}
                  style={{
                    top: cursor(
                      datumLine + t / study.stepUs - preview.firstLine,
                      preview.lastLine - preview.firstLine + 1,
                    ),
                  }}
                >
                  {signed(t, 0)} μs
                </i>
              ))}
              <div className="vlr-column" style={{ left: x }}>
                {id === 'radar' && <b style={{ top: peakPercent }} />}
              </div>
            </div>
          ) : null,
        )}
        <div className="vlr-track-label">
          <span>13.27° N</span>
          <span>{study.distanceKm.toFixed(1)} km</span>
          <span>35.52° S</span>
        </div>
      </div>
      <input
        className="vlr-trace-range"
        type="range"
        aria-label="选取雷达迹"
        min={1}
        max={study.count}
        value={pos + 1}
        aria-valuetext={
          '第 ' + (pos + 1) + ' 迹，' + fixedUtc(item.utc) + ' UTC'
        }
        onChange={(e) => update(+e.target.value - 1)}
      />
      <div className="vlr-where">
        <strong>第 {pos + 1} 迹</strong>
        <span>{fixedUtc(item.utc)} UTC</span>
        <span>
          {latitude(item.lat)}　{longitude(item.lon)}
        </span>
        <span>{item.distanceKm.toFixed(2)} km</span>
        <button
          onClick={() => {
            select(pos)
            document
              .getElementById('vlr-one')
              ?.scrollIntoView({ block: 'start' })
          }}
        >
          看此刻姿态 <ArrowUp size={14} />
        </button>
        <button
          onClick={() =>
            saveCsv(transcript(f, rows, pos), 'MRO-7858301-' + (pos + 1))
          }
        >
          <Download size={14} />
          本迹 CSV
        </button>
      </div>
      <div className="vlr-presets">
        <span>试读</span>
        <button
          onClick={() => {
            setLayer('pair')
            select(1232)
          }}
        >
          1,233 · 峰在窗边
        </button>
        <button
          onClick={() => {
            setLayer('radar')
            select(3986)
          }}
        >
          3,987 · 一道暗纹
        </button>
        <button onClick={() => select(4256)}>4,257 · 对照的边界</button>
      </div>
      <p className="vlr-legend">
        {pos === 3986
          ? '暗纹存在于归档数据，许多延迟行同时变暗。仅凭这条竖纹无法推断地层变化。 '
          : ''}
        横向按迹号等距排列。原图共 {study.lines.toLocaleString('en-US')}{' '}
        行，预览第 {preview.firstLine} 至 {preview.lastLine} 行，每 2 × 2
        格合成一点。
        {layer !== 'clutter'
          ? '实测先平均线性功率，再转成相对本景平均噪声的 ' +
            signed(preview.minDb, 0) +
            ' 至 ' +
            signed(preview.maxDb, 0) +
            ' dB 灰阶。'
          : ''}
        {layer !== 'radar' ? '地表模拟取最大值，单独按对数拉伸。' : ''}
        数值读自数据文件。
      </p>
      <div className="vlr-peaks">
        <DelayProfile
          item={item}
          study={study}
          active={active}
          selected={line}
          inspect={move}
        />
        <Gate item={item} study={study} line={line} move={move} />
      </div>
    </section>
  )
}
