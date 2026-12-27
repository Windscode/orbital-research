import { useId, useMemo, useState } from 'react'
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
import { updateField, useField, useFieldNumber, useRawDisclosure } from './field/state'
import { movePixel } from './field/benchAddress'
import { imageFiles, layouts, pixelOffset, sampleImage } from './field/vicar'
import { cachedResource } from './cachedResource'
import { useOptionalResource } from './useOptionalResource'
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
    encoding: string
    orientation: string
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
const archive = (file: string) => assetUrl('/data/software-v25/' + file)
const originals = cachedResource(async () => {
  async function image(key: keyof typeof imageFiles) {
    const response = await fetch(archive(imageFiles[key]))
    if (!response.ok) throw new Error(String(response.status))
    return sampleImage(key, new Uint8Array(await response.arrayBuffer()))
  }
  const [dn, iof] = await Promise.all([image('dn'), image('iof')])
  return { dn, iof }
})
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
function FileCheck({ frame, row, col, dn, iof }: {
  frame: CameraFrame; row: number; col: number; dn: number; iof: number
}) {
  const disclosure = useRawDisclosure()
  // A shared URL can open the explanation. Only an explicit reader action
  // requests the two full images, which are cached for subsequent pixels.
  const [requested, request] = useState(false)
  const { data, loading, failed, retry } = useOptionalResource(originals, requested)
  const raw = data?.dn.pixel(row, col), calibrated = data?.iof.pixel(row, col)
  const matches = raw?.value === dn && calibrated && Math.abs(calibrated.value - iof) <= 5.01e-10
  return (
    <details className="sf-source-check" {...disclosure}>
      <summary>按文件位置核对读数</summary>
      <p>{frame.observation.orientation} 以下偏移从文件第 0 字节起算，单位为 B。</p>
      <dl>
        <div>
          <dt>DN · 无符号单字节</dt>
          <dd>{pixelOffset(layouts.dn, row, col)} B</dd>
          <dd>3144 + (1 + {row} − 1) × 1048 + 24 + ({col} − 1)</dd>
        </div>
        <div>
          <dt>I/F · 小端 float32</dt>
          <dd>{pixelOffset(layouts.iof, row, col)} B</dd>
          <dd>4096 + (1 + {row} − 1) × 4096 + ({col} − 1) × 4</dd>
        </div>
      </dl>
      <p>两份文件的 NLB 都为 1。原片每行有 24 B 前缀，标定片无行前缀，REALFMT 为 RIEEE。</p>
      <p>{frame.observation.recordNote}</p>
      <p>{frame.observation.encoding}</p>
      {raw && calibrated ? (
        <div className="sf-byte-result" role="status">
          <strong>{matches ? '当前像元与读数表一致' : '原件与读数表有差异，请核对文件版本'}</strong>
          <code>DN　{raw.hex} → {raw.value}</code>
          <code>I/F　{calibrated.hex} → {calibrated.value.toPrecision(11)}</code>
          <p>字节按文件顺序以十六进制列出。DN 逐值核对，I/F 与九位小数表的容差为 5.01 × 10⁻¹⁰。</p>
        </div>
      ) : loading ? (
        <p role="status">正在读取两份 IMG…</p>
      ) : (
        <>
          {failed && <p role="alert">原件未能读取，或文件头和尺寸不符。上方读数仍来自剖面表。</p>}
          <button type="button" onClick={failed ? retry : () => request(true)}>
            {failed ? '重试核对' : '读取两份 IMG 核对'} · 5.28 MB
          </button>
        </>
      )}
      <div className="sf-file-links">
        {Object.values(imageFiles).map(file => (
          <a key={file} href={archive(file)} download>{file}</a>
        ))}
      </div>
    </details>
  )
}

function CameraInstrument({ frame }: { frame: CameraFrame }) {
  const [record, pickRow] = useFieldNumber('row'),
    [col, pickCol] = useFieldNumber('col'),
    kind = useField('mode')
  const instructions = useId()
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
    if (e.detail === 0) {
      updateField({ mode: kind === 'dn' ? 'iof' : 'dn' })
      return
    }
    const rect = e.currentTarget.querySelector('img')!.getBoundingClientRect()
    if (!rect.width || !rect.height) return
    const y = bounded(
      Math.floor(((e.clientY - rect.top) / rect.height) * frame.height) + 1,
      1,
      frame.height,
    )
    updateField({
      col: bounded(
        Math.floor(((e.clientX - rect.left) / rect.width) * frame.width) + 1,
        1,
        frame.width,
      ),
      row: frame.profiles.reduce((a, b) =>
        Math.abs(a.row - y) <= Math.abs(b.row - y) ? a : b,
      ).row,
    })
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
            onKeyDown={e => {
              if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return
              const move = movePixel(e.key, record, col, frame.profiles.map(p => p.row), frame.width)
              if (!move) return
              e.preventDefault()
              updateField(move)
            }}
            aria-describedby={instructions}
            aria-label={'从三条取样行中选取最邻近像元，当前第 ' + record + ' 行第 ' + col +
              ' 列，' + values[col - 1].toFixed(kind === 'dn' ? 0 : 9) + ' ' + unit}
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
                onClick={() => updateField({ mode: k })}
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
                {selected.iof[col - 1].toFixed(9)} <em>I/F</em>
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
              aria-valuetext={'第 ' + col + ' 列，' + selected.dn[col - 1] + ' DN，' + selected.iof[col - 1].toFixed(9) + ' I/F'}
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
        <p>{obs.rendering} 行列从 1 开始。点选画面会吸附到有剖面数据的三行之一。</p>
        <p id={instructions}>画面聚焦后，用左右键逐列移动，上下键换行，Home / End 到首末列，回车切换 DN 和 I/F。</p>
        <p>I/F 按剖面表保留九位小数。小数位数不能用来推断测量精度。</p>
        <FileCheck frame={frame} row={record} col={col} dn={selected.dn[col - 1]} iof={selected.iof[col - 1]}/>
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
  const disclosure = useRawDisclosure()
  const [cut, setCut] = useFieldNumber('cut'),
    [record, setRecord] = useFieldNumber('record')
  const [draft, setDraft] = useState<string>()
  const index = record - 1
  const setIndex = (i: number) => {
    setDraft(undefined)
    setRecord(i + 1)
  }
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
      if (!p || p.some((v) => v < 14 || v > fieldSize - 14)) return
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
              step="1"
              value={draft ?? record}
              aria-invalid={draft !== undefined}
              onFocus={e => e.currentTarget.select()}
              onBlur={() => setDraft(undefined)}
              onKeyDown={e => {
                if (draft !== undefined && (e.key === 'Enter' || e.key === 'Escape')) {
                  e.preventDefault()
                  setDraft(undefined)
                }
              }}
              onChange={(e) => {
                const raw = e.currentTarget.value
                const n = Number(raw)
                if (/^[1-9]\d*$/.test(raw) && n <= field.stars.length) setIndex(n - 1)
                else setDraft(raw)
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
      {draft !== undefined && <p className="sf-record-hint" role="status">
        请输入 1 至 {field.stars.length} 的整数。读数与链接仍保留第 {record} 条。
      </p>}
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
        <details className="sf-source-check" {...disclosure}>
          <summary>按 CSV 行号核对星表</summary>
          <p>第 {record} 条天体记录在 CSV 第 {record + 1} 行，首行为字段名。ICRS 赤经、赤纬以度为单位，两个自行分量以 mas/yr 为单位。</p>
          <code>source_id = {star.id}</code>
          <p>用文本格式读取首列，保留完整编号。圈选半径改变入选数量，记录顺序保持原样。</p>
          <div className="sf-file-links">
            <a href={archive('gaia-m67-dr3.csv')} download>gaia-m67-dr3.csv</a>
          </div>
        </details>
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
