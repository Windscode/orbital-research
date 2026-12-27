import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { assetUrl } from '../assetUrl'
import { getView, type Flight, type Lock, type Sample } from './tracking'
import type { Geometry, Matrix, V3 } from './imaging'
type Props = {
  g: Geometry
  flight: Flight
  s: Sample
  close: boolean
  lock: Lock
  reset: number
}
const vector = (v: V3) => new T.Vector3(...v)
const rot = (m: Matrix) =>
  new T.Matrix4().set(...m[0], 0, ...m[1], 0, ...m[2], 0, 0, 0, 0, 1)
function release(scene: T.Object3D) {
  const materials = new Set<T.Material>()
  scene.traverse((o) => {
    if (o instanceof T.Mesh || o instanceof T.Line || o instanceof T.Points) {
      o.geometry.dispose()
      for (const m of [o.material].flat()) materials.add(m)
    }
  })
  for (const m of materials) m.dispose()
}
function assemble(
  canvas: HTMLCanvasElement,
  renderer: T.WebGLRenderer,
  vehicle: T.Object3D,
  latest: () => Props,
) {
  const scene = new T.Scene()
  const bench = new T.Group()
  const pivot = new T.Vector3(0, -0.179, -3.224).multiplyScalar(0.42)
  vehicle.position.set(0, 0, 0) // undo the gallery's bounding-box centre
  scene.add(vehicle)
  bench.position.copy(pivot)
  vehicle.add(bench)
  vehicle.updateMatrixWorld(true)
  const parts: T.Mesh[] = []
  vehicle.traverse((o) => {
    if (!(o instanceof T.Mesh)) return
    o.visible = o.userData.layer !== 'internal'
    const kind = o.userData.partId
    if (
      ['llorri', 'ltes', 'lralph', 'ttcam'].includes(kind) ||
      (kind === 'pointing-platform' &&
        !/(?:-base|-azimuth-drive|-slip-band|-central-bearing)$/.test(o.name))
    )
      parts.push(o)
  })
  for (const mesh of parts) bench.attach(mesh)
  const camera = new T.OrthographicCamera(-5, 5, 4, -4, 0.01, 64)
  camera.up.set(0, 0.42, 0.9).normalize()
  const orbit = new OrbitControls(camera, canvas)
  orbit.enablePan = false
  orbit.minZoom = 0.4
  orbit.maxZoom = 5
  orbit.enableDamping = false
  const env = new RoomEnvironment()
  const gen = new T.PMREMGenerator(renderer)
  const light = gen.fromScene(env, 0.027)
  env.dispose()
  gen.dispose()
  scene.environment = light.texture
  scene.environmentIntensity = 0.67
  const key = new T.DirectionalLight('#ffeed9', 2.75),
    rim = new T.DirectionalLight('#a2ceff', 1.55)
  key.position.set(3, 7, -3)
  rim.position.set(-3, -4, 8)
  scene.add(key, rim, new T.HemisphereLight('#d9e9ff', '#a8bcc8', 0.65))
  const { g, flight } = latest()
  const track = new T.Group()
  const base = new T.Vector3(0, 0, 1)
  const radius = 1.15
  const knots = Array.from({ length: 201 }, (_, i) =>
    vector(
      flight.sample(flight.start + ((flight.stop - flight.start) * i) / 200)
        .target,
    ).multiplyScalar(radius),
  )
  const curve = new T.Line(
    new T.BufferGeometry().setFromPoints(knots),
    new T.LineBasicMaterial({ color: '#859fb6', toneMapped: false }),
  )
  const dots = new T.Points(
    new T.BufferGeometry().setFromPoints(
      g.frames.map((f) =>
        vector(flight.sample(f.time).target).multiplyScalar(radius),
      ),
    ),
    new T.PointsMaterial({
      color: '#a2bdc9',
      size: 4 * renderer.getPixelRatio(),
      toneMapped: false,
      sizeAttenuation: false,
    }),
  )
  const arrow = new T.Group()
  const mat = new T.MeshBasicMaterial({ color: '#86f0da', toneMapped: false })
  const ray = new T.Mesh(new T.CylinderGeometry(0.009, 0.009, radius, 10), mat)
  ray.rotation.x = Math.PI / 2
  ray.position.z = radius / 2
  const tip = new T.Mesh(new T.ConeGeometry(0.052, 0.15, 14), mat)
  tip.rotation.x = Math.PI / 2
  tip.position.z = radius - 0.07
  arrow.add(ray, tip)
  const mark = new T.Mesh(
    new T.TorusGeometry(0.09, 0.011, 10, 40),
    new T.MeshBasicMaterial({ color: '#ff9b58', toneMapped: false }),
  )
  const sightline = new T.Line(
    new T.BufferGeometry().setFromPoints([
      new T.Vector3(),
      new T.Vector3(0, 0, radius),
    ]),
    new T.LineDashedMaterial({
      color: '#ff9b58',
      dashSize: 0.045,
      gapSize: 0.045,
      toneMapped: false,
    }),
  )
  sightline.computeLineDistances()
  track.add(curve, dots, arrow, mark, sightline)
  scene.add(track)
  let prior = '',
    framing = false
  const paint = () => {
    if (!framing && canvas.clientWidth && canvas.clientHeight)
      renderer.render(scene, camera)
  }
  let w = 0,
    h = 0
  function update() {
    const { lock, s, close, reset } = latest()
    const view = getView(s, lock)
    if (!canvas.clientWidth || !canvas.clientHeight) return
    framing = true
    vehicle.setRotationFromMatrix(rot(view.core))
    bench.setRotationFromMatrix(rot(view.attachment))
    track.position.copy(vector(view.origin))
    // The paths express directions only. Shorten the guide in macro mode
    // to keep the reticle and arrowhead in view, without changing angles.
    track.scale.setScalar(close ? 0.41 : 1)
    arrow.quaternion.setFromUnitVectors(base, vector(view.axis))
    mark.position.copy(vector(s.target)).multiplyScalar(radius)
    mark.quaternion.copy(camera.quaternion)
    sightline.quaternion.setFromUnitVectors(base, vector(s.target))
    if (w !== canvas.clientWidth || h !== canvas.clientHeight) {
      w = canvas.clientWidth
      h = canvas.clientHeight
      renderer.setSize(w, h, false)
    }
    const key = close + '-' + reset
    const aspect = w / h
    const half = close
      ? Math.max(0.605, 0.72 / aspect)
      : Math.max(2.68, 3.7 / aspect)
    const center = close
      ? vector(view.origin).addScaledVector(vector(view.axis), 0.06)
      : new T.Vector3()
    if (key !== prior) {
      camera.position
        .copy(
          close
            ? new T.Vector3(2.3, 1.65, -2.95)
            : new T.Vector3(0.95, 3.5, -1.85),
        )
        .setLength(14)
        .add(center)
      camera.zoom = 1
      prior = key
    } else camera.position.add(center.clone().sub(orbit.target))
    orbit.target.copy(center)
    camera.left = -half * aspect
    camera.right = half * aspect
    camera.top = half
    camera.bottom = -half
    camera.updateProjectionMatrix()
    orbit.update()
    mark.quaternion.copy(camera.quaternion)
    framing = false
    paint()
  }
  const moving = () => {
    mark.quaternion.copy(camera.quaternion)
    paint()
  }
  orbit.addEventListener('change', moving)
  const observer = new ResizeObserver(update)
  observer.observe(canvas)
  return {
    update,
    dispose() {
      observer.disconnect()
      orbit.removeEventListener('change', moving)
      orbit.dispose()
      light.dispose()
      release(scene)
    },
  }
}
export default function LucyScene(props: Props) {
  const ref = useRef<HTMLCanvasElement>(null),
    p = useRef(props)
  const api = useRef<ReturnType<typeof assemble> | null>(null)
  const [stage, status] = useState('loading')
  const [attempt, retry] = useState(0)
  useLayoutEffect(() => {
    p.current = props
    api.current?.update()
  }, [props])
  useEffect(() => {
    const canvas = ref.current!
    let alive = true,
      renderer: T.WebGLRenderer
    const failure = () => {
      if (alive) status('failed')
    }
    const lost = (e: Event) => {
      e.preventDefault()
      failure()
    }
    status('loading')
    try {
      renderer = new T.WebGLRenderer({
        canvas,
        alpha: true,
        antialias: true,
        preserveDrawingBuffer: true,
        powerPreference: 'high-performance',
      })
      renderer.setPixelRatio(Math.min(devicePixelRatio, 1.8))
      renderer.toneMapping = T.ACESFilmicToneMapping
      renderer.toneMappingExposure = 0.91
    } catch {
      failure()
      return
    }
    canvas.addEventListener('webglcontextlost', lost)
    new GLTFLoader()
      .loadAsync(assetUrl('/models/lucy.glb'))
      .then(({ scene }) => {
        if (!alive) {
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
        status('ready')
      })
      .catch(failure)
    return () => {
      alive = false
      canvas.removeEventListener('webglcontextlost', lost)
      api.current?.dispose()
      api.current = null
      renderer.dispose()
    }
  }, [attempt])
  return (
    <>
      <canvas
        ref={ref}
        key={attempt}
        role="img"
        aria-label="露西号星体和仪器平台，按姿态记录重放，拖动旋转视角"
      />
      {stage !== 'ready' && (
        <div className="lu-loading" role="status">
          {stage === 'loading' ? (
            '装配露西号…'
          ) : (
            <>
              <img
                alt="露西号第 3607 帧静态构型"
                src={assetUrl('/models/lucy.webp')}
              />
              三维视图不可用，角度与视场仍可复算。
              <button onClick={() => retry((v) => v + 1)}>重试</button>
            </>
          )}
        </div>
      )}
    </>
  )
}
