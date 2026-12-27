import { canUseNavigationKey } from './navigationKeys'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Maximize, Minus, Plus, RotateCcw } from 'lucide-react'
import type { KnowledgeGraphData } from './types'
import {
  around,
  domainConnections,
  domainInk,
  focusLayout,
  layoutKnowledgeGraph,
  relationInk,
  relationNames,
  ringArc,
  sectorLabels,
} from './graphLayout'
import type { Edge, Relation } from './graphLayout'

type Node = KnowledgeGraphData['nodes'][number]
type Props = {
  graph: KnowledgeGraphData
  domain?: string
  selected?: Node
  pathNodes?: Node[]
  matches?: Node[]
  relation: Relation
  completed: string[]
  pair?: string
  onPair: (id: string) => void
  onDomain: (id: string) => void
  onNode: (id: string) => void
}
const nodeKey = (event: React.KeyboardEvent, action: () => void) => {
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault()
    action()
  }
}
const ink = (id: string) => domainInk[id] || '#b8d4d4'
const dash = (kind: Edge['type']) =>
  kind === 'validation' ? '2 4' : kind === 'coupling' ? '6 3' : undefined

export default function AtlasChart({
  graph,
  domain,
  selected,
  pathNodes,
  matches,
  relation,
  completed,
  pair,
  onPair,
  onDomain,
  onNode,
}: Props) {
  const host = useRef<HTMLDivElement>(null),
    expandButton = useRef<HTMLButtonElement>(null),
    svg = useRef<SVGSVGElement>(null)
  const [panelWidth, setPanelWidth] = useState(() =>
    Math.min(820, window.innerWidth - 24),
  )
  const compact = panelWidth < 530
  const [zoom, setZoom] = useState(1),
    [pan, setPan] = useState({ x: 0, y: 0 }),
    [expanded, setExpanded] = useState(false)
  const [hover, setHover] = useState(''),
    drag = useRef<{ x: number; y: number; px: number; py: number } | null>(null)
  const reset = () => {
    setZoom(1)
    setPan({ x: 0, y: 0 })
  }
  useEffect(() => {
    const el = host.current
    if (!el) return
    const obs = new ResizeObserver((entries) =>
      setPanelWidth(entries[0].contentRect.width),
    )
    obs.observe(el)
    return () => obs.disconnect()
  }, [])
  useEffect(() => {
    reset()
    setHover('')
  }, [domain, selected?.id, pathNodes, matches, relation])
  useEffect(() => {
    if (!expanded || !host.current) return
    const panel = host.current,
      trigger = expandButton.current,
      overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    if (!panel.contains(document.activeElement))
      trigger?.focus({ preventScroll: true })
    const keys = (e: KeyboardEvent) => {
      // Search and the reader open as native dialogs above the expanded plot.
      // Leave both dismissal and focus traversal to the topmost dialog.
      if (
        (e.key !== 'Escape' && e.key !== 'Tab') ||
        e.defaultPrevented ||
        e.isComposing ||
        document.querySelector('dialog[open]')
      )
        return
      if (e.key === 'Escape') {
        if (!e.repeat) setExpanded(false)
        return
      }
      const buttons = Array.from(
        panel.querySelectorAll<HTMLElement>(
          'button:not([disabled]),[role="button"][tabindex="0"]',
        ),
      )
      const first = buttons[0],
        last = buttons.at(-1)
      // Selecting a new domain can replace the focused SVG object.
      if (!panel.contains(document.activeElement)) {
        e.preventDefault()
        const target = e.shiftKey ? last : first
        target?.focus()
        return
      }
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault()
        last?.focus()
      }
      if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault()
        first?.focus()
      }
    }
    window.addEventListener('keydown', keys)
    return () => {
      document.body.style.overflow = overflow
      window.removeEventListener('keydown', keys)
      if (trigger?.isConnected && !document.querySelector('dialog[open]'))
        trigger.focus({ preventScroll: true })
    }
  }, [expanded])
  const base = useMemo(
    () => layoutKnowledgeGraph(graph, 'all', compact, panelWidth),
    [graph, compact, panelWidth],
  )
  const { width, cx, radius } = base
  const labels = useMemo(() => sectorLabels(base, compact), [base, compact])
  const pairs = useMemo(
    () => domainConnections(graph, relation),
    [graph, relation],
  )
  const overview = !domain && !selected && !pathNodes && !matches
  const edgeSet = graph.edges.filter(
    (e) => relation === 'all' || e.type === relation,
  )
  const connected = selected
    ? edgeSet.filter((e) => e.to === selected.id || e.from === selected.id)
    : []
  const neighbors = selected
    ? new Set(connected.map((e) => (e.from === selected.id ? e.to : e.from)))
    : null
  const networkNodes =
    matches ||
    (pathNodes && !selected
      ? pathNodes
      : graph.nodes.filter((n) =>
          neighbors ? neighbors.has(n.id) : n.domain === domain,
        ))
  const network = focusLayout(networkNodes, width, compact ? 354 : 421)
  const height = overview ? base.height : network.height,
    cy = height / 2
  const positions = new Map(network.nodes.map((n) => [n.id, n]))
  const groupMap = new Map(base.groups.map((g) => [g.id, g]))
  const links = selected
    ? connected
    : edgeSet.filter((e) => positions.has(e.from) && positions.has(e.to))
  const footer = overview
    ? '选择外圈刻度可直接查看笔记。弦宽对应跨学科关系数量。'
    : selected
      ? '箭头标明原记录的关系方向。选择相邻概念可继续追踪。'
      : matches
        ? '只显示本页笔记和它们之间的直接关系。'
        : pathNodes
          ? '数字为阅读次序，连线取自已标注的概念关系。'
          : '选择一个概念，查看它在本领域及其他领域的直接关系。'
  const hoveredNote = base.nodes.find((n) => 'note/' + n.id === hover)
  const hoveredPair = pairs.find((p) => p.a + '/' + p.b === hover)
  const hoverCaption = hoveredNote
    ? hoveredNote.label + ' · ' + groupMap.get(hoveredNote.domain)?.label
    : hoveredPair
      ? groupMap.get(hoveredPair.a)?.label +
        ' × ' +
        groupMap.get(hoveredPair.b)?.label +
        ' · ' +
        hoveredPair.edges.length +
        ' 条'
      : null
  const visibleTitle = overview
    ? '全域关系'
    : selected
      ? '概念邻域 · ' + selected.label
      : matches
        ? '目录检索结果'
        : pathNodes
          ? '路线中的概念'
          : '领域内部关系'
  return (
    <div
      className={'ka-plate' + (expanded ? ' ka-plate-expanded' : '')}
      ref={host}
      role={expanded ? 'dialog' : undefined}
      aria-modal={expanded || undefined}
      aria-label={expanded ? '放大知识图谱' : undefined}
    >
      <div className="ka-plot-head">
        <div>
          <span className="ka-live-line" />
          {visibleTitle}
        </div>
        <span>
          {hoverCaption ||
            (overview
              ? base.nodes.length + ' 篇笔记'
              : networkNodes.length + ' 个' + (selected ? '相邻概念' : '概念'))}
        </span>
      </div>
      <svg
        ref={svg}
        className="ka-plot"
        data-compact={compact}
        viewBox={`0 0 ${width} ${height}`}
        role="group"
        aria-label={visibleTitle + '示意图，方向键切换对象，回车进入。'}
        onKeyDown={(event) => {
          if (!canUseNavigationKey(event)) return
          if (
            ![
              'ArrowLeft',
              'ArrowUp',
              'ArrowRight',
              'ArrowDown',
              'Home',
              'End',
            ].includes(event.key)
          )
            return
          const objects = Array.from(
            event.currentTarget.querySelectorAll<SVGGElement>(
              'g[role="button"][tabindex="0"]',
            ),
          )
          const current = objects.findIndex(
            (node) => node === document.activeElement,
          )
          if (current < 0) return
          event.preventDefault()
          const step =
            event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? -1 : 1
          const next =
            event.key === 'Home'
              ? 0
              : event.key === 'End'
                ? objects.length - 1
                : (current + step + objects.length) % objects.length
          objects[next].focus()
        }}
        style={{ touchAction: zoom > 1 ? 'none' : 'pan-y' }}
        onPointerDown={(e) => {
          if (
            (e.target as Element).closest('[role=button]') ||
            (e.pointerType === 'touch' && zoom <= 1)
          )
            return
          const matrix = svg.current?.getScreenCTM()
          if (!matrix) return
          const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(
            matrix.inverse(),
          )
          drag.current = { x: p.x, y: p.y, px: pan.x, py: pan.y }
          e.currentTarget.setPointerCapture(e.pointerId)
        }}
        onPointerMove={(e) => {
          const m = svg.current?.getScreenCTM(),
            d = drag.current
          if (!m || !d) return
          const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(
            m.inverse(),
          )
          setPan({ x: d.px + p.x - d.x, y: d.py + p.y - d.y })
        }}
        onPointerUp={() => (drag.current = null)}
        onPointerCancel={() => (drag.current = null)}
      >
        <defs>
          {Object.entries(relationInk).map(([kind, color]) => (
            <marker
              key={kind}
              id={'ka-arrow-' + kind}
              viewBox="0 0 8 8"
              refX="7"
              refY="4"
              markerWidth="5"
              markerHeight="5"
              orient="auto"
            >
              <path d="M1 1L7 4 1 7" fill="none" stroke={color} />
            </marker>
          ))}
          {overview &&
            pairs.map((p) => (
              <linearGradient key={p.a + p.b} id={'ka-gradient-' + p.a + p.b}>
                <stop stopColor={ink(p.a)} />
                <stop offset="100%" stopColor={ink(p.b)} />
              </linearGradient>
            ))}
        </defs>
        <g
          transform={`translate(${cx + pan.x} ${cy + pan.y}) scale(${zoom}) translate(${-cx} ${-cy})`}
        >
          <g aria-hidden="true" className="ka-guide">
            {[0.38, 0.72, 1.11].map((v, i) => (
              <circle
                key={v}
                cx={cx}
                cy={cy}
                r={radius * v}
                strokeDasharray={i === 2 ? '2 5' : undefined}
              />
            ))}
            <path
              d={`M${cx - radius * 1.16} ${cy}h${radius * 2.32}M${cx} ${cy - radius * 1.16}v${radius * 2.32}`}
              strokeDasharray="3 6"
            />
          </g>
          {overview ? (
            <>
              {pairs.map((p) => {
                const a = groupMap.get(p.a)!,
                  b = groupMap.get(p.b)!,
                  id = p.a + '/' + p.b
                const aa =
                    a.angle +
                    Math.sin(b.angle - a.angle) * (a.end - a.start) * 0.32,
                  ba =
                    b.angle +
                    Math.sin(a.angle - b.angle) * (b.end - b.start) * 0.32
                const i = around(cx, cy, radius - 8, aa),
                  j = around(cx, cy, radius - 8, ba),
                  u = around(cx, cy, radius * 0.41, aa),
                  v = around(cx, cy, radius * 0.41, ba)
                const active =
                    pair === id ||
                    hover === id ||
                    hover === p.a ||
                    hover === p.b ||
                    (!!hoveredNote &&
                      p.edges.some(
                        (e) =>
                          e.from === hoveredNote.id || e.to === hoveredNote.id,
                      )),
                  muted = !!(hover || pair) && !active
                const d = `M${i.x},${i.y} C${u.x},${u.y} ${v.x},${v.y} ${j.x},${j.y}`
                return (
                  <g
                    key={id}
                    className="ka-pair"
                    onPointerEnter={() => setHover(id)}
                    onPointerLeave={() => setHover('')}
                    onClick={() => onPair(id)}
                  >
                    <path
                      d={d}
                      fill="none"
                      stroke={'url(#ka-gradient-' + p.a + p.b + ')'}
                      strokeWidth={1.1 + Math.sqrt(p.edges.length) * 1.85}
                      opacity={muted ? 0.055 : active ? 0.95 : 0.48}
                    />
                    <path
                      d={d}
                      fill="none"
                      stroke="transparent"
                      strokeWidth={Math.max(8, Math.sqrt(p.edges.length) * 2)}
                    >
                      <title>
                        {a.label} × {b.label} · {p.edges.length} 条关系
                      </title>
                    </path>
                  </g>
                )
              })}
              {base.groups.map((g) => {
                const label = labels.get(g.id)!,
                  { right, origin } = label
                return (
                  <g
                    key={g.id}
                    className="ka-orbit-node"
                    tabIndex={0}
                    role="button"
                    aria-label={'展开' + g.label + '，' + g.count + '篇笔记'}
                    onFocus={() => setHover(g.id)}
                    onBlur={() => setHover('')}
                    onPointerEnter={() => setHover(g.id)}
                    onPointerLeave={() => setHover('')}
                    onKeyDown={(e) => nodeKey(e, () => onDomain(g.id))}
                    onClick={() => onDomain(g.id)}
                  >
                    <path
                      d={ringArc(cx, cy, radius, g.start, g.end)}
                      stroke={g.color}
                      fill="none"
                      strokeWidth={hover === g.id ? 8 : 5}
                    />
                    <path
                      d={ringArc(cx, cy, radius, g.start, g.end)}
                      stroke="transparent"
                      fill="none"
                      strokeWidth="22"
                    />
                    <path
                      d={`M${origin.x},${origin.y} L${label.x + (right ? -3 : 3)},${label.y}`}
                      stroke={g.color}
                      opacity=".7"
                    />
                    <text
                      x={label.x}
                      y={label.y - 2}
                      className="ka-domain-label"
                      textAnchor={right ? 'start' : 'end'}
                    >
                      {g.label}
                    </text>
                    <text
                      x={label.x}
                      y={label.y + 14}
                      className="ka-sub-label"
                      textAnchor={right ? 'start' : 'end'}
                    >
                      {g.count} 篇
                    </text>
                  </g>
                )
              })}
              <g>
                {base.nodes.map((n) => {
                  const highlighted = hover === 'note/' + n.id,
                    a = around(cx, cy, radius + 4, n.angle),
                    b = around(cx, cy, radius + (highlighted ? 13 : 9), n.angle)
                  const band = groupMap.get(n.domain)!,
                    half =
                      ((band.end - band.start) / Math.max(1, band.count)) * 0.49
                  return (
                    <g
                      key={n.id}
                      role="button"
                      className="ka-tick"
                      tabIndex={-1}
                      aria-label={'查看概念：' + n.label}
                      onPointerEnter={() => setHover('note/' + n.id)}
                      onPointerLeave={() => setHover('')}
                      onClick={() => onNode(n.id)}
                      onKeyDown={(e) => nodeKey(e, () => onNode(n.id))}
                    >
                      <path
                        d={ringArc(
                          cx,
                          cy,
                          radius + 8,
                          n.angle - half,
                          n.angle + half,
                        )}
                        stroke="transparent"
                        fill="none"
                        strokeWidth="10"
                      />
                      <line
                        x1={a.x}
                        y1={a.y}
                        x2={b.x}
                        y2={b.y}
                        stroke={highlighted ? '#fff' : n.color}
                        strokeWidth={
                          highlighted || completed.includes(n.id) ? 3 : 1.4
                        }
                      />
                      <title>{n.label}</title>
                    </g>
                  )
                })}
              </g>
            </>
          ) : (
            <>
              {links.map((e, i) => {
                const a =
                    e.from === selected?.id
                      ? { x: cx, y: cy }
                      : positions.get(e.from),
                  b =
                    e.to === selected?.id
                      ? { x: cx, y: cy }
                      : positions.get(e.to)
                if (!a || !b) return null
                const dx = b.x - a.x,
                  dy = b.y - a.y,
                  dist = Math.hypot(dx, dy) || 1,
                  st = e.from === selected?.id ? 18 : 6,
                  en = e.to === selected?.id ? 20 : 9
                return (
                  <path
                    key={e.from + e.to + e.type}
                    d={`M${a.x + (dx / dist) * st},${a.y + (dy / dist) * st} Q${(a.x + b.x) / 2 + ((i % 3) - 1) * 10} ${(a.y + b.y) / 2 + dx * 0.08} ${b.x - (dx / dist) * en},${b.y - (dy / dist) * en}`}
                    fill="none"
                    stroke={relationInk[e.type]}
                    strokeDasharray={dash(e.type)}
                    strokeWidth={selected ? 1.5 : 1.1}
                    opacity={selected ? 0.85 : 0.68}
                    markerEnd={'url(#ka-arrow-' + e.type + ')'}
                  >
                    <title>{e.reason}</title>
                  </path>
                )
              })}
              {selected && (
                <g transform={`translate(${cx} ${cy})`}>
                  <circle r="17" fill="#112733" stroke={ink(selected.domain)} />
                  <circle r="7" fill={ink(selected.domain)} />
                  {!compact && (
                    <text y="35" textAnchor="middle" className="ka-focus-label">
                      {selected.label}
                    </text>
                  )}
                </g>
              )}
              {network.nodes.map((n, i) => (
                <g
                  key={n.id}
                  role="button"
                  tabIndex={0}
                  className="ka-concept-node"
                  aria-label={'定位' + n.label}
                  onKeyDown={(e) => nodeKey(e, () => onNode(n.id))}
                  onClick={() => onNode(n.id)}
                  transform={`translate(${n.x} ${n.y})`}
                >
                  <rect
                    x={n.left ? -(compact ? 116 : 164) : -12}
                    y="-14"
                    width={compact ? 128 : 176}
                    height="28"
                    fill="transparent"
                  />
                  <circle
                    r={pathNodes && !selected ? 8 : n.level + 2.3}
                    fill={ink(n.domain)}
                  />
                  {pathNodes && !selected && (
                    <text fontSize="9" y="3" textAnchor="middle" fill="#12202e">
                      {i + 1}
                    </text>
                  )}
                  {completed.includes(n.id) && (
                    <circle
                      r="9"
                      fill="none"
                      stroke={ink(n.domain)}
                      strokeDasharray="2 3"
                    />
                  )}
                  <text
                    className="ka-concept-label"
                    x={n.left ? -11 : 11}
                    y="4"
                    textAnchor={n.left ? 'end' : 'start'}
                  >
                    {n.label}
                  </text>
                </g>
              ))}
            </>
          )}
        </g>
      </svg>
      <div className="ka-plot-foot">
        <p className="ka-plot-note">{footer}</p>
        <div className="ka-controls">
          <button
            onClick={() => setZoom(Math.max(0.7, +(zoom - 0.2).toFixed(1)))}
            disabled={zoom <= 0.7}
            aria-label="缩小知识图谱"
          >
            <Minus size={15} />
          </button>
          <output>{Math.round(zoom * 100)}%</output>
          <button
            onClick={() => setZoom(Math.min(2.5, +(zoom + 0.2).toFixed(1)))}
            disabled={zoom >= 2.5}
            aria-label="放大知识图谱"
          >
            <Plus size={15} />
          </button>
          <button onClick={reset} aria-label="重置知识图谱视角">
            <RotateCcw size={14} />
          </button>
          <button
            ref={expandButton}
            aria-label={expanded ? '收起放大视图' : '扩展图谱视图'}
            aria-pressed={expanded}
            onClick={() => setExpanded(!expanded)}
          >
            <Maximize size={14} />
          </button>
        </div>
      </div>
    </div>
  )
}
