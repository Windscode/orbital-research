import { canUseNavigationKey } from './navigationKeys'
import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js'
import decoderWasm from 'three/examples/jsm/libs/draco/gltf/draco_decoder.wasm?url'
import decoderWrapper from 'three/examples/jsm/libs/draco/gltf/draco_wasm_wrapper.js?url'
import decoderFallback from 'three/examples/jsm/libs/draco/gltf/draco_decoder.js?url'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { RotateCcw } from 'lucide-react'
import { assetUrl } from './assetUrl'
import type { AgencyObject } from './agencyData'

function discard(object: THREE.Object3D) {
  const geometries = new Set<THREE.BufferGeometry>(),
    materials = new Set<THREE.Material>(),
    textures = new Set<THREE.Texture>()
  object.traverse((n) => {
    if (n instanceof THREE.Mesh) {
      geometries.add(n.geometry)
      for (const m of Array.isArray(n.material) ? n.material : [n.material]) materials.add(m)
    }
  })
  for (const m of materials) {
    for (const v of Object.values(m)) if (v instanceof THREE.Texture) textures.add(v)
    m.dispose()
  }
  geometries.forEach((g) => g.dispose())
  textures.forEach((t) => {
    t.dispose()
    t.source.data?.close?.()
  })
}
export default function AgencyViewport({ record }: { record: AgencyObject }) {
  const host = useRef<HTMLDivElement>(null),
    api = useRef<{ reset: () => void; wire: (v: boolean) => void } | undefined>(undefined)
  const [status, setStatus] = useState('正在读取原始 GLB…'),
    [wire, setWire] = useState(false),
    [ready, setReady] = useState(false)
  useEffect(() => {
    const container = host.current
    if (!container) return
    const controller = new AbortController()
    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false })
    } catch {
      setStatus('当前浏览器无法绘制三维模型，可查看馆藏投影或下载 GLB。')
      return
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75))
    renderer.setClearColor(0x132329)
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.12
    container.appendChild(renderer.domElement)
    const scene = new THREE.Scene(),
      camera = new THREE.PerspectiveCamera(36, 1, 0.01, 200)
    const environment = new RoomEnvironment(),
      generator = new THREE.PMREMGenerator(renderer),
      lighting = generator.fromScene(environment, 0.04)
    scene.environment = lighting.texture
    environment.dispose()
    generator.dispose()
    scene.add(new THREE.HemisphereLight(0xfff3d7, 0x7898ad, 1.6))
    const sun = new THREE.DirectionalLight(0xffebc5, 2.2)
    sun.position.set(4, 7, 5)
    scene.add(sun)
    const controls = new OrbitControls(camera, renderer.domElement)
    controls.enablePan = true
    controls.enableDamping = false
    controls.minDistance = 0.6
    controls.maxDistance = 14
    const draw = () => renderer.render(scene, camera)
    controls.addEventListener('change', draw)
    let root: THREE.Object3D | undefined
    const view = new THREE.Vector3(2.7, 1.65, 3.25).normalize()
    const right = new THREE.Vector3().crossVectors(camera.up, view).normalize()
    const up = new THREE.Vector3().crossVectors(view, right)
    let fittedAspect = 0
    let distance = 4.5
    let originalView = true
    controls.addEventListener('start', () => {
      originalView = false
    })
    function fit() {
      if (!root || camera.aspect === fittedAspect) return distance
      const vertical = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * 0.82
      const horizontal = vertical * camera.aspect
      const point = new THREE.Vector3()
      distance = 0
      root.updateWorldMatrix(true, true)
      // Each vertex must fit both projected axes at its own distance from the lens.
      root.traverse((mesh) => {
        if (!(mesh instanceof THREE.Mesh)) return
        const positions = mesh.geometry.getAttribute('position')
        if (!positions) return
        for (let i = 0; i < positions.count; i++) {
          point.fromBufferAttribute(positions, i).applyMatrix4(mesh.matrixWorld)
          const depth = point.dot(view)
          distance = Math.max(
            distance,
            depth + Math.abs(point.dot(right)) / horizontal,
            depth + Math.abs(point.dot(up)) / vertical,
          )
        }
      })
      fittedAspect = camera.aspect
      return distance
    }
    const reset = () => {
      originalView = true
      camera.position.copy(view).multiplyScalar(fit())
      controls.target.set(0, 0, 0)
      camera.lookAt(0, 0, 0)
      controls.update()
      draw()
    }
    const resize = () => {
      const { clientWidth: w, clientHeight: h } = container
      if (w < 1 || h < 1) return
      renderer.setSize(w, h, false)
      camera.aspect = w / h
      camera.updateProjectionMatrix()
      if (root && originalView) reset()
      else draw()
    }
    const monitor = new ResizeObserver(resize)
    monitor.observe(container)
    reset()
    resize()
    const decoderFiles: Record<string, string> = {
      'draco_decoder.wasm': decoderWasm,
      'draco_wasm_wrapper.js': decoderWrapper,
      'draco_decoder.js': decoderFallback,
    }
    const decoderManager = new THREE.LoadingManager()
    decoderManager.setURLModifier((path) => decoderFiles[path] || path)
    const draco = new DRACOLoader(decoderManager).setWorkerLimit(2)
    const loader = new GLTFLoader().setDRACOLoader(draco)
    const keyboard = (event: KeyboardEvent) => {
      if (!canUseNavigationKey(event)) return
      if (
        !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', '+', '-', 'Home'].includes(event.key)
      )
        return
      event.preventDefault()
      if (event.key === 'Home') {
        reset()
        return
      }
      originalView = false
      const polar = new THREE.Spherical().setFromVector3(
        camera.position.clone().sub(controls.target),
      )
      if (event.key === 'ArrowLeft') polar.theta -= 0.12
      if (event.key === 'ArrowRight') polar.theta += 0.12
      if (event.key === 'ArrowUp') polar.phi -= 0.12
      if (event.key === 'ArrowDown') polar.phi += 0.12
      if (event.key === '+') polar.radius = Math.max(controls.minDistance, polar.radius * 0.88)
      if (event.key === '-') polar.radius = Math.min(controls.maxDistance, polar.radius / 0.88)
      polar.makeSafe()
      camera.position.setFromSpherical(polar).add(controls.target)
      controls.update()
      draw()
    }
    container.addEventListener('keydown', keyboard)
    const url = record.local ? assetUrl(record.local) : record.asset
    async function load() {
      try {
        const res = await fetch(url, { signal: controller.signal })
        if (!res.ok) throw new Error(String(res.status))
        const bytes = await res.arrayBuffer()
        if (bytes.byteLength !== record.bytes) throw new Error('模型大小不符')
        const result = await loader.parseAsync(
          bytes,
          new URL('.', new URL(url, location.href)).href,
        )
        if (controller.signal.aborted) {
          discard(result.scene)
          return
        }
        root = result.scene
        const bounds = new THREE.Box3().setFromObject(root),
          extent = bounds.getSize(new THREE.Vector3()),
          center = bounds.getCenter(new THREE.Vector3()),
          max = Math.max(extent.x, extent.y, extent.z)
        if (!Number.isFinite(max) || max <= 0) throw new Error('无有效网格')
        const holder = new THREE.Group()
        holder.add(root)
        holder.scale.setScalar(2.65 / max)
        holder.position.copy(center).multiplyScalar(-2.65 / max)
        scene.add(holder)
        let count = 0
        root.traverse((n) => {
          if (n instanceof THREE.Mesh) count++
        })
        api.current = {
          reset,
          wire: (v) => {
            root?.traverse((n) => {
              if (n instanceof THREE.Mesh)
                for (const m of Array.isArray(n.material) ? n.material : [n.material])
                  if ('wireframe' in m) m.wireframe = v
            })
            draw()
          },
        }
        setReady(true)
        setStatus(count + ' 个网格对象')
        reset()
      } catch {
        if (!controller.signal.aborted) setStatus('原模暂时无法载入。可查看发布页或下载原件。')
      }
    }
    void load()
    return () => {
      controller.abort()
      monitor.disconnect()
      container.removeEventListener('keydown', keyboard)
      draco.dispose()
      api.current = undefined
      controls.dispose()
      if (root) discard(root)
      lighting.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
      renderer.domElement.remove()
    }
  }, [record])
  return (
    <div className="agency-viewport">
      <div
        ref={host}
        tabIndex={0}
        className="agency-canvas"
        role="group"
        aria-label={record.name + '的机构三维原模，方向键旋转，加减键缩放，Home 复位'}
      />
      <div className="agency-render-controls">
        <span role="status">{status}</span>
        {ready && (
          <>
            <button
              aria-pressed={wire}
              onClick={() => {
                api.current?.wire(!wire)
                setWire(!wire)
              }}
            >
              线框
            </button>
            <button onClick={() => api.current?.reset()}>
              <RotateCcw size={14} />
              复位
            </button>
          </>
        )}
      </div>
    </div>
  )
}
