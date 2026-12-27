import { modelLayers, layerSettings, meshAppearance } from './modelLayers'
import { cabinCamera, cabinFor } from './cabinPath'
import { useEffect, useRef, useState, type RefObject } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { stepCamera, type CameraKey } from './modelKeyboard'
import { assembleVehicle } from './modelGeometry'
import { assemblyFor } from './modelRegistry'
import {
  partDisplacement,
  partVisible,
  updateSectionPlane,
  viewDirections,
  type ModelViewState,
  type ViewPreset,
} from './modelView'
import {
  fitGeometry,
  measureMeshes,
  measureVisible,
  refreshMeasures,
} from './meshFraming'
import { setDragonNose } from './crew/dragonHinge'
import { setParkerConfiguration, type ParkerConfiguration } from './parker/pose'
import { attachCallouts, visibleHit } from './modelCallouts'
import { lageosLayout } from './optics/lageosLayout'
import type { Vehicle } from './types'

import { modelViewpoint, detailView } from './modelViewpoints'
const empty = {
  ready: false,
  error: '',
  parts: [] as string[],
  triangles: 0,
  layers: { inner: [] as string[], outer: [] as string[] },
}
const noop = () => {}

export function useVehicleScene(
  host: RefObject<HTMLDivElement | null>,
  vehicle: Vehicle,
  view: ModelViewState,
  onSelect: (id: string) => void,
) {
  // Resolve the selected model before allocating a WebGL context. A late
  // download must never attach the previous spacecraft to a new viewer.
  const assembly = assemblyFor(vehicle.id)
  const [pending, setPending] = useState(0)
  const [download, setDownload] = useState({
    assembly,
    builder: assembly.peek(),
    failed: false,
  })
  const matches = download.assembly === assembly
  const builder = matches ? download.builder : assembly.peek()
  const failed = matches && download.failed
  useEffect(() => {
    if (builder) return
    let active = true
    assembly.load().then(
      (value) => {
        if (active) setDownload({ assembly, builder: value, failed: false })
      },
      () => {
        if (active) setDownload({ assembly, builder: undefined, failed: true })
      },
    )
    return () => {
      active = false
    }
  }, [assembly, builder, pending])
  function retry() {
    setDownload({ assembly, builder: assembly.peek(), failed: false })
    setPending((n) => n + 1)
  }
  const state = useRef(view),
    select = useRef(onSelect)
  state.current = view
  select.current = onSelect
  const [status, setStatus] = useState(empty)
  const api = useRef({
    fit: noop,
    keyboard: (_key: CameraKey, _fine: boolean) => {},
    preset: (_preset: ViewPreset, _part?: string) => {},
    projection: (_ortho: boolean) => {},
    snapshot: noop,
    invalidate: noop,
  })
  useEffect(() => {
    api.current.invalidate()
  }, [view])
  useEffect(() => {
    const el = host.current
    if (!el || !vehicle.model || !builder) return
    const ids = vehicle.model.parts.map((part) => part.id)
    setStatus(empty)
    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: false,
        powerPreference: 'high-performance',
      })
    } catch {
      setStatus({
        ...empty,
        error: '浏览器未提供 WebGL，正显示静态预览。部件资料和下载仍可使用。',
        parts: ids,
      })
      return
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.localClippingEnabled = true
    renderer.outputColorSpace = THREE.SRGBColorSpace
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.0
    const canvas = renderer.domElement
    canvas.setAttribute('aria-label', vehicle.name + '三维结构示意')
    canvas.setAttribute('role', 'img')
    el.appendChild(canvas)
    const scene = new THREE.Scene()
    scene.background = new THREE.Color('#0e1826')
    const perspective = new THREE.PerspectiveCamera(35, 1, 0.01, 500)
    const interior = new THREE.PerspectiveCamera(72, 1, 0.005, 40)
    const orthographic = new THREE.OrthographicCamera(-5, 5, 5, -5, 0.01, 500)
    let camera: THREE.PerspectiveCamera | THREE.OrthographicCamera = perspective
    const controls = new OrbitControls(camera, canvas)
    controls.enableDamping = true
    controls.dampingFactor = 0.12
    controls.autoRotateSpeed = 0.7
    controls.minDistance = 0.065
    controls.minZoom = 0.1
    controls.maxZoom = 40
    scene.add(new THREE.HemisphereLight('#e7f2ff', '#3a4651', 1.65))
    const light = (
      color: string,
      intensity: number,
      x: number,
      y: number,
      z: number,
    ) => {
      const lamp = new THREE.DirectionalLight(color, intensity)
      lamp.position.set(x, y, z)
      scene.add(lamp)
    }
    light('#fff0d8', 3.2, -5, 9, 8)
    light('#a4cbff', 3.25, 7, 3, -6)
    light('#dfeeff', 1.3, 4, -5, 6)
    const softbox = new THREE.DirectionalLight('#dce7ff', 0.81)
    scene.add(softbox)
    const plane = new THREE.Plane(new THREE.Vector3(-1, 0, 0), 0)
    const built = assembleVehicle(vehicle, builder)
    const cabin = cabinFor(vehicle.id)
    // The exterior softboxes are too far away for a narrow utility aisle.
    // Hold the number of lights constant within one model so that entering
    // or leaving a cabin does not cause a material recompile.
    const lightPlan = scene.children
      .filter((o): o is THREE.Light => o instanceof THREE.Light)
      .map((lamp) => ({
        lamp,
        outside: lamp.intensity,
        inside: lamp.intensity * (vehicle.id === 'soyuz' ? 0.152 : 0.105),
      }))
    if (cabin) {
      for (const [i, k] of [0.09, 0.34, 0.62, 0.91].entries()) {
        const lamp = new THREE.PointLight(
          i % 2 === 0 ? '#fff2e3' : '#e5f2ff',
          0,
          4.7,
          2,
        )
        lamp.position.set(
          i % 2 === 0 ? -0.265 : 0.265,
          THREE.MathUtils.lerp(cabin.shoulder, cabin.fore, k),
          -0.41,
        )
        if (vehicle.id === 'soyuz') {
          lamp.position.set(
            i % 2 === 0 ? -0.32 : 0.32,
            i < 2 ? 0.357 : -0.025,
            i < 2 ? -0.07 : -0.31,
          )
        }
        lamp.position.add(built.root.position)
        scene.add(lamp)
        lightPlan.push({
          lamp,
          outside: 0,
          inside: vehicle.id === 'soyuz' ? (i < 2 ? 0.137 : 0.108) : 1.23,
        })
      }
    }
    scene.add(built.root)
    const layers = modelLayers(built)
    const samples = measureMeshes(built)
    const cap =
      vehicle.id === 'dragon-2'
        ? samples.filter((s) => s.part.id === 'nose')
        : []
    let hinge = 105
    const parkerWings = vehicle.id === 'parker-solar-probe'
      ? samples.filter((s) => s.part.id === 'solar')
      : []
    let parkerStop: ParkerConfiguration = 'encounter'
    const markers = attachCallouts(el, vehicle, samples, plane, (id) =>
      select.current(id),
    )
    const highlighted: THREE.Sprite[] = []
    const ge =
      vehicle.id === 'lageos-1'
        ? built.parts.find((p) => p.id === 'infrared')
        : undefined
    if (ge) {
      // Screen-facing outlines stay legible at the limb. Suppress the
      // markers on the far hemisphere for the assembled solid sphere.
      const source = document.createElement('canvas')
      source.width = source.height = 128
      const ink = source.getContext('2d')!
      ink.beginPath()
      ink.arc(64, 64, 53, 0, 2 * Math.PI)
      ink.strokeStyle = '#0c1724'
      ink.lineWidth = 17
      ink.stroke()
      ink.strokeStyle = '#ff863e'
      ink.lineWidth = 10
      ink.stroke()
      const surface = new THREE.CanvasTexture(source)
      surface.colorSpace = THREE.SRGBColorSpace
      const mat = new THREE.SpriteMaterial({
        map: surface,
        transparent: true,
        depthTest: false,
        depthWrite: false,
        toneMapped: false,
      })
      for (const site of lageosLayout().filter((p) => p.infrared)) {
        const disc = new THREE.Sprite(mat)
        disc.position.copy(site.direction).multiplyScalar(0.993567)
        disc.scale.setScalar(0.222)
        disc.visible = false
        disc.renderOrder = 10
        ge.group.add(disc)
        highlighted.push(disc)
      }
    }
    const baseBounds = new THREE.Box3().setFromObject(built.root)
    const span = baseBounds.getSize(new THREE.Vector3()).length()
    controls.maxDistance = Math.max(100, span * 12)
    const grid = new THREE.GridHelper(
      Math.max(5, span * 2.3),
      36,
      '#45607a',
      '#233348',
    )
    grid.position.y = baseBounds.min.y - 0.15
    scene.add(grid)
    const lines: { line: THREE.LineSegments; mesh: THREE.Mesh }[] = []
    function makeEdges() {
      for (const mesh of built.meshes) {
        const geometry = new THREE.EdgesGeometry(mesh.geometry, 28)
        if (!geometry.getAttribute('position').count) {
          geometry.dispose()
          continue
        }
        const line = new THREE.LineSegments(
          geometry,
          new THREE.LineBasicMaterial({
            color: '#d5e4f2',
            transparent: true,
            opacity: 0.2,
            depthWrite: false,
          }),
        )
        line.userData.decorative = true
        mesh.add(line)
        lines.push({ line, mesh })
      }
    }
    let aspect = 1,
      alive = true,
      frame = 0,
      dirty = true,
      available = true,
      inView = true
    let lastStyle = '',
      lastArrangement = '',
      lastIsolation = ''
    // A tour can request e.g. the support ring framing a much smaller bell.
    // Preserve that focus through ResizeObserver, projection changes and the
    // render-pass refit after hiding a shell. Drop it when selection changes.
    let focus: { part: string; owner: string } | undefined
    const currentTarget = () => {
      const { selected, isolated, hidden } = state.current
      if (focus && (focus.owner !== selected || hidden.includes(focus.part)))
        focus = undefined
      return isolated ? selected : focus?.part
    }
    const schedule = () => {
      if (alive && available && !frame) frame = requestAnimationFrame(animate)
    }
    const invalidate = () => {
      dirty = true
      schedule()
    }
    const place = () => {
      const bounds = new THREE.Box3(),
        box = new THREE.Box3()
      for (const part of built.parts) {
        part.group.position
          .copy(part.base)
          .addScaledVector(
            part.direction,
            partDisplacement(part.id, state.current),
          )
        part.group.visible = partVisible(part.id, state.current)
      }
      built.root.updateMatrixWorld(true)
      const angle = state.current.noseDegrees ?? 105
      if (
        cap.length &&
        hinge !== angle &&
        setDragonNose(built.root, angle / 105)
      ) {
        refreshMeasures(cap)
        hinge = angle
      }
      const stop = state.current.parkerConfiguration ?? 'encounter'
      if (parkerWings.length && stop !== parkerStop && setParkerConfiguration(built.root, stop)) {
        refreshMeasures(parkerWings)
        parkerStop = stop
      }
      for (const sample of samples) {
        if (sample.part.group.visible)
          bounds.union(
            box.copy(sample.bounds).translate(sample.part.group.position),
          )
      }
      return bounds.isEmpty() ? baseBounds : bounds
    }
    const startDirection = () =>
      new THREE.Vector3(...modelViewpoint(vehicle.id, state.current))
    let homeDirection = startDirection()
    const fit = (
      direction = camera.position.clone().sub(controls.target),
      target?: string,
    ) => {
      place()
      if (direction.lengthSq() < 0.001) direction = startDirection()
      const detail = target && detailView(vehicle.id, state.current)
      const settings = layerSettings(state.current, layers)
      const shown = samples.filter((sample) => measureVisible(sample))
      const region = target
        ? samples.filter(
            (sample) =>
              sample.part.id === target &&
              partVisible(target, state.current) &&
              meshAppearance(
                target,
                !!(sample.mesh.material as THREE.MeshStandardMaterial).userData
                  .external,
                state.current,
                layers,
                settings,
              ).visible &&
              (!detail ||
                detail.part !== target ||
                sample.mesh.name.startsWith(detail.prefix)),
          )
        : shown
      const relevant = region.length ? region : shown
      const margin =
        target === 'record' &&
        vehicle.id === 'voyager-1' &&
        !state.current.isolated
          ? 2.95 / Math.min(1, aspect)
          : 1.16
      const f = fitGeometry(
        relevant.length ? relevant : samples,
        direction,
        aspect,
        perspective.fov,
        margin,
      )
      camera.up.copy(f.up)
      if (camera === orthographic) {
        orthographic.left = -f.halfWidth
        orthographic.right = f.halfWidth
        orthographic.top = f.halfHeight
        orthographic.bottom = -f.halfHeight
        orthographic.zoom = 1
      }
      const distance =
        camera === orthographic
          ? Math.max(f.depth * 2 + 1, f.distance)
          : f.distance
      camera.position
        .copy(f.center)
        .addScaledVector(direction.normalize(), distance)
      controls.target.copy(f.center)
      camera.far = Math.max(500, span * 30, distance * 5)
      controls.maxDistance = Math.max(100, span * 12, distance * 2.2)
      camera.updateProjectionMatrix()
      controls.update()
      invalidate()
    }
    api.current = {
      invalidate,
      fit: () => {
        focus = undefined
        fit(undefined, currentTarget())
      },
      keyboard: (key, fine) => {
        if (!alive || !available || state.current.cabin) return
        controls.autoRotate = false
        if (key === 'Home') {
          // Reframe the last preset using the current part, aspect and layers.
          fit(homeDirection.clone(), currentTarget())
          return
        }
        stepCamera(camera, controls, key, fine)
        controls.update()
        invalidate()
      },
      preset: (preset, part) => {
        focus = part ? { part, owner: state.current.selected } : undefined
        homeDirection =
          preset === 'iso'
            ? startDirection()
            : vehicle.id === 'rosetta' && preset === 'rear-quarter'
              ? part
                ? new THREE.Vector3(0.55, -0.96, -2.48)
                : startDirection()
              : new THREE.Vector3(...viewDirections[preset])
        fit(homeDirection.clone(), currentTarget())
      },
      projection: (ortho) => {
        const direction = camera.position.clone().sub(controls.target)
        camera = ortho ? orthographic : perspective
        controls.object = camera
        fit(direction, currentTarget())
      },
      snapshot: () => {
        renderer.render(scene, state.current.cabin ? interior : camera)
        canvas.toBlob((blob) => {
          if (!blob || !alive) return
          const url = URL.createObjectURL(blob),
            link = document.createElement('a')
          link.href = url
          link.download = vehicle.id + '-research-view.png'
          link.click()
          setTimeout(() => URL.revokeObjectURL(url), 1000)
        }, 'image/png')
      },
    }
    let lastWidth = 0,
      lastHeight = 0
    const resize = () => {
      const width = el.clientWidth,
        height = el.clientHeight
      if (!width || !height || (lastWidth === width && lastHeight === height))
        return
      lastWidth = width
      lastHeight = height
      renderer.setSize(width, height, false)
      aspect = width / height
      perspective.aspect = aspect
      fit(undefined, currentTarget())
    }
    const observer = new ResizeObserver(resize)
    observer.observe(el)
    // A native dialog is in the top layer. Its IntersectionObserver entry
    // may be stale while it scrolls. Always paint explicit requests and
    // only suspend continuous rotation when the canvas leaves the viewport.
    const dialog = el.closest('dialog')
    const updateVisibility = () => {
      const rect = el.getBoundingClientRect(),
        clip = dialog?.getBoundingClientRect()
      const visible =
        rect.bottom > Math.max(0, clip?.top ?? 0) &&
        rect.top < Math.min(window.innerHeight, clip?.bottom ?? Infinity)
      if (inView !== visible) {
        inView = visible
        if (visible) invalidate()
      }
    }
    const scroller = dialog ?? window
    scroller.addEventListener('scroll', updateVisibility, { passive: true })
    window.addEventListener('resize', updateVisibility)
    const raycaster = new THREE.Raycaster(),
      pointer = new THREE.Vector2()
    let down: [number, number] | null = null
    const pointerDown = (event: PointerEvent) => {
      down =
        event.button === 0 && event.isPrimary
          ? [event.clientX, event.clientY]
          : null
    }
    const cancel = () => {
      down = null
    }
    const pointerUp = (event: PointerEvent) => {
      if (!down || event.button !== 0) return
      const distance = Math.hypot(
        event.clientX - down[0],
        event.clientY - down[1],
      )
      down = null
      if (distance > 5) return
      const rect = canvas.getBoundingClientRect()
      pointer.set(
        ((event.clientX - rect.left) / rect.width) * 2 - 1,
        (-(event.clientY - rect.top) / rect.height) * 2 + 1,
      )
      raycaster.setFromCamera(pointer, camera)
      const intersections = raycaster.intersectObjects(built.meshes, false)
      const hit =
        intersections.find((hit) => visibleHit(hit, plane, true)) ||
        intersections.find((hit) => visibleHit(hit, plane))
      if (hit) select.current(hit.object.userData.partId)
    }
    const lost = (event: Event) => {
      event.preventDefault()
      available = false
      setStatus((s) => ({
        ...s,
        ready: false,
        error: '三维显示已中断，正显示静态预览。重新打开模型可重试。',
      }))
    }
    const restored = () => {
      available = true
      setStatus((s) => ({ ...s, ready: true, error: '' }))
      invalidate()
    }
    canvas.addEventListener('pointerdown', pointerDown)
    canvas.addEventListener('pointerup', pointerUp)
    canvas.addEventListener('pointercancel', cancel)
    canvas.addEventListener('webglcontextlost', lost)
    canvas.addEventListener('webglcontextrestored', restored)
    function applyStyle(s: ModelViewState) {
      if (cabin)
        for (const { lamp, inside, outside } of lightPlan)
          lamp.intensity = s.cabin ? inside : outside
      if (s.edges && !lines.length) makeEdges()
      const clipping = s.mode === 'cutaway' ? [plane] : []
      const settings = layerSettings(s, layers)
      const close = detailView(vehicle.id, s)
      for (const mesh of built.meshes) {
        const material = mesh.material as THREE.MeshStandardMaterial
        const external = !!material.userData.external
        const chosen = mesh.userData.partId === s.selected
        const { visible, transparent } = meshAppearance(
          mesh.userData.partId,
          external,
          s,
          layers,
          settings,
        )
        mesh.visible = visible
        const recompile =
          material.transparent !== transparent ||
          material.clippingPlanes?.length !== clipping.length
        material.clippingPlanes = clipping
        material.transparent = transparent
        material.opacity = transparent ? 0.16 : 1
        material.depthWrite = !transparent
        material.wireframe = s.mode === 'wire'
        const glow = mesh.name === 'light-strip' && !!s.cabin
        const mark = chosen && !s.cabin && !s.isolated
        material.emissive.set(glow ? '#d5e8ff' : mark ? '#ed6424' : '#000000')
        material.emissiveIntensity = glow
          ? 1.4
          : mark
            ? close
              ? 0.025
              : 0.115
            : 0
        if (recompile) material.needsUpdate = true
      }
      for (const { line, mesh } of lines) {
        const material = line.material as THREE.LineBasicMaterial
        line.visible =
          s.edges &&
          s.mode !== 'wire' &&
          !(mesh.material as THREE.MeshStandardMaterial).transparent
        if (material.clippingPlanes?.length !== clipping.length)
          material.needsUpdate = true
        material.clippingPlanes = clipping
        material.opacity = mesh.userData.partId === s.selected ? 0.5 : 0.165
      }
    }
    function animate() {
      frame = 0
      if (!alive || !available) return
      // The depth interval of a perspective projection grows quadratically
      // at long range. Scale the near plane with dolly distance so the solar
      // cell face and backing remain separable on narrow displays.
      if (camera === perspective) {
        const near = Math.max(
          0.002,
          camera.position.distanceTo(controls.target) * 0.016,
        )
        if (Math.abs(perspective.near - near) > near * 0.05) {
          perspective.near = near
          perspective.updateProjectionMatrix()
        }
      }
      const s = state.current,
        force = dirty
      controls.enabled = !s.cabin
      controls.autoRotate = s.rotate && inView && !s.cabin
      if (dirty) {
        dirty = false
        const bounds = place()
        grid.position.y = bounds.min.y - 0.15
        grid.visible = s.grid
        updateSectionPlane(plane, bounds, s.axis, s.section, s.flipped)
        const style = [
          s.mode,
          s.edges,
          s.selected,
          s.isolated,
          s.hidden.join(','),
          s.spot,
          !!s.cabin,
        ].join('/')
        if (style !== lastStyle) {
          applyStyle(s)
          lastStyle = style
        }
        const arrangement = [
          s.explode,
          s.explodeOnly,
          s.noseDegrees,
          s.parkerConfiguration,
          s.hidden.join(','),
          s.mode === 'internal',
        ].join('/')
        // Clear a transient target after deselection even when no group moved.
        const isolation = currentTarget() || ''
        if (
          lastArrangement &&
          (lastArrangement !== arrangement || isolation !== lastIsolation)
        )
          fit(undefined, currentTarget())
        lastArrangement = arrangement
        lastIsolation = isolation
      }
      if (s.cabin) {
        cabinCamera(interior, vehicle.id, s.cabin, built.root, aspect)
        interior.getWorldDirection(softbox.position).negate()
        renderer.render(scene, interior)
        markers.refresh(interior, { ...s, labels: false }, force)
        return
      }
      controls.update()
      softbox.position.copy(camera.position).sub(controls.target)
      if (ge) {
        const axis = softbox.position.clone().normalize()
        const horizon =
          camera === orthographic ? 0 : 1 / softbox.position.length()
        for (const marker of highlighted)
          marker.visible =
            s.mode === 'solid' &&
            !s.explode &&
            s.selected === 'infrared' &&
            !s.isolated &&
            marker.position.dot(axis) > horizon
      }
      renderer.render(scene, camera)
      markers.refresh(camera, s, force)
      if (controls.autoRotate) schedule()
    }
    // No perpetual animation loop: idle and off-screen viewers do no work.
    controls.addEventListener('change', schedule)
    fit(homeDirection.clone())
    resize()
    setStatus({
      ready: true,
      error: '',
      parts: built.parts.map((p) => p.id),
      layers,
      triangles: built.meshes.reduce(
        (sum, m) =>
          sum +
          (m.geometry.index?.count ||
            m.geometry.getAttribute('position').count) /
            3,
        0,
      ),
    })
    return () => {
      alive = false
      cancelAnimationFrame(frame)
      observer.disconnect()
      scroller.removeEventListener('scroll', updateVisibility)
      window.removeEventListener('resize', updateVisibility)
      controls.removeEventListener('change', schedule)
      controls.dispose()
      canvas.removeEventListener('pointerdown', pointerDown)
      canvas.removeEventListener('pointerup', pointerUp)
      canvas.removeEventListener('pointercancel', cancel)
      canvas.removeEventListener('webglcontextlost', lost)
      canvas.removeEventListener('webglcontextrestored', restored)
      markers.remove()
      if (highlighted.length) {
        highlighted[0].material.map?.dispose()
        highlighted[0].material.dispose()
      }
      for (const { line } of lines) {
        line.geometry.dispose()
        ;(line.material as THREE.Material).dispose()
      }
      built.meshes.forEach((m) => m.geometry.dispose())
      built.materials.forEach((m) => m.dispose())
      grid.geometry.dispose()
      ;(grid.material as THREE.Material).dispose()
      renderer.dispose()
      canvas.remove()
      api.current = {
        fit: noop,
        keyboard: noop,
        preset: noop,
        projection: noop,
        snapshot: noop,
        invalidate: noop,
      }
    }
  }, [vehicle, host, builder])
  const current = builder
    ? status
    : {
        ...empty,
        // The public manifest remains available without the render bundle.
        parts: vehicle.model?.parts.map((part) => part.id) ?? [],
        error: failed ? '未能下载三维部件。静态图和部件记录仍可阅读。' : '',
      }
  return { ...current, api, retry: failed ? retry : undefined }
}
