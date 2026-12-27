// No browser or WebGL needed. Use real Three cameras, OrbitControls, framing,
// ray casting and the viewer's event handlers; stub only the surrounding UI.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import ts from 'typescript'
import { loadTypeScript } from './load-typescript.mjs'

const native = createRequire(import.meta.url)
const source = file => loadTypeScript('src/' + file + '.ts')
const { cameraKey, stepCamera } = source('modelKeyboard')
const { initialModelView, viewDirections } = source('modelView')
const near = (a, b, tolerance = 1e-8) =>
  assert(Math.abs(a - b) < tolerance, a + ' vs ' + b)
const deg = THREE.MathUtils.radToDeg

for (const key of ['Escape', 'Tab', 'PageUp', ' ', 'k', 'Enter']) {
  assert.equal(cameraKey({ key }), undefined)
}
for (const guard of ['ctrlKey', 'metaKey', 'altKey', 'isComposing', 'defaultPrevented']) {
  for (const key of ['ArrowLeft', 'Home', '+', '-']) {
    assert.equal(cameraKey({ key, [guard]: true }), undefined)
  }
}
assert.equal(cameraKey({ key: '=' }), '+')
assert.equal(cameraKey({ key: '+', shiftKey: true }), '+')
assert.equal(cameraKey({ key: 'ArrowDown', repeat: true }), 'ArrowDown')

// The same projected scale change in both modes. Verify screen-relative
// direction for every preset, including ±Y with -Z at the top of the image.
for (const camera of [
  new THREE.PerspectiveCamera(35, 1, 0.001, 500),
  new THREE.OrthographicCamera(-5, 5, 5, -5, 0.001, 500),
]) {
  const controls = new OrbitControls(camera)
  const target = new THREE.Vector3(12, -7, 1.75)
  controls.target.copy(target)
  controls.minDistance = 0.065
  controls.maxDistance = 120
  controls.minZoom = 0.1
  controls.maxZoom = 40
  const offset = () => camera.position.clone().sub(target)
  function step(key, fine) {
    stepCamera(camera, controls, key, fine)
    controls.update()
    camera.updateMatrixWorld()
    near(controls.target.distanceTo(target), 0)
    assert(camera.position.toArray().every(Number.isFinite))
    assert(camera.projectionMatrix.elements.every(Number.isFinite))
    const p = target.clone().project(camera)
    near(p.x, 0, 1e-6)
    near(p.y, 0, 1e-6)
  }
  for (const direction of Object.values(viewDirections)) {
    const eye = new THREE.Vector3(...direction).normalize()
    if (Math.abs(eye.y) > 0.999) camera.up.set(0, 0, -1)
    else camera.up.set(0, 1, 0)
    camera.position.copy(target).addScaledVector(eye, 12)
    controls.update()
    camera.updateMatrixWorld()
    const before = offset()
    const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0)
    const up = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1)
    step('ArrowRight')
    assert(offset().dot(right) > 0.9)
    near(offset().length(), 12)
    step('ArrowLeft')
    near(offset().distanceTo(before), 0, 2e-5)
    step('ArrowUp', true)
    assert(offset().dot(up) > 0.2)
    near(deg(before.angleTo(offset())), 1, 0.0001)
    step('ArrowDown', true)
    near(offset().distanceTo(before), 0, 2e-5)
  }
  // Use the on-screen X/Y only, independent of each camera's depth convention.
  const width = () => {
    const point = target.clone().add(new THREE.Vector3(1, 0, 0)).project(camera)
    return Math.hypot(point.x, point.y)
  }
  camera.up.set(0, 1, 0)
  camera.position.copy(target).add(new THREE.Vector3(0, 0, 12))
  controls.update()
  camera.updateMatrixWorld()
  const size = width()
  step('+')
  near(width() / size, 1.15)
  step('-')
  near(width(), size)
  for (let i = 0; i < 85; i++) step('+')
  near(camera.isOrthographicCamera ? camera.zoom : offset().length(),
    camera.isOrthographicCamera ? 40 : 0.065)
  for (let i = 0; i < 100; i++) step('-')
  near(camera.isOrthographicCamera ? camera.zoom : offset().length(),
    camera.isOrthographicCamera ? 0.1 : 120)
  for (let i = 0; i < 40; i++) step('ArrowUp')
  for (let i = 0; i < 50; i++) step('ArrowDown')
}

// Run the actual hook with a single box and a no-op renderer. No GPU, live
// history, storage or DOM is read. Render-time closures see updated refs.
function compile(file) {
  const text = readFileSync('src/' + file, 'utf8')
  const { outputText } = ts.transpileModule(text, { fileName: file, compilerOptions: {
    module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX,
  } })
  return (bindings, globals = {}) => {
    const exp = {}
    const resolve = id => bindings[id] ?? (id.endsWith('.css') ? {}
      : id.startsWith('./') ? source(id.slice(2)) : native(id))
    new Function('require', 'exports', ...Object.keys(globals), outputText)(
      resolve, exp, ...Object.values(globals),
    )
    return exp
  }
}
const sceneModule = compile('useVehicleScene.ts')
const noop = () => {}
const fixture = { id: 'fixture', name: 'Test', model: { parts: [{ id: 'body' }] } }
const bounds = () => ({ left: 0, top: 0, bottom: 600, width: 800, height: 600 })
const assembleVehicle = () => {
  const root = new THREE.Group()
  const material = new THREE.MeshStandardMaterial()
  const part = { group: new THREE.Group(), id: 'body',
    base: new THREE.Vector3(4, -1, 3), direction: new THREE.Vector3(1, 0, 0) }
  part.group.position.copy(part.base)
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 2, 1), material)
  mesh.userData.partId = part.id
  part.group.add(mesh)
  root.add(part.group)
  return { root, parts: [part], meshes: [mesh], materials: [material] }
}
async function mount(mode) {
  const canvas = Object.assign(new EventTarget(), {
    getBoundingClientRect: bounds, setAttribute: noop, remove: noop,
  })
  const host = { current: {
    appendChild: noop, closest: () => null, clientWidth: 800, clientHeight: 600,
    getBoundingClientRect: bounds,
  } }
  let controls, frame, index = 0
  const selected = [], effects = [], slots = []
  const hooks = {
    useRef(current) { return slots[index++] ??= { current } },
    useState(value) {
      const n = index++
      return [slots[n] ??= value, v => {
        slots[n] = typeof v === 'function' ? v(slots[n]) : v
      }]
    },
    useEffect(fn) { effects.push(fn) },
  }
  const bundle = {
    peek: () => mode === 'offline' ? undefined : assembleVehicle,
    load: () => Promise.reject(new Error('offline')),
  }
  class Renderer {
    constructor() { if (mode === 'no-webgl') throw new Error('No WebGL') }
    domElement = canvas
    setSize() {}
    setPixelRatio() {}
    render(scene, camera) { scene.updateMatrixWorld(); camera.updateMatrixWorld() }
    dispose() {}
  }
  class Controller extends OrbitControls {
    constructor(camera) { super(camera); controls = this }
    dispose() {}
  }
  const { useVehicleScene } = sceneModule({
    react: hooks,
    three: { ...THREE, WebGLRenderer: Renderer },
    'three/addons/controls/OrbitControls.js': { OrbitControls: Controller },
    './modelGeometry': { assembleVehicle },
    './modelRegistry': { assemblyFor: () => bundle },
    './modelCallouts': {
      visibleHit: source('modelCallouts').visibleHit,
      attachCallouts: () => ({ refresh: noop, remove: noop }),
    },
  }, {
    window: Object.assign(new EventTarget(), { devicePixelRatio: 1, innerHeight: 800 }),
    ResizeObserver: class { observe() {} disconnect() {} },
    requestAnimationFrame(fn) { frame = fn; return 1 },
    cancelAnimationFrame: noop,
  })
  const read = (state = initialModelView) => {
    index = 0
    return useVehicleScene(host, fixture, state, part => selected.push(part))
  }
  read()
  const cleanups = effects.map(fn => fn())
  await Promise.resolve()
  return {
    controls, canvas, selected, read,
    draw() { frame?.() },
    close() { cleanups.forEach(fn => fn?.()) },
  }
}
for (const mode of ['offline', 'no-webgl']) {
  const test = await mount(mode)
  const status = test.read()
  assert(!status.ready && status.error)
  assert.deepEqual(status.parts, ['body'])
  assert.equal(!!status.retry, mode === 'offline')
  assert.equal(test.controls, undefined)
  status.api.current.keyboard('Home')
  test.close()
}
const scene = await mount('ready')
const { controls, canvas, selected } = scene
const actions = scene.read().api.current
assert(scene.read().ready)
const fire = (type, args) => canvas.dispatchEvent(Object.assign(
  new Event(type, { cancelable: true }), args,
))
const tap = { button: 0, isPrimary: true, clientX: 400, clientY: 300 }
for (const ortho of [false, true]) {
  actions.projection(ortho)
  actions.preset('top', 'body')
  scene.draw()
  const camera = controls.object
  const old = camera.position.clone()
  actions.keyboard('ArrowRight', true)
  assert(camera.position.x > old.x)
  actions.keyboard('+')
  actions.keyboard('Home')
  scene.draw()
  near(camera.position.distanceTo(old), 0)
  near(camera.zoom, 1)
  near(controls.target.distanceTo(new THREE.Vector3(4, -1, 3)), 0)
}
actions.preset('front')
actions.keyboard('ArrowLeft')
actions.keyboard('Home')
scene.draw()
assert(controls.object.position.z > controls.target.z)
fire('pointerdown', tap)
fire('pointerup', tap)
fire('pointerdown', tap)
fire('pointerup', { ...tap, clientX: 417 })
fire('pointerdown', tap)
fire('pointerdown', { ...tap, isPrimary: false })
fire('pointerup', tap)
fire('pointerdown', tap)
fire('pointercancel', tap)
fire('pointerup', tap)
assert.deepEqual(selected, ['body'])
const before = controls.object.position.clone()
scene.read({ ...initialModelView, cabin: { depth: 0, pitch: 0, yaw: 0 } })
actions.keyboard('ArrowRight')
near(controls.object.position.distanceTo(before), 0)
scene.read()
fire('webglcontextlost')
assert(!scene.read().ready)
actions.keyboard('ArrowRight')
near(controls.object.position.distanceTo(before), 0)
fire('webglcontextrestored')
assert(scene.read().ready)
actions.keyboard('ArrowRight')
assert(controls.object.position.distanceTo(before) > 0.05)
scene.close()

// Check the public viewer's actual JSX event boundaries. Synthetic callbacks
// here only render one tree; the lifecycle and camera are exercised above.
const vehicles = JSON.parse(readFileSync('research/vehicles.json', 'utf8'))
const hooks = {
  useState: initial => [typeof initial === 'function' ? initial() : initial, noop],
  useMemo: fn => fn(), useRef: current => ({ current }), useEffect: noop,
}
const cabin = compile('CabinView.tsx')({ react: hooks })
const received = []
let ready = true
const Viewer = compile('VehicleExplorer.tsx')({
  react: hooks,
  './CabinView': cabin,
  './ModelScaleNote': loadTypeScript('src/ModelScaleNote.tsx'),
  './AssetDownload': noop,
  './assetUrl': { assetUrl: filename => filename },
  './MediaContext': { useMediaViewer: () => noop },
  './useOptionalResource': { useOptionalResource: () => ({}) },
  './useVehicleScene': { useVehicleScene: (_, vehicle) => ({
    ready, error: ready ? '' : 'WebGL unavailable',
    parts: vehicle.model.parts.map(p => p.id), layers: { inner: [], outer: [] },
    triangles: 0, api: { current: { keyboard: (...args) => received.push(args) } },
  }) },
}).default
function tree(id, extra) {
  const nodes = []
  function visit(element) {
    if (Array.isArray(element)) return element.forEach(visit)
    if (!element?.props) return
    nodes.push(element)
    visit(element.props.children)
  }
  visit(Viewer({ vehicle: vehicles.find(v => v.id === id), onRead: noop, ...extra }))
  return nodes
}
const canvasProps = nodes => nodes.find(n => n.props.className === 'model-canvas').props
for (const id of ['iss', 'landsat-1', 'kepler', 'tess']) {
  const entry = tree(id).find(n => n.props.className === 'model-scale-link')
  assert.equal(entry.type, 'button')
  assert.equal(entry.props.type, 'button')
  assert.equal(typeof entry.props.onClick, 'function')
  const { modelScale, scaleLabel } = source('modelUnits')
  assert(entry.props.children.includes(scaleLabel(modelScale(id))))
}
const iss = tree('iss', {
  initialPart: 'irosa-2023', initialSpot: 'wing-1b', initialAssembly: 'power-2023',
})
const host = canvasProps(iss)
assert.equal(host.tabIndex, 0)
assert(iss.some(n => n.props.id && n.props.id === host['aria-describedby']))
const press = (key, target = host, shiftKey = false) => {
  let prevented = false
  host.onKeyDown({ target, currentTarget: host, nativeEvent: { key },
    shiftKey, preventDefault() { prevented = true } })
  return prevented
}
assert(!press('Enter', {}))
assert(!press('ArrowRight', {}))
assert(!press('Tab'))
assert(press('ArrowLeft', host, true))
assert(press('='))
assert(press('Home'))
assert.deepEqual(received, [['ArrowLeft', true], ['+', false], ['Home', false]])
const inside = tree('soyuz', { initialPart: 'cabin', initialCabin: '50,0,24.05' })
assert(canvasProps(inside).inert)
assert.equal(canvasProps(inside).onKeyDown, undefined)
const look = inside.find(n => n.type === cabin.CabinLook)
let moved
const cabinView = cabin.CabinLook({ ...look.props, change: pose => { moved = pose } })
cabinView.props.onKeyDown({ key: 'ArrowRight', preventDefault: noop })
near(moved.yaw, look.props.pose.yaw + 10)
ready = false
const modeled = vehicles.filter(v => v.model)
for (const { id } of modeled) {
  const fallback = tree(id)
  assert(canvasProps(fallback).inert, id)
  assert.equal(canvasProps(fallback).tabIndex, undefined)
  assert.equal(canvasProps(fallback).onKeyDown, undefined)
  assert(!fallback.some(n => n.props.id === 'model-camera-hint'), id)
  assert(fallback.some(n => n.props.src === '/models/' + id + '.webp'), id)
  assert(fallback.some(n => n.props.className === 'model-part-select'), id)
  assert(fallback.some(n => n.props.href === '/models/' + id + '.glb'), id)
}
console.log('PASS vehicle keyboard: 7 directions, two projections, zoom bounds, presets, click vs drag, multi-touch, cabin keys, offline/WebGL recovery and', modeled.length, 'fallback views.')
