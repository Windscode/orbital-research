import { layerSettings } from './modelLayers'
import { cabinAddress, readCabin, type CabinPose } from './cabinPath'
import { CabinControls, CabinLook } from './CabinView'
import AssetDownload from './AssetDownload'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowDownToLine,
  ArrowUpRight,
  Box,
  Camera,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Crosshair,
  Eye,
  EyeOff,
  Keyboard,
  Layers3,
  Maximize2,
  MousePointer2,
  RotateCcw,
  RotateCw,
  Scissors,
  Search,
  SlidersHorizontal,
} from 'lucide-react'
import { assetUrl } from './assetUrl'
import {
  initialModelView,
  type ModelMode,
  type ModelViewState,
  type SectionAxis,
  type ViewPreset,
} from './modelView'
import { useVehicleScene } from './useVehicleScene'
import { cameraKey } from './modelKeyboard'
import type { Vehicle } from './types'
import { useOptionalResource } from './useOptionalResource'
import { photoIndex, useMediaViewer } from './MediaContext'
import './hubble-servicing.css'
import './rosetta-model.css'
import {
  dragonPosition,
  flightConfigurations,
  selectConfiguration,
  type Configuration,
} from './flightConfigurations'
import { modelTours, matchesStop } from './modelTours'
import { modelScale, scaleLabel } from './modelUnits'
import { ModelScaleNote } from './ModelScaleNote'
import {
  huygensShells,
  openingModelView,
  partDisplay,
  revealHuygens,
} from './modelPartReveal'
import './model-lab.css'

const modes: { id: ModelMode; label: string; icon: typeof Box }[] = [
  { id: 'solid', label: '外观', icon: Box },
  { id: 'cutaway', label: '剖切', icon: Scissors },
  { id: 'xray', label: '透明外壳', icon: Eye },
  { id: 'internal', label: '移除外壳', icon: Layers3 },
  { id: 'wire', label: '线框', icon: SlidersHorizontal },
]
const views: { id: ViewPreset; label: string }[] = [
  { id: 'iso', label: '轴测方向' },
  { id: 'front', label: '前视 +Z' },
  { id: 'right', label: '侧视 +X' },
  { id: 'top', label: '顶视 +Y' },
  { id: 'rear', label: '后视 −Z' },
]
export default function VehicleExplorer({
  vehicle,
  onRead,
  initialPart,
  initialAssembly,
  initialCabin,
  initialSpot,
  onPartChange,
}: {
  vehicle: Vehicle
  onRead: () => void
  initialPart?: string
  initialAssembly?: string
  initialCabin?: string
  initialSpot?: string
  onPartChange?: (
    id?: string,
    assembly?: string,
    inside?: string,
    spot?: string,
  ) => void
}) {
  const host = useRef<HTMLDivElement>(null)
  const sidePanel = useRef<HTMLDivElement>(null)
  const unitDetails = useRef<HTMLDetailsElement>(null)
  const tour = modelTours[vehicle.id]
  const selectedOnOpen = vehicle.model?.parts.some(
    (part) => part.id === initialPart,
  )
    ? initialPart
    : undefined
  const series = flightConfigurations[vehicle.id]
  const [assembly, setAssembly] = useState(() =>
    selectConfiguration(vehicle.id, initialAssembly, selectedOnOpen),
  )
  useEffect(() => {
    setAssembly(
      selectConfiguration(vehicle.id, initialAssembly, selectedOnOpen),
    )
  }, [vehicle.id, initialAssembly, selectedOnOpen])
  const isDragon = vehicle.id === 'dragon-2'
  const isHuygens = vehicle.id === 'huygens'
  const rocket = vehicle.model?.kind === 'rocket'
  const opening = openingModelView(
    vehicle.id,
    selectedOnOpen,
    rocket,
    assembly,
    readCabin(vehicle.id, selectedOnOpen, initialCabin),
    initialSpot,
  )
  // Picking a new part must not undo an explicit section, wireframe or
  // isolation choice. Entering a new guided view restores automatic layers.
  const manualLayers = useRef(false)
  const [view, setView] = useState<ModelViewState>(() => opening.view),
    [ortho, setOrtho] = useState(opening.ortho),
    [tab, setTab] = useState<'parts' | 'research'>('parts'),
    [query, setQuery] = useState('')
  const isRosetta = vehicle.id === 'rosetta',
    afterRelease = isRosetta && assembly?.key === 'released'
  const sceneView = useMemo(
    () =>
      assembly
        ? {
            ...view,
            noseDegrees: assembly.noseDegrees,
            parkerConfiguration: assembly.parkerConfiguration,
            hidden: [...view.hidden, ...assembly.removed],
          }
        : view,
    [view, assembly],
  )
  const openImage = useMediaViewer()
  const remember = (id?: string, cabin?: CabinPose, spot?: string) =>
    onPartChange?.(
      id,
      assembly ? (assembly === series.modes[0] ? '' : assembly.key) : undefined,
      cabin ? cabinAddress(cabin) : undefined,
      spot,
    )
  // Persist a settled view without writing history for every pointer event.
  useEffect(() => {
    if (!view.cabin) return
    const timer = setTimeout(() => {
      if (
        new URLSearchParams(location.hash.split('?')[1]).get('model') ===
        vehicle.id
      )
        remember(view.selected, view.cabin)
    }, 140)
    return () => clearTimeout(timer)
  }, [view.cabin, view.selected, vehicle.id])
  const patch = (value: Partial<ModelViewState>) =>
    setView((old) => ({
      ...old,
      cabin: undefined,
      ...(value.selected !== undefined ? { spot: undefined } : {}),
      ...value,
    }))
  const choose = (id: string) => {
    remember(id || undefined)
    const display = openingModelView(vehicle.id, id, rocket, assembly).view
    patch({
      selected: id,
      mode: manualLayers.current ? view.mode : display.mode,
      isolated: !!id && (manualLayers.current ? view.isolated : display.isolated),
      rotate: false,
      hidden:
        isHuygens && id
          ? revealHuygens(id)
          : view.hidden.filter((item) => item !== id),
    })
    setTab('parts')
  }
  useEffect(() => {
    if (selectedOnOpen)
      setView((previous) =>
        previous.selected === selectedOnOpen
          ? previous
          : {
              ...previous,
              selected: selectedOnOpen,
              hidden: isHuygens
                ? revealHuygens(selectedOnOpen)
                : previous.hidden,
            },
      )
  }, [selectedOnOpen, isHuygens])
  const scene = useVehicleScene(host, vehicle, sceneView, choose)
  const canOrbit = scene.ready && !scene.error && !view.cabin
  function moveCamera(event: React.KeyboardEvent<HTMLDivElement>) {
    // The host also contains separate, keyboard-operable part markers.
    if (!canOrbit || event.target !== event.currentTarget) return
    const key = cameraKey(event.nativeEvent)
    if (!key) return
    event.preventDefault()
    if (key === 'Home' && event.repeat) return
    if (view.rotate) patch({ rotate: false })
    scene.api.current.keyboard(key, event.shiftKey)
  }
  const visibility = layerSettings(sceneView, scene.layers)
  const framed = useRef(false)
  useEffect(() => {
    if (!scene.ready || framed.current) return
    framed.current = true
    if (opening.ortho) scene.api.current.projection(true)
    if (selectedOnOpen || isRosetta)
      scene.api.current.preset(opening.direction, opening.focus)
  }, [
    isRosetta,
    selectedOnOpen,
    scene.ready,
    scene.api,
    opening.ortho,
    opening.direction,
    opening.focus,
  ])
  const model = vehicle.model!,
    review = model.review,
    coordinates = modelScale(vehicle.id),
    selected = model.parts.find((p) => p.id === view.selected)
  const hiddenCount = view.hidden.filter((id) => !assembly?.removed.includes(id)).length
  const displayNote = [
    view.isolated
      ? '单独显示'
      : hiddenCount
        ? `隐藏 ${hiddenCount} 组`
        : '',
    visibility.remove ? '已移除外壳' : visibility.transparent ? '外壳透明' : '',
    view.explode > 0 ? '分解视图' : '',
  ].filter(Boolean).join(' · ')
  const reading =
    vehicle.id === 'tiangong-2' &&
    ['scintillator', 'polar'].includes(view.selected)
      ? ['读取伽马暴记录', '#/research?view=polar']
      : tour?.reading
  const stops =
    tour?.steps.filter(
      (step) => !assembly?.removed.includes(step.state.selected),
    ) ?? []
  const activeStop = stops.findIndex((step) => matchesStop(step, view))
  const inspectSelected = () => {
    setTab('parts')
    requestAnimationFrame(() => {
      const target =
        sidePanel.current?.querySelector<HTMLElement>('.part-detail')
      target?.focus({ preventScroll: true })
      target?.scrollIntoView({ block: 'start' })
    })
  }
  const inspectUnits = () => {
    setTab('research')
    requestAnimationFrame(() => {
      const panel = unitDetails.current
      if (!panel) return
      panel.open = true
      panel.querySelector('summary')?.focus({ preventScroll: true })
      panel.scrollIntoView({ block: 'start' })
    })
  }
  const selectedFeatures =
    review?.features.filter((feature) => feature.partId === view.selected) || []
  const carriedParts = assembly
    ? scene.parts.filter((id) => !assembly.removed.includes(id))
    : scene.parts
  const lastPart = (id: string) =>
    !view.hidden.includes(id) &&
    carriedParts.every((other) => other === id || view.hidden.includes(other))
  const parts = model.parts.filter(
    (part) =>
      carriedParts.includes(part.id) &&
      `${part.name} ${part.description}`
        .toLowerCase()
        .includes(query.toLowerCase()),
  )
  const hide = (id: string) => {
    if (lastPart(id)) return
    manualLayers.current = true
    const hiding = !view.hidden.includes(id)
    if (hiding && id === view.selected) remember()
    else if (view.cabin) remember(view.selected)
    patch({
      hidden: hiding
        ? [...view.hidden, id]
        : view.hidden.filter((item) => item !== id),
      ...(hiding && id === view.selected
        ? { selected: '', isolated: false }
        : {}),
    })
  }
  useEffect(() => {
    if (tab === 'parts' && selected && sidePanel.current)
      sidePanel.current.scrollTop = 0
  }, [tab, selected])
  // Relocate from the list or a research note using the same exposed
  // surfaces as a shared link. A manual cut, hide or explosion takes priority.
  function locate(id: string, spot?: string) {
    if (manualLayers.current) {
      if (view.selected !== id) choose(id)
      setTab('parts')
      requestAnimationFrame(() => scene.api.current.preset('iso', id))
      return
    }
    const target = openingModelView(
      vehicle.id, id, rocket, assembly, undefined, spot,
    )
    if (target.ortho) {
      setOrtho(true)
      scene.api.current.projection(true)
    }
    setView({
      ...target.view,
      labels: target.ortho ? false : view.labels,
      edges: view.edges,
      grid: view.grid,
    })
    remember(id, undefined, target.view.spot)
    setTab('parts')
    requestAnimationFrame(() =>
      scene.api.current.preset(target.direction, target.focus ?? id),
    )
  }
  function explore({ state, direction, focus }: (typeof tour.steps)[number]) {
    manualLayers.current = false
    const next = { ...initialModelView, ...state, labels: view.labels }
    if (isDragon && state.selected === 'docking' && assembly?.noseDegrees === 0)
      next.isolated = true
    if (vehicle.id === 'lageos-1' && state.selected === 'infrared') {
      setOrtho(true)
      scene.api.current.projection(true)
      next.labels = false
    }
    setView(next)
    setQuery('')
    setTab('parts')
    remember(next.selected, next.cabin, next.spot)
    requestAnimationFrame(() =>
      scene.api.current.preset(direction || 'iso', focus),
    )
  }
  function setConfiguration(next: Configuration, part = '') {
    // Only the Parker wing and its outer leaf share a useful eye in both
    // stops. Refit the moving vertices and preserve the same named URL.
    const followWing = next.parkerConfiguration && assembly?.parkerConfiguration &&
      !part && view.selected === 'solar' && !manualLayers.current &&
      !view.hidden.includes('solar') && !next.removed.includes('solar') &&
      !view.isolated && !view.explode && view.mode === 'solid'
    const selected = followWing ? 'solar' : part
    const spot = followWing && view.spot === 'secondary' ? view.spot : undefined
    manualLayers.current = false
    setAssembly(next)
    setView({
      ...initialModelView,
      ...partDisplay(vehicle.id, selected, rocket, next),
      labels: view.labels,
      selected,
      spot,
    })
    setQuery('')
    setTab('parts')
    onPartChange?.(selected || undefined, next === series.modes[0] ? '' : next.key, undefined, spot)
    requestAnimationFrame(() =>
      scene.api.current.preset('iso', selected || undefined),
    )
  }
  function changeNose(value: number) {
    const next = dragonPosition(value, !!assembly?.removed.includes('service'))
    setAssembly(next)
    const target =
      view.selected === 'nose' || view.selected === 'docking'
        ? view.selected
        : ''
    const adjust =
      view.isolated ||
      view.explode !== 0 ||
      view.hidden.length > 0 ||
      view.mode !== 'solid' ||
      (view.selected && !target)
    if (adjust) {
      manualLayers.current = false
      setView({ ...initialModelView, labels: view.labels, selected: target })
      requestAnimationFrame(() =>
        scene.api.current.preset('iso', target || undefined),
      )
    } else if (view.rotate) patch({ rotate: false })
    onPartChange?.(
      target || undefined,
      next === series.modes[0] ? '' : next.key,
    )
  }
  const reset = () => {
    manualLayers.current = false
    host.current?.closest('dialog')?.scrollTo({ top: 0, behavior: 'instant' })
    remember()
    setView({ ...initialModelView })
    setQuery('')
    setTab('parts')
    setOrtho(false)
    scene.api.current.projection(false)
    if (isRosetta)
      requestAnimationFrame(() => scene.api.current.preset('rear-quarter'))
    else requestAnimationFrame(() => scene.api.current.preset('iso'))
  }
  function compareRosetta(release: boolean) {
    manualLayers.current = false
    const next = series.modes[release ? 1 : 0]
    setAssembly(next)
    onPartChange?.(release ? 'payload' : 'philae', release ? next.key : '')
    setView((old) => ({
      ...old,
      selected: release ? 'payload' : 'philae',
      isolated: false,
      mode: 'solid',
      explode: 0,
      explodeOnly: undefined,
      rotate: false,
      hidden: old.hidden.filter((id) => id !== 'payload' && id !== 'philae'),
    }))
    setTab('parts')
    setQuery('')
    requestAnimationFrame(() =>
      scene.api.current.preset('rear-quarter', 'body'),
    )
  }
  const photos = useOptionalResource(photoIndex, isHuygens || isRosetta)
  const relatedPhotos =
    photos.data?.filter((m) => m.vehicleIds?.includes(vehicle.id)) ?? []
  const departure = isRosetta
    ? relatedPhotos.find((image) => image.id === 'rosetta-philae-descent')
    : undefined
  const coreVisible =
    isHuygens && huygensShells.every((id) => view.hidden.includes(id))
  const experimentVisible =
    coreVisible && view.hidden.includes('descent-module')
  const activeConfiguration =
    assembly?.caption ??
    (coreVisible
      ? experimentVisible
        ? '地面实验台 · 下降舱外壳移除'
        : '土卫六下降段 · 背罩与前盾均已抛离'
      : review?.configuration)
  function inspectHuygens(
    id: 'front-shield' | 'descent-module' | 'instrument-deck',
  ) {
    manualLayers.current = false
    setView((old) => ({
      ...old,
      selected: id,
      hidden: revealHuygens(id),
      mode: 'solid',
      explode: 0,
      explodeOnly: undefined,
      isolated: false,
      rotate: false,
      grid: false,
    }))
    onPartChange?.(id)
    setTab('parts')
    setQuery('')
    requestAnimationFrame(() =>
      scene.api.current.preset(
        id === 'instrument-deck' ? 'bottom' : 'iso',
        id === 'front-shield' ? undefined : id,
      ),
    )
  }
  const huygensPhoto = isHuygens
    ? relatedPhotos.find(
        (photo) =>
          photo.id ===
          (experimentVisible
            ? 'europe-huygens-deck'
            : coreVisible
              ? 'europe-titan-ground'
              : 'europe-huygens-shell'),
      )
    : undefined
  function inspectHubble(part: 'instruments' | 'wfc3' | 'cos') {
    onPartChange?.(part)
    manualLayers.current = false
    const optical = part === 'instruments'
    const visible = optical
      ? ['instruments', 'wfc3']
      : [
          'aft-shroud',
          'wfc3',
          'cos',
          'avionics',
          'acs',
          'stis',
          'nicmos',
          'fps',
        ]
    patch({
      mode: optical ? 'internal' : 'xray',
      selected: part,
      hidden: model.parts
        .map((p) => p.id)
        .filter((id) => !visible.includes(id)),
      isolated: false,
      rotate: false,
      explode: optical ? 0 : 0.95,
      explodeOnly: part,
      grid: false,
    })
    setQuery('')
    setTab('parts')
    requestAnimationFrame(() => scene.api.current.preset('iso'))
  }
  return (
    <div className="model-explorer model-explorer-v8 mission-lab">
      <div className="model-main">
        <header className="mesh-title">
          <div>
            <h2>{vehicle.name}</h2>
            <p>{activeConfiguration || '公开构型的简化研究模型'}</p>
          </div>
          <span>
            {vehicle.id === 'soyuz'
              ? '系列始于 1967'
              : vehicle.id === 'mir'
                ? '1996 年 8–9 月'
                : vehicle.year}{' '}
            <b>/</b>{' '}
            {assembly
              ? model.parts.length - assembly.removed.length
              : model.parts.length}{' '}
            部件组
          </span>
        </header>
        {series && assembly && !isRosetta && (
          <div
            className="mesh-tour mesh-phases"
            role="group"
            aria-label="飞行构型"
          >
            <label className="mesh-select-compact">
              <select
                value={assembly.key}
                aria-label="切换飞行构型"
                disabled={!scene.ready}
                onChange={(event) => {
                  const choice = series.modes.find(
                    (mode) => mode.key === event.target.value,
                  )
                  if (choice) setConfiguration(choice)
                }}
              >
                {!series.modes.includes(assembly) && (
                  <option value={assembly.key} disabled>
                    {assembly.label}
                  </option>
                )}
                {series.modes.map((mode) => (
                  <option key={mode.key} value={mode.key}>
                    {mode.label}
                  </option>
                ))}
              </select>
              <ChevronDown size={16} />
            </label>
            {series.modes.map((mode) => (
              <button
                key={mode.key}
                type="button"
                aria-pressed={mode === assembly}
                disabled={!scene.ready}
                onClick={() => setConfiguration(mode)}
              >
                {mode.label}
              </button>
            ))}
            {vehicle.id === 'bepicolombo' && (
              <a href="#/research?view=bepi">
                部件量测
                <ArrowUpRight size={14} />
              </a>
            )}
            {isDragon && (
              <label className="dragon-hinge">
                <span>鼻锥示意角</span>
                <input
                  type="range"
                  min="0"
                  max="105"
                  step="1"
                  aria-label="鼻锥示意角，度"
                  aria-valuetext={assembly.noseDegrees + ' 度'}
                  value={assembly.noseDegrees ?? 105}
                  disabled={!scene.ready}
                  onChange={(e) => changeNose(+e.target.value)}
                />
                <b>{assembly.noseDegrees}°</b>
              </label>
            )}
            <a
              href={series.reading[1]}
              {...(series.reading[1].startsWith('https://')
                ? { target: '_blank', rel: 'noreferrer' }
                : {})}
            >
              {series.reading[0]}
              <ArrowUpRight size={14} />
            </a>
          </div>
        )}
        {tour && (
          <div
            className="mesh-tour mesh-guide"
            role="group"
            aria-label="重点结构"
          >
            {stops.length > 0 && (
              <div className="mesh-guide-compact">
                <button
                  aria-label="上一处重点结构"
                  disabled={!scene.ready || activeStop === 0}
                  onClick={() =>
                    explore(
                      stops[activeStop < 0 ? stops.length - 1 : activeStop - 1],
                    )
                  }
                >
                  <ChevronLeft size={19} />
                </button>
                <label className="mesh-select-compact">
                  <select
                    value={activeStop}
                    aria-label="选择重点结构"
                    disabled={!scene.ready}
                    onChange={(event) =>
                      explore(stops[Number(event.target.value)])
                    }
                  >
                    <option disabled value="-1">
                      重点结构　{stops.length} 处
                    </option>
                    {stops.map((step, i) => (
                      <option key={step.label} value={i}>
                        {String(i + 1).padStart(2, '0')}　{step.label}
                      </option>
                    ))}
                  </select>
                  <ChevronDown size={16} />
                </label>
                <button
                  aria-label="下一处重点结构"
                  disabled={!scene.ready || activeStop === stops.length - 1}
                  onClick={() => explore(stops[activeStop + 1])}
                >
                  <ChevronRight size={19} />
                </button>
              </div>
            )}
            {tour.steps.map((step) => (
              <button
                key={step.label}
                aria-pressed={matchesStop(step, view)}
                disabled={
                  !scene.ready ||
                  !!assembly?.removed.includes(step.state.selected)
                }
                onClick={() => explore(step)}
              >
                {step.label}
              </button>
            ))}
            {reading && (
              <a className="mesh-read-guide" href={reading[1]}>
                {reading[0]}
                <ArrowUpRight size={14} />
              </a>
            )}
          </div>
        )}
        {photos.failed && (
          <p role="status">
            未能载入任务照片。
            <button type="button" onClick={photos.retry}>
              重试
            </button>
          </p>
        )}
        {isHuygens && (
          <div className="rosetta-model-config">
            <div role="group" aria-label="惠更斯装配与实验平台">
              <strong>土卫六 · 2005.01.14</strong>
              <button
                type="button"
                disabled={!scene.ready}
                aria-pressed={!coreVisible}
                onClick={() => inspectHuygens('front-shield')}
              >
                进入大气前
              </button>
              <button
                type="button"
                disabled={!scene.ready}
                aria-pressed={coreVisible && !experimentVisible}
                onClick={() => inspectHuygens('descent-module')}
              >
                抛罩后下降舱
              </button>
              <button
                type="button"
                disabled={!scene.ready}
                aria-pressed={experimentVisible}
                onClick={() => inspectHuygens('instrument-deck')}
              >
                打开实验平台
              </button>
            </div>
            <p>
              {experimentVisible
                ? '从底部观察实验平台，可辨认五组电池、长条形配电单元和三处传感器开口。实物照片摄于地面测试，红色保护盖当时尚未拆下。'
                : coreVisible
                  ? '背罩先脱离，前盾随后抛开。留在伞下的是直径 1.3 m 的下降舱。'
                  : '直径 2.7 m 的前防热罩与背罩包住科学仪器。切换至下降段可看见当时随探测器落下的部分。'}
            </p>
            {huygensPhoto && (
              <button
                type="button"
                className="rosetta-release-photo"
                onClick={() => openImage(huygensPhoto, relatedPhotos)}
              >
                <img src={huygensPhoto.src} alt="" loading="lazy" />
                {experimentVisible
                  ? '平台底面实拍'
                  : coreVisible
                    ? 'DISR 地表影像'
                    : '发射前总装照片'}
                <ArrowUpRight size={12} aria-hidden="true" />
              </button>
            )}
          </div>
        )}
        {isRosetta && (
          <div className="rosetta-model-config">
            <div role="group" aria-label="罗塞塔在菲莱分离前后的构型">
              <strong>2014.11.12</strong>
              <button
                type="button"
                aria-pressed={!afterRelease}
                onClick={() => compareRosetta(false)}
              >
                分离前 · 携带菲莱
              </button>
              <button
                type="button"
                aria-pressed={afterRelease}
                onClick={() => compareRosetta(true)}
              >
                分离后 · 母船
              </button>
            </div>
            <p>
              {afterRelease
                ? '08:35 UTC，菲莱脱离。这里仅移去着陆器，保留 08:30 UTC 的母船姿态关系。'
                : '收拢的菲莱固定在高增益天线的对面。切换构型可拉近同一安装面，对照释放前后的不同。'}
            </p>
            {departure && (
              <button
                type="button"
                className="rosetta-release-photo"
                onClick={() => openImage(departure, [departure])}
              >
                <img
                  src={departure.src}
                  alt=""
                  decoding="async"
                  loading="lazy"
                />
                10:23 UTC · 查看下降实拍
                <ArrowUpRight size={12} aria-hidden="true" />
              </button>
            )}
          </div>
        )}
        {vehicle.id === 'hubble' && (
          <div
            className="hubble-model-presets"
            role="group"
            aria-label="哈勃光学与维修舱位"
          >
            <strong>2009 年仪器舱</strong>
            {(
              [
                ['instruments', '主镜与取光镜'],
                ['wfc3', '径向抽出 WFC3'],
                ['cos', '轴向抽出 COS'],
              ] as const
            ).map(([part, label]) => (
              <button
                key={part}
                type="button"
                disabled={!scene.ready}
                aria-pressed={view.explodeOnly === part}
                onClick={() => inspectHubble(part)}
              >
                {label}
              </button>
            ))}
            <button type="button" disabled={!scene.ready} onClick={reset}>
              还原整机
            </button>
          </div>
        )}
        <div
          className="model-viewport"
          tabIndex={-1}
          aria-label="三维观察区"
          role="region"
        >
          <div
            className="model-canvas"
            ref={host}
            inert={!canOrbit}
            role={canOrbit ? 'group' : undefined}
            tabIndex={canOrbit ? 0 : undefined}
            aria-label={canOrbit ? '模型视角，Shift 加方向键微调' : undefined}
            aria-describedby={canOrbit ? 'model-camera-hint' : undefined}
            onKeyDown={canOrbit ? moveCamera : undefined}
          />
          {(!scene.ready || scene.error) && (
            <div className="model-placeholder">
              <img
                src={assetUrl('/models/' + vehicle.id + '.webp')}
                alt={vehicle.name + ' 静态构型'}
              />
              <p role="status">{scene.error || '正在构建三维部件…'}</p>
              {scene.retry && (
                <button
                  type="button"
                  className="assembly-retry"
                  onClick={scene.retry}
                >
                  重新加载模型
                </button>
              )}
            </div>
          )}
          {view.cabin && scene.ready ? (
            <CabinLook
              seated={vehicle.id === 'soyuz'}
              pose={view.cabin}
              change={(cabin) => patch({ cabin })}
            />
          ) : (
            <>
              <div
                className="model-view-presets"
                role="group"
                aria-label="三维观察方向"
              >
                {views.map((item) => (
                  <button
                    key={item.id}
                    disabled={!scene.ready}
                    onClick={() => {
                      patch({ rotate: false })
                      scene.api.current.preset(item.id)
                    }}
                  >
                    {item.label}
                  </button>
                ))}
                {canOrbit && (
                  <div className="model-instruction">
                    <span className="mesh-pointer-hint">
                      <MousePointer2 size={13} /> 拖动旋转 · 滚轮缩放 · 点击部件
                    </span>
                    <span className="mesh-touch-hint">拖动旋转 · 双指缩放 · 轻触部件</span>
                    <span id="model-camera-hint" title="按住 Shift 加方向键微调，Home 恢复最近的预设镜头">
                      <Keyboard size={15} /> 方向键旋转
                      <span className="mesh-fine-step">· Shift 微调</span>
                      · ± 缩放 · Home 复位
                    </span>
                  </div>
                )}
              </div>
              <div className="model-view-status">
                <span>
                  {ortho ? '正交投影' : '透视投影'} /{' '}
                  {modes.find((mode) => mode.id === view.mode)?.label}
                </span>
                <span>
                  {displayNote || '当前构型'}
                </span>
              </div>
            </>
          )}
        </div>
        {!scene.ready ? null : view.cabin ? (
          <CabinControls
            seated={vehicle.id === 'soyuz'}
            pose={view.cabin}
            change={(cabin) => patch({ cabin })}
            exit={reset}
            save={() => scene.api.current.snapshot()}
          />
        ) : (
          <>
            {selected && (
              <div className="mesh-selection">
                <span>
                  {selected.name}
                  {displayNote && ' · ' + displayNote}
                </span>
                <button className="mesh-inspect" onClick={inspectSelected}>
                  看说明
                </button>
                <button onClick={() => locate(selected.id, view.spot)}>
                  <Crosshair size={14} />
                  定位
                </button>
                <button
                  onClick={() => {
                    manualLayers.current = true
                    patch({ isolated: !view.isolated })
                  }}
                >
                  {view.isolated ? '显示整机' : '单独查看'}
                </button>
                <button
                  onClick={() => {
                    choose('')
                    scene.api.current.fit()
                  }}
                >
                  取消选择
                </button>
              </div>
            )}
            {view.mode === 'internal' &&
              !visibility.canReveal &&
              visibility.hasOuter && (
                <p role="status" className="layer-explainer">
                  所选部件只有外部结构，已保留外形。
                </p>
              )}
            {visibility.remove && selected && !scene.layers.inner.includes(selected.id) && (
              <p role="status" className="layer-explainer">
                这组部件随外壳一起隐藏。选择“外观”可恢复。
              </p>
            )}
            <div className="model-toolbar">
              <div>
                {modes.map((item) => (
                  <button
                    key={item.id}
                    className={view.mode === item.id ? 'active' : ''}
                    disabled={
                      view.mode !== item.id &&
                      ((item.id === 'internal' && !visibility.canReveal) ||
                        (item.id === 'xray' && !visibility.hasOuter))
                    }
                    title={
                      item.id === 'internal' && !visibility.canReveal
                        ? visibility.hasOuter
                          ? '当前部件未单独重建内构'
                          : '当前显示的都是内部零件'
                        : undefined
                    }
                    onClick={() => {
                      manualLayers.current = true
                      patch({ mode: item.id })
                    }}
                    aria-pressed={view.mode === item.id}
                  >
                    <item.icon size={15} />
                    {item.label}
                  </button>
                ))}
              </div>
              <div>
                <button
                  onClick={() => patch({ rotate: !view.rotate })}
                  className={view.rotate ? 'active' : ''}
                  aria-pressed={view.rotate}
                >
                  <RotateCw size={15} />
                  自转
                </button>
                <button
                  onClick={() => scene.api.current.fit()}
                  aria-label="适配三维视图"
                >
                  <Maximize2 size={16} />
                </button>
                <button onClick={reset} aria-label="重置三维模型">
                  <RotateCcw size={16} />
                </button>
              </div>
            </div>
            <div className="model-controls-v8">
              <label className="model-explode-control">
                <span>
                  {view.explodeOnly
                    ? `${model.parts.find((p) => p.id === view.explodeOnly)?.name || ''} · 分解`
                    : '部件分解'}{' '}
                  <b>{Math.round((view.explode / 2.5) * 100)}%</b>
                </span>
                <input
                  aria-label="模型拆分程度"
                  type="range"
                  min="0"
                  max="2.5"
                  step=".01"
                  value={view.explode}
                  onChange={(event) => {
                    manualLayers.current = true
                    patch({ explode: Number(event.target.value) })
                  }}
                />
                <small>
                  装配状态<span>爆炸分解</span>
                </small>
              </label>
              <div className="model-display-options">
                <label>
                  <input
                    type="checkbox"
                    checked={!!view.labels}
                    onChange={(event) =>
                      patch({ labels: event.target.checked })
                    }
                  />
                  部件标注
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={ortho}
                    onChange={(event) => {
                      setOrtho(event.target.checked)
                      scene.api.current.projection(event.target.checked)
                    }}
                  />
                  正交投影
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={view.edges}
                    onChange={(event) => patch({ edges: event.target.checked })}
                  />
                  结构轮廓
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={view.grid}
                    onChange={(event) => patch({ grid: event.target.checked })}
                  />
                  参考网格
                </label>
                <button
                  onClick={() => scene.api.current.snapshot()}
                  disabled={!scene.ready}
                >
                  <Camera size={14} />
                  保存视图
                </button>
              </div>
              {view.mode === 'cutaway' && (
                <div className="model-section-control">
                  <div>
                    <span>剖切方向</span>
                    {(['x', 'y', 'z'] as SectionAxis[]).map((axis) => (
                      <button
                        className={view.axis === axis ? 'active' : ''}
                        aria-pressed={view.axis === axis}
                        key={axis}
                        onClick={() => patch({ axis })}
                      >
                        {axis.toUpperCase()}
                      </button>
                    ))}
                    <button
                      aria-pressed={view.flipped}
                      onClick={() => patch({ flipped: !view.flipped })}
                    >
                      反向 {view.flipped ? '−' : '+'}
                    </button>
                  </div>
                  <label>
                    <span>
                      截面位置 <b>{Math.round((view.section + 1) * 50)}%</b>
                    </span>
                    <input
                      aria-label="剖切平面位置"
                      type="range"
                      min="-1"
                      max="1"
                      step=".01"
                      value={view.section}
                      onChange={(event) =>
                        patch({ section: Number(event.target.value) })
                      }
                    />
                  </label>
                  <small>
                    沿当前包络移动剖切面。开口未封盖，坐标轴为模型显示坐标。
                  </small>
                </div>
              )}
            </div>
          </>
        )}
        <div className="model-disclaimer">
          <strong>模型范围</strong>
          <p>{model.disclaimer}{scene.ready && ' 保存视图仅导出三维画面。'}</p>
        </div>
      </div>
      <aside className="model-sidebar">
        <div className="model-side-tabs" role="tablist" aria-label="模型资料">
          <button
            role="tab"
            aria-selected={tab === 'parts'}
            onClick={() => setTab('parts')}
          >
            部件浏览 <span>{carriedParts.length}</span>
          </button>
          <button
            role="tab"
            aria-selected={tab === 'research'}
            onClick={() => setTab('research')}
          >
            构型与依据
          </button>
        </div>
        {tab === 'parts' ? (
          <div
            className="model-side-content mesh-parts"
            ref={sidePanel}
            role="tabpanel"
          >
            <label className="model-part-search">
              <Search size={14} />
              <input
                aria-label="搜索模型部件"
                placeholder="查找部件或功能…"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
            </label>
            {scene.ready && view.hidden.length > 0 && (
              <button
                className="model-unhide"
                onClick={() => {
                  manualLayers.current = true
                  patch({ hidden: [] })
                }}
              >
                恢复 {view.hidden.length} 个隐藏部件
              </button>
            )}
            <div className="part-list">
              {parts.map((part) => (
                <div
                  className={`model-part-row ${view.selected === part.id ? 'selected' : ''} ${view.hidden.includes(part.id) ? 'part-hidden' : ''}`}
                  key={part.id}
                >
                  <button
                    className="model-part-select"
                    onClick={() =>
                      choose(view.selected === part.id ? '' : part.id)
                    }
                    aria-pressed={view.selected === part.id}
                  >
                    <span className="mono">
                      {String(model.parts.indexOf(part) + 1).padStart(2, '0')}
                    </span>
                    <span>
                      {part.name}
                      <small>{part.evidence}</small>
                    </span>
                    {view.selected === part.id ? (
                      <Crosshair size={14} />
                    ) : (
                      <Box size={13} />
                    )}
                  </button>
                  <button
                    className="model-part-visibility"
                    disabled={!scene.ready || lastPart(part.id)}
                    title={
                      lastPart(part.id) ? '至少保留一个可见部件' : undefined
                    }
                    aria-label={`${view.hidden.includes(part.id) ? '显示' : '隐藏'}${part.name}`}
                    aria-pressed={view.hidden.includes(part.id)}
                    onClick={() => hide(part.id)}
                  >
                    {view.hidden.includes(part.id) ? (
                      <EyeOff size={15} />
                    ) : (
                      <Eye size={15} />
                    )}
                  </button>
                </div>
              ))}
            </div>
            {!parts.length && (
              <p className="model-no-results">
                没有匹配部件，试试系统名称或功能关键词。
              </p>
            )}
            {selected ? (
              <div className="part-detail" tabIndex={-1} aria-live="polite">
                <button
                  className="mesh-return-scene"
                  onClick={() => {
                    const target = canOrbit
                      ? host.current
                      : host.current?.closest<HTMLElement>('.model-viewport')
                    target?.focus({ preventScroll: true })
                    target?.scrollIntoView({ block: 'start' })
                  }}
                >
                  回到模型 ↑
                </button>
                <span className="eyebrow">
                  {selected.evidence}　/　
                  {String(model.parts.indexOf(selected) + 1).padStart(2, '0')}
                </span>
                <h3>{selected.name}</h3>
                <p>{selected.description}</p>
                {selectedFeatures
                  .filter(
                    (f) =>
                      f.title !== selected.name ||
                      f.detail !== selected.description,
                  )
                  .map((feature) => (
                    <div className="model-selected-fact" key={feature.title}>
                      <strong>{feature.title}</strong>
                      <p>{feature.detail}</p>
                    </div>
                  ))}
                <a
                  href={selectedFeatures[0]?.sourceUrl || selected.sourceUrl}
                  target="_blank"
                  rel="noreferrer"
                >
                  部件资料来源
                  <ArrowUpRight size={13} />
                </a>
              </div>
            ) : (
              <div className="part-detail empty">
                <Crosshair size={27} strokeWidth={1} />
                <p>选择标号或部件名称查看依据。点眼睛图标可以逐层隐藏。</p>
              </div>
            )}
          </div>
        ) : (
          <div
            className="model-side-content model-research-tab"
            role="tabpanel"
          >
            <span className="eyebrow">CONFIGURATION RECORD</span>
            <h3>{review?.configuration || vehicle.name}</h3>
            <p className="model-review-date">
              资料核对 {review?.reviewedOn || vehicle.verifiedOn} · 功能级模型
            </p>
            {coordinates && <ModelScaleNote scale={coordinates} detailsRef={unitDetails} />}
            {review?.features.map((feature, index) => (
              <article className="model-feature" key={feature.title}>
                <span>{String(index + 1).padStart(2, '0')}</span>
                <div>
                  <h4>{feature.title}</h4>
                  <p>{feature.detail}</p>
                  <div>
                    <button
                      disabled={afterRelease && feature.partId === 'philae'}
                      onClick={() => {
                        if (assembly?.removed.includes(feature.partId))
                          setConfiguration(series.modes[0], feature.partId)
                        else locate(feature.partId)
                      }}
                    >
                      {afterRelease && feature.partId === 'philae'
                        ? '已离开母船'
                        : assembly?.removed.includes(feature.partId)
                          ? '切至' + series.modes[0].label + '查看'
                          : '定位部件'}
                      <Crosshair size={12} />
                    </button>
                    <a
                      href={feature.sourceUrl}
                      target="_blank"
                      rel="noreferrer"
                    >
                      原始资料
                      <ArrowUpRight size={12} />
                    </a>
                  </div>
                </div>
              </article>
            ))}
            <details>
              <summary>建模假设与未确定项</summary>
              <ul>
                {(review?.uncertainties || vehicle.limitations).map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </details>
            <details>
              <summary>本轮几何调整</summary>
              <ul>
                {(review?.changes || ['按公开构型整理部件分组。']).map(
                  (item) => (
                    <li key={item}>{item}</li>
                  ),
                )}
              </ul>
            </details>
          </div>
        )}
        <div className="model-sidebar-actions">
          {['lro', 'ladee', 'odyssey'].includes(vehicle.id) && (
            <a
              className="agency-compare"
              href={'#/vehicles?exhibit=external&object=' + vehicle.id}
            >
              对照 NASA 原件 <ArrowUpRight size={14} />
            </a>
          )}
          <button className="button primary wide" onClick={onRead}>
            阅读完整档案
            <ArrowUpRight size={15} />
          </button>
          <AssetDownload
            className="button secondary wide"
            href={assetUrl(`/models/${vehicle.id}.glb`)}
            name={`${vehicle.id}-schematic.glb`}
          >
            <ArrowDownToLine size={15} />
            {isRosetta ? '下载分离前整机 GLB' : '下载 GLB 研究模型'}
          </AssetDownload>
          <AssetDownload
            className="model-manifest-link"
            href={assetUrl(`/models/${vehicle.id}.json`)}
            name={`${vehicle.id}-model-record.json`}
          >
            下载构型与来源记录 <ArrowDownToLine size={12} />
          </AssetDownload>
          {coordinates && (
            <button type="button" className="model-scale-link" onClick={inspectUnits}>
              模型量尺 · {scaleLabel(coordinates)}
              <ArrowUpRight size={13} />
            </button>
          )}
          <small>初始装配示意 · 非制造 CAD</small>
        </div>
      </aside>
    </div>
  )
}
