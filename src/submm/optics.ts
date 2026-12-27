/** SI metres. Herschel/Planck instrument interface document SCI-PT-IIDA-04624,
 * issue 3/0, Tables 4.3.1-1 and 4.4.1-1, Herschel Observers' Manual
 * Table 1.2. These are design surfaces, not as-flown
 * metrology. Planck design geometry also checked against Tauber et al. (2010)
 * Fig. A.1. The dimensions on that drawing resolve the order of Zbot/Ztop. */
import type {Point3 as P} from '../modelTypes'
import {move,unit,X,Y,Z,zero} from '../modelDetail'
import rimo from './rimo.json'

export const dot=(p:P,q:P)=>p[0]*q[0]+p[1]*q[1]+p[2]*q[2]
export const minus=(p:P,q:P)=>move(p,q,-1)
const deg=Math.PI/180
const aim=(angle:number):P=>[0,Math.sin(angle*deg),Math.cos(angle*deg)]
const up=(angle:number):P=>aim(angle+90)
export interface Conic {vertex:P;axis:P;vertical:P;R:number;K:number}
export function sag(s:Conic,r2:number) {
  const den=s.R**2-(1+s.K)*r2
  if(den<0)throw new RangeError('Outside conic')
  return r2/(s.R+Math.sign(s.R)*Math.sqrt(den))
}
export function surface(s:Conic,x:number,y:number):P{
  return move(move(move(s.vertex,X,x),s.vertical,y),s.axis,sag(s,x*x+y*y))
}
export function normal(s:Conic,p:P):P{
  const q=minus(p,s.vertex)
  return unit(move(q,s.axis,s.K*dot(q,s.axis)-s.R),zero)
}
/** Intersect q²+K(q·w)²−2R(q·w)=0 and select the specified vertex branch. */
function intersection(s:Conic,p:P,v:P,inside?:(p:P)=>boolean){
  const q=minus(p,s.vertex)
  const z=dot(q,s.axis),u=dot(v,s.axis)
  const a=dot(v,v)+s.K*u*u,b=dot(v,q)+(s.K*z-s.R)*u,c=dot(q,q)+s.K*z*z-2*s.R*z
  const det=b*b-a*c
  if(det<0)throw new RangeError('Ray misses conic')
  const t=-b-Math.sign(b||1)*Math.sqrt(det)
  const root=[t/a,c/t].sort((u,v)=>u-v).find(x=>x>0&&Number.isFinite(x)
    &&(1+s.K)*(z+x*u)/s.R<=1&&(!inside||inside(move(p,v,x))))
  if(root==null)throw new RangeError('Ray misses selected cap')
  return move(p,v,root)
}
export const reflect=(v:P,n:P)=>move(v,n,-2*dot(v,n))
const plane=(origin:P,axis:P,p:P,v:P)=>move(p,v,dot(minus(origin,p),axis)/dot(v,axis))

// +Y is the spin axis X_TEL. +Z = Z_TEL and +X = -Y_TEL.
// The optical origin in the bus drawing is approximate. Relative optical
// distances are applied in the inclined frames shown in the IIDA.
const a1=5+3.751,a2=a1-10.1
const pr:Conic={vertex:[0,.38132,-.112],axis:aim(a1),vertical:up(a1),R:1.44,K:-.869417}
const i=move(pr.vertex,pr.axis,.706027)
const sr:Conic={vertex:move(i,aim(a2),.481737),axis:aim(a2),vertical:up(a2),R:-.643972,K:-.215424}
export const planckDesign={
  pr,sr,i,los:aim(5),elevation:up(5),pupil:[.75,.75,1.03885],second:[.5093,.3903,-.32815],
  focal:move(move(sr.vertex,sr.vertical,-.10842),sr.axis,-1.02683),
  forward:aim(a2-21.27),up:up(a2-21.27),
}
export function planckRay(x=0,y=0,phi=0,theta=0){
  const t=planckDesign,a=phi*deg,b=theta*deg
  const sight=move(move(move(zero,t.los,Math.cos(b)),t.elevation,Math.sin(b)*Math.cos(a)),X,-Math.sin(b)*Math.sin(a))
  const primary=surface(pr,x,y+t.pupil[2])
  const entry=move(primary,sight,4)
  const toSecond=reflect(unit(entry,primary),normal(pr,primary))
  // A line can cross the same half of an off-axis ellipsoid twice.
  // Only the illuminated off-axis section is actually present (e.g. LFI24).
  const [a2,b2,v2]=t.second
  const secondary=intersection(sr,primary,toSecond,p=>
    (p[0]/a2)**2+((dot(minus(p,sr.vertex),sr.vertical)-v2)/b2)**2<=1)
  const reflected=reflect(toSecond,normal(sr,secondary))
  const end=plane(t.focal,t.forward,secondary,reflected)
  return {entry,primary,secondary,end,axis:unit(end,secondary),sight}
}

// One reference channel per horn. Polarisation pairs are retained separately
// in the RIMO table, but do not add physical mouths. No deconvolution or
// phase-centre fit is attempted. The ray from the centre of the primary
// provides an approximate local axis and position on the detector plane.
export const feeds=rimo.detectors.flatMap(([label,a,b,width])=>{
  const ref=String(label)
  if(ref.endsWith('b')||ref.endsWith('M'))return []
  const lfi=ref.startsWith('LFI'),id=ref.replace(/[aS]$/,'')
  const number=Number(lfi?id.slice(3):id.split('-')[1])
  const band=lfi?(number<24?70:number<27?44:30):Number(id.split('-')[0])
  const ray=planckRay(0,0,Number(a),Number(b))
  return [{id,number,band,ray,lfi,ref,valid:width!==0}]
})

// Herschel optical axis +Y. M1 vertex 1.44 m above the local reference.
// Both input radii below are positive in this +Y sag convention. The convex
// underside of M2 faces the primary. The stop is on M2, not the M1 rim.
const cass=(R:number,gap:number,diameter:number,focus:number)=>({
  m1:{vertex:[0,1.44,0],axis:Y,vertical:Z,R,K:-1} as Conic,
  m2:{vertex:[0,1.44+gap,0],axis:Y,vertical:Z,R:.3452,K:-1.279} as Conic,
  rear:[0,1.44-focus,0] as P,
  outer:1.75,hole:.28,stop:diameter/2,
})
// Keep the two prescriptions together for comparison, never mix in the
// nominal cold M1 with the earlier separation. Only the modelled central
// opening, absent from the later table, is taken from the interface file.
export const herschelDesign=cass(3.49902,1.587555,.30811,1.05)
export const herschelInterface=cass(3.5,1.588,.30812,1.05016)
export function herschelRay(x:number,z:number,angle=0,design=herschelDesign) {
  const {m1,m2,rear,stop,outer,hole}=design
  const sight:P=[Math.sin(angle*deg),Math.cos(angle*deg),0]
  const primary=surface(m1,x,z)
  const entry=move(primary,sight,3)
  const secondary=intersection(m2,primary,reflect(unit(entry,primary),normal(m1,primary)))
  const reflected=reflect(unit(primary,secondary),normal(m2,secondary))
  const through=plane(m1.vertex,Y,secondary,reflected),end=plane(rear,Y,secondary,reflected)
  const r=Math.hypot(x,z),r2=Math.hypot(secondary[0],secondary[2])
  return {entry,primary,secondary,through,end,sight,r2,passes:r>=hole&&r<=outer&&r2<=stop&&Math.hypot(through[0],through[2])<hole}
}
