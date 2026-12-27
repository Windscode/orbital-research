/**
 * Structural audit of the ten launch assemblies. Run from the repository root.
 * All published dimensions, variants and use of approximate values are documented
 * in docs/LAUNCHER_REVIEW_V26.md. glTF units describe the display scene.
 */
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { isDeepStrictEqual } from 'node:util'
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { loadTypeScript } from './load-typescript.mjs'

const { buildVehicleModel } = loadTypeScript('src/modelGeometry.ts')
const argv = process.argv.slice(2)
const models = argv.find(a => a.startsWith('--models='))?.slice(9) || 'public/models'
const strict = argv.includes('--strict')
const read = async path => JSON.parse(await readFile(path, 'utf8'))
const vehicles = (await read('research/vehicles.json')).filter(v => v.model?.kind === 'rocket')
const references = {
  // Stage counts exclude strap-ons. For Electron the last count is the optional Kick Stage.
  // fairing = [height, diameter], boosters = [count, engines per unit, diameter, optional height].
  'falcon-9': { h: 70, d: 3.66, engines: [9, 1], fairing: [13.2, 5.2], legs: 4, grids: 4 },
  'falcon-heavy': { h: 70, d: 3.66, engines: [9, 1], boosters: [2, 9, 3.66], fairing: [13.2, 5.2], legs: 12, grids: 12 },
  electron: { h: 18, d: 1.2, engines: [9, 1, 1], fairing: [2.5, 1.2] },
  'ariane-6': { h: 62, d: 5.4, engines: [1, 1], boosters: [4, 1, 3.4, 22], fairing: [20, 5.4] },
  'sls-block-1': { h: 98.3, d: 8.4, engines: [4, 1], boosters: [2, 1, 3.7, 54] },
  'saturn-v': { h: 110.6, d: 10.06, engines: [5, 5, 1], strakes: 4 },
  starship: { h: 124, d: 9, engines: [33, 6], flaps: 4, grids: 3 },
  'new-glenn': { h: 98, d: 7, engines: [7, 2], fairing: [null, 7], legs: 6, fins: 4, strakes: 2 },
  'long-march-5': { h: 56.97, d: 5, engines: [2, 2], boosters: [4, 2, 3.35], fairing: [12.2, 5.2] },
  h3: { h: 63, d: 5.2, engines: [2, 1], boosters: [4, 1, 2.5, 14.6], fairing: [16.4, 5.2] }
}

const round = n => Number(n.toFixed(5))
const fmt = n => +n.toFixed(4)
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
const shell = s => s.name === 'thin-exterior-shell'
const main = s => Math.hypot(s.x, s.z) < 1e-4
const longest = xs => xs.reduce((best, s) => s.h > best.h ? s : best)
const span = xs => {
  assert(xs.length, 'Expected a nonempty set of meshes')
  const low = Math.min(...xs.map(s => s.low)), high = Math.max(...xs.map(s => s.high))
  return { low, high, h: high - low }
}

// Return the signed separating gap in the horizontal plane using the actual polygons.
// Only compare parallel exit planes. Neither a bounding circle nor an object AABB
// suffices to decide penetration for a polygonal nozzle rim.
function planarGap(a, b) {
  let result = -Infinity
  for (const points of [a, b]) {
    for (let i = 0; i < points.length; i++) {
      const p = points[i], q = points[(i + 1) % points.length]
      const dx = q.x - p.x, dz = q.z - p.z, length = Math.hypot(dx, dz)
      if (length < 1e-7) continue
      const project = v => (v.x * dz - v.z * dx) / length
      const u = a.map(project), v = b.map(project)
      result = Math.max(result, Math.min(...u) - Math.max(...v), Math.min(...v) - Math.max(...u))
    }
  }
  return result
}

// Convert the actual indexed or unindexed triangles to world space. The boxes
// are only a broad phase for checking that visible parts really meet.
const probe = new THREE.Vector3(), ray = new THREE.Ray()
function surface(vertices, index) {
  const triangles = []
  const n = index?.count ?? vertices.length
  const point = i => vertices[index ? index.getX(i) : i]
  let degenerates = 0
  for (let i=0;i<n;i+=3) {
    const face = new THREE.Triangle(point(i),point(i+1),point(i+2))
    if (face.getArea() < 1e-13) { degenerates++; continue }
    triangles.push({ face, box: new THREE.Box3().setFromPoints([face.a,face.b,face.c]) })
  }
  return { triangles, degenerates, box: new THREE.Box3().setFromPoints(vertices) }
}

function edgesMeet(a,b,tol) {
  for (const [p,q] of [[a.a,a.b],[a.b,a.c],[a.c,a.a]]) {
    if (b.closestPointToPoint(p,probe).distanceToSquared(p) <= tol*tol) return true
    ray.origin.copy(p)
    ray.direction.subVectors(q,p).normalize()
    if (ray.intersectTriangle(b.a,b.b,b.c,false,probe) &&
      p.distanceToSquared(probe) <= p.distanceToSquared(q)+1e-10) return true
  }
  return false
}

const probeBox = new THREE.Box3()
function meet(a,b,tol) {
  if (!probeBox.copy(a.box).expandByScalar(tol).intersectsBox(b.box)) return false
  for (const s of a.triangles) {
    if (!probeBox.copy(s.box).expandByScalar(tol).intersectsBox(b.box)) continue
    for (const t of b.triangles) {
      if (probeBox.intersectsBox(t.box) && (edgesMeet(s.face,t.face,tol) || edgesMeet(t.face,s.face,tol))) return true
    }
  }
  return false
}

// Require real contact in the assembled pose. Shared parent groups or a common
// projected silhouette are not evidence of a physical join. Exclude the diagram's
// tank envelopes as load paths between two otherwise disconnected shell pieces.
function assemblyGraph(shapes, check) {
  const tolerance = .001
  const edges = new Map(shapes.map(s => [s, []]))
  const nozzles = shapes.filter(s => s.bell)
  for (let i=0;i<shapes.length;i++) {
    const a = shapes[i]
    check(a.geometry.degenerates === 0, 'degenerate triangles: ' + a.name)
    for (let j=i+1;j<shapes.length;j++) {
      const b = shapes[j]
      if (!meet(a.geometry,b.geometry,tolerance)) continue
      edges.get(a).push(b)
      edges.get(b).push(a)
    }
  }
  const mounts = new Set(['equipment-deck','octaweb-plane','power-pack-base'])
  for (const n of nozzles) {
    const contacts = edges.get(n)
    check(contacts.some(s => mounts.has(s.name)), 'unmounted nozzle: ' + n.part)
    for (const t of contacts) {
      const valid = mounts.has(t.name) || ['thrust-collar','exit-lip','nozzle-extension-joint'].includes(t.name)
      check(valid, 'unexpected nozzle contact: ' + n.part + ' / ' + t.part + ' ' + t.name)
    }
  }
  const root = shapes.find(s => s.part === 'stage-1' && shell(s))
  const attached = new Set([root])
  for (const s of attached) {
    if (s.name === 'tank-envelope' || s.name === 'solid-segment') continue
    for (const other of edges.get(s)) attached.add(other)
  }
  const loose = shapes.filter(s => !attached.has(s))
  for (const s of loose) check(false, 'disconnected: ' + s.part + ' / ' + s.name)
  return { attached: attached.size, loose: loose.length, triangles: shapes.reduce((n,s) => n+s.geometry.triangles.length,0) }
}

function checkVariant(id, shapes, stages, boosters, core, width, close, check) {
  const byName = name => shapes.filter(s => s.name === name)
  const count = (name,n) => check(byName(name).length === n, name + ' count: ' + byName(name).length)
  const step = name => stages.find(s => s.part === name)
  // Radial symmetry of the selected launch poses, independent of angular origin.
  if (boosters.length) {
    const radii = boosters.map(s => Math.hypot(s.x,s.z))
    const azimuth = boosters.map(s => Math.atan2(s.z,s.x)).sort((a,b) => a-b)
    for (let i=0;i<radii.length;i++) {
      close('booster pitch radius',radii[i],radii[0])
      const sector = (azimuth[i+1] ?? (azimuth[0]+2*Math.PI)) - azimuth[i]
      close('booster interval in radians',sector,2*Math.PI/radii.length,.0001)
    }
  }
  if (['falcon-9','falcon-heavy','electron','new-glenn','saturn-v'].includes(id)) {
    check(core.filter(main).length === 1,'missing center engine')
  }
  switch (id) {
    case 'falcon-heavy':
      close('assembly width',width,12.2)
      for (const b of boosters) {
        const nearby = (s) => distance(b,s)<Math.hypot(s.x,s.z)
        check(byName('stowed-landing-leg').filter(nearby).length === 4,'each side core needs four legs')
        check(byName('grid-fin-lattice').filter(nearby).length === 4,'each side core needs four grid fins')
      }
      break
    case 'electron':
      count('upper-battery-pack',3)
      count('payload-plate',1)
      check(byName('payload-plate')[0]?.high < 18,'payload plate must fit inside fairing')
      break
    case 'ariane-6':
      close('core exit to top',step('stage-1').fromExit,32)
      close('illustrated ULPM including nozzle',(shapes.find(s => s.role === 'lva')?.low ?? 0)-step('stage-2').exit,12)
      break
    case 'sls-block-1':
      close('core exit to top',step('stage-1').fromExit,64.6)
      close('LVSA',shapes.find(s => s.role === 'lvsa')?.h ?? 0,8.4)
      close('OSA',shapes.find(s => s.role === 'osa')?.h ?? 0,1.5)
      close('Orion with LAS',span(shapes.filter(s => s.part === 'payload')).h,20.4)
      count('solid-segment',10)
      break
    case 'saturn-v':
      for (const [part,sta] of [['stage-1',1541],['stage-2',2519],['stage-3',3222.555],['avionics',3258.555]]) {
        close(part + ' STA',step(part).high,(sta+115.36)*.0254)
      }
      close('width across fins',width,63*.3048)
      for (const n of core) close('F-1 nozzle diameter',n.d,144*.0254)
      count('outboard-engine-shroud',4)
      break
    case 'starship':
      close('Super Heavy',step('stage-1').fromExit,72)
      close('Ship',step('stage-2').high-step('stage-2').low,52)
      check(shapes.filter(s => s.part === 'stage-2' && s.nozzleType === 'vacuum').length === 3,'expected three RVacs')
      check(!shapes.some(s => shell(s) && s.low < 70 && s.high > 70),'blocked hot-stage openings')
      count('docking-interface',4)
      count('windward-tps-sector',1)
      count('windward-nose-tps',1)
      break
    case 'h3':
      close('H3 first stage',step('stage-1').fromExit,37)
      close('H3 second stage',step('stage-2').fromExit,12)
      if (core.length === 2) {
        const [a,b]=core
        const sameLine=boosters.filter(s => Math.abs((a.x-b.x)*s.z-(a.z-b.z)*s.x)<.001)
        check(sameLine.length===2,'one opposite SRB-3 pair must align with LE-9 axes')
      }
      break
  }
}

function listMeshes(root) {
  const list = []
  root.updateMatrixWorld(true)
  root.traverse(n => { if (n.isMesh) list.push(n) })
  return list
}

async function inspect(vehicle, check) {
  const { id, model } = vehicle
  const { root, materials } = buildVehicleModel(vehicle, new THREE.Plane())
  const source = listMeshes(root)
  let exportMeshes = null
  if (!argv.includes('--source-only')) {
    const file = await readFile(join(models, id + '.glb'))
    const { scene } = await new GLTFLoader().parseAsync(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength), '')
    exportMeshes = listMeshes(scene)
    check(scene.children[0].userData.vehicleId === id, 'wrong GLB vehicle')
    check(isDeepStrictEqual(scene.children[0].userData.modelMetadata,model), 'stale GLB metadata')
    const record = await read(join(models, id + '.json'))
    check(record.vehicleId === id && isDeepStrictEqual(record.review,model.review) &&
      isDeepStrictEqual(record.parts,model.parts), 'stale model download record')
    check(source.length === exportMeshes.length, 'stale GLB mesh count')
  }

  const h = model.height, scale = h / 8
  const bounds = new THREE.Box3(), v = new THREE.Vector3(), w = new THREE.Vector3()
  let vertices = 0, maxGLBError = 0, layoutMismatch = false
  const shapes = source.map((m, index) => {
    const box = new THREE.Box3(), attr = m.geometry.getAttribute('position')
    const name = m.name, part = m.userData.partId
    const bell = name === 'propulsion-nozzle' ||
      (m.geometry.type === 'LatheGeometry' && m.geometry.parameters.points.length === 8 && !name)
    const points = []
    const other = exportMeshes?.[index], attr2 = other?.geometry.getAttribute('position')
    if (exportMeshes && (attr2?.count !== attr.count || other?.userData.partId !== part)) layoutMismatch = true
    if (other) {
      const a = m.geometry.index, b = other.geometry.index
      if (a?.count !== b?.count || (a && b && a.array.some((n,i) => n !== b.getX(i)))) layoutMismatch = true
    }
    const normal = m.geometry.getAttribute('normal')
    check(normal?.count === attr.count && normal.array.every(Number.isFinite), 'invalid normals: ' + name)
    vertices += attr.count
    for (let j = 0; j < attr.count; j++) {
      v.fromBufferAttribute(attr, j).applyMatrix4(m.matrixWorld)
      if (attr2 && attr2.count === attr.count) {
        w.fromBufferAttribute(attr2, j).applyMatrix4(other.matrixWorld)
        maxGLBError = Math.max(maxGLBError, v.distanceTo(w) * scale)
      }
      // Undo the viewer's recentring only. Preserve every mesh's world rotation.
      v.sub(root.position).multiplyScalar(scale)
      v.y += h / 2
      assert(Number.isFinite(v.x + v.y + v.z), id + ': non-finite vertex')
      box.expandByPoint(v)
      points.push(v.clone())
    }
    bounds.union(box)
    const center = box.getCenter(new THREE.Vector3())
    const low = box.min.y, high = box.max.y
    // The lathe generates the exit ring in azimuth order. Other profile points lie higher.
    const polygon = bell ? points.filter(v => Math.abs(v.y - low) < 1e-5) : []
    if (bell) assert(polygon.length >= 3, id + ': unsupported exit plane')
    return { part, name, bell, polygon, low, high, h: high - low, x: center.x, z: center.z,
      d: box.max.x - box.min.x, grid: m.userData.gridIndex, role: m.userData.launcherRole,
      nozzleType: m.userData.nozzleType, geometry: surface(points,m.geometry.index) }
  })
  if (exportMeshes) {
    check(!layoutMismatch, 'stale GLB group/vertex layout')
    check(maxGLBError < 1e-4, 'GLB vertex drift in m: ' + round(maxGLBError))
  }
  const tubes = shapes.filter(shell), nozzles = shapes.filter(s => s.bell)
  const stageOne = longest(tubes.filter(s => s.part === 'stage-1' && main(s)))
  const boosters = []
  for (const s of tubes.filter(s => s.part === 'boosters').sort((a, b) => b.h - a.h)) {
    if (!boosters.some(t => distance(t, s) < 1e-3)) boosters.push(s)
  }
  // On Falcon Heavy all 27 lower nozzles belong to the same documented engine group.
  const units = [stageOne, ...boosters]
  const owner = s => units.reduce((best, t) => distance(t, s) < distance(best, s) ? t : best)
  const lower = nozzles.filter(s => s.part === 'engine' || s.part === 'boosters')
  const core = lower.filter(s => owner(s) === stageOne)
  const expected = references[id]
  const counts = [core.length, ...expected.engines.slice(1).map((_, i) =>
    nozzles.filter(s => s.part === 'stage-' + (i + 2)).length)]
  const [n = 0, per, d, length] = expected.boosters ?? []
  const close = (name, value, target, tol = .005) => {
    if (target != null) check(Math.abs(value - target) <= tol, name + ': ' + round(value) + ' vs ' + target)
  }
  const metrics = bounds.getSize(new THREE.Vector3())
  close('declared height', h, expected.h)
  close('stack height', metrics.y, expected.h)
  close('first-stage barrel diameter', stageOne.d, expected.d)
  close('metadata diameter', model.diameter, expected.d)
  close('tip station', bounds.max.y, expected.h)
  close('exit station', Math.min(...lower.map(s => s.low)), 0)
  check(counts.every((c, i) => c === expected.engines[i]), 'main engines by stage: ' + counts)
  check(nozzles.length === expected.engines.reduce((a, b) => a + b) + n * (per || 0), 'unexpected total nozzle count')
  check(boosters.length === n && model.boosters === n, 'booster count: ' + boosters.length)
  check(model.engineCount === counts[0], 'wrong per-core engineCount')
  const sides = boosters.map((s, i) => {
    const engines = lower.filter(t => owner(t) === s)
    const skin = shapes.filter(t => t.part === 'boosters' &&
      (shell(t) || t.name === 'ogive-fairing' || t.name === 'booster-nose') && owner(t) === s)
    const size = span([...skin, ...engines])
    const clearance = distance(stageOne, s) - (stageOne.d + s.d) / 2
    check(clearance >= -.001, 'booster intersects core: ' + i)
    check(engines.length === per, 'booster ' + i + ' nozzles: ' + engines.length)
    close('booster ' + i + ' diameter', s.d, d)
    close('booster ' + i + ' length', size.h, length, .05)
    return { x: s.x, z: s.z, d: s.d, clearance, engines: engines.length, ...size }
  })
  let fairing = null
  if (expected.fairing) {
    const skin = shapes.filter(s => s.part === 'fairing' && (shell(s) || s.name === 'ogive-fairing'))
    fairing = { ...span(skin), d: Math.max(...skin.map(s => s.d)) }
    close('fairing diameter', fairing.d, expected.fairing[1])
    close('fairing length', fairing.h, expected.fairing[0])
  }
  const gridRods = shapes.filter(s => s.name === 'grid-fin-lattice')
  const grids = gridRods.some(s => s.grid != null)
    ? new Set(gridRods.map(s => s.grid)).size : gridRods.length / 15
  const count = name => shapes.filter(s => s.name === name).length
  const features = {
    grids, legs: count('stowed-landing-leg'), flaps: count('ship-body-flap'),
    fins: count('actuated-aerodynamic-fin'), strakes: count('aerodynamic-strake')
  }
  for (const [k, v] of Object.entries(features)) check(v === (expected[k] || 0), k + ': ' + v + ' vs ' + (expected[k] || 0))

  const hits = []
  for (const [index, a] of nozzles.entries()) {
    for (const b of nozzles.slice(index + 1)) {
      if (Math.abs(a.low - b.low) > 1e-4) continue
      // Cheap circular broad phase. Only a positive separating axis certifies separation.
      if (distance(a, b) > (a.d + b.d) * .51) continue
      const gap = planarGap(a.polygon, b.polygon)
      if (gap < -.0001) hits.push(gap)
    }
  }
  check(!hits.length, 'intersecting coplanar nozzle pairs: ' + hits.length)
  const stages = ['stage-1','stage-2','stage-3','avionics','payload'].flatMap(part => {
    const skin = shapes.filter(s => s.part === part && main(s) && (shell(s) || s.name === 'ogive-fairing'))
    if (!skin.length) return []
    const { low, high } = span(skin)
    const engines = part === 'stage-1' ? core : nozzles.filter(s => s.part === part)
    const exit = engines.length ? span(engines).low : null
    return [{ part, low, high, exit, fromExit: exit == null ? null : high - exit }]
  })
  const contacts = assemblyGraph(shapes,check)
  checkVariant(id,shapes,stages,boosters,core,metrics.x,close,check)
  const report = {
    id, target: expected.h, height: metrics.y, minY: bounds.min.y, maxY: bounds.max.y,
    widthX: metrics.x, widthZ: metrics.z, diameter: stageOne.d,
    engines: counts, totalEngines: nozzles.length, stages, boosters: sides, fairing, features,
    nozzleIntersections: hits.length, deepestIntersection: Math.min(...hits, 0),
    contacts, vertices, meshes: shapes.length, glbMaxVertexDelta: exportMeshes ? maxGLBError : null
  }
  for (const m of [...source, ...(exportMeshes || [])]) m.geometry.dispose()
  for (const mat of materials) mat.dispose()
  return report
}

assert.deepEqual(vehicles.map(v => v.id).sort(), Object.keys(references).sort(), 'Update audit for new launch vehicles')
for (const file of ['model-research-v8','model-research-rockets-v8']) {
  const reviews = await read('research/' + file + '.json')
  for (const v of vehicles) {
    assert.deepEqual(reviews.find(m => m.id===v.id),v.model.review,v.id + ' review mismatches ' + file)
    const urls = new Set(v.sources.map(s => s.url))
    for (const item of [...v.model.review.features,...v.model.parts]) {
      assert(urls.has(item.sourceUrl),v.id + ' missing source: ' + item.sourceUrl)
    }
  }
}
const rows = []
for (const v of vehicles) {
  const findings = []
  const row = await inspect(v, (ok, message) => { if (!ok && !findings.includes(message)) findings.push(message) })
  rows.push({ ...row, findings })
}
if (argv.includes('--json')) {
  console.log(JSON.stringify(rows, (_, x) => typeof x === 'number' ? round(x) : x, 2))
} else {
  console.table(rows.map(r => ({
    id: r.id, target: r.target, H: fmt(r.height), D: fmt(r.diameter),
    engines: r.engines.join('+') + (r.boosters.length ? ' / ' + r.boosters.length + '×' + r.boosters[0].engines : ''),
    hits: r.nozzleIntersections, vertices: r.vertices,
    glbDelta: r.glbMaxVertexDelta == null ? 'skip' : round(r.glbMaxVertexDelta), findings: r.findings.length
  })))
  for (const { id, findings } of rows) if (findings.length) console.log(id, findings.join(' | '))
}
if (strict && rows.some(r => r.findings.length)) process.exitCode = 1
