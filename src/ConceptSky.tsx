import { canUseNavigationKey } from './navigationKeys'
import { useEffect, useId, useMemo, useRef, useState } from 'react'
import {
  BookOpen,
  Expand,
  Hand,
  LocateFixed,
  Minus,
  Plus,
  Shrink,
} from 'lucide-react'
import type { KnowledgeGraphData } from './types'
import {
  domainInk,
  relationInk,
  relationNames,
  type Relation,
} from './graphLayout'
import {
  constellationLayout,
  limitCamera,
  fitCamera,
  mapLabels,
  overview,
  project,
  zoomAt,
  type Camera,
  type ChartLabel,
} from './constellationLayout'

type Note = KnowledgeGraphData['nodes'][number]
type Props = {
  graph: KnowledgeGraphData
  domain?: string
  selected?: Note
  pathNodes?: Note[]
  matches?: Note[]
  pair?: string
  relation: Relation
  completed: string[]
  onNode: (id: string) => void
  onDomain: (id: string) => void
  onRead: (id: string) => void
}
type Point = { x: number; y: number }
const light = (id: string) => domainInk[id] || '#d0e3ef'
const dashed = { prerequisite: undefined, coupling: '7 3', validation: '2 4' }
function localPoint(event: React.PointerEvent<SVGSVGElement>) {
  const box = event.currentTarget.getBoundingClientRect()
  return { x: event.clientX - box.left, y: event.clientY - box.top }
}
export default function ConceptSky({
  graph,
  domain,
  selected,
  pathNodes,
  matches,
  pair,
  relation,
  completed,
  onNode,
  onDomain,
  onRead,
}: Props) {
  const uuid = useId().replace(/:/g, '')
  const host = useRef<HTMLDivElement>(null),
    svg = useRef<SVGSVGElement>(null),
    fullDialog = useRef<HTMLDialogElement>(null)
  const expandButton = useRef<HTMLButtonElement>(null)
  const [size, setSize] = useState({ w: 960, h: 505 })
  const [cam, setCam] = useState<Camera>(overview),
    [hover, setHover] = useState('')
  const [expanded, setExpanded] = useState(false),
    [touchPan, setTouchPan] = useState(false)
  const cameraNow = useRef(cam)
  const flight = useRef(0)
  cameraNow.current = cam
  const stopFlight = () => cancelAnimationFrame(flight.current)
  const pointers = useRef(new Map<number, Point>()),
    moved = useRef(false)
  const { w, h } = size,
    compact = w < 620
  const layout = useMemo(() => constellationLayout(graph, w, h), [graph, w, h])
  const screenStars = layout.stars.map((n) => ({
    ...n,
    ...project(n, cam, w, h),
  }))
  const byId = new Map(screenStars.map((n) => [n.id, n]))
  const focusId = selected?.id || '',
    target = focusId || hover
  const members = useMemo(() => {
    if (matches) return new Set(matches.map((n) => n.id))
    if (pathNodes) return new Set(pathNodes.map((n) => n.id))
    if (pair)
      return new Set(
        graph.nodes
          .filter((n) => pair.split('/').includes(n.domain))
          .map((n) => n.id),
      )
    if (domain)
      return new Set(
        graph.nodes.filter((n) => n.domain === domain).map((n) => n.id),
      )
    return null
  }, [domain, pair, pathNodes, matches, graph])
  const visibleEdges = useMemo(
    () =>
      graph.edges.filter(
        (e) =>
          (relation === 'all' || e.type === relation) &&
          (!matches || (members?.has(e.from) && members.has(e.to))),
      ),
    [graph, relation, matches, members],
  )
  const incident = useMemo(
    () =>
      new Set(
        visibleEdges
          .filter((e) => e.from === target || e.to === target)
          .flatMap((e) => [e.from, e.to]),
      ),
    [visibleEdges, target],
  )
  const visible = (id: string) =>
    matches
      ? !!members?.has(id)
      : target
        ? id === target || incident.has(id)
        : !members || members.has(id)
  const aim = useMemo(() => {
    if (!focusId) return members
    return new Set([
      focusId,
      ...visibleEdges
        .filter((e) => e.from === focusId || e.to === focusId)
        .flatMap((e) => [e.from, e.to]),
    ])
  }, [focusId, members, visibleEdges])
  useEffect(() => {
    const stage = host.current
    if (!stage) return
    const observe = () => {
      const { width, height } = stage.getBoundingClientRect()
      if (width > 0 && height > 0)
        setSize((s) =>
          Math.abs(s.w - width) < 0.5 && Math.abs(s.h - height) < 0.5
            ? s
            : { w: width, h: height },
        )
    }
    observe()
    const ro = new ResizeObserver(observe)
    ro.observe(stage)
    const wheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return
      e.preventDefault()
      stopFlight()
      const b = stage.getBoundingClientRect()
      setCam((c) =>
        zoomAt(
          c,
          c.zoom * Math.exp(-e.deltaY * 0.006),
          (e.clientX - b.left) / b.width,
          (e.clientY - b.top) / b.height,
        ),
      )
    }
    stage.addEventListener('wheel', wheel, { passive: false })
    return () => {
      ro.disconnect()
      stage.removeEventListener('wheel', wheel)
    }
  }, [expanded])
  useEffect(() => {
    const end = aim
      ? fitCamera(
          layout.stars.filter((n) => aim.has(n.id)),
          w,
          h,
          layout.byId.get(focusId),
          focusId ? 1.85 : 2.2,
        )
      : overview
    const start = cameraNow.current
    setHover('')
    pointers.current.clear()
    if (
      matchMedia('(prefers-reduced-motion: reduce)').matches ||
      (end.x === start.x && end.y === start.y && end.zoom === start.zoom)
    ) {
      setCam(end)
      return
    }
    const from = performance.now()
    const move = (now: number) => {
      const t = Math.min(1, (now - from) / 300),
        k = 1 - Math.pow(1 - t, 3)
      setCam({
        x: start.x + (end.x - start.x) * k,
        y: start.y + (end.y - start.y) * k,
        zoom: start.zoom + (end.zoom - start.zoom) * k,
      })
      if (t < 1) flight.current = requestAnimationFrame(move)
    }
    flight.current = requestAnimationFrame(move)
    return stopFlight
  }, [layout, focusId, aim, w, h])
  useEffect(() => {
    if (!expanded) return
    fullDialog.current?.showModal()
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = previous
      requestAnimationFrame(() =>
        expandButton.current?.focus({ preventScroll: true }),
      )
    }
  }, [expanded])
  const candidateLabels: Omit<ChartLabel, 'w' | 'h'>[] = []
  for (const s of layout.sectors) {
    if (
      (target || members) &&
      !screenStars.some((n) => n.domain === s.id && visible(n.id))
    )
      continue
    const p = project({ x: s.x, y: s.y - s.ry - 5 }, cam, w, h)
    candidateLabels.push({
      id: s.id,
      text: s.label,
      kind: 'sector',
      color: light(s.id),
      ...p,
    })
  }
  const orderedStars = [...screenStars].sort(
    (a, b) =>
      Number(b.id === target) - Number(a.id === target) ||
      Number(visible(b.id)) - Number(visible(a.id)) ||
      Number(b.main) - Number(a.main) ||
      b.degree - a.degree,
  )
  const landmarks = new Set(
    layout.sectors.flatMap((s) =>
      orderedStars
        .filter((n) => n.domain === s.id && !n.main)
        .slice(0, compact ? 0 : w > 1130 ? 2 : 1)
        .map((n) => n.id),
    ),
  )
  for (const n of orderedStars) {
    const crowded = cam.zoom < 1.25 && !target && !members
    if ((target || members) && !visible(n.id)) continue
    if (crowded && !n.main && !landmarks.has(n.id)) continue
    const candidate = {
      id: n.id,
      text: n.label,
      kind: 'star' as const,
      color: light(n.domain),
      x: n.x,
      y: n.y,
    }
    if (n.id === target) candidateLabels.unshift(candidate)
    else candidateLabels.push(candidate)
  }
  if (members || target)
    candidateLabels.sort(
      (a, b) => Number(b.kind === 'star') - Number(a.kind === 'star'),
    )
  const labels = mapLabels(
    candidateLabels,
    w,
    h,
    members || target ? screenStars.filter((n) => visible(n.id)) : [],
  )
  const pathPositions = pathNodes?.flatMap((n) => byId.get(n.id) || []) || []
  const pointing = byId.get(target)
  const pickedEdge =
    focusId && hover && focusId !== hover
      ? visibleEdges.find(
          (e) =>
            (e.from === focusId && e.to === hover) ||
            (e.to === focusId && e.from === hover),
        )
      : undefined
  const step = pathNodes?.findIndex((n) => n.id === focusId) ?? -1
  function leavePointer(e: React.PointerEvent<SVGSVGElement>) {
    pointers.current.delete(e.pointerId)
    if (e.currentTarget.hasPointerCapture(e.pointerId))
      e.currentTarget.releasePointerCapture(e.pointerId)
  }
  function drag(e: React.PointerEvent<SVGSVGElement>) {
    const prev = pointers.current.get(e.pointerId)
    if (!prev || (e.pointerType === 'touch' && !touchPan)) return
    const next = localPoint(e),
      other = [...pointers.current.entries()].find(
        ([id]) => id !== e.pointerId,
      )?.[1]
    if (
      !moved.current &&
      !other &&
      Math.hypot(next.x - prev.x, next.y - prev.y) < 4
    )
      return
    moved.current = true
    setHover('')
    e.currentTarget.setPointerCapture(e.pointerId)
    pointers.current.set(e.pointerId, next)
    if (other) {
      const distance = Math.hypot(prev.x - other.x, prev.y - other.y)
      if (distance > 3)
        setCam((c) => {
          const z = zoomAt(
            c,
            (c.zoom * Math.hypot(next.x - other.x, next.y - other.y)) /
              distance,
            (other.x + prev.x) / 2 / w,
            (other.y + prev.y) / 2 / h,
          )
          return limitCamera({
            ...z,
            x: z.x - (next.x - prev.x) / 2 / w / z.zoom,
            y: z.y - (next.y - prev.y) / 2 / h / z.zoom,
          })
        })
    } else
      setCam((c) =>
        limitCamera({
          ...c,
          x: c.x - (next.x - prev.x) / w / c.zoom,
          y: c.y - (next.y - prev.y) / h / c.zoom,
        }),
      )
  }
  function moveKey(e: React.KeyboardEvent<SVGSVGElement>) {
    if (!canUseNavigationKey(e)) return
    const id = (e.target as Element)
      .closest('[data-star]')
      ?.getAttribute('data-star')
    if (
      !id ||
      !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)
    )
      return
    e.preventDefault()
    const horizontal = e.key === 'ArrowLeft' || e.key === 'ArrowRight'
    const sign = e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 1
    const origin = byId.get(id)!
    const to = screenStars
      .flatMap((n) => {
        const x = n.x - origin.x,
          y = n.y - origin.y,
          along = (horizontal ? x : y) * sign
        return (!matches || members?.has(n.id)) &&
          along > 0 &&
          n.x > 8 &&
          n.x < w - 8 &&
          n.y > 8 &&
          n.y < h - 8
          ? [{ n, cost: Math.hypot(x, y) + Math.abs(horizontal ? y : x) * 2 }]
          : []
      })
      .sort((a, b) => a.cost - b.cost)[0]?.n
    if (to)
      svg.current
        ?.querySelector<SVGGElement>('[data-star="' + to.id + '"]')
        ?.focus()
  }
  const activate = (e: React.KeyboardEvent, action: () => void) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      action()
    }
  }
  const focusable =
    screenStars.find(
      (n) =>
        n.id === (focusId || hover) && n.x > 0 && n.y > 0 && n.x < w && n.y < h,
    ) ||
    screenStars.find(
      (n) =>
        visible(n.id) && n.main && n.x > 0 && n.x < w && n.y > 0 && n.y < h,
    ) ||
    screenStars.find(
      (n) => visible(n.id) && n.x > 0 && n.x < w && n.y > 0 && n.y < h,
    )
  const chart = (
    <div className="sky-instrument">
      {selected && (
        <div className="sky-selection">
          <span>
            <i style={{ background: light(selected.domain) }} />
            {selected.label}
          </span>
          <button
            onClick={() => {
              setExpanded(false)
              onRead(selected.id)
            }}
          >
            <BookOpen size={15} /> 阅读笔记
          </button>
        </div>
      )}
      <div
        ref={host}
        className={'sky-stage' + (touchPan ? ' sky-pan-active' : '')}
      >
        <svg
          ref={svg}
          width="100%"
          height="100%"
          viewBox={'0 0 ' + w + ' ' + h}
          role="group"
          aria-label={
            (matches
              ? '检索结果星图，' + matches.length + ' 篇。'
              : '概念星图。') + '方向键移动至相邻概念，回车查看。'
          }
          onKeyDown={moveKey}
          onPointerDown={(e) => {
            if (e.button !== 0) return
            stopFlight()
            if (!pointers.current.size) moved.current = false
            pointers.current.set(e.pointerId, localPoint(e))
          }}
          onPointerMove={drag}
          onPointerUp={leavePointer}
          onPointerCancel={leavePointer}
          onPointerLeave={(e) => {
            if (!e.currentTarget.hasPointerCapture(e.pointerId)) {
              pointers.current.delete(e.pointerId)
              setHover('')
            }
          }}
          onClickCapture={(e) => {
            if (moved.current) {
              e.stopPropagation()
              moved.current = false
            }
          }}
        >
          <defs>
            <marker
              id={uuid + 'arrow'}
              viewBox="0 0 9 9"
              refX="14"
              refY="4.5"
              markerWidth="8"
              markerHeight="8"
              markerUnits="userSpaceOnUse"
              orient="auto"
            >
              <path
                d="M1 1 L8 4.5 L1 8"
                fill="none"
                stroke={relationInk.prerequisite}
                strokeWidth="1.7"
              />
            </marker>
            <pattern
              id={uuid + 'grid'}
              width="35"
              height="35"
              patternUnits="userSpaceOnUse"
            >
              <circle cx="1" cy="1" r=".72" fill="#acbfd8" opacity=".31" />
            </pattern>
            {layout.sectors.map((s) => (
              <radialGradient key={s.id} id={uuid + s.id}>
                <stop stopColor={light(s.id)} stopOpacity=".125" />
                <stop offset=".5" stopColor={light(s.id)} stopOpacity=".055" />
                <stop offset="1" stopColor={light(s.id)} stopOpacity="0" />
              </radialGradient>
            ))}
          </defs>
          <rect
            width={w}
            height={h}
            fill={'url(#' + uuid + 'grid)'}
            aria-hidden="true"
          />
          {layout.sectors.map((s) => {
            const p = project(s, cam, w, h)
            return (
              <ellipse
                key={s.id}
                cx={p.x}
                cy={p.y}
                rx={s.rx * 1.82 * cam.zoom}
                ry={s.ry * 2.18 * cam.zoom}
                fill={'url(#' + uuid + s.id + ')'}
                pointerEvents="none"
              />
            )
          })}
          <g fill="none" pointerEvents="none">
            {visibleEdges.map((e) => {
              const a = byId.get(e.from)!,
                b = byId.get(e.to)!,
                near = e.from === target || e.to === target
              const inside = pair
                ? a.domain !== b.domain &&
                  !!members?.has(a.id) &&
                  members.has(b.id)
                : !!members?.has(a.id) && !!members?.has(b.id)
              const hot = target ? near : inside
              const same = a.domain === b.domain
              const alpha =
                target || members ? (hot ? 0.9 : 0.038) : same ? 0.52 : 0.049
              const dx = b.x - a.x,
                dy = b.y - a.y
              const bend =
                e.type === 'validation'
                  ? 0.085
                  : e.type === 'coupling'
                    ? -0.085
                    : 0.035
              const d =
                'M' +
                a.x +
                ' ' +
                a.y +
                ' Q' +
                ((a.x + b.x) / 2 - dy * bend) +
                ' ' +
                ((a.y + b.y) / 2 + dx * bend) +
                ' ' +
                b.x +
                ' ' +
                b.y
              return (
                <path
                  key={e.from + e.to + e.type}
                  d={d}
                  stroke={
                    hot
                      ? relationInk[e.type]
                      : same
                        ? light(a.domain)
                        : '#bad7ea'
                  }
                  strokeWidth={
                    e === pickedEdge ? 3 : hot ? 1.55 : same ? 1.2 : 0.8
                  }
                  markerEnd={
                    hot && e.type === 'prerequisite'
                      ? 'url(#' + uuid + 'arrow)'
                      : undefined
                  }
                  opacity={alpha}
                  strokeDasharray={hot ? dashed[e.type] : undefined}
                />
              )
            })}
          </g>
          {pathPositions.length > 1 && (
            <polyline
              points={pathPositions.map((p) => p.x + ',' + p.y).join(' ')}
              fill="none"
              stroke="#fff3c2"
              strokeWidth="2"
              strokeDasharray="2 6"
              pointerEvents="none"
            />
          )}
          {screenStars.map((n) => {
            if (matches && !members?.has(n.id)) return null
            const active = target === n.id,
              strong = visible(n.id),
              color = light(n.domain),
              r = active ? 5.3 : n.main ? 4.1 : 2 + Math.min(2, n.degree / 8)
            return (
              <g
                key={n.id}
                className="sky-star"
                role="button"
                data-star={n.id}
                tabIndex={focusable?.id === n.id ? 0 : -1}
                aria-label={'查看概念：' + n.label}
                aria-pressed={focusId === n.id}
                onFocus={() => setHover(n.id)}
                onBlur={() => setHover('')}
                onPointerEnter={(e) => {
                  if (e.pointerType !== 'touch' && !pointers.current.size)
                    setHover(n.id)
                }}
                onPointerLeave={() => setHover('')}
                onClick={() => onNode(n.id)}
                onKeyDown={(e) => activate(e, () => onNode(n.id))}
              >
                <circle
                  cx={n.x}
                  cy={n.y}
                  r={compact ? 10 : 9}
                  fill="transparent"
                />
                <g pointerEvents="none" opacity={strong ? 1 : 0.25}>
                  {(n.main || active) && (
                    <>
                      <circle
                        cx={n.x}
                        cy={n.y}
                        r={r * 3.25}
                        fill={color}
                        opacity=".09"
                      />
                      <circle
                        cx={n.x}
                        cy={n.y}
                        r={r * 1.92}
                        fill="none"
                        stroke={color}
                        strokeWidth=".68"
                      />
                    </>
                  )}
                  <circle
                    cx={n.x}
                    cy={n.y}
                    r={r}
                    fill={n.main ? '#fff' : color}
                    stroke={color}
                    strokeWidth=".8"
                  />
                  {(active || completed.includes(n.id)) && (
                    <circle
                      cx={n.x}
                      cy={n.y}
                      r={r * 2.8}
                      fill="none"
                      stroke={active ? '#fff' : color}
                      strokeDasharray="4 3"
                    />
                  )}
                </g>
              </g>
            )
          })}
          {labels.map((l) => {
            const action = () =>
              l.kind === 'sector' ? onDomain(l.id) : onNode(l.id)
            return (
              <g
                key={l.kind + l.id}
                className={'sky-label ' + l.kind}
                role={l.kind === 'sector' ? 'button' : undefined}
                tabIndex={l.kind === 'sector' ? 0 : undefined}
                aria-label={l.kind === 'sector' ? '展开' + l.text : undefined}
                aria-hidden={l.kind === 'star' || undefined}
                onClick={action}
                onKeyDown={(e) => activate(e, action)}
              >
                <rect
                  x={l.x - 2}
                  y={l.y - 1}
                  width={l.w + 4}
                  height={l.h + 2}
                  fill="transparent"
                />
                <text
                  x={l.x + l.w / 2}
                  y={l.y + l.h - 4}
                  textAnchor="middle"
                  fill={
                    l.kind === 'sector'
                      ? l.color
                      : l.id === target
                        ? '#fff'
                        : '#d7e3ef'
                  }
                >
                  {l.text}
                </text>
              </g>
            )
          })}
        </svg>
      </div>
      {pathNodes && pathNodes.length > 0 && (
        <nav className="sky-route-control" aria-label="按阅读路线逐站浏览">
          <span>
            <b>路线导览</b> {Math.max(0, step + 1)} / {pathNodes.length}
          </span>
          <div>
            <button
              disabled={step <= 0}
              onClick={() => onNode(pathNodes[step - 1].id)}
            >
              上一站
            </button>
            <button
              disabled={step >= pathNodes.length - 1}
              onClick={() => onNode(pathNodes[step + 1].id)}
            >
              {step < 0 ? '从首篇开始' : '下一站'}
            </button>
          </div>
        </nav>
      )}
      <div className="sky-instrument-bar">
        <span className="sky-status" title={pickedEdge?.reason}>
          {pickedEdge
            ? byId.get(pickedEdge.from)?.label +
              ' · ' +
              relationNames[pickedEdge.type] +
              ' · ' +
              byId.get(pickedEdge.to)?.label
            : pointing
              ? pointing.label +
                ' · ' +
                visibleEdges.filter((e) => e.from === target || e.to === target)
                  .length +
                ' 条关联'
              : matches
                ? '目录命中的 ' + matches.length + ' 篇笔记'
                : pathNodes
                  ? '虚线依次连接路线中的笔记'
                  : relation === 'all'
                    ? '点选概念，检查相邻笔记'
                    : relationNames[relation] + '关系'}
        </span>
        <div className="sky-controls" role="group" aria-label="星图视野">
          <button
            className="sky-hand"
            aria-label="触屏平移与双指缩放"
            aria-pressed={touchPan}
            onClick={() => setTouchPan(!touchPan)}
          >
            <Hand size={17} />
          </button>
          <button
            aria-label="缩小星图"
            disabled={cam.zoom <= 0.8}
            onClick={() => {
              stopFlight()
              setCam((c) => zoomAt(c, c.zoom / 1.25))
            }}
          >
            <Minus size={17} />
          </button>
          <output aria-label="星图倍率">{Math.round(cam.zoom * 100)}%</output>
          <button
            aria-label="放大星图"
            disabled={cam.zoom >= 4.5}
            onClick={() => {
              stopFlight()
              setCam((c) => zoomAt(c, c.zoom * 1.25))
            }}
          >
            <Plus size={17} />
          </button>
          <button
            aria-label="复位星图视野"
            onClick={() => {
              stopFlight()
              setCam(overview)
            }}
          >
            <LocateFixed size={17} />
          </button>
          <button
            ref={expandButton}
            aria-label={expanded ? '收起全屏星图' : '全屏浏览星图'}
            onClick={() => setExpanded(!expanded)}
          >
            {expanded ? <Shrink size={17} /> : <Expand size={17} />}
          </button>
        </div>
      </div>
    </div>
  )
  return expanded ? (
    <dialog
      className="sky-fullscreen"
      ref={fullDialog}
      aria-label="全屏概念星图"
      onCancel={(e) => {
        e.preventDefault()
        setExpanded(false)
      }}
    >
      {chart}
    </dialog>
  ) : (
    chart
  )
}
