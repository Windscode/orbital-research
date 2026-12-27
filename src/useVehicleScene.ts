import { cabinCamera, cabinFor } from './cabinPath'
import { useEffect, useRef, useState, type RefObject } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { buildVehicleModel } from './modelGeometry'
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
import { setDragonNose } from './crew/dragon'
import { attachCallouts, visibleHit } from './modelCallouts'
import { lageosLayout } from './lageosModel'
import type { Vehicle } from './types'

const views: Record<string, [number, number, number]> = {
  'mercury': [2.09, 1.39, 2.79],
  gaia: [0.7, 1.65, 3.68],
  gemini: [1.92, 1.59, 3.08],
  juno: [0.55, 2.48, 1.55],
  starliner: [-2.32, 1.68, 2.47],
  'dragon-2': [2.816, 2.2, 0.97],
  'mars-express': [1.04, -0.965, -3.7],
  orion: [-2.92, 2.16, 0.77],
  'new-horizons': [2.765, 1.21, 1.66],
  'apollo-lm': [1.55, 1.15, 3.3],
  euclid: [2.13, 2.57, -3.8],
  cassini: [2.01, 0.95, 2.7],
  huygens: [1.62, 1.25, 2.22],
  'space-shuttle': [2.6, 2.3, 2.18],
  'apollo-csm': [-1.85, 2.43, 2.37],
  jwst: [1.95, 1.47, 3.61],
  hubble: [-2.28, 2.75, 2.87],
  'osiris-rex': [1.1, 2.7, -2.45],
  dawn: [2.3, 2.5, -1.8],
  lucy: [0.28, 3.18, -1.79],
  insight: [-0.24, 2.07, 2.63],
  rosetta: [1.83, 1.87, -1.65],
  'venus-express': [1.5, 1.65, 1.58],
  shenzhou: [1.34, 2.12, 3.51],
  tianzhou: [1.67, 2.1, 4.6],
  'tiangong-2': [-1.85, 2.65, 4.6],
  iss: [0.72, 1.32, 3.32],
  tiangong: [0.65, 2.9, 2.2],
  mro: [0.84, 1.87, 2.27],
  'tianwen-2': [1.86, 1.99, 2.26],
  bepicolombo: [-2.2, -3.6, 2.5],
  lro: [-1.36, 2.66, 2.08],
  ladee: [1.15, 0.76, 2.22],
  'queqiao-2': [1.42, 1.78, 2.31],
  odyssey: [1.94, 1.21, 2.91],
  'lageos-1': [1.47, 1.66, 1.18],
  'voyager-1': [1.26, 1.41, 2.44],
  galileo: [-2.11, 1.07, 1.24],
}
const empty = { ready: false, error: '', parts: [] as string[], triangles: 0 }
const noop = () => {}

export function useVehicleScene(
  host: RefObject<HTMLDivElement | null>,
  vehicle: Vehicle,
  view: ModelViewState,
  onSelect: (id: string) => void,
) {
  const state = useRef(view),
    select = useRef(onSelect)
  state.current = view
  select.current = onSelect
  const [status, setStatus] = useState(empty)
  const api = useRef({
    fit: noop,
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
    if (!el || !vehicle.model) return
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
    const built = buildVehicleModel(vehicle, plane)
    const cabin = cabinFor(vehicle.id)
    // The exterior softboxes are too far away for a narrow utility aisle.
    // Hold the number of lights constant within one model so that entering
    // or leaving a cabin does not cause a material recompile.
    const lightPlan = scene.children
      .filter((o): o is THREE.Light => o instanceof THREE.Light)
      .map((lamp) => ({
        lamp,
        outside: lamp.intensity,
        inside: lamp.intensity * 0.105,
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
        lamp.position.add(built.root.position)
        scene.add(lamp)
        lightPlan.push({ lamp, outside: 0, inside: 1.23 })
      }
    }
    scene.add(built.root)
    const samples = measureMeshes(built)
    const cap =
      vehicle.id === 'dragon-2'
        ? samples.filter((s) => s.part.id === 'nose')
        : []
    let hinge = 105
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
      for (const sample of samples) {
        if (sample.part.group.visible)
          bounds.union(
            box.copy(sample.bounds).translate(sample.part.group.position),
          )
      }
      return bounds.isEmpty() ? baseBounds : bounds
    }
    const startDirection = () => {
      if (vehicle.id === 'mercury') {
        switch (state.current.selected) {
          case 'crew':
            return new THREE.Vector3(2.48, 1.52, 2.37)
          case 'cabin':
            return new THREE.Vector3(1.67, 1.01, 2.75)
          case 'heatshield':
            return new THREE.Vector3(1.46, -2.14, 2.47)
          case 'propulsion':
            return new THREE.Vector3(0.6, -3.18, 0.8)
          case 'avionics':
            return new THREE.Vector3(1.12, -1.36, 2.83)
          case 'service':
            return new THREE.Vector3(0.93, 1.33, 2.71)
          case 'rcs':
            return new THREE.Vector3(1.24, 0.89, 2.68)
          case 'periscope':
            return new THREE.Vector3(1.4, -0.91, -2.28)
        }
      }
      if (vehicle.id === 'gaia') {
        switch (state.current.selected) {
          case 'focal-plane':
            return new THREE.Vector3(0, 0, 3.5)
          case 'primary-p':
            return new THREE.Vector3(-0.801253812691, 0, 0.59832460057)
          case 'primary-f':
            return new THREE.Vector3(0.801253812691, 0, 0.59832460057)
          case 'phased-array':
            return new THREE.Vector3(0.4, -3.13, 0.5)
          case 'solar':
            return new THREE.Vector3(-0.88, -3.26, 1.27)
          case 'sunshield':
            return new THREE.Vector3(1.97, 3, 2.54)
          case 'optical-bench':
            return new THREE.Vector3(0.56, 3.62, 0.81)
          case 'bus':
            return new THREE.Vector3(1.4, -1.7, 2.03)
        }
      }
      if (vehicle.id === 'gemini') {
        switch (state.current.selected) {
          case 'crew':
            return new THREE.Vector3(1.09, 1.55, 3.04)
          case 'cabin':
            return new THREE.Vector3(0.79, -1.25, 2.61)
          case 'service':
            return new THREE.Vector3(-0.68, -2.99, 1.74)
          case 'retro':
            return new THREE.Vector3(1.55, -3.33, 0.82)
          case 'propulsion':
            return new THREE.Vector3(-1.93, -2.72, 1.08)
          case 'oams-8':
            return new THREE.Vector3(-3.27, -1.32, -1.74)
          case 'docking':
            return new THREE.Vector3(1.23, 3.53, 1.5)
          case 'heatshield':
            return new THREE.Vector3(0.8, -2.8, 0.38)
          case 'avionics':
            return new THREE.Vector3(1.41, 1.15, -2.91)
          case 'rcs':
            return new THREE.Vector3(0.95, 1.08, 2.4)
          case 'eva':
            return new THREE.Vector3(0.34, -3.45, 0.83)
        }
      }
      if (vehicle.id === 'juno') {
        switch (state.current.selected) {
          case 'junocam':
            return new THREE.Vector3(-3, 0.8, 0.5)
          case 'junocam-ccd':
            return new THREE.Vector3(-3, 0.8, 0.5)
          case 'mag':
            return new THREE.Vector3(0.4, -2.9, 1.6)
          case 'asc':
            return new THREE.Vector3(0.4, -2.9, 1.6)
          case 'mwr':
            return new THREE.Vector3(1.7, 1.2, 2.6)
        }
      }
      if (vehicle.id === 'starliner') {
        switch (state.current.selected) {
          case 'crew':
            return new THREE.Vector3(-1.54, 1, 2.48)
          case 'service':
            return new THREE.Vector3(2, 0.34, 1.6)
          case 'solar':
            return new THREE.Vector3(0.5, -3, 0.95)
          case 'propulsion':
            return new THREE.Vector3(-1.62, -1.83, 1.7)
          case 'escape':
            return new THREE.Vector3(0.28, -3, 0.57)
          case 'docking':
            return new THREE.Vector3(1.8, 3.8, 0.85)
          case 'heatshield':
            return new THREE.Vector3(1.2, -2, 0.7)
          case 'avionics':
            return new THREE.Vector3(-1.5, 1.2, 1.08)
          case 'cabin':
            return new THREE.Vector3(1.9, 1.7, 2.31)
        }
      }
      if (vehicle.id === 'dragon-2') {
        switch (state.current.selected) {
          case 'crew':
            return new THREE.Vector3(-1.3, 0.62, 2.14)
          case 'service':
            return new THREE.Vector3(1.25, 0.77, -2.83)
          case 'heatshield':
            return new THREE.Vector3(1.09, -3, 1.43)
          case 'docking':
            return new THREE.Vector3(1.1, 3, 0.5)
          case 'propulsion':
            return new THREE.Vector3(1.9, 0.75, 2.51)
          case 'avionics':
            return new THREE.Vector3(1.58, 0.51, 3.32)
          case 'cabin':
            return new THREE.Vector3(-1.3, 1.58, 2.33)
          case 'escape':
            return new THREE.Vector3(-1.7, 0.62, 2.12)
          case 'nose':
            return new THREE.Vector3(1.6, 3, 1.34)
        }
      }
      if (vehicle.id === 'mars-express') {
        switch (state.current.selected) {
          case 'bus':
            return new THREE.Vector3(1.38, 1.84, -2.62)
          case 'solar':
          case 'hga':
          case 'relay':
            return new THREE.Vector3(1.11, -1.55, -2.92)
          case 'hrsc':
          case 'hrsc-src':
            return new THREE.Vector3(0.29, 3.8, 0.55)
          case 'hrsc-ccd':
            return new THREE.Vector3(0, 3.8, 0.001)
          case 'payload':
          case 'omega':
          case 'pfs':
          case 'spicam':
          case 'vmc':
            return new THREE.Vector3(-0.7, 3.18, 1.06)
          case 'propulsion':
          case 'adcs':
          case 'tanks':
            return new THREE.Vector3(1.63, -2.34, 1.26)
          case 'radar-box':
          case 'marsis-dipole':
          case 'marsis-monopole':
            return new THREE.Vector3(3.26, -0.93, 0.84)
        }
      }
      if (vehicle.id === 'orion') {
        switch (state.current.selected) {
          case 'crew':
            return new THREE.Vector3(-1.2, 0.84, 2.35)
          case 'docking':
            return new THREE.Vector3(0.75, 3, 1.19)
          case 'heatshield':
            return new THREE.Vector3(0.69, -3.2, 1.35)
          case 'service':
            return new THREE.Vector3(-1.04, 0.5, 2.6)
          case 'solar':
            return new THREE.Vector3(-2.9, 4.55, 0)
          case 'propulsion':
            return new THREE.Vector3(1.21, -1.94, 2.3)
          case 'tanks':
            return new THREE.Vector3(1.55, 1.44, 2.63)
          case 'cabin':
            return new THREE.Vector3(1.34, 0.62, 2.41)
          case 'cameras':
            return new THREE.Vector3(-1.83, 2.24, 1.12)
        }
      }
      if (vehicle.id === 'apollo-lm') {
        switch (state.current.selected) {
          case 'crew':
            return new THREE.Vector3(-1.22, 1.43, -3.1)
          case 'engine':
            return new THREE.Vector3(1.2, 1.3, 2.95)
          case 'stage-1':
            return new THREE.Vector3(1.6, 0.52, -3.4)
          case 'stage-2':
            return new THREE.Vector3(1.48, 0.84, 2.84)
          case 'legs':
            return new THREE.Vector3(-1.5, 0.55, 3)
          case 'docking':
            return new THREE.Vector3(0.73, 2.8, 1.55)
          case 'rcs':
            return new THREE.Vector3(1.36, 1.03, 3.31)
          case 'communications':
            return new THREE.Vector3(-1.48, 1.93, 2.94)
          case 'experiments':
            return new THREE.Vector3(-1.5, 0.35, 3.34)
        }
      }
      if (vehicle.id === 'euclid') {
        switch (state.current.selected) {
          case 'instruments':
          case 'frame':
          case 'secondary':
            return new THREE.Vector3(2.73, 2.8, -2.18)
          case 'relays':
          case 'dichroic':
          case 'vis-fold':
            return new THREE.Vector3(1.3, -3.8, -2.75)
          case 'vis':
          case 'fgs':
            return new THREE.Vector3(-3.8, -0.46, -1.4)
          case 'nisp-filters':
          case 'nisp-array':
          case 'nisp-grisms':
            return new THREE.Vector3(-2.1, 0.5, 3.1)
          case 'nisp':
            return new THREE.Vector3(-3.48, -1.8, -2.25)
          case 'solar':
          case 'antenna':
            return new THREE.Vector3(-2.36, 0.62, 3.38)
        }
      }
      if (vehicle.id === 'huygens' && state.current.selected === 'disr')
        return new THREE.Vector3(0.77, -0.98, 1.39)
      if (vehicle.id === 'space-shuttle') {
        switch (state.current.selected) {
          case 'crew':
            return new THREE.Vector3(1.35, 1.15, 3.04)
          case 'payload':
            return new THREE.Vector3(1.81, 2.86, -1.87)
          case 'propulsion':
          case 'engine':
            return new THREE.Vector3(-1.18, 1.14, -3.15)
          case 'heatshield':
            return new THREE.Vector3(1.7, -2.85, 1.72)
          case 'frame':
            return new THREE.Vector3(2.8, 2.89, -1.94)
          case 'forward-rcs':
            return new THREE.Vector3(1.3, 1.15, 2.7)
        }
      }
      if (vehicle.id === 'apollo-csm') {
        switch (state.current.selected) {
          case 'crew':
            return new THREE.Vector3(-1.14, 1.21, 2.68)
          case 'heatshield':
            return new THREE.Vector3(0.85, -1.7, 2.42)
          case 'docking':
            return new THREE.Vector3(-1.89, 2.74, 1.86)
          case 'service':
            return new THREE.Vector3(-2.62, 1.54, 1.94)
          case 'propulsion':
            return new THREE.Vector3(1.54, -1.75, 2.43)
          case 'sm-rcs':
            return new THREE.Vector3(-1.51, 1.26, 2.61)
          case 'antenna':
            return new THREE.Vector3(-1.71, 3.27, 1.17)
          case 'equipment':
            return new THREE.Vector3(-2.2, 1.43, -2.82)
        }
      }
      if (vehicle.id === 'jwst') {
        const part = state.current.selected
        if (
          ['solar', 'body', 'avionics', 'antenna', 'propulsion'].includes(part)
        )
          return new THREE.Vector3(1.81, -3.32, 2.44)
        if (['nircam', 'nirspec', 'miri', 'niriss'].includes(part))
          return new THREE.Vector3(0.45, 0.08, 3.91)
        if (['aft-optics', 'aos'].includes(part))
          return new THREE.Vector3(2.37, 0.66, 1.14)
        if (['radiators', 'backplane', 'trim'].includes(part))
          return new THREE.Vector3(3.67, 1.18, -2.84)
        if (['heatshield', 'spreaders'].includes(part))
          return new THREE.Vector3(3.8, 0.65, 1.96)
        if (['wing-v2-plus', 'wing-v2-minus'].includes(part))
          return new THREE.Vector3(0.81, 1.34, -2.14)
      }
      if (vehicle.id === 'hubble') {
        const part = state.current.selected
        if (part === 'solar') return new THREE.Vector3(-3.43, 1.22, 0.71)
        if (part === 'wfc3') return new THREE.Vector3(2.9, 1.8, 1.49)
        if (['cos', 'stis', 'acs', 'nicmos', 'fps', 'scm'].includes(part))
          return new THREE.Vector3(1.12, -3.57, 1.03)
        if (['trackers', 'aft-shroud'].includes(part))
          return new THREE.Vector3(3.87, -1.84, 1.37)
        if (['instruments', 'frame'].includes(part))
          return new THREE.Vector3(2.2, 1.5, 1.33)
      }
      if (vehicle.id === 'voyager-1' && state.current.selected === 'record')
        return new THREE.Vector3(-0.81, 0.42, 0.94)
      if (
        vehicle.id === 'osiris-rex' &&
        state.current.selected === 'tagsam-head'
      )
        return new THREE.Vector3(1.3, -1.5, -2)
      if (vehicle.id === 'dawn' && state.current.selected === 'ion-thrusters')
        return new THREE.Vector3(1.6, 0.18, 3.4)
      if (vehicle.id === 'lucy') {
        const part = state.current.selected
        if (['pointing-platform', 'llorri', 'ltes', 'ttcam'].includes(part))
          return new THREE.Vector3(0.21, 1.1, -2.16)
        if (part === 'lralph') return new THREE.Vector3(1.52, 1.7, -1.65)
        if (part === 'propulsion' || part === 'avionics')
          return new THREE.Vector3(0.87, -1.88, 1.21)
      }
      if (vehicle.id === 'insight') {
        const part = state.current.selected
        if (part === 'ida' || part === 'cameras')
          return new THREE.Vector3(-2.1, 0.76, 1.14)
        if (part === 'seis' || part === 'wts')
          return new THREE.Vector3(-0.77, 1.16, 2.07)
        if (part === 'hp3') return new THREE.Vector3(-1.94, 0.86, 0.124)
        if (part === 'apss' || part === 'rise')
          return new THREE.Vector3(0.27, 2.37, 1.24)
        if (part === 'rad') return new THREE.Vector3(-0.47, -1.39, -1.86)
        if (part === 'propulsion' || part === 'equipment')
          return new THREE.Vector3(-0.85, -1.43, 1.83)
      }
      if (vehicle.id === 'shenzhou') {
        const { hidden, selected } = state.current
        if (selected === 'docking' || selected === 'sensors')
          return new THREE.Vector3(0.53, 3.12, 0.94)
        if (selected === 'propulsion' || selected === 'heatshield')
          return new THREE.Vector3(0.64, -2.41, 1.03)
        if (selected === 'seats') return new THREE.Vector3(0.05, 1.2, 0.4)
        if (selected === 'recovery' || hidden.includes('service'))
          return new THREE.Vector3(1.14, 0.63, -2.1)
      }
      if (vehicle.id === 'bepicolombo') {
        const { hidden, selected } = state.current
        if (selected === 'science' || selected === 'propulsion')
          return new THREE.Vector3(-0.62, -2.9, 0.77)
        if (hidden.includes('body') || selected === 'mio-antenna')
          return new THREE.Vector3(1.34, 1.05, 3)
        if (
          hidden.includes('service') ||
          ['payload', 'heatshield', 'mpo-solar', 'mpo-mag', 'antenna'].includes(
            selected,
          )
        )
          return new THREE.Vector3(-1.55, 2.46, 1.83)
      }
      if (vehicle.id === 'tiangong-2' || vehicle.id === 'tianzhou') {
        const part = state.current.selected
        if (part === 'scintillator') return new THREE.Vector3(1.38, -0.88, 1.24)
        if (part === 'docking' || part === 'avionics')
          return new THREE.Vector3(0.87, 3, 1.5)
        if (part === 'propulsion') return new THREE.Vector3(0.51, -2.4, 0.93)
        if (part === 'payload' && vehicle.id === 'tiangong-2')
          return new THREE.Vector3(-0.5, 0.73, -2)
      }
      if (vehicle.id === 'mro') {
        const selected = state.current.selected
        if (selected === 'sharad')
          return new THREE.Vector3(...viewDirections.rear)
        if (selected === 'antenna' || selected.startsWith('solar'))
          return new THREE.Vector3(0.26, 3, 0.67)
        if (
          ['hirise', 'relay', 'crism', 'instruments', 'mcs'].includes(selected)
        )
          return new THREE.Vector3(0.17, 0.47, 3)
      }
      if (
        vehicle.id === 'tianwen-2' &&
        ['hga', 'propulsion'].includes(state.current.selected)
      )
        return new THREE.Vector3(-0.96, -1.32, -2.62)
      return new THREE.Vector3(...(views[vehicle.id] || viewDirections.iso))
    }
    const fit = (
      direction = camera.position.clone().sub(controls.target),
      target?: string,
    ) => {
      place()
      if (direction.lengthSq() < 0.001) direction = startDirection()
      const relevant = samples.filter((sample) =>
        target ? sample.part.id === target : measureVisible(sample),
      )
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
      preset: (preset, part) => {
        focus = part ? { part, owner: state.current.selected } : undefined
        fit(
          preset === 'iso'
            ? startDirection()
            : vehicle.id === 'rosetta' && preset === 'rear-quarter'
              ? part
                ? new THREE.Vector3(0.55, -0.96, -2.48)
                : startDirection()
              : new THREE.Vector3(...viewDirections[preset]),
          currentTarget(),
        )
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
      for (const mesh of built.meshes) {
        const material = mesh.material as THREE.MeshStandardMaterial
        const external = !!material.userData.external
        const chosen = mesh.userData.partId === s.selected
        mesh.visible =
          s.mode !== 'internal' || !external || (chosen && s.isolated)
        const transparent =
          s.mode === 'xray' && external && !s.isolated && !chosen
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
        material.emissiveIntensity = glow ? 1.4 : mark ? 0.39 : 0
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
        const style = [s.mode, s.edges, s.selected, s.isolated, !!s.cabin].join(
          '/',
        )
        if (style !== lastStyle) {
          applyStyle(s)
          lastStyle = style
        }
        const arrangement = [
          s.explode,
          s.explodeOnly,
          s.noseDegrees,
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
    fit(startDirection())
    resize()
    setStatus({
      ready: true,
      error: '',
      parts: built.parts.map((p) => p.id),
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
        preset: noop,
        projection: noop,
        snapshot: noop,
        invalidate: noop,
      }
    }
  }, [vehicle, host])
  return { ...status, api }
}
