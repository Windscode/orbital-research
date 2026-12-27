import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { assetUrl } from '../assetUrl'
import { batchFlight, direction, flightMesh, setViewport } from './rollMesh'
import type { Attitude } from './roll'

export type Sight = 'oblique' | 'ahead' | 'free'
type Props = { attitude: Attitude; view: Sight; labels: boolean }
type Api = { draw: (p: Props) => void }
const dispose = (root: T.Object3D) => {
  const materials = new Set<T.Material>()
  root.traverse((item) => {
    if (item instanceof T.Mesh) {
      item.geometry.dispose()
      for (const mat of [item.material].flat()) materials.add(mat)
    }
  })
  for (const mat of materials) mat.dispose()
}

/** Never let frames of an animation drive another RAF loop. Render only
 * for a state change, free camera interaction, resize or visibility. */
export default function RollScene(props: Props) {
  const mount = useRef<HTMLDivElement>(null),
    api = useRef<Api | undefined>(undefined)
  const latest = useRef(props)
  const [state, change] = useState<'waiting' | 'ready' | 'fallback'>('waiting')
  useLayoutEffect(() => {
    latest.current = props
    api.current?.draw(props)
  }, [props])
  useEffect(() => {
    const area = mount.current!
    const canvas = area.querySelector('canvas')!
    const label = area.querySelector<SVGSVGElement>('svg')!
    let renderer: T.WebGLRenderer
    try {
      renderer = new T.WebGLRenderer({
        canvas,
        antialias: true,
        alpha: true,
        preserveDrawingBuffer: true,
        powerPreference: 'high-performance',
      })
    } catch {
      change('fallback')
      return
    }
    let active = true,
      clean = () => {}
    const lost = (e: Event) => {
      e.preventDefault()
      if (active) change('fallback')
    }
    canvas.addEventListener('webglcontextlost', lost)
    const load = new GLTFLoader()
    load
      .loadAsync(assetUrl('/models/mro.glb'))
      .then(({ scene: gltf }) => {
        if (!active) {
          dispose(gltf)
          return
        }
        const scene = new T.Scene()
        const model = gltf.children[0]
        const item = flightMesh(model)
        batchFlight(model, item.joints)
        scene.add(item.orbital)
        const camera = new T.OrthographicCamera(-9, 9, 5, -5, 0.01, 160)
        const cam = new OrbitControls(camera, canvas)
        cam.enablePan = false
        cam.enableDamping = false
        cam.minZoom = 0.58
        cam.maxZoom = 4
        const studio = new RoomEnvironment()
        const generator = new T.PMREMGenerator(renderer)
        const env = generator.fromScene(studio, 0.024)
        scene.environment = env.texture
        scene.environmentIntensity = 0.31
        studio.dispose()
        generator.dispose()
        renderer.toneMapping = T.ACESFilmicToneMapping
        renderer.toneMappingExposure = 0.97
        const key = new T.DirectionalLight(0xffefdd, 1.83)
        key.position.set(6, 10, 5)
        const fill = new T.DirectionalLight(0xc6defe, 0.66)
        fill.position.set(-3, -6, 3)
        const rim = new T.DirectionalLight(0xffcfad, 2.18)
        rim.position.set(-6, 3, -5)
        scene.add(key, fill, rim)
        const markers = Object.fromEntries(
          [
            'arm',
            'leader',
            'tip',
            'axle',
            'vertical',
            'arc',
            'axis',
            'end',
          ].map((id) => [
            id,
            label.querySelector<SVGElement>('[data-tag="' + id + '"]')!,
          ]),
        )
        let w = 0,
          h = 0,
          prior: Sight | undefined,
          setting = false
        const project = (p: T.Vector3) => {
          const point = p.clone().project(camera)
          return [((1 + point.x) * w) / 2, ((1 - point.y) * h) / 2]
        }
        const v = (x: number, y: number) =>
          [+x.toFixed(2), +y.toFixed(2)].join(' ')
        const path = (name: string, d: string) =>
          markers[name].setAttribute('d', d)
        const move = (name: string, pos: number[]) =>
          markers[name].setAttribute(
            'transform',
            'translate(' + pos.join(' ') + ')',
          )
        function paint() {
          if (!active || setting || w < 2 || h < 2) return
          renderer.render(scene, camera)
          const { labels, view } = latest.current
          if (!labels || view === 'free') return
          if (view === 'ahead') {
            const down = new T.Vector3(0, -1, 0)
            const up = new T.Vector3(0, 0, 1).transformDirection(
              item.bus.matrixWorld,
            )
            const r = Math.min(w, h) * 0.395
            const [x, y] = project(new T.Vector3())
            const direction = project(up),
              origin = project(down)
            const a = Math.atan2(direction[0] - x, direction[1] - y)
            const edge = [x + r * Math.sin(a), y + r * Math.cos(a)]
            const start = v(x, y + r),
              stop = v(edge[0], edge[1])
            path(
              'arc',
              'M' +
                start +
                'A' +
                r +
                ' ' +
                r +
                ' 0 0 ' +
                (a > 0 ? '0' : '1') +
                ' ' +
                stop,
            )
            path('vertical', 'M' + v(x, y) + 'L' + v(origin[0], y + r))
            path('axis', 'M' + v(x, y) + 'L' + stop)
            const r2 = r - 14
            const anchor =
              Math.abs(a) < 0.35
                ? [x + 29, y + r2]
                : [x + r2 * Math.sin(a), y + r2 * Math.cos(a)]
            move('axle', anchor)
            move('end', [x, y + r + 17])
          } else {
            const points = item.tips
              .map((t) => project(item.radar.localToWorld(t.clone())))
              .sort((a, b) => a[0] - b[0])
            const [[a, b], [c, d]] = points
            const x = a + (c - a) * 0.82,
              y = b + (d - b) * 0.82
            const dir = y < h * 0.5 ? -1 : 1
            const dy =
              dir *
              Math.max(10, Math.min(h * 0.12, dir === 1 ? h - y - 28 : y - 27))
            const right = Math.min(x + Math.min(w * 0.09, 54), w - 49)
            path('arm', 'M' + v(a, b) + 'L' + v(c, d))
            path(
              'leader',
              'M' + v(x, y) + 'L' + v(right - 14, y + dy) + 'H' + right,
            )
            move('tip', [right, y + dy + dir * 14 + 3])
          }
        }
        function draw({ attitude, view }: Props) {
          if (!active) return
          setting = true
          const width = area.clientWidth,
            height = area.clientHeight
          if (width < 2 || height < 2) {
            setting = false
            return
          }
          if (w !== width || h !== height) {
            w = width
            h = height
            renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1))
            renderer.setSize(w, h, false)
            label.setAttribute('viewBox', '0 0 ' + w + ' ' + h)
          }
          setViewport(camera, w / h, view === 'ahead')
          if (view !== prior) {
            prior = view
            cam.enabled = view === 'free'
            canvas.style.touchAction = cam.enabled ? 'none' : 'pan-y'
            camera.position.set(...direction(view === 'ahead'))
            camera.zoom = 1
            cam.target.set(0, 0, 0)
            camera.lookAt(cam.target)
            cam.update()
          }
          camera.updateProjectionMatrix()
          item.update(attitude)
          setting = false
          paint()
        }
        const size = new ResizeObserver(() => draw(latest.current))
        size.observe(area)
        cam.addEventListener('change', paint)
        clean = () => {
          size.disconnect()
          cam.removeEventListener('change', paint)
          cam.dispose()
          dispose(item.orbital)
          env.dispose()
        }
        api.current = { draw }
        draw(latest.current)
        change('ready')
      })
      .catch(() => {
        if (active) change('fallback')
      })
    return () => {
      active = false
      api.current = undefined
      clean()
      canvas.removeEventListener('webglcontextlost', lost)
      renderer.dispose()
    }
  }, [])
  return (
    <div
      className="vlr-space"
      ref={mount}
      data-state={state}
      data-look={props.view}
    >
      <canvas aria-label="火星勘测轨道器。机身相对轨道转动，两翼和通信天线相对机身转动。" />
      <svg
        aria-hidden="true"
        style={{
          visibility:
            props.labels && props.view !== 'free' ? 'visible' : 'hidden',
        }}
      >
        <g className="vlr-radar-label">
          <path data-tag="arm" strokeWidth="2.5" stroke="#ff9659" />
          <path data-tag="leader" stroke="#f9c198" />
          <text data-tag="tip">SHARAD</text>
        </g>
        <g className="vlr-axis-label">
          <path data-tag="vertical" stroke="#fff" strokeDasharray="3 4" />
          <path
            data-tag="arc"
            stroke="#ffa26c"
            strokeDasharray="2 3"
            strokeWidth="2"
          />
          <path data-tag="axis" stroke="#ff8547" strokeWidth="2" />
          <text data-tag="axle">+Z</text>
          <text data-tag="end">火心</text>
        </g>
      </svg>
      {state !== 'ready' && (
        <div className="vlr-still">
          <img alt="MRO 参考构型静态图" src={assetUrl('/models/mro.webp')} />
          <span role="status">
            {state === 'waiting'
              ? '正在载入姿态模型…'
              : '三维画面不可用。静态示意，时间轴与数据仍可使用。'}
          </span>
        </div>
      )}
    </div>
  )
}
