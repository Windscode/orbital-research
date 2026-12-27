import {useEffect, useRef, useState} from 'react'
import * as THREE from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {assetUrl} from './assetUrl'
import {EARTH_RADIUS, orbitElements} from './orbit'
import {EARTH_ROTATION, missionState, rotatePerifocal, type MissionOrbit, type Vector3} from './orbitMission'
import type {TransferGuides} from './orbitTransfer'

const sceneVector = (p: Vector3) => new THREE.Vector3(p[0], p[2], -p[1]).divideScalar(EARTH_RADIUS)
const sky = '#0a1421', orbitBlue = '#80bcff', gold = '#ffbc7e', mint = '#81dac5'

type Props = {
  config: MissionOrbit
  time: number
  comparison?: MissionOrbit
  transfer?: TransferGuides
  equator?: boolean
  vectors?: boolean
  view?: string
  resetView?: number
}

function points(c: MissionOrbit, start = 0, span = 2 * Math.PI) {
  const {a, e} = orbitElements(c.perigee, c.apogee)
  const b = a * Math.sqrt(1 - e * e)
  return Array.from({length: 361}, (_, i) => {
    const E = start + i / 360 * span
    return sceneVector(rotatePerifocal([a * (Math.cos(E) - e), b * Math.sin(E), 0], c))
  })
}

function dispose(object: THREE.Object3D) {
  object.traverse(child => {
    const mesh = child as THREE.Mesh
    mesh.geometry?.dispose()
    if (Array.isArray(mesh.material)) mesh.material.forEach(m => m.dispose())
    else mesh.material?.dispose()
  })
  object.clear()
}

function makeLine(points: THREE.Vector3[], color: string, dash = 0) {
  const material = dash
    ? new THREE.LineDashedMaterial({color, dashSize: dash, gapSize: .58 * dash})
    : new THREE.LineBasicMaterial({color})
  const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(points), material)
  if (dash) line.computeLineDistances()
  return line
}

function makeMarker(color: string) {
  return new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), new THREE.MeshBasicMaterial({color}))
}

export default function OrbitScene(props: Props) {
  const host = useRef<HTMLDivElement>(null)
  const [error, setError] = useState('')
  const update = useRef<(state: Props) => void>(() => {})

  // Keep a single renderer, texture and controls instance across slider changes.
  useEffect(() => {
    const el = host.current
    if (!el) return
    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({antialias: true, alpha: false})
    } catch {
      setError('三维视图需要 WebGL。图表、数值计算和导出仍可使用。')
      return
    }
    setError('')
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
    renderer.outputColorSpace = THREE.SRGBColorSpace
    const canvas = renderer.domElement
    canvas.setAttribute('role', 'img')
    el.appendChild(canvas)
    const scene = new THREE.Scene()
    scene.background = new THREE.Color(sky)
    const camera = new THREE.OrthographicCamera(-2, 2, 2, -2, .1, 200)
    camera.position.set(0, 0, 50)
    const controls = new OrbitControls(camera, canvas)
    controls.enablePan = false
    controls.minZoom = .45
    controls.maxZoom = 12

    let request = 0, alive = true, state: Props | undefined, extent = 1
    const geometry = new THREE.Group()
    scene.add(geometry)
    const marker = makeMarker('#ffdd96')
    const radial = makeLine([new THREE.Vector3(), new THREE.Vector3()], gold)
    radial.frustumCulled = false
    const velocity = new THREE.ArrowHelper(new THREE.Vector3(0, 1, 0), new THREE.Vector3(), .3, mint)
    scene.add(marker, radial, velocity)
    const overlayMarkers: THREE.Mesh[] = []
    let direction = new THREE.Vector3(0, 1, 0)
    let bounds: THREE.Vector3[] = []

    const draw = () => {
      if (!alive || request) return
      request = requestAnimationFrame(() => {
        request = 0
        // Keep the symbolic points and direction arrow readable at either LEO or GEO scale.
        const px = (camera.top - camera.bottom) / (camera.zoom * Math.max(el.clientHeight, 1))
        marker.scale.setScalar(5 * px)
        overlayMarkers.forEach(m => m.scale.setScalar(3.4 * px))
        velocity.setLength(41 * px, 10 * px, 6 * px)
        renderer.render(scene, camera)
      })
    }
    controls.addEventListener('change', draw)
    scene.add(new THREE.AmbientLight('#cadbf5', 1.9))
    const light = new THREE.DirectionalLight('#fff1d7', 2.05)
    light.position.set(-4, 5, 8)
    scene.add(light)
    const texture = new THREE.TextureLoader().load(assetUrl('/images/lab/earth-blue-marble-2004-07.webp'), draw)
    texture.colorSpace = THREE.SRGBColorSpace
    texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy())
    const globe = new THREE.Mesh(new THREE.SphereGeometry(1, 96, 64), new THREE.MeshStandardMaterial({map: texture, roughness: 1}))
    const atmosphere = new THREE.Mesh(new THREE.SphereGeometry(1.022, 64, 48), new THREE.ShaderMaterial({
      transparent: true, side: THREE.BackSide, depthWrite: false,
      vertexShader: 'varying float v; void main(){v=abs(normalize(normalMatrix*normal).z);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'varying float v; void main(){gl_FragColor=vec4(.23,.58,1.,pow(1.-v,3.)*.55);}',
    }))
    scene.add(globe, atmosphere)
    const equator = makeLine(Array.from({length: 241}, (_, i) => {
      const a = Math.PI * i / 120
      return new THREE.Vector3(Math.cos(a), 0, -Math.sin(a)).multiplyScalar(1.003)
    }), '#bbd3ec', .048)
    const plane = new THREE.Mesh(new THREE.CircleGeometry(1, 128), new THREE.MeshBasicMaterial({
      color: '#89a9d6', side: THREE.DoubleSide, transparent: true, opacity: .075, depthWrite: false,
    }))
    plane.rotation.x = -Math.PI / 2
    scene.add(equator, plane)

    function resize() {
      if (!el?.clientWidth || !el.clientHeight) return
      const {clientWidth: width, clientHeight: height} = el
      renderer.setSize(width, height, false)
      const aspect = width / height
      const up = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion)
      const right = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion)
      // Fit projected extents including the Earth. Rotation remains manual after fitting.
      let halfHeight = 1.025 + Math.abs(controls.target.dot(up))
      let halfWidth = 1.025 + Math.abs(controls.target.dot(right))
      for (const p of bounds) {
        const offset = p.clone().sub(controls.target)
        halfWidth = Math.max(halfWidth, Math.abs(offset.dot(right)))
        halfHeight = Math.max(halfHeight, Math.abs(offset.dot(up)))
      }
      camera.top = Math.max(halfHeight, halfWidth / aspect) * 1.13
      camera.bottom = -camera.top
      camera.right = camera.top * aspect
      camera.left = -camera.right
      camera.updateProjectionMatrix()
      draw()
    }

    function rebuild({config, comparison, transfer}: Props) {
      dispose(geometry)
      overlayMarkers.length = 0
      bounds = []
      const {ra, a, e} = orbitElements(config.perigee, config.apogee)
      extent = ra / EARTH_RADIUS
      plane.scale.setScalar(Math.max(1.25, extent))
      const addLine = (path: THREE.Vector3[], color: string, dash = 0) => {
        bounds.push(...path)
        const line = makeLine(path, color, dash)
        geometry.add(line)
        // A subdued segment through the globe maintains the orbit's visual continuity.
        const hidden = line.clone()
        hidden.material = line.material.clone()
        hidden.material.transparent = true
        hidden.material.opacity = .21
        hidden.material.depthFunc = THREE.GreaterDepth
        hidden.material.depthWrite = false
        geometry.add(hidden)
      }
      const dot = (position: THREE.Vector3, color: string) => {
        const m = makeMarker(color)
        m.position.copy(position)
        geometry.add(m)
        overlayMarkers.push(m)
      }
      if (transfer) {
        const {from, to, initialInclination, finalInclination, coastTime} = transfer
        const circle = (height: number, inclination: number, color: string) => {
          addLine(points({...config, perigee: height, apogee: height, inclination}), color, .08 * (1 + height / EARTH_RADIUS))
        }
        circle(from, initialInclination, mint)
        circle(to, finalInclination, gold)
        if (coastTime) {
          const arc = points(config, from > to ? Math.PI : 0, Math.PI)
          addLine(arc, orbitBlue)
          dot(arc[0], mint)
          dot(arc.at(-1)!, gold)
        }
      } else {
        const path = points(config)
        addLine(path, orbitBlue)
        if (comparison) {
          const rotated = points(comparison)
          addLine(rotated, gold, extent * .067)
          if (e > 0) {
            dot(path[0], orbitBlue)
            dot(rotated[0], gold)
          }
        } else if (e > 0) {
          dot(path[0], '#dfebff')
          dot(path[180], '#a0b6d4')
        }
      }
      const offset = camera.position.clone().sub(controls.target)
      // Use the ellipse center in single-orbit mode, preserving the Earth at the focus.
      const center = !transfer && !comparison
        ? sceneVector(rotatePerifocal([-a * e, 0, 0], config))
        : new THREE.Box3().setFromPoints(bounds).getCenter(new THREE.Vector3())
      controls.target.copy(center)
      camera.position.copy(center).add(offset)
      controls.update()
      canvas.setAttribute('aria-label', transfer
        ? '可旋转的初始圆轨道、目标圆轨道与选定的转移弧'
        : comparison ? '可旋转的初始轨道与漂移后轨道' : '可旋转的地球与当前轨道，金点为当前位置')
    }

    update.current = next => {
      const {config, time, vectors = true, equator: showEquator = true} = next
      const changed = state?.config !== config || state.comparison !== next.comparison || state.transfer !== next.transfer
      if (changed) rebuild(next)
      const reset = !state || state.view !== next.view || state.resetView !== next.resetView
      if (reset) {
        direction = next.view === 'north' ? new THREE.Vector3(0, 1, .000001)
          : next.view === 'equator' ? new THREE.Vector3(1, 0, 1)
          : next.view === 'nodes' ? new THREE.Vector3(1, 0, 0)
          : next.transfer ? new THREE.Vector3(.2, .85, 1.38)
          : new THREE.Vector3(1.15, .8, 1.55)
        camera.position.copy(controls.target).addScaledVector(direction.normalize(), 50)
        camera.zoom = 1
        controls.update()
      }
      if (changed || reset) resize()
      if (changed || state?.time !== time) {
        const s = missionState(config, time)
        const point = sceneVector(s.position)
        marker.position.copy(point)
        const coords = radial.geometry.getAttribute('position') as THREE.BufferAttribute
        coords.setXYZ(0, point.x, point.y, point.z)
        const surface = point.clone().normalize()
        coords.setXYZ(1, surface.x, surface.y, surface.z)
        coords.needsUpdate = true
        velocity.position.copy(point)
        velocity.setDirection(sceneVector(s.velocity).normalize())
        globe.rotation.y = EARTH_ROTATION * time
      }
      marker.visible = !next.comparison
      equator.visible = plane.visible = showEquator
      velocity.visible = radial.visible = vectors && !next.comparison
      state = next
      draw()
    }

    const observer = new ResizeObserver(resize)
    observer.observe(el)
    const lost = (event: Event) => {
      event.preventDefault()
      setError('图形上下文已中断。图表与读数仍会更新。')
    }
    const restored = () => { setError(''); draw() }
    canvas.addEventListener('webglcontextlost', lost)
    canvas.addEventListener('webglcontextrestored', restored)
    return () => {
      alive = false
      update.current = () => {}
      cancelAnimationFrame(request)
      observer.disconnect()
      controls.removeEventListener('change', draw)
      controls.dispose()
      canvas.removeEventListener('webglcontextlost', lost)
      canvas.removeEventListener('webglcontextrestored', restored)
      dispose(scene)
      texture.dispose()
      renderer.dispose()
      canvas.remove()
    }
  }, [])

  useEffect(() => update.current(props), [props])
  return <div className="orbital-scene" ref={host}>{error && <div className="orbital-scene-error" role="status">{error}</div>}</div>
}
