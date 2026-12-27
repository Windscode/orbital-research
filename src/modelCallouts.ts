import * as THREE from 'three'
import {
  leaderPlacement,
  clearsLeader,
  type LeaderPlacement,
} from './leaderPlacement'
import { measureVisible, type MeshMeasure } from './meshFraming'
import { detailView } from './modelViewpoints'
import type { Vehicle } from './types'
import type { ModelViewState } from './modelView'

export function visibleHit(
  hit: THREE.Intersection,
  plane: THREE.Plane,
  throughGlass = false,
) {
  for (let node: THREE.Object3D | null = hit.object; node; node = node.parent)
    if (!node.visible) return false
  const material = (hit.object as THREE.Mesh)
    .material as THREE.MeshStandardMaterial
  return (
    (!material.clippingPlanes?.length ||
      plane.distanceToPoint(hit.point) >= -1e-7) &&
    (!throughGlass || material.opacity > 0.25)
  )
}

// A ring, two separated solar wings or a merged truss often has an empty
// centre. Sample actual triangles from the same translated vertex cache as
// the camera. These are only directions to probe, never accepted anchors.
function trianglePoint(sample: MeshMeasure, phase: number, out: THREE.Vector3) {
  const { coordinates: xyz, mesh } = sample
  const index = mesh.geometry.index
  const count = Math.floor((index?.count ?? xyz.length / 3) / 3)
  if (!count) return false
  const start = 3 * Math.floor(phase * count)
  out.set(0, 0, 0)
  for (let i = start; i < start + 3; i++) {
    const j = 3 * (index ? index.getX(i) : i)
    out.x += xyz[j]
    out.y += xyz[j + 1]
    out.z += xyz[j + 2]
  }
  out.multiplyScalar(1 / 3)
  return true
}

// The number is the index in the full manifest, even when the list is filtered.
// Anchor to a ray/triangle intersection, never a transparent bounding box.
export function attachCallouts(
  host: HTMLElement,
  vehicle: Vehicle,
  samples: MeshMeasure[],
  plane: THREE.Plane,
  onSelect: (id: string) => void,
) {
  const ray = new THREE.Raycaster(),
    point = new THREE.Vector3(),
    coord = new THREE.Vector2()
  const layer = document.createElement('div')
  layer.className = 'mesh-markers'
  host.appendChild(layer)
  const svg = 'http://www.w3.org/2000/svg'
  const guide = document.createElementNS(svg, 'svg')
  const leader = document.createElementNS(svg, 'polyline'),
    ring = document.createElementNS(svg, 'circle')
  ring.setAttribute('r', '3.3')
  guide.classList.add('mesh-leader')
  guide.setAttribute('aria-hidden', 'true')
  guide.append(leader, ring)
  layer.append(guide)
  let previous: LeaderPlacement | undefined
  let previousId = ''
  const meshes = samples.map((s) => s.mesh)
  const markers = vehicle.model!.parts.map((part, i) => {
    const candidates = samples
      .filter((s) => s.part.id === part.id)
      .sort(
        (a, b) =>
          b.bounds.getSize(new THREE.Vector3()).lengthSq() -
          a.bounds.getSize(new THREE.Vector3()).lengthSq(),
      )
    const button = document.createElement('button')
    button.type = 'button'
    button.hidden = true
    button.className = 'mesh-marker'
    const label = String(i + 1).padStart(2, '0')
    button.setAttribute('aria-label', '标注 ' + label + ' ' + part.name)
    const caption = document.createElement('span')
    caption.textContent = part.name
    button.append(label, caption)
    button.addEventListener('click', () => onSelect(part.id))
    layer.appendChild(button)
    return {
      id: part.id,
      candidates,
      button,
      anchor: new THREE.Vector3(),
      visible: false,
    }
  })
  let lastChecked = -Infinity
  const surfaces: MeshMeasure[] = []
  const phases = [0.19, 0.67, 0.43, 0.81, 0.08, 0.56, 0.32, 0.94, 0.72, 0.23]
  function refresh(camera: THREE.Camera, s: ModelViewState, force: boolean) {
    layer.hidden = !s.labels
    if (!s.labels) return
    const now = performance.now(),
      recast = force || now - lastChecked > 95
    if (recast) lastChecked = now
    const width = host.clientWidth,
      height = host.clientHeight
    const used: number[][] = []
    const detail = s.isolated || !!s.selected
    const closeup = detailView(vehicle.id, s)
    let callout: LeaderPlacement | undefined
    layer.classList.toggle('has-focus', detail)
    guide.style.display = 'none'
    const list = [...markers].sort(
      (a, b) => Number(b.id === s.selected) - Number(a.id === s.selected),
    )
    for (const marker of list) {
      const { id, button, anchor, candidates } = marker
      const active = id === s.selected
      const margin = active ? 6 : 19
      if (recast) {
        marker.visible = false
        surfaces.length = 0
        let attempts = 0
        const prefix = active && closeup ? closeup.prefix : ''
        const probe = (candidate: MeshMeasure) => {
          point.add(candidate.part.group.position).project(camera)
          if (
            Math.abs(point.x) > Math.min(0.97, 1 - (2 * margin) / width) ||
            Math.abs(point.y) > Math.min(0.97, 1 - (2 * margin) / height) ||
            Math.abs(point.z) > 1
          )
            return
          attempts++
          ray.setFromCamera(coord.set(point.x, point.y), camera)
          const hit = ray
            .intersectObjects(meshes, false)
            .find(
              (h) =>
                visibleHit(h, plane, true) &&
                Math.abs(point.copy(h.point).project(camera).z) <= 1,
            )
          if (
            hit?.object.userData.partId === id &&
            (!prefix || hit.object.name.startsWith(prefix))
          ) {
            anchor.copy(hit.point)
            marker.visible = true
          }
        }
        for (const candidate of candidates) {
          if (prefix && !candidate.mesh.name.startsWith(prefix)) continue
          if (!measureVisible(candidate)) continue
          const material = candidate.mesh.material as THREE.MeshStandardMaterial
          if (s.mode === 'xray' && material.transparent) continue
          surfaces.push(candidate)
          candidate.bounds.getCenter(point)
          probe(candidate)
          if (marker.visible || surfaces.length >= (active ? 5 : 4)) break
        }
        // Keep the existing 10/4 ray limits. Additional directions are
        // reserved for a selected part whose centre probes all missed.
        if (active && !marker.visible && surfaces.length) {
          for (let i = 0; i < phases.length && attempts < 10; i++) {
            const sample = surfaces[i % surfaces.length]
            if (trianglePoint(sample, phases[i], point)) probe(sample)
            if (marker.visible) break
          }
        }
      }
      if (!marker.visible) {
        button.hidden = true
        continue
      }
      const projected = point.copy(anchor).project(camera)
      const x = ((projected.x + 1) * width) / 2,
        y = ((1 - projected.y) * height) / 2
      if (
        !Number.isFinite(x + y) ||
        x < margin ||
        x > width - margin ||
        y < margin ||
        y > height - margin ||
        Math.abs(projected.z) > 1
      ) {
        button.hidden = true
        continue
      }
      let px = x,
        py = y
      if (active) {
        callout = leaderPlacement(
          x,
          y,
          width,
          height,
          previousId === id ? previous : undefined,
        )
        ;[px, py] = callout.button
        const [ox, oy] = callout.elbow
        guide.style.display = ''
        leader.setAttribute(
          'points',
          [
            [x + (ox - x) * 0.07, y + (oy - y) * 0.07],
            callout.elbow,
            callout.button,
          ].join(' '),
        )
        ring.setAttribute('cx', String(x))
        ring.setAttribute('cy', String(y))
      } else if (
        used.some(([u, v]) => Math.hypot(x - u, y - v) < (detail ? 46 : 37)) ||
        (callout && !clearsLeader(x, y, callout))
      ) {
        button.hidden = true
        continue
      }
      used.push([px, py])
      button.hidden = false
      button.setAttribute('aria-pressed', String(active))
      button.classList.toggle('right-half', px > width / 2)
      button.style.transform =
        'translate3d(' +
        Math.round(px - 14) +
        'px,' +
        Math.round(py - 14) +
        'px,0)'
    }
    previous = callout
    previousId = s.selected
  }
  return { refresh, remove: () => layer.remove() }
}
