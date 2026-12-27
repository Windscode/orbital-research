import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
} from 'lucide-react'
import { assetUrl } from '../assetUrl'
import { cachedResource } from '../cachedResource'
import { usePublicData } from '../usePublicData'
import {
  lo,
  hi,
  size,
  readSite,
  position,
  locationOnPlate,
  poleShade,
  sampleAt,
  type FieldView,
  type Site,
  type Plate,
} from './landing'
import type { Change } from './SkyFigure'
import './landing.css'

const record = cachedResource(async () => {
  const r = await fetch(assetUrl('/data/eclipse/landing.json'))
  if (!r.ok) throw new Error('LROC 观测读取失败')
  return readSite(await r.json())
})
const options: [Plate, string][] = [
  ['region', '危海全景'],
  ['site', '着陆区'],
  ['shadow', '逐像元'],
]
type MapProps = { v: FieldView; change: Change }
type ProbeProps = { d: Site } & MapProps
function RawWindow({ d }: { d: Site }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const ctx = canvas.current?.getContext('2d')
    if (!ctx) return
    const image = ctx.createImageData(size, size)
    d.pixels.forEach((row, i) =>
      row.forEach((dn, j) => {
        image.data.set([dn, dn, dn, 255], (i * size + j) * 4)
      }),
    )
    ctx.putImageData(image, 0, 0)
  }, [d])
  return <canvas width={size} height={size} ref={canvas} aria-hidden />
}
function Probe({ d, v, change }: ProbeProps) {
  const [draw, show] = useState(true)
  const id = useId(),
    { column, line, mast } = v
  const shade = poleShade(d, mast),
    cx = column - lo + 0.5,
    cy = line - lo + 0.5
  const { sx, sy, tx, ty } = shade
  const level = sampleAt(d, column, line)
  const pos = (x: number, y: number) =>
    change({ look: 'shadow', column: position(x), line: position(y) })
  const values = d.pixels[line - lo]
  const sy0 = (v: number) => 53 - (v * 49) / 255
  const profile = values
    .map((n, i) => (i ? 'L' : 'M') + (i + 0.5) * 5 + ' ' + sy0(n).toFixed(2))
    .join('')
  function key(e: KeyboardEvent) {
    const delta = e.shiftKey ? 5 : 1
    const action: Record<string, number[]> = {
      ArrowUp: [column, line - delta],
      ArrowDown: [column, line + delta],
      ArrowLeft: [column - delta, line],
      ArrowRight: [column + delta, line],
      Home: [550, 550],
    }
    if (e.ctrlKey || e.altKey || e.metaKey || !Object.hasOwn(action, e.key))
      return
    e.preventDefault()
    const [x, y] = action[e.key]
    pos(x, y)
  }
  return (
    <>
      <div className="le-map-head">
        <b>64 × 64 px</b>
        <button type="button" aria-pressed={draw} onClick={() => show(!draw)}>
          {draw ? <Eye size={16} /> : <EyeOff size={16} />}平地假设
        </button>
      </div>
      <button
        className="le-pixels"
        aria-label={
          '选取图版像素，第 ' +
          line +
          ' 行，第 ' +
          column +
          ' 列，灰度 ' +
          level
        }
        aria-describedby={id}
        onKeyDown={key}
        onClick={(e) => {
          if (!e.detail) return
          const r = e.currentTarget.getBoundingClientRect()
          pos(
            lo + ((e.clientX - r.left) * size) / r.width,
            lo + ((e.clientY - r.top) * size) / r.height,
          )
        }}
      >
        <RawWindow d={d} />
        <svg aria-hidden viewBox="0 0 64 64" width="100%">
          <g fill="none">
            {draw && (
              <g stroke="#ffc185" strokeWidth=".34">
                <path
                  d={'M' + sx + ' ' + sy + 'L' + tx + ' ' + ty}
                  strokeDasharray=".85 .55"
                />
                <circle cx={sx} cy={sy} r="1.55" />
                <path d={'M' + tx + ' ' + (ty - 1.6) + 'v3.2'} />
                <path
                  d={'M' + (sx - 1.1) + ' ' + (sy + 0.85) + 'l-7 12h-11'}
                  strokeWidth=".19"
                />
                <path
                  d={'M' + tx + ' ' + (ty - 1.7) + 'l-4 -9h-9'}
                  strokeWidth=".19"
                />
                <g
                  fontSize="2.6"
                  fill="#ffdfb5"
                  stroke="#101d28"
                  strokeWidth=".65"
                  paintOrder="stroke"
                >
                  <text x="13.3" y={sy + 16.6}>
                    杆底
                  </text>
                  <text x={tx - 12.8} y={ty - 12.1}>
                    影端
                  </text>
                </g>
              </g>
            )}
            <path
              d={'M0 ' + cy + 'H64M' + cx + ' 0V64'}
              stroke="#a1e7ee"
              strokeOpacity=".75"
              strokeWidth=".14"
              strokeDasharray=".55 .5"
            />
            <rect
              x={cx - 0.5}
              y={cy - 0.5}
              width="1"
              height="1"
              stroke="#061723"
              strokeWidth=".44"
            />
            <rect
              x={cx - 0.5}
              y={cy - 0.5}
              width="1"
              height="1"
              stroke="#92f4ff"
              strokeWidth=".22"
            />
          </g>
          <g
            fill="white"
            fontSize="2.4"
            stroke="#172024"
            paintOrder="stroke"
            strokeWidth=".65"
          >
            <text x="3" y="6">
              ↑ N
            </text>
            <text x="56" y="6">
              E →
            </text>
          </g>
        </svg>
      </button>
      <div className="le-scan">
        <div>
          <span>
            列 {column}　行 {line}
          </span>
          <b>灰度 {level} / 255</b>
        </div>
        <svg aria-hidden viewBox="0 0 320 57" preserveAspectRatio="none">
          <path
            d="M0 4H320M0 53H320M0 28.5H320"
            fill="none"
            stroke="#465963"
            strokeDasharray="3 3"
          />
          <path d={profile} fill="none" stroke="#ace8ec" strokeWidth="1.55" />
          <path d={'M' + cx * 5 + ' 0V57'} stroke="white" strokeWidth="1" />
          <circle cx={cx * 5} cy={sy0(level)} r="3.4" fill="#ffbc86" />
        </svg>
        <div>
          <small>西　{lo}</small>
          <small>所选行的灰度</small>
          <small>{hi}　东</small>
        </div>
        {(['column', 'line'] as const).map((a, i) => (
          <div className="le-step-pixel" key={a}>
            <button
              aria-label={i ? '上一行' : '上一列'}
              disabled={v[a] === lo}
              onClick={() => change({ look: 'shadow', [a]: v[a] - 1 })}
            >
              <ChevronLeft size={17} />
            </button>
            <label>
              <span>{i ? '行' : '列'}</span>
              <input
                type="range"
                aria-label={'月面图版' + (i ? '行' : '列')}
                value={v[a]}
                min={lo}
                max={hi}
                onChange={(e) =>
                  change({ look: 'shadow', [a]: e.currentTarget.valueAsNumber })
                }
              />
            </label>
            <button
              aria-label={i ? '下一行' : '下一列'}
              disabled={v[a] === hi}
              onClick={() => change({ look: 'shadow', [a]: v[a] + 1 })}
            >
              <ChevronRight size={17} />
            </button>
          </div>
        ))}
        <div className="le-scan-presets">
          <button onClick={() => pos(550, 550)}>亮点</button>
          <button onClick={() => pos(543, 549)}>暗带</button>
          <button onClick={() => pos(535, 550)}>左侧坑壁</button>
        </div>
        <small id={id}>
          点图或用方向键读数。列、行从发布图左上角的 0 开始。
        </small>
      </div>
    </>
  )
}
function PlateImage({ d, plate }: { d: Site; plate: Plate }) {
  const region = plate === 'region'
  const [x, y] = region ? locationOnPlate(0, 0, d) : [lo, lo]
  const side = region ? (1100 * d.widths[1]) / d.widths[0] : size
  return (
    <div className="le-photo">
      <img
        src={assetUrl(
          '/data/eclipse/m1495619099lr-' +
            (region ? 'region' : 'site') +
            '.png',
        )}
        width={1100}
        height={1100}
        loading="lazy"
        alt={
          region
            ? '白箭头指向危海着陆点，右下方为火山锥。细框给出下一幅图版的范围。'
            : '图心有小撞击坑与着陆器。中央细框为逐像元窗口。'
        }
      />
      <svg viewBox="0 0 1100 1100" aria-hidden>
        <rect
          x={x}
          y={y}
          width={side}
          height={side}
          stroke="#ffbd78"
          strokeWidth="4"
          fill="none"
          strokeDasharray="11 8"
        />
      </svg>
      <span>↑ 北　{region ? '4.16' : '1.04'} km</span>
    </div>
  )
}
function Traits({ v, d, change }: ProbeProps) {
  const m = poleShade(d, v.mast)
  const plate = v.look === 'sky' ? 'site' : v.look
  return (
    <>
      <small>01 / MARE CRISIUM　·　2025.03.03</small>
      <h3>先找到月面上的观察者</h3>
      {plate === 'shadow' ? (
        <>
          <p>
            从第 550 列的亮点向左略偏上移动，暗带横过一个小坑。
            <a href="https://lroc.im-ldi.com/images/1407">LROC 团队</a>
            指出，坑的直径约 12 米，蓝色幽灵号就在坑缘。
          </p>
          <dl className="le-sun-bearing">
            <div>
              <dt>太阳高度</dt>
              <dd>{m.alt.toFixed(2)}°</dd>
            </div>
            <div>
              <dt>太阳方位</dt>
              <dd>{m.az.toFixed(2)}°</dd>
            </div>
            <div>
              <dt>影子方位</dt>
              <dd>{m.bearing.toFixed(2)}°</dd>
            </div>
          </dl>
          <div className="le-pole">
            <label>
              假设这里有一根竖杆 <b>{(v.mast / 10).toFixed(1)} m</b>
              <input
                type="range"
                aria-label="假设竖杆高度，分米"
                aria-valuetext={(v.mast / 10).toFixed(1) + ' 米'}
                min={5}
                max={40}
                step={1}
                value={v.mast}
                onChange={(e) =>
                  change({
                    look: 'shadow',
                    mast: e.currentTarget.valueAsNumber,
                  })
                }
              />
            </label>
            <div>
              平地上的影长 <strong>{m.metres.toFixed(2)} m</strong>
            </div>
          </div>
          <p>
            按自北向东的方位角，垂直杆在水平面投下的影子指向西偏北。影长等于杆高除以太阳高度角的正切。橙线的起点选在亮点，按
            1,040
            米图宽近似换算。坑坡、着陆器外形和图像处理都会改变暗带，不能据此推定真实高度。
          </p>
        </>
      ) : (
        <>
          {plate === 'region' ? (
            <p>
              在白箭头下方找着陆点，再看右下角的拉崔尔山。橙框表示「着陆区」图版的覆盖范围。上边超出全景约
              3 个图版像素，这部分没有对应观测可比较。
            </p>
          ) : (
            <p>
              细框中的亮点很小。选择「逐像元」对读一条穿过着陆器和坑缘的灰度曲线，再用拍摄时的太阳高度角和方位角检查影子的方向。
            </p>
          )}
          <p>
            月球勘测轨道器在 3 月 3 日拍摄这组影像。
            <a href="https://lroc.im-ldi.com/images/1407">LROC 图注</a>给出北纬
            18.5623°、东经 61.8103°、高程 −3,650 米。按 1,737.4
            千米球面基准换算，观测点离月心 1,733.75 千米。
          </p>
          <div className="le-inline-links">
            <button onClick={() => change({ look: 'shadow' })}>
              读图心附近的 64 × 64 个像素 <ArrowUpRight size={15} />
            </button>
          </div>
        </>
      )}
      <details className="le-fit">
        <summary>拍摄时刻和图版配准</summary>
        <p>
          左右相机从 05:30:32.316 到 05:30:59.427 UTC 线扫描。以整段中点
          05:30:45.8715 代表照明，沿用着陆点与 CN+S，未逐行恢复相机时刻。核对
          PDS4 标签 <a href={d.frames[0].url}>NAC-L</a>、
          <a href={d.frames[1].url}>NAC-R</a>。
        </p>
        <p>
          按图注宽度比 4∶1，将局部图每 4 × 4
          个灰度取平均，在全景内平移寻找归一化相关系数最高的位置。四处选框估出的左上偏移均为列
          +128、行 −3。匹配分数依次为{' '}
          {d.fits.map((a) => a[5].toFixed(3)).join('、')}。
        </p>
        <p>
          这里读取的是北向上的 8
          位发布图。坐标和灰度均属于这张图，无法还原窄角相机探测器的行时与辐射量。
          <a download href={assetUrl('/data/eclipse/landing.json')}>
            下载观测依据和像素表
          </a>
        </p>
      </details>
    </>
  )
}
export function LandingMap({
  v,
  change,
  children,
}: MapProps & { children: React.ReactNode }) {
  const { data: d, error, retry } = usePublicData(record)
  const at = useRef<HTMLDivElement>(null),
    dest = useRef(v.look !== 'sky')
  const plate = v.look === 'sky' ? 'site' : v.look
  useEffect(() => {
    if (!dest.current || !d) return
    const id = requestAnimationFrame(() => {
      if (at.current) {
        at.current.focus({ preventScroll: true })
        at.current.scrollIntoView({ block: 'start', behavior: 'instant' })
        dest.current = false
      }
    })
    return () => cancelAnimationFrame(id)
  }, [d])
  if (!d)
    return (
      <div className="le-field">
        <p role="status">
          {error ? '无法读取着陆区记录。' : '正在核对着陆区记录…'}
          {error && <button onClick={retry}>重试</button>}
        </p>
        <div>{children}</div>
      </div>
    )
  const media = plate === 'region' ? 'region' : 'site'
  return (
    <div className="le-field" ref={at} tabIndex={-1}>
      <figure>
        <div
          role="group"
          aria-label="LROC 影像范围"
          className="le-plate-switch"
        >
          {options.map(([key, n]) => (
            <button
              key={key}
              aria-pressed={key === plate}
              onClick={() => change({ look: key })}
            >
              {n}
            </button>
          ))}
        </div>
        {plate === 'shadow' ? (
          <Probe d={d} v={v} change={change} />
        ) : (
          <PlateImage plate={plate} d={d} />
        )}
        <figcaption>
          <b>M1495619099LR · LROC NAC</b>　NASA/GSFC/Intuitive Machines ·
          原图署名 NASA/GSFC/Arizona State University
          <br />
          <a href={'#/images?image=lro-ghost-' + media}>
            图鉴中的全图与来源 <ArrowUpRight size={14} />
          </a>
        </figcaption>
      </figure>
      <div>
        <Traits v={v} d={d} change={change} />
        {children}
      </div>
    </div>
  )
}
