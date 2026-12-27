import {
  arcsecToRad, webbMirrors, webbApproximation, webbSegments, webbStruts,
  type XY, type XYZ, type SegmentId, type StrutId, type Mirror,
} from './reference'

export type WebbStatus = 'pass' | 'gap' | 'strut' | 'miss'
export type WebbInput = { point: XY; field: XY }
export type WebbReflection = {
  mirror: Mirror
  point: XYZ
  /** Unit normal oriented into the incident half-space. */
  normal: XYZ
  incoming: XYZ
  outgoing: XYZ
  /** Projected distance to the schematic aperture edge. Null for PM. */
  clearanceM: number | null
}
export type WebbTrace = WebbInput & {
  segment: SegmentId | null
  status: WebbStatus
  obstruction: StrutId | null
  missed: Exclude<Mirror,'PM'> | null
  /** Intersection with the mathematical extension when the mirror is missed. */
  missPoint: XYZ | null
  /** PM, SM, TM, FSM and exit, ending at the last valid hit on a miss. */
  path: XYZ[]
  reflections: WebbReflection[]
  exit: XYZ | null
}

const { sin, cos, abs, sqrt, hypot } = Math
const { PM, SM, TM, FSM } = webbMirrors
type Conic = typeof PM | typeof SM | typeof TM
const finite = ([x,y]: XY) => Number.isFinite(x) && Number.isFinite(y)

// The STPSF support projections have repeated vertices and non-convex
// edges. Include exact boundaries for both segment and support masks.
// A point on a support always remains blocked. Gaps, the central hole
// and the region outside the perimeter have no segment to illuminate.
const eps = 1e-11
const bounds = webbSegments.map(s=>{
  const xs=s.corners.map(p=>p[0]), ys=s.corners.map(p=>p[1])
  return {id:s.id,corners:s.corners,left:Math.min(...xs)-eps,right:Math.max(...xs)+eps,
    bottom:Math.min(...ys)-eps,top:Math.max(...ys)+eps}
})
function inside([x,y]: XY, polygon: readonly XY[]) {
  let odd=false
  for(let i=0, j=polygon.length-1; i<polygon.length; j=i++){
    const [a,b]=polygon[j], [u,v]=polygon[i]
    if(Math.abs((x-a)*(v-b)-(y-b)*(u-a))<=eps &&
       x>=Math.min(a,u)-eps && x<=Math.max(a,u)+eps &&
       y>=Math.min(b,v)-eps && y<=Math.max(b,v)+eps) return true
    if ((b>y)!==(v>y) && x < a+(u-a)*(y-b)/(v-b)) odd=!odd
  }
  return odd
}

export function webbPupilAt(point: XY){
  if(!finite(point))throw new RangeError('入瞳坐标必须是有限的米数。')
  const segment=bounds.find(s=>
    point[0]>=s.left && point[0]<=s.right && point[1]>=s.bottom && point[1]<=s.top &&
    inside(point,s.corners)
  )?.id ?? null
  const obstruction=segment ? webbStruts.find(s=>inside(point,s.corners))?.id ?? null : null
  return {segment,obstruction}
}

// In this frame a positive field direction points *toward* the object.
// The photon travels oppositely. Input coordinates are angular separations
// from V1, not a spacecraft attitude in right ascension and declination.
function fromSky(field: XY): XYZ {
  const u=field[0]*arcsecToRad, v=field[1]*arcsecToRad
  if(!finite(field)||abs(u)>=Math.PI/2||abs(v)>=Math.PI/2)
    throw new RangeError('场角要用角秒表示，并落在望远镜前半球。')
  return [-sin(u)*cos(v),-sin(v),-cos(u)*cos(v)]
}
const dot=(p: XYZ,d: XYZ)=>p[0]*d[0]+p[1]*d[1]+p[2]*d[2]
const scale=(v: XYZ,k:number): XYZ=>[v[0]*k,v[1]*k,v[2]*k]
const walk=(p: XYZ,d: XYZ,t:number): XYZ=>[p[0]+d[0]*t,p[1]+d[1]*t,p[2]+d[2]*t]

function normalAt(p: XYZ,s: Conic): XYZ {
  return [p[0],p[1]-s.y,(1+s.conic)*(p[2]-s.z)-s.radius]
}

function reflection(mirror:Mirror,point:XYZ,incoming:XYZ,n:XYZ,clearanceM:number|null): WebbReflection{
  const normal=scale(n,(dot(incoming,n)>0?-1:1)/hypot(...n))
  const outgoing=walk(incoming,normal,-2*dot(incoming,normal))
  return {mirror,point,normal,incoming,outgoing,clearanceM}
}

// Solve x² + (y-y₀)² + (1+k)(z-z₀)² = 2R(z-z₀).
// The positive-distance root closest to the ray origin need not be the
// physical sheet of a hyperboloid. Keep only the vertex branch, using
// R - (1+k)(z-z₀) >= 0, then take its first forward hit.
function hit(p:XYZ,d:XYZ,s:Conic): XYZ|null {
  const x=p[0], y=p[1]-s.y, z=p[2]-s.z
  const u=d[0], v=d[1], w=d[2], k=1+s.conic, r=s.radius
  const a=u*u+v*v+k*w*w
  const b=x*u+y*v+(k*z-r)*w
  const c=x*x+y*y+z*(k*z-2*r)
  const delta=b*b-a*c
  if(delta<0)return null
  const root=sqrt(delta)
  const q=-b-(b<0?-root:root)
  const candidates = abs(a)<1e-14 ? [-c/(2*b)] :
    (q===0 ? [-b/a] : [q/a,c/q])
  let distance=Infinity
  for(const t of candidates) {
    if(t>0 && t<distance && r-k*(z+w*t)>=0)distance=t
  }
  return Number.isFinite(distance)?walk(p,d,distance):null
}

export function traceWebb(input:WebbInput): WebbTrace {
  const {point,field}=input
  const initial=fromSky(field)
  const {segment,obstruction}=webbPupilAt(point)
  const result: WebbTrace = {
    point,field,segment,obstruction,
    status:segment ? obstruction?'strut':'pass':'gap',
    missed:null,missPoint:null,path:[],reflections:[],exit:null,
  }
  if(!segment||obstruction)return result

  function miss(mirror:Exclude<Mirror,'PM'>,p:XYZ|null){
    result.status='miss'
    result.missed=mirror
    result.missPoint=p
    return result
  }
  function bounce(s:WebbReflection){
    result.path.push(s.point)
    result.reflections.push(s)
    return s.outgoing
  }
  const [x,y]=point, r2=x*x+y*y
  const sag=r2/(PM.radius+sqrt(PM.radius**2-(1+PM.conic)*r2))
  const primary:XYZ=[x,y,sag]
  const a=bounce(reflection('PM',primary,initial,normalAt(primary,PM),null))

  const secondary=hit(primary,a,SM)
  if(!secondary)return miss('SM',null)
  const smClear=SM.diameter/2-hypot(secondary[0],secondary[1]-SM.y)
  if(smClear<0)return miss('SM',secondary)
  const b=bounce(reflection('SM',secondary,a,normalAt(secondary,SM),smClear))

  const tertiary=hit(secondary,b,TM)
  if(!tertiary)return miss('TM',null)
  const tmClear=Math.min(TM.width/2-abs(tertiary[0]),
    TM.height/2-abs(tertiary[1]-webbApproximation.tmRectangleCenterY))
  if(tmClear<0)return miss('TM',tertiary)
  const c=bounce(reflection('TM',tertiary,b,normalAt(tertiary,TM),tmClear))

  const distance=(FSM.z-tertiary[2])/c[2]
  if(!Number.isFinite(distance)||distance<=0)return miss('FSM',null)
  const steering=walk(tertiary,c,distance)
  const fsmClear=FSM.diameter/2-hypot(steering[0],steering[1]-FSM.y)
  if(fsmClear<0)return miss('FSM',steering)
  const d=bounce(reflection('FSM',steering,c,[0,0,-1],fsmClear))

  // The beam continues into the instrument module. This synthetic section
  // does not model the pickoffs, curved image surface or camera detectors.
  result.exit=walk(steering,d,(webbApproximation.sectionZM-steering[2])/d[2])
  result.path.push(result.exit)
  return result
}
