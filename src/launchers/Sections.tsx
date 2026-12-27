import { useMemo, useState } from 'react'
import { ArrowUpRight, Download } from 'lucide-react'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { assetUrl } from '../assetUrl'
import { cachedResource } from '../cachedResource'
import { usePublicData } from '../usePublicData'
import { round, type Launcher } from './scale'
import {
  geometryIndex,
  sectionSize,
  sectionCsv,
  slice,
  type GeometryIndex,
  type Section,
  type LineGroup,
} from './sectionGeometry'

const models = new Map<
  string,
  ReturnType<typeof cachedResource<GeometryIndex>>
>()
function loadModel(r: Launcher) {
  let resource = models.get(r.id)
  if (!resource) {
    resource = cachedResource(async () => {
      const response = await fetch(assetUrl('/models/' + r.id + '.glb'))
      if (!response.ok) throw Error('模型下载失败')
      const glb = await new GLTFLoader().parseAsync(
        await response.arrayBuffer(),
        '',
      )
      const root = glb.scene.children[0]
      return geometryIndex(root, r.id, r.height)
    })
    models.set(r.id, resource)
  }
  return resource.load()
}
function trace({ segments: s }: LineGroup) {
  const fmt = (v: number) => Math.round(v * 1e4) / 1e4
  let path = ''
  for (let i = 0; i < s.length; i += 4) {
    path +=
      'M' +
      fmt(s[i]) +
      ',' +
      fmt(-s[i + 1]) +
      'L' +
      fmt(s[i + 2]) +
      ',' +
      fmt(-s[i + 3])
  }
  return path
}
function downloadSection(r: Launcher, data: Section, level: number) {
  const href = URL.createObjectURL(
    new Blob([sectionCsv(r.id, level, data)], {
      type: 'text/csv;charset=utf-8',
    }),
  )
  const a = document.createElement('a')
  a.href = href
  a.download = r.id + '-' + level + 'm-section.csv'
  a.click()
  setTimeout(() => URL.revokeObjectURL(href), 2000)
}
const colors: Record<string, string> = {
  'stage-1': '#f3f4f5',
  'stage-2': '#edf4ff',
  'stage-3': '#a9e0fa',
  tank: '#ffa66c',
  boosters: '#82d3e9',
  engine: '#ffca7c',
  legs: '#7edeb5',
  avionics: '#a3edc4',
  payload: '#ffb4b4',
  heatshield: '#ffb387',
}
type Grid = ReturnType<typeof sectionSize>
function Plane({
  r,
  index,
  model,
  level,
  grid,
}: {
  r: Launcher
  index: number
  model: GeometryIndex
  level: number
  grid: Grid
}) {
  const section = useMemo(() => slice(model, level), [model, level])
  const paths = useMemo(
    () => section.groups.map((v) => ({ ...v, path: trace(v) })),
    [section],
  )
  const [focus, setFocus] = useState('')
  const active = paths.some((p) => p.id === focus) ? focus : ''
  const { ticks, axis: v } = grid
  const s = 1.14 * v
  const width = section.width === null ? '—' : round(section.width) + ' m'
  return (
    <figure className="ls-cut">
      <figcaption>
        <b>{index ? 'B' : 'A'}</b>
        <strong>{r.name}</strong>
        <button
          aria-label={'导出' + r.name + '在' + level + '米的截面线段 CSV'}
          disabled={!section.segments}
          title="导出截面线段 CSV"
          onClick={() => downloadSection(r, section, level)}
        >
          <Download /> CSV
        </button>
      </figcaption>
      <div className="ls-field">
        <svg
          role="img"
          aria-label={
            r.name +
            '从喷口向上看，' +
            level +
            ' 米截面' +
            (section.width === null ? '未与模型相交' : '投影宽 ' + width)
          }
          viewBox={[-s, -s, s * 2, s * 2].join(' ')}
        >
          <g className="ls-guide">
            {ticks.map((t) => (
              <path
                key={t}
                d={'M' + t + ' ' + -v + 'V' + v + 'M' + -v + ' ' + t + 'H' + v}
                className={t === 0 ? 'origin' : ''}
              />
            ))}
          </g>
          <g fontSize={v * 0.09} fill="#acbdcf">
            <text x={-v} y={-v - 0.048 * v}>
              +Z
            </text>
            <text x={v} textAnchor="end" y={-v - 0.048 * v}>
              +X →
            </text>
            <text x={-v} y={1.118 * v}>
              −{v}
            </text>
            <text x="0" textAnchor="middle" y={1.118 * v}>
              0
            </text>
            <text x={v} textAnchor="end" y={1.118 * v}>
              {v} m
            </text>
          </g>
          {paths.map(({ id, path }) => (
            <path
              key={id}
              d={path}
              vectorEffect="non-scaling-stroke"
              strokeLinecap="round"
              fill="none"
              stroke={colors[id] || '#ebf1fa'}
              opacity={!active || active === id ? 1 : 0.23}
              strokeWidth={active === id ? 2.25 : 1.3}
            />
          ))}
          {section.left !== null && section.right !== null && (
            <g className="ls-cut-arrow">
              <path
                d={
                  'M' +
                  section.left +
                  ' ' +
                  0.95 * v +
                  'H' +
                  section.right +
                  'M' +
                  section.left +
                  ' ' +
                  0.91 * v +
                  'V' +
                  0.99 * v +
                  'M' +
                  section.right +
                  ' ' +
                  0.91 * v +
                  'V' +
                  0.99 * v
                }
              />
            </g>
          )}
        </svg>
        {!paths.length && (
          <span>{level >= r.height ? '已到箭尖或以上' : '此处无截线'}</span>
        )}
      </div>
      <div className="ls-width">
        <span>X 向总宽</span>
        <b>{width}</b>
      </div>
      <div className="ls-parts" onMouseLeave={() => setFocus('')}>
        {paths.map(({ id, name }) => (
          <a
            key={id}
            href={'#/vehicles?model=' + r.id + '&part=' + id}
            title={'在三维模型中定位' + name}
            onMouseEnter={() => setFocus(id)}
            onFocus={() => setFocus(id)}
            onBlur={() => setFocus('')}
          >
            <i style={{ background: colors[id] || '#ebf1fa' }} />
            {name}
            <ArrowUpRight />
          </a>
        ))}
        {!paths.length && <span>模型高 {r.height} m</span>}
      </div>
    </figure>
  )
}
export default function Sections({
  items,
  level,
}: {
  items: Launcher[]
  level: number
}) {
  const [a, b] = items
  const resource = useMemo(
    () => cachedResource(() => Promise.all([loadModel(a), loadModel(b)])),
    [a, b],
  )
  const { data, error, retry } = usePublicData(resource)
  if (!data)
    return (
      <div className="ls-pending" role="status">
        {error ? (
          <>
            <span>下载模型失败。总高和底视图仍可查阅。</span>
            <button onClick={retry}>重新读取模型</button>
          </>
        ) : (
          '读取两枚火箭的 GLB 网格…'
        )}
      </div>
    )
  const grid = sectionSize(data[0], data[1])
  return (
    <div className="ls-slices">
      <div className="ls-slice-cap">
        <span>从喷口向上看</span>
        <span>每格 {grid.step} m</span>
      </div>
      <div className="ls-side-by-side">
        {items.map((r, i) => (
          <Plane
            key={r.id}
            index={i}
            r={r}
            level={level}
            model={data[i]}
            grid={grid}
          />
        ))}
      </div>
      <p>
        线条来自站内模型的三角面。宽度量到最外侧交点，包含这一高度的附件。点击部件名可在三维模型中定位。
      </p>
    </div>
  )
}
