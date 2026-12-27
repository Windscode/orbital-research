import * as THREE from 'three'
import type { ModelBuilderContext, Point3 } from '../modelTypes'

export const tau = Math.PI * 2
export const white = '#e9ebed', silver = '#b1bac0', steel = '#687681', graphite = '#262e38'
export const carbon = '#1a2028', bronze = '#b48753', ice = '#87afc9', hydrogen = '#c8dce3'
type Group = THREE.Group
export type Axis = [x: number, z: number]
type Station = [radius: number, height: number]
type Segment = [start: Point3, end: Point3]
const origin: Axis = [0, 0]

export function offset(angle: number, radius: number, [x,z]: Axis = origin): Axis {
  return [x + Math.cos(angle) * radius, z + Math.sin(angle) * radius]
}

export function around(angle: number, radius: number, height: number, tangent = 0, axis: Axis = origin): Point3 {
  const [x,z] = offset(angle, radius, axis)
  return [x - Math.sin(angle) * tangent, height, z + Math.cos(angle) * tangent]
}

const splitDirections: Record<string, Point3> = {
  fairing: [-1.4, 1.1, 0], payload: [0, 2, 0], 'stage-1': [0, -1.15, 0],
  'stage-2': [0, 1, 0], 'stage-3': [0, 1.55, .2], boosters: [-1.7, -.4, 0],
  engine: [0, -2, 0], tank: [1.55, .1, 0], legs: [.9, -.4, .9],
  avionics: [1, 1, 1], heatshield: [0, .2, 1.4]
}

/**
 * Construction coordinates are metres, +Y from the lowest nozzle exit towards the tip.
 * The viewer and downloadable GLB keep the site's existing eight-unit display scale.
 * See docs/LAUNCHER_REVIEW_V26.md for referenced versus illustrative dimensions.
 */
export function launcherGeometry(ctx: ModelBuilderContext) {
  const { model, group, mesh } = ctx
  const u = 8 / model.height
  const at = ([x,y,z]: Point3): Point3 => [x*u, y*u-4, z*u]
  const center = (y: number, [x,z]: Axis): Point3 => at([x,y,z])
  const groups = new Map(model.parts.map(p =>
    [p.id, group(p.id, new THREE.Vector3(...splitDirections[p.id]))] as const))
  const get = (id: string) => {
    const g = groups.get(id)
    if (!g) throw new Error(ctx.vehicle.id + ': unknown launcher group ' + id)
    return g
  }
  const named = (m: THREE.Mesh, name: string) => {
    m.name = name
    return m
  }

  // Stack adjacent thin shells instead of hiding a full tube under each contrasting panel.
  function tube(g: Group, r: number, low: number, high: number, color: string, axis: Axis = origin, top = r) {
    return named(mesh(g, new THREE.CylinderGeometry(top*u,r*u,(high-low)*u,64,1,true),
      color, center((low+high)/2,axis), true), 'thin-exterior-shell')
  }

  function stack(g: Group, r: number, low: number, sections: [top: number, color: string][], axis: Axis = origin) {
    for (const [high,color] of sections) {
      tube(g, r, low, high, color, axis)
      low = high
    }
  }

  // Lathe poles share one axis. Control points are (radius, absolute height).
  function profile(g: Group, name: string, stations: Station[], color: string,
    axis: Axis = origin, outer = true, segments = 40, start = 0, sweep = tau) {
    const points = stations.map(([r,y]) => new THREE.Vector2(r*u,y*u))
    const geometry = new THREE.LatheGeometry(points,segments,start,sweep)
    if (stations[0][0] === 0 || stations.at(-1)![0] === 0) {
      // A repeated vertex at a pole only needs a single triangle per angular step.
      const index: number[] = []
      for (let i=0;i<segments;i++) for (let j=0;j<points.length-1;j++) {
        const a=i*points.length+j, b=a+points.length
        if (points[j].x>0) index.push(a,b,a+1)
        if (points[j+1].x>0) index.push(b+1,a+1,b)
      }
      geometry.setIndex(index)
    }
    return named(mesh(g,geometry,color,center(0,axis),outer),name)
  }

  function deck(g: Group, r: number, top: number, thickness: number, color = steel, axis: Axis = origin,
    name = 'equipment-deck', outer = false) {
    return named(mesh(g, new THREE.CylinderGeometry(r*u,r*u,thickness*u,64),
      color, center(top-thickness/2,axis),outer),name)
  }

  function collar(g: Group, r: number, y: number, width: number, color = steel,
    axis: Axis = origin, name = 'joint-band') {
    const t = Math.min(width * .28, r * .018)
    return profile(g,name,[[r,y-width/2],[r+t,y-width*.28],[r+t,y+width*.28],[r,y+width/2]],
      color,axis,true,64)
  }

  function slab(g: Group, size: Point3, pos: Point3, color: string, name: string, outer = false, rotation = 0) {
    const m = named(ctx.box(g,[size[0]*u,size[1]*u,size[2]*u],at(pos),color,outer),name)
    m.rotation.y = rotation
    return m
  }

  function prism(g: Group, name: string, face: Point3[], normal: Point3, color: string, outer = true) {
    const [x,y,z] = normal
    const faces = [-.5,.5].map(s => face.map(([a,b,c]) => at([a+x*s,b+y*s,c+z*s])))
    return named(ctx.loft(g,faces,color,outer),name)
  }

  // Batch parallel ribs, lattice struts or hinge frames sharing a material into one draw.
  function rods(g: Group, lines: Segment[], r: number, color: string, name: string, outer = true) {
    const positions: number[] = [], indices: number[] = []
    const n = 8
    for (const [p,q] of lines) {
      const a = new THREE.Vector3(...at(p)), b = new THREE.Vector3(...at(q))
      const direction = b.clone().sub(a).normalize()
      const hint = Math.abs(direction.x) < .8 ? new THREE.Vector3(1,0,0) : new THREE.Vector3(0,0,1)
      const v = new THREE.Vector3().crossVectors(direction,hint).normalize()
      const w = new THREE.Vector3().crossVectors(direction,v)
      const base = positions.length / 3
      for (let i=0;i<n;i++) {
        const angle = tau*i/n
        const d = v.clone().multiplyScalar(r*u*Math.cos(angle)).addScaledVector(w,r*u*Math.sin(angle))
        for (const t of [a,b]) positions.push(t.x+d.x,t.y+d.y,t.z+d.z)
        const j=base+i*2, k=base+(i+1)%n*2
        indices.push(j,k,k+1,j,k+1,j+1)
        if (i>0 && i<n-1) indices.push(base,k,j,base+1,j+1,k+1)
      }
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3))
    geo.setIndex(indices)
    geo.computeVertexNormals()
    return named(mesh(g,geo,color,[0,0,0],outer),name)
  }

  function ribs(g: Group, r: number, low: number, high: number, n: number, width: number,
    color: string, axis: Axis = origin) {
    return rods(g,Array.from({length:n},(_,i) => {
      const a = i*tau/n
      return [around(a,r,low,0,axis),around(a,r,high,0,axis)]
    }),width,color,'skirt-ribs')
  }

  function raceway(g: Group, angle: number, r: number, low: number, high: number, thickness: number,
    color = silver, axis: Axis = origin) {
    const pos = (rad: number,y: number) => around(angle,rad,y,0,axis)
    const off = r+thickness*.7, bend = thickness*3
    rods(g,[[pos(r,low),pos(off,low+bend)],[pos(off,low+bend),pos(off,high-bend)],
      [pos(off,high-bend),pos(r,high)]],thickness,color,'external-raceway')
  }

  function nose(r: number, base: number, tip: number, power = .65): Station[] {
    // A smooth ogive approximation, with a vertical tangent at the straight barrel.
    return Array.from({length:25},(_,i) => {
      const t = i/24
      return [r*Math.pow(1-t*t,power),base+(tip-base)*t]
    })
  }

  function fairing(g: Group, r: number, low: number, shoulder: number, tip: number, color: string,
    axis: Axis = origin, baseRadius = r, adapter = 0) {
    if (adapter) tube(g,baseRadius,low,low+adapter,color,axis,r)
    tube(g,r,low+adapter,shoulder,color,axis)
    const cap = nose(r,shoulder,tip)
    profile(g,'ogive-fairing',cap,color,axis,true,64)
    const seams: Segment[] = []
    for (const sign of [-1,1]) {
      const points: Station[] = [[baseRadius,low]]
      if (adapter) points.push([r,low+adapter])
      points.push(...cap.slice(0,-1))
      const edge = ([radius,y]: Station): Point3 => [axis[0],y,axis[1]+sign*radius]
      for (let i=1;i<points.length;i++) seams.push([edge(points[i-1]),edge(points[i])])
    }
    rods(g,seams,r*.006,steel,'fairing-split-lines')
    collar(g,baseRadius,low+.045*r,.09*r,steel,axis,'fairing-base-ring')
  }

  function boosterNose(g: Group, axis: Axis, r: number, base: number, tip: number, color: string, lean = 0) {
    // Tilt the axis of successive sections inward, preserving a circular base at the joint.
    const norm = Math.hypot(...axis)
    const sections: Point3[][] = []
    const segments = 40, points = nose(r,base,tip,.74)
    for (const [radius,y] of points.slice(0,-1)) {
      const drift = 1 - lean*(1-radius/r)/norm
      const a: Axis = [axis[0]*drift,axis[1]*drift]
      sections.push(Array.from({length:segments},(_,i) => at(around(i*tau/segments,radius,y,0,a))))
    }
    const positions = sections.flat(2), indices: number[] = []
    const pole = positions.length/3
    positions.push(...at([axis[0]*(1-lean/norm),tip,axis[1]*(1-lean/norm)]))
    for (let i=0;i<sections.length;i++) for (let j=0;j<segments;j++) {
      const a=i*segments+j, b=i*segments+(j+1)%segments
      if (i===sections.length-1) indices.push(a,pole,b)
      else indices.push(a,a+segments,b+segments,a,b+segments,b)
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3))
    geo.setIndex(indices)
    geo.computeVertexNormals()
    return named(mesh(g,geo,color,[0,0,0],true),'booster-nose')
  }

  /** Fairing around an outboard engine. Trim each arc at the barrel rather than
   * continuing an arbitrary half cone through the wall and the adjacent tank. */
  function shroud(g: Group, angle: number, barrel: number, pitch: number, rows: Station[], color: string) {
    const positions: number[] = [], indices: number[] = [], steps=28
    for (const [k,[radius,y]] of rows.entries()) {
      const contact = barrel-.012
      const half = Math.acos((contact*contact-pitch*pitch-radius*radius)/(2*pitch*radius))
      for (let i=0;i<=steps;i++) {
        const a=(i/steps*2-1)*half
        positions.push(...at(around(angle,pitch+radius*Math.cos(a),y,radius*Math.sin(a))))
        if (k>0 && i>0) {
          const j=k*(steps+1)+i, p=j-steps-1
          indices.push(p-1,j-1,j,p-1,j,p)
        }
      }
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3))
    geo.setIndex(indices)
    geo.computeVertexNormals()
    named(mesh(g,geo,color,[0,0,0],true),'outboard-engine-shroud')
  }

  // Functional envelopes only. The hatches, insulation, bulkheads and fill levels
  // cannot be inferred from the two coloured envelopes or their positions.
  function tank(g: Group, r: number, low: number, high: number, color: string, axis: Axis = origin,
    wall = model.diameter/2) {
    const dome = Math.min(r*.41,(high-low)*.27), stations: Station[] = []
    for (const sign of [-1,1]) for (let i=0;i<=6;i++) {
      const theta = Math.PI/2 * (sign<0 ? 1-i/6 : i/6)
      const y = sign<0 ? low + dome*(1-Math.sin(theta)) : high - dome*(1-Math.sin(theta))
      stations.push([i===(sign<0 ? 0 : 6) ? 0 : r*Math.cos(theta),y])
    }
    // Join each illustrative envelope to the barrel with a narrow section marker.
    // This is a graphic boundary, not an inferred tank support or fluid level.
    if (wall>r) {
      const mid=(low+high)/2, t=Math.min(.014*r,.05*(high-low))
      stations.splice(7,0,[r,mid-t],[wall,mid],[r,mid+t])
    }
    return profile(g,'tank-envelope',stations,color,axis,false,32)
  }

  function pair(g: Group, r: number, low: number, split: number, high: number, lower: string, upper: string,
    axis: Axis = origin, wall = model.diameter/2) {
    const gap = .018*r
    tank(g,r,low,split-gap,lower,axis,wall)
    tank(g,r,split+gap,high,upper,axis,wall)
  }

  function avionics(g: Group, r: number, height: number, wall = r) {
    const t=.04*r
    deck(g,wall,height,t,steel,origin,'instrument-deck')
    for (let i=0;i<8;i++) {
      const a=i*tau/8
      slab(g,[.24*r,.12*r,.18*r],around(a,.71*r,height+.06*r),
        i%2 ? bronze : '#729794','avionics-module',false,-a)
    }
  }

  function bell(g: Group, r: number, exit: number, top: number, axis: Axis = origin,
    type: 'liquid'|'solid'|'vacuum'|'f1' = 'liquid') {
    // The exit ring is the lowest vertex row, including its bevel. A separate
    // torus centred on that row would extend the model below the launch datum.
    const h = top-exit, throat = type==='solid' ? .38 : type==='vacuum' ? .17 : .23
    const seat = type==='f1' ? .258 : .31, collar = type==='f1' ? .266 : .4
    const path: Station[] = [
      [.965*r,exit+h*.015], [r,exit], [.997*r,exit+h*.025],
      [.95*r,exit+h*.15], [.82*r,exit+h*.34], [.6*r,exit+h*.54],
      [.37*r,exit+h*.68], [throat*r,exit+h*.79], [throat*r,exit+h*.86], [seat*r,top]
    ]
    const nozzle = profile(g,'propulsion-nozzle',path,type==='vacuum' ? '#5f6267' : '#3d434b',axis,false,32)
    nozzle.userData.nozzleType = type
    profile(g,'exit-lip',[[.998*r,exit+h*.006],[1.002*r,exit+h*.008],[r,exit+h*.04]],
      type==='solid' ? bronze : silver,axis,false,32)
    profile(g,'thrust-collar',[[r*(throat+.02),exit+h*.83],[r*collar,exit+h*.88],[r*collar,top]],
      type==='solid' ? steel : bronze,axis,false,20)
    if (type==='f1') {
      profile(g,'nozzle-extension-joint',[[.778*r,exit+h*.36],[.88*r,exit+h*.38],
        [.88*r,exit+h*.435],[.681*r,exit+h*.45]],steel,axis,false,32)
    }
    return nozzle
  }

  function cluster(g: Group, count: number, radius: number, exit: number, mount: number,
    pitch: number, axis: Axis = origin, phase = 0, type: Parameters<typeof bell>[5] = 'liquid') {
    const centered = [1,5,7,9].includes(count)
    const outer = count - Number(centered)
    if (centered) bell(g,radius,exit,mount,axis,type)
    for (let i=0;i<outer;i++) bell(g,radius,exit,mount,offset(phase+i*tau/outer,pitch,axis),type)
  }

  function attach(g: Group, angle: number, core: number, radial: number, br: number,
    y: number, size: number, color = steel) {
    const a = around(angle,core-.012,y)
    const outerRadius = radial-br+.006
    const links: Segment[] = [
      [a,around(angle,outerRadius,y)],
      [around(angle,core-.012,y+.7*size),around(angle,outerRadius,y,-.25*size)],
      [around(angle,core-.012,y-.7*size),around(angle,outerRadius,y,.25*size)]
    ]
    rods(g,links,.079*size,color,'booster-interface')
    slab(g,[.12*size,.74*size,.55*size],around(angle,outerRadius-.04,y),
      graphite,'separation-fitting',true,-angle)
  }

  let gridIndex = 0
  function grid(g: Group, angle: number, r: number, y: number, height: number, width: number,
    axis: Axis = origin, deployed = false) {
    const p = (a: number,b: number) => around(angle,deployed ? r+a+.1 : r+.125,
      deployed ? y : y+a-height/2,b,axis)
    const lines: Segment[] = []
    const n = deployed ? 9 : 6
    for (let i=0;i<=n;i++) {
      const x = height*i/n, z = width*(i/n-.5)
      lines.push([p(x,-width/2),p(x,width/2)],[p(0,z),p(height,z)])
    }
    const frame = rods(g,lines,Math.min(height,width)*.017,graphite,'grid-fin-lattice')
    frame.userData.gridIndex = gridIndex++
    const hinge = p(0,0)
    const inner = around(angle,r-.02,hinge[1],0,axis)
    rods(g,[[p(0,-width/2),p(0,width/2)],[inner,hinge]],.069*width,steel,'grid-fin-hinge')
  }

  function leg(g: Group, angle: number, r: number, low: number, high: number, axis: Axis = origin,
    color = graphite) {
    const w = .16*r
    const p = (off: number, y: number, t = 0) => around(angle,r+off,y,t,axis)
    const panel = [p(.21,low,-w),p(.21,low,w),p(.095,high,w*.19),p(.095,high,-w*.19)]
    prism(g,'stowed-landing-leg',panel,[.145*Math.cos(angle),0,.145*Math.sin(angle)],color)
    const braces: Segment[] = []
    for (const sign of [-1,1]) {
      braces.push([p(-.015,low+.4,sign*w),p(.215,low+.4,sign*w)])
      braces.push([p(.215,low+.4,sign*w),p(.109,high-.08,sign*w*.14)])
    }
    braces.push([p(-.015,high-.09),p(.109,high-.09)])
    rods(g,braces,.032,steel,'landing-leg-linkage')
  }

  return { get, tube, stack, profile, deck, collar, slab, prism, rods, ribs, raceway, nose, fairing, boosterNose,
    tank, pair, avionics, bell, cluster, attach, grid, leg, shroud }
}

export type Launcher = ReturnType<typeof launcherGeometry>
