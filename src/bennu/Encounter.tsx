import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { assetUrl } from '../assetUrl'
import type { OsirisPose } from '../osirisPose'
import type { Site, Sensor, Pixel } from './site'
import type { Sight } from './session'
import { localSurface, rays, spacecraft } from './drawing'

function release(root: T.Object3D) {
  const materials = new Set<T.Material>()
  root.traverse((obj) => {
    if (obj instanceof T.Mesh || obj instanceof T.Line) {
      obj.geometry.dispose()
      for (const mat of [obj.material].flat()) materials.add(mat)
    }
  })
  for (const mat of materials) mat.dispose()
}
type Props = {
  pose: OsirisPose
  site: Site
  sensor: Sensor
  pixel: Pixel
  sight: Sight
  lines: boolean
  free: boolean
  reset: number
  flight: boolean
}
function build(
  canvas: HTMLCanvasElement,
  root: T.Object3D,
  site: Site,
  renderer: T.WebGLRenderer,
  latest: () => Props,
) {
  const scene = new T.Scene(),
    body = spacecraft(root),
    ground = localSurface(site),
    guide = rays()
  const group = new T.Group()
  // Only show the grid at close range, where the image resolves the
  // spacing of the terrain vertices. Reuse the original DSK diagonal.
  const wire = new T.Mesh(
    ground.geometry,
    new T.MeshBasicMaterial({
      color: '#0b1721',
      wireframe: true,
      depthWrite: false,
      depthTest: false,
      transparent: true,
      opacity: 0.32,
      toneMapped: false,
    }),
  )
  wire.renderOrder = 5
  group.add(ground, wire, body.group, guide.group)
  scene.add(group)
  const up = site.axis.clone()
  const view = new T.OrthographicCamera(-6, 6, 4, -4, 0.01, 300)
  const sensor = new T.PerspectiveCamera(20.44, 1, 0.005, 140)
  view.up.copy(up)
  const orbit = new OrbitControls(view, canvas)
  orbit.enableDamping = false
  orbit.enablePan = false
  orbit.minZoom = 0.42
  orbit.maxZoom = 6
  orbit.enabled = false
  orbit.maxPolarAngle = Math.PI * 0.58
  const studio = new RoomEnvironment(),
    bake = new T.PMREMGenerator(renderer)
  const env = bake.fromScene(studio, 0.022)
  studio.dispose()
  bake.dispose()
  scene.environment = env.texture
  scene.environmentIntensity = 0.38
  renderer.toneMapping = T.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.06
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  const key = new T.DirectionalLight('#ffede0', 2.4)
  key.position.set(22, -14, 11)
  key.castShadow = true
  key.shadow.mapSize.set(1024, 1024)
  key.shadow.normalBias = 0.008
  const shadow = key.shadow.camera
  shadow.left = shadow.bottom = -7
  shadow.right = shadow.top = 7
  shadow.near = 5
  shadow.far = 60
  shadow.updateProjectionMatrix()
  const rim = new T.DirectionalLight('#8ac0ff', 1.26)
  rim.position.set(-9, 5, -4)
  const fill = new T.DirectionalLight('#cde7ff', 1.08)
  fill.position.set(2, 12, 4)
  scene.add(key, rim, fill, new T.AmbientLight('#c1d5f1', 0.26))
  let w = 0,
    h = 0,
    busy = false,
    last = '',
    perspective = false
  const paint = () => {
    if (busy || !w || !h) return
    if (perspective) {
      const size = Math.min(w, h)
      renderer.setViewport(0, 0, w, h)
      renderer.clear()
      renderer.setViewport(
        Math.floor((w - size) / 2),
        Math.floor((h - size) / 2),
        size,
        size,
      )
      renderer.setScissor(
        Math.floor((w - size) / 2),
        Math.floor((h - size) / 2),
        size,
        size,
      )
      renderer.setScissorTest(true)
      renderer.render(scene, sensor)
      renderer.setScissorTest(false)
    } else {
      renderer.setViewport(0, 0, w, h)
      renderer.render(scene, view)
    }
  }
  const update = () => {
    const {
      pose,
      sensor: cam,
      pixel,
      sight,
      free,
      reset,
      lines,
      flight,
    } = latest()
    const width = canvas.clientWidth,
      height = canvas.clientHeight
    if (!width || !height) return
    busy = true
    if (w !== width || h !== height) {
      w = width
      h = height
      renderer.setSize(w, h, false)
    }
    const aspect = w / h
    const sc = new T.Vector3(...pose.positionM)
    const q = new T.Quaternion(...pose.scToBennu)
    const direction = (x: number, y: number, z: number) =>
      new T.Vector3(x, y, z).applyQuaternion(q).normalize()
    const depth = Math.max(0, Math.min(42, pose.radialHeightM))
    const wing = sight === 'wing'
    const atSite = !wing && pose.radialHeightM <= 39
    perspective = sight === 'sensor'
    const target = atSite
      ? sc
          .clone()
          .addScaledVector(direction(0, 0, 1), Math.max(1.24, depth * 0.39))
      : sc.clone()
    const space = Math.max(
      4.62 / aspect,
      4.45,
      atSite ? depth * 0.61 + 1.88 : 0,
    )
    const span = wing
      ? Math.max(5.06 / aspect, 4.77)
      : sight === 'above'
        ? Math.max(4.78 / aspect, 4.9)
        : space
    view.left = -aspect * span
    view.right = aspect * span
    view.top = span
    view.bottom = -span
    const preset = sight + '-' + reset + '-' + free
    if (!free || last !== preset) {
      const eye =
        sight === 'above'
          ? up
              .clone()
              .add(new T.Vector3(0.01, 0.002, 0.002))
              .normalize()
          : wing
            ? direction(1, 0.33, 0.66)
            : direction(1, 0.38, -0.31)
      view.position.copy(eye).multiplyScalar(75)
      view.zoom = 1
      view.lookAt(0, 0, 0)
    }
    last = preset
    view.updateProjectionMatrix()
    orbit.enabled = free && !perspective
    canvas.style.touchAction = orbit.enabled ? 'none' : 'pan-y'
    if (orbit.enabled) orbit.update()
    group.position.copy(target).negate()
    body.update(pose)
    body.group.visible = !perspective
    ground.visible = atSite
    wire.visible = perspective && lines && pose.radialHeightM <= 8
    guide.group.visible = lines && atSite && !flight
    if (guide.group.visible)
      guide.update(cam, site, pixel, perspective ? 'image' : 'outside')
    if (perspective) {
      sensor.position.copy(cam.origin).sub(target)
      sensor.up.copy(cam.up)
      sensor.lookAt(sensor.position.clone().add(cam.centre))
      sensor.fov = cam.halfAngle * 2
      sensor.updateProjectionMatrix()
    }
    busy = false
    paint()
  }
  const observer = new ResizeObserver(update)
  observer.observe(canvas)
  orbit.addEventListener('change', paint)
  return {
    update,
    dispose() {
      observer.disconnect()
      orbit.removeEventListener('change', paint)
      orbit.dispose()
      key.shadow.dispose()
      env.dispose()
      release(scene)
    },
  }
}

export default function Encounter(props: Props) {
  const latest = useRef(props),
    ref = useRef<HTMLCanvasElement>(null),
    api = useRef<ReturnType<typeof build> | null>(null)
  const [phase, set] = useState<'loading' | 'ready' | 'error'>('loading')
  const [attempt, retry] = useState(0)
  useLayoutEffect(() => {
    latest.current = props
    api.current?.update()
  }, [props])
  useEffect(() => {
    const canvas = ref.current!
    let alive = true,
      renderer: T.WebGLRenderer
    const fail = () => {
      if (alive) set('error')
    }
    set('loading')
    try {
      renderer = new T.WebGLRenderer({
        canvas,
        alpha: true,
        antialias: true,
        powerPreference: 'high-performance',
        preserveDrawingBuffer: true,
      })
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.85))
    } catch {
      fail()
      return
    }
    const lost = (e: Event) => {
      e.preventDefault()
      fail()
    }
    canvas.addEventListener('webglcontextlost', lost)
    new GLTFLoader()
      .loadAsync(assetUrl('/models/osiris-rex.glb'))
      .then(({ scene }) => {
        if (!alive) {
          release(scene)
          return
        }
        api.current = build(
          canvas,
          scene.children[0],
          latest.current.site,
          renderer,
          () => latest.current,
        )
        api.current.update()
        set('ready')
      })
      .catch(fail)
    return () => {
      alive = false
      canvas.removeEventListener('webglcontextlost', lost)
      api.current?.dispose()
      api.current = null
      renderer.dispose()
    }
  }, [props.site, attempt])
  return (
    <>
      <canvas
        key={attempt}
        ref={ref}
        role="img"
        aria-label={
          props.sight === 'sensor'
            ? '沿 SamCam 方向投影的采样区静态地形，省略机体与尘埃'
            : '贝努探测器姿态重建，臂长和关节角为标称值'
        }
      />
      {phase === 'loading' && (
        <div className="bn-wait" role="status">
          正在装配探测器…
        </div>
      )}
      {phase === 'error' && (
        <div className="bn-fallback">
          <img
            alt="OSIRIS-REx 平展构型示意"
            src={assetUrl('/models/osiris-rex.webp')}
          />
          <span>三维视图暂不可用，图为平展构型。测量仍可使用。</span>
          <button onClick={() => retry((c) => c + 1)}>重新载入</button>
        </div>
      )}
    </>
  )
}
