import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { assetUrl } from '../../assetUrl'
import { type XYZ, type WebbTrace } from './index'
import { fromSky, type PathView } from './path'
import SidePath from './SidePath'
const v = (p: XYZ) => new T.Vector3(...p)
const up = new T.Vector3(0, 1, 0)
const optics = [
  'frame',
  'instruments',
  'wing-v2-plus',
  'wing-v2-minus',
  'aft-optics',
]
function release(node: T.Object3D) {
  const materials = new Set<T.Material>(),
    shapes = new Set<T.BufferGeometry>()
  node.traverse((o) => {
    if (o instanceof T.Mesh || o instanceof T.Line) {
      for (const m of [o.material].flat()) materials.add(m)
      shapes.add(o.geometry)
    }
  })
  for (const m of materials) m.dispose()
  for (const g of shapes) g.dispose()
}
function draw(props: PathView) {
  const group = new T.Group()
  const rear = props.s.camera === 'rear'
  const thickness = rear ? 0.006 : 0.014
  const white = new T.MeshBasicMaterial({ color: '#ecffff', toneMapped: false })
  const light = new T.MeshBasicMaterial({ color: '#52f6fb', toneMapped: false })
  const sky = new T.MeshBasicMaterial({ color: '#f4ffff', toneMapped: false })
  const guide = new T.LineBasicMaterial({
    color: '#ffbd6e',
    transparent: true,
    opacity: 0.32,
    depthWrite: false,
    toneMapped: false,
  })
  const rod = new T.CylinderGeometry(1, 1, 1, 10)
  const bead = new T.SphereGeometry(thickness * 2.4, 16, 10)
  function emit(ray: WebbTrace, focus: boolean) {
    const first = fromSky(ray)
    if (!first) return
    // In the rear close-up start at the secondary. The incoming paths
    // and primary-to-secondary legs would float without the primary.
    const cut = rear && ray.path.length >= 2
    const p = (cut ? ray.path.slice(1) : [first, ...ray.path]).map(v)
    if (!focus) {
      if (p.length < 2) return
      const path = new T.Line(new T.BufferGeometry().setFromPoints(p), guide)
      group.add(path)
      return
    }
    for (let i = 1; i < p.length; i++) {
      const a = p[i - 1],
        b = p[i]
      const line = new T.Mesh(rod, i === 1 && !cut ? sky : light)
      line.position.lerpVectors(a, b, 0.5)
      line.scale.set(thickness, a.distanceTo(b), thickness)
      line.quaternion.setFromUnitVectors(up, b.clone().sub(a).normalize())
      const point = new T.Mesh(bead, white)
      point.position.copy(b)
      group.add(line, point)
    }
    if (ray.missPoint) {
      const shape = new T.BufferGeometry().setFromPoints([
        p[p.length - 1],
        v(ray.missPoint),
      ])
      const dot = new T.Mesh(
        bead,
        new T.MeshBasicMaterial({ color: '#ff673e', toneMapped: false }),
      )
      dot.scale.setScalar(1.5)
      dot.position.copy(v(ray.missPoint))
      group.add(
        dot,
        new T.Line(
          shape,
          new T.LineDashedMaterial({
            color: '#ff614c',
            dashSize: thickness * 5,
            gapSize: thickness * 3,
          }),
        ).computeLineDistances(),
      )
    }
  }
  if (props.s.beam) for (const ray of props.rays) emit(ray, false)
  emit(props.ray, true)
  return group
}
function assemble(
  canvas: HTMLCanvasElement,
  renderer: T.WebGLRenderer,
  telescope: T.Object3D,
  latest: () => PathView,
) {
  const scene = new T.Scene()
  telescope.position.set(0, 0, 0)
  telescope.scale.setScalar(1 / 0.345)
  scene.add(telescope)
  const parts: T.Mesh[] = []
  telescope.traverse((o) => {
    if (!(o instanceof T.Mesh)) return
    const id = o.userData.partId
    o.visible = optics.includes(id)
    if (o.visible) parts.push(o)
  })
  const camera = new T.OrthographicCamera(-6, 6, 4, -4, 0.05, 65)
  const orbit = new OrbitControls(camera, canvas)
  orbit.enablePan = false
  orbit.minZoom = 0.55
  orbit.maxZoom = 6
  const env = new RoomEnvironment()
  const gen = new T.PMREMGenerator(renderer)
  const studio = gen.fromScene(env, 0.03)
  gen.dispose()
  env.dispose()
  scene.environment = studio.texture
  scene.environmentIntensity = 0.69
  const key = new T.DirectionalLight('#fff0cf', 2.15),
    edge = new T.DirectionalLight('#84c6ff', 2.25)
  key.position.set(3, 5, 7)
  edge.position.set(-6, -3, -2)
  scene.add(key, edge, new T.HemisphereLight('#c5ddfa', '#8ea3b8', 0.62))
  const mark = new T.MeshBasicMaterial({
    color: '#42dcea',
    transparent: true,
    opacity: 0.4,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  })
  const active = new T.Mesh(new T.BufferGeometry(), mark)
  active.visible = false
  const plane = new T.Mesh(
    new T.PlaneGeometry(0.85, 0.85),
    new T.MeshBasicMaterial({
      color: '#7ba4c4',
      transparent: true,
      opacity: 0.17,
      side: T.DoubleSide,
      depthWrite: false,
    }),
  )
  const outline = new T.LineSegments(
    new T.EdgesGeometry(plane.geometry),
    new T.LineBasicMaterial({ color: '#7692ad' }),
  )
  plane.position.set(0, -0.31, -1.96)
  plane.add(outline)
  scene.add(plane)
  let tracks = new T.Group(),
    old = ''
  const render = () => renderer.render(scene, camera)
  function resize() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight
    if (!h || !w) return
    renderer.setSize(w, h, false)
    const aspect = w / h
    const half =
      latest().s.camera === 'rear'
        ? Math.max(0.95, 1.89 / aspect)
        : Math.max(3.9, 5.8 / aspect)
    camera.left = -half * aspect
    camera.right = half * aspect
    camera.top = half
    camera.bottom = -half
    camera.updateProjectionMatrix()
    render()
  }
  function update() {
    const props = latest(),
      rear = props.s.camera === 'rear'
    active.removeFromParent()
    active.visible = false
    for (const part of parts) {
      const id = part.userData.partId
      part.visible = !rear || id === 'aft-optics'
      if (
        part.userData.feature === 'primary-mirror-segment' &&
        part.userData.segment === props.ray.segment &&
        !rear
      ) {
        active.geometry = part.geometry
        active.visible = true
        part.add(active)
      }
    }
    const k = props.s.camera + '_' + props.reset
    if (k !== old) {
      const dir = rear
        ? new T.Vector3(2.25, 0.74, 0.2)
        : new T.Vector3(1.76, 0.74, 1.03)
      orbit.target.set(0, rear ? -0.09 : 0, rear ? -0.46 : 2.28)
      camera.position.copy(orbit.target).add(dir.setLength(15))
      camera.zoom = 1
      orbit.update()
      old = k
    }
    scene.remove(tracks)
    release(tracks)
    tracks = draw(props)
    scene.add(tracks)
    resize()
  }
  const observer = new ResizeObserver(resize)
  observer.observe(canvas)
  orbit.addEventListener('change', render)
  return {
    update,
    dispose() {
      observer.disconnect()
      orbit.removeEventListener('change', render)
      orbit.dispose()
      active.removeFromParent()
      mark.dispose()
      studio.dispose()
      release(scene)
    },
  }
}
export default function WebbScene(props: PathView) {
  const element = useRef<HTMLCanvasElement>(null),
    p = useRef(props)
  const api = useRef<ReturnType<typeof assemble> | null>(null)
  const [stage, show] = useState('loading')
  const [attempt, retry] = useState(0)
  useLayoutEffect(() => {
    p.current = props
    api.current?.update()
  }, [props])
  useEffect(() => {
    let live = true,
      renderer: T.WebGLRenderer
    const canvas = element.current!
    const fail = () => {
      if (live) show('failed')
    }
    const lost = (e: Event) => {
      e.preventDefault()
      fail()
    }
    show('loading')
    try {
      renderer = new T.WebGLRenderer({
        canvas,
        alpha: true,
        antialias: true,
        powerPreference: 'high-performance',
      })
      renderer.setPixelRatio(Math.min(devicePixelRatio, 1.9))
      renderer.toneMapping = T.ACESFilmicToneMapping
      renderer.toneMappingExposure = 1.03
    } catch {
      fail()
      return
    }
    canvas.addEventListener('webglcontextlost', lost)
    new GLTFLoader()
      .loadAsync(assetUrl('/models/jwst.glb'))
      .then(({ scene }) => {
        if (!live) {
          release(scene)
          return
        }
        api.current = assemble(
          canvas,
          renderer,
          scene.children[0],
          () => p.current,
        )
        api.current.update()
        show('ready')
      })
      .catch(fail)
    return () => {
      live = false
      api.current?.dispose()
      api.current = null
      canvas.removeEventListener('webglcontextlost', lost)
      renderer.dispose()
    }
  }, [attempt])
  return (
    <>
      <canvas
        key={attempt}
        className="wb-gl"
        ref={element}
        hidden={stage !== 'ready'}
        role="img"
        aria-label="韦布望远镜光线三维追迹，拖动查看，滚轮缩放"
      />
      {stage !== 'ready' && (
        <>
          <SidePath {...props} />
          <div role="status" className="wb-glmsg">
            {stage === 'loading' ? (
              '装配三维光路…'
            ) : (
              <>
                三维不可用，已切至侧投影。
                <button onClick={() => retry((v) => v + 1)}>重试</button>
              </>
            )}
          </div>
        </>
      )}
    </>
  )
}
