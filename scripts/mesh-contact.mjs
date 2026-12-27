import * as T from 'three'

// Group triangle surfaces in physical metres. Start with welded vertex
// keys, then check contacts between components (including edges piercing
// face interiors). This catches floating trims on a batched mesh. It says
// nothing about whether a real bracket would carry a particular load.
// Vertex keys round to 0.1 mm. Only overlapping AABBs are compared below.
export function contactGroups(os, verts) {
  const tri = [],
    tag = new Map(),
    list = []
  const root = (i) => (list[i] === i ? i : (list[i] = root(list[i])))
  const join = (a, b) => {
    let x = root(a),
      y = root(b)
    if (x !== y) list[Math.max(x, y)] = Math.min(x, y)
  }
  function key(p) {
    return p
      .toArray()
      .map((n) => Math.round(n * 1e4))
      .join('/')
  }
  for (const o of os) {
    const xyz = verts(o),
      ind = o.geometry.index?.array ?? xyz.map((_, i) => i)
    for (let j = 0; j < ind.length; j += 3) {
      const n = tri.length
      list.push(n)
      const ps = ind.slice(j, j + 3),
        vs = Array.from(ps, (i) => xyz[i])
      const t = new T.Triangle(...vs)
      for (const p of vs) {
        const k = key(p)
        if (tag.has(k)) join(n, tag.get(k))
        tag.set(k, n)
      }
      tri.push({ name: o.name, n, t, vs, box: new T.Box3().setFromPoints(vs) })
    }
  }
  const set = new Map()
  for (const face of tri) {
    const i = root(face.n)
    if (!set.has(i)) set.set(i, { i, box: new T.Box3(), faces: [] })
    let s = set.get(i)
    s.box.union(face.box)
    s.faces.push(face)
  }
  const parts = Array.from(set.values()).sort(
    (a, b) => a.box.min.x - b.box.min.x,
  )
  const ray = new T.Ray(),
    w = new T.Vector3()
  function cuts(a, b) {
    for (let i = 0; i < 3; i++) {
      const p = a.vs[i],
        d = a.vs[(i + 1) % 3].clone().sub(p)
      ray.set(p, d)
      if (
        ray.intersectTriangle(...b.vs, false, w) &&
        p.distanceToSquared(w) <= d.lengthSq() + 1e-10
      )
        return true
      if (b.t.closestPointToPoint(p, w).distanceToSquared(p) < 1e-8) return true
    }
    return false
  }
  for (let a = 0; a < parts.length; a++) {
    const x = parts[a]
    for (let b = a + 1; b < parts.length; b++) {
      const y = parts[b]
      if (x.box.max.x < y.box.min.x) break
      if (root(x.i) === root(y.i) || !x.box.intersectsBox(y.box)) continue
      loop: for (const f of x.faces) {
        if (!f.box.intersectsBox(y.box)) continue
        for (const g of y.faces) {
          if (f.box.intersectsBox(g.box) && (cuts(f, g) || cuts(g, f))) {
            join(x.i, y.i)
            break loop
          }
        }
      }
    }
  }
  const graph = new Map()
  for (const face of tri) {
    const i = root(face.n)
    if (!graph.has(i))
      graph.set(i, { i, box: new T.Box3(), names: new Set(), faces: 0 })
    let s = graph.get(i)
    s.box.union(face.box)
    s.names.add(face.name)
    s.faces++
  }
  return Array.from(graph.values()).sort((a, b) => b.faces - a.faces)
}
