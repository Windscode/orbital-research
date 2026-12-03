import { useMemo, useState } from 'react'
import type { MouseEvent } from 'react'
import {
  Aperture,
  ChevronLeft,
  ChevronRight,
  Crosshair,
  ExternalLink,
} from 'lucide-react'
import { assetUrl } from './assetUrl'
import { publicData, usePublicData } from './usePublicData'
import './software-samples-v25.css'

type CameraFrame = {
  width: number
  height: number
  images: { raw: string; calibrated: string }
  profiles: { row: number; dn: number[]; iof: number[] }[]
  observation: {
    product: string
    camera: string
    startUtc: string
    filters: string[]
    exposureSeconds: number
    recordNote: string
    rendering: string
    source: string
    credit: string
  }
}
type Star = {
  id: string
  ra: number
  dec: number
  g: number
  color: number | null
  parallax: number | null
  parallaxError: number | null
  pmra: number | null
  pmdec: number | null
  ruwe: number | null
}
type SkyField = {
  center: { ra: number; dec: number; radiusDeg: number }
  motionCenter: { pmra: number; pmdec: number }
  stars: Star[]
  cuts: { radius: number; count: number }[]
  missingMotion: number
  selection: string
  attribution: string
  source: string
}
const frameFile = publicData<CameraFrame>(
  '/data/software-v25/cassini-frame.json',
)
const fieldFile = publicData<SkyField>('/data/software-v25/gaia-field.json')
export const imageSamples = ['jpl-vicar', 'rms-opus']
export const skySamples = ['gaia-archive', 'cds-aladin', 'stilts']
const bounded = (v: number, min: number, max: number) =>
  Math.min(max, Math.max(min, v))
function Loading({ error, retry }: { error: boolean; retry: () => void }) {
  return (
    <p role="status">
      {error ? (
        <button onClick={retry}>重新读取原文件数据</button>
      ) : (
        '正在读取归档样本…'
      )}
    </p>
  )
}
function CameraInstrument({ frame }: { frame: CameraFrame }) {
  const [record, pickRow] = useState(512),
    [col, pickCol] = useState(512),
    [kind, setKind] = useState<'dn' | 'iof'>('iof')
  const selected = frame.profiles.find((p) => p.row === record)!,
    obs = frame.observation,
    values = selected[kind]
  const range = kind === 'dn' ? 255 : Math.max(0.32, ...values),
    unit = kind === 'dn' ? 'DN' : 'I/F'
  const path = useMemo(
    () =>
      values
        .map(
          (v, i) =>
            (i ? 'L' : 'M') +
            ((i / (frame.width - 1)) * 580).toFixed(1) +
            ' ' +
            (68 - bounded(v / range, 0, 1) * 65).toFixed(2),
        )
        .join(' '),
    [values, range, frame.width],
  )
  function pickPixel(e: MouseEvent<HTMLButtonElement>) {
    const rect = e.currentTarget.getBoundingClientRect()
    if (e.detail === 0) return
    const y = bounded(
      Math.floor(((e.clientY - rect.top) / rect.height) * frame.height) + 1,
      1,
      frame.height,
    )
    pickCol(
      bounded(
        Math.floor(((e.clientX - rect.left) / rect.width) * frame.width) + 1,
        1,
        frame.width,
      ),
    )
    pickRow(
      frame.profiles.reduce((a, b) =>
        Math.abs(a.row - y) <= Math.abs(b.row - y) ? a : b,
      ).row,
    )
  }
  return (
    <section className="sf-instrument" aria-label="卡西尼原始与标定影像检视">
      <header>
        <span>
          <Aperture size={15} /> ISS / WAC
        </span>
        <b>{obs.product}</b>
      </header>
      <div className="sf-camera-body">
        <div>
          <button
            className="sf-frame"
            onClick={pickPixel}
            aria-label="从三条取样行中选取最邻近像元"
          >
            <img
              src={assetUrl(
                kind === 'dn' ? frame.images.raw : frame.images.calibrated,
              )}
              alt={
                kind === 'dn'
                  ? '卡西尼广角相机拍摄的土星，显示未标定 DN'
                  : '同一帧标定后的紫光波段 I/F 影像'
              }
            />
            <i style={{ top: ((record - 0.5) / frame.height) * 100 + '%' }} />
            <em style={{ left: ((col - 0.5) / frame.width) * 100 + '%' }} />
            <span>
              {unit}　{frame.width} × {frame.height}
            </span>
          </button>
        </div>
        <div className="sf-controls">
          <h3>同一像元，两种读数</h3>
          <p>
            {obs.startUtc.slice(0, 10)}　{obs.filters.join(' / ')}　
            {obs.exposureSeconds} s
          </p>
          <div className="sf-toggle">
            {(['dn', 'iof'] as const).map((k) => (
              <button
                key={k}
                aria-pressed={kind === k}
                onClick={() => setKind(k)}
              >
                {k === 'dn' ? '未标定 DN' : '标定 I/F'}
              </button>
            ))}
          </div>
          <div className="sf-dials">
            <div>
              <small>数字量化值</small>
              <strong>
                {selected.dn[col - 1]} <em>DN</em>
              </strong>
            </div>
            <div>
              <small>辐亮度因子</small>
              <strong>
                {selected.iof[col - 1].toFixed(6)} <em>I/F</em>
              </strong>
            </div>
          </div>
          <label className="sf-field-label">
            取样行
            <select
              value={record}
              onChange={(e) => pickRow(Number(e.target.value))}
            >
              {frame.profiles.map((p) => (
                <option value={p.row} key={p.row}>
                  第 {p.row} 行
                </option>
              ))}
            </select>
          </label>
          <label className="sf-field-label">
            列号{' '}
            <output>
              {col} / {frame.width}
            </output>
            <input
              aria-label="卡西尼像元列"
              type="range"
              min="1"
              max={frame.width}
              value={col}
              onChange={(e) => pickCol(Number(e.target.value))}
            />
          </label>
          <div className="sf-profile">
            <small>
              第 {record} 行 · {unit}　0 –{' '}
              {kind === 'dn' ? range : range.toFixed(3)}
            </small>
            <svg
              role="img"
              aria-label={'该行全部像元的 ' + unit + ' 曲线'}
              viewBox="0 0 580 74"
              preserveAspectRatio="none"
            >
              <path
                d="M0 35H580 M0 68H580"
                fill="none"
                stroke="#4e606d"
                strokeDasharray="3 7"
              />
              <path
                d={path}
                fill="none"
                stroke="#ffbd8c"
                strokeWidth="1.6"
                vectorEffect="non-scaling-stroke"
              />
              <path
                d={'M' + ((col - 1) / (frame.width - 1)) * 580 + ' 0V74'}
                stroke="#84dad5"
              />
            </svg>
          </div>
        </div>
      </div>
      <div className="sf-footer">
        <p>{obs.rendering} 点选画面会吸附到有剖面数据的三行之一。</p>
        <details>
          <summary>标定文件中的二进制头</summary>
          <p>{obs.recordNote}</p>
        </details>
        <a href={obs.source} target="_blank" rel="noreferrer">
          {obs.credit} <ExternalLink size={12} />
        </a>
      </div>
    </section>
  )
}
const fieldSize = 230
function fieldPosition(
  star: Star,
  field: SkyField,
  motion: boolean,
): [number, number] | null {
  if (motion) {
    if (star.pmra == null || star.pmdec == null) return null
    return [
      115 + ((star.pmra - field.motionCenter.pmra) / 8) * 101,
      115 - ((star.pmdec - field.motionCenter.pmdec) / 8) * 101,
    ]
  }
  return [
    115 -
      (((star.ra - field.center.ra) *
        Math.cos((field.center.dec * Math.PI) / 180)) /
        field.center.radiusDeg) *
        101,
    115 - ((star.dec - field.center.dec) / field.center.radiusDeg) * 101,
  ]
}
function SkyInstrument({ field }: { field: SkyField }) {
  const [cut, setCut] = useState(1),
    [index, setIndex] = useState(() =>
      field.stars.reduce(
        (best, s, i) => (s.g < field.stars[best].g ? i : best),
        0,
      ),
    )
  const star = field.stars[index],
    points = useMemo(
      () =>
        [false, true].map((m) =>
          field.stars.map((s) => fieldPosition(s, field, m)),
        ),
      [field],
    )
  const accepted = useMemo(
    () =>
      field.stars.map(
        (s) =>
          s.pmra != null &&
          s.pmdec != null &&
          Math.hypot(
            s.pmra - field.motionCenter.pmra,
            s.pmdec - field.motionCenter.pmdec,
          ) <= cut,
      ),
    [field, cut],
  )
  function pickPoint(e: MouseEvent<SVGSVGElement>, panel: number) {
    const svg = e.currentTarget,
      ctm = svg.getScreenCTM()
    if (!ctm) return
    const pos = new DOMPoint(e.clientX, e.clientY).matrixTransform(
      ctm.inverse(),
    )
    let nearest = -1,
      d = Infinity
    points[panel].forEach((p, i) => {
      if (!p || p.some((v) => v < 0 || v > fieldSize)) return
      const a = Math.hypot(pos.x - p[0], pos.y - p[1])
      if (a < d) {
        d = a
        nearest = i
      }
    })
    if (nearest >= 0) setIndex(nearest)
  }
  const value = (v: number | null, places: number) =>
    v == null ? '缺测' : v.toFixed(places)
  return (
    <section className="sf-instrument sf-stars" aria-label="M67 双图联动星表">
      <header>
        <span>
          <Crosshair size={15} /> GAIA DR3 / M67
        </span>
        <b>{field.stars.length} 个天体</b>
      </header>
      <div className="sf-star-toolbar">
        <div>
          <h3>天球上的邻居，一起运动吗？</h3>
          <p>
            左图取 M67 中心周围
            0.2°，右图放大自行中心附近。橙点符合当前两个自行分量的圈选条件。
          </p>
        </div>
        <div className="sf-cut">
          <label>
            自行半径{' '}
            <select
              value={cut}
              onChange={(e) => setCut(Number(e.target.value))}
            >
              {field.cuts.map((c) => (
                <option key={c.radius} value={c.radius}>
                  {c.radius} mas/yr
                </option>
              ))}
            </select>
          </label>
          <output>
            {accepted.filter(Boolean).length} / {field.stars.length}
          </output>
        </div>
      </div>
      <div className="sf-star-panels">
        {['天球位置 · ICRS', '自行矢量点图'].map((title, panel) => (
          <figure key={title}>
            <figcaption>
              {title}
              <small>{panel ? '中心 ±8 mas/yr' : '北向上 · 东向左'}</small>
            </figcaption>
            <svg
              role="img"
              viewBox="0 0 230 230"
              aria-label={
                panel
                  ? '自行分量图，点击可在两图标记同一个源'
                  : '天球散点图，点击恒星可检查归档读数'
              }
              onClick={(e) => pickPoint(e, panel)}
            >
              <path
                d="M14 115H216 M115 14V216"
                stroke="#506271"
                strokeDasharray="2 4"
              />
              {panel === 0 ? (
                <circle
                  cx="115"
                  cy="115"
                  r="101"
                  fill="none"
                  stroke="#4c6270"
                />
              ) : (
                <>
                  <rect
                    x="14"
                    y="14"
                    width="202"
                    height="202"
                    fill="none"
                    stroke="#455664"
                  />
                  <circle
                    cx="115"
                    cy="115"
                    r={(cut / 8) * 101}
                    fill="none"
                    stroke="#81d2c9"
                  />
                </>
              )}
              {points[panel].map(
                (p, i) =>
                  p &&
                  p.every((v) => v >= 14 && v <= 216) && (
                    <circle
                      key={field.stars[i].id}
                      cx={p[0]}
                      cy={p[1]}
                      r={bounded((20 - field.stars[i].g) * 0.25, 0.6, 2.5)}
                      fill={
                        accepted[i]
                          ? '#ffc18d'
                          : field.stars[i].pmra == null
                            ? '#677481'
                            : '#a4cbd2'
                      }
                      opacity={accepted[i] ? 0.87 : 0.68}
                    />
                  ),
              )}
              {points[panel][index]?.every((v) => v >= 14 && v <= 216) && (
                <circle
                  cx={points[panel][index]![0]}
                  cy={points[panel][index]![1]}
                  r="4.2"
                  fill="none"
                  stroke="white"
                  strokeWidth=".9"
                />
              )}
            </svg>
            <small>
              {panel
                ? '横轴 μᵅ*　/　纵轴 μδ　(mas/yr)'
                : '赤经 132.825°　/　赤纬 +11.800°'}
            </small>
          </figure>
        ))}
      </div>
      <div className="sf-star-record">
        <div>
          <small>Gaia DR3 source_id</small>
          <strong>{star.id}</strong>
          <span>
            {accepted[index]
              ? '落入自行圈选'
              : star.pmra == null
                ? '归档缺少自行解'
                : '在当前圈选以外'}
          </span>
        </div>
        <nav aria-label="按归档顺序选择天体">
          <button
            aria-label="上一个天体"
            onClick={() =>
              setIndex((index + field.stars.length - 1) % field.stars.length)
            }
          >
            <ChevronLeft size={16} />
          </button>
          <label>
            记录{' '}
            <input
              type="number"
              aria-label="星表记录序号"
              min="1"
              max={field.stars.length}
              value={index + 1}
              onChange={(e) => {
                const n = e.target.valueAsNumber
                if (Number.isFinite(n))
                  setIndex(
                    bounded(Math.round(n) - 1, 0, field.stars.length - 1),
                  )
              }}
            />
          </label>
          <button
            aria-label="下一个天体"
            onClick={() => setIndex((index + 1) % field.stars.length)}
          >
            <ChevronRight size={16} />
          </button>
        </nav>
      </div>
      <dl className="sf-star-values">
        {[
          ['G 星等', value(star.g, 3) + ' mag'],
          [
            '视差',
            value(star.parallax, 4) + (star.parallax == null ? '' : ' mas'),
          ],
          ['μᵅ* / μδ', value(star.pmra, 3) + ' / ' + value(star.pmdec, 3)],
          ['RUWE', value(star.ruwe, 3)],
        ].map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      <div className="sf-footer">
        <p>
          {field.selection} 这片天区有 {field.missingMotion}{' '}
          个源缺少自行，仍可在天球图中查阅。
        </p>
        <a href={field.source} target="_blank" rel="noreferrer">
          {field.attribution} <ExternalLink size={12} />
        </a>
      </div>
    </section>
  )
}
function SkyReader() {
  const { data, error, retry } = usePublicData(fieldFile)
  return data ? (
    <SkyInstrument field={data} />
  ) : (
    <Loading error={error} retry={retry} />
  )
}
function FrameReader() {
  const { data, error, retry } = usePublicData(frameFile)
  return data ? (
    <CameraInstrument frame={data} />
  ) : (
    <Loading error={error} retry={retry} />
  )
}
export default function NativeFileInstrument({ id }: { id: string }) {
  return imageSamples.includes(id) ? <FrameReader /> : <SkyReader />
}
