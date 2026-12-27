import type { Point3 as P } from '../modelTypes'
import { BASIC_ANGLE, FOCAL, RAD, fieldCentre, viewSign, type View } from './instrument'

// One constrained demonstration, in metres. No proprietary flight prescription,
// individual mirror powers, mounting coordinates or on-orbit calibration implied.
const difference=(a:P,b:P):P=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]]
const dot=(a:P,b:P)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
const scaled=(v:P,t:number):P=>[v[0]*t,v[1]*t,v[2]*t]
const plus=(a:P,b:P):P=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]]
const length=(v:P)=>Math.hypot(...v)
const unit=(v:P)=>scaled(v,1/length(v))
const cross=(a:P,b:P)=>unit([a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]])
export const reflection=(d:P,n:P)=>difference(d,scaled(n,2*dot(d,n)))
export const focusOrigin:P=[0,-.487,-1.347]
export const combinerLevel=-.135
export const mirrorAngle=BASIC_ANGLE*RAD/4
export const commonNormal:P=unit([0,-1,1])
const x:P=[1,0,0]
const y:P=[0,1,0]

export type Fold = {
  centre:P
  normal:P
  u:P
  v:P
  width:number
  height:number
  power:number
  incoming:P
}

// Unfolded Gaussian relay with three powers K1..K3. The transfer matrix
// at the entrance pupil is I. Set B=0 at M4 (a pupil image) and A=0,
// B=−f at the detector (one real intermediate image). Since M4..M6 are
// flat, imposing these three equations fixes the paraxial powers.
export function powers(d12:number,d23:number,d34:number,back:number) {
  const f=FOCAL/1000
  const b3=f*d34/back
  const k2=(d12+d23-b3)/(d12*d23)
  const k1=(1-d23*k2+(d34+back)/f)/b3
  const k3=(1-d12*k2+f/back)/b3
  const a2=1-d12*k1
  const intermediateFromM2=a2/(k1+k2*a2)
  return {k1,k2,k3,intermediateFromM2}
}

export function gaiaPath(view:View) {
  // DPAC §4.2.4 puts the Sun in the +z SRS hemisphere. In this model
  // (x,y,z) of SRS map to (+Z,−X,−Y), with the solar panels at the bottom.
  const s=-viewSign(view), h=fieldCentre(view)/1000
  const t=2*mirrorAngle, sight:P=[s*Math.sin(t),0,Math.cos(t)]
  const b1=plus(scaled(sight,-1.207),scaled(y,.751))
  const slit=.052, ridge=.234, h4=combinerLevel, z5=-.425
  const combinerNormal:P=[-s*Math.sin(mirrorAngle),0,-Math.cos(mirrorAngle)]
  const b4:P=[-s*slit,h4+h,ridge+slit*Math.tan(mirrorAngle)]
  const d45=b4[2]-z5-h, d56=h4-focusOrigin[1], d6f=z5+h-focusOrigin[2]
  const axial=d45+d56+d6f
  const end:P=[0,focusOrigin[1]+h,focusOrigin[2]]
  const slope=s*slit/axial
  const d4=unit([slope,0,-1])
  const d3=reflection(d4,combinerNormal)
  const b3=difference(b4,scaled(d3,1.386))
  // Choose a secondary decentre that cancels first-order frame rotation.
  // Neither M4 nor the parallel pair M5/M6 rotate transverse directions
  // out of the horizontal plane, so M1 through M3 suffice for this test.
  const transverse=cross(y,sight)
  const secondary=(a:number)=>plus(plus(scaled(sight,1.074),scaled(y,.109)),scaled(transverse,a))
  const twist=(a:number)=>{
    const b=secondary(a)
    const axes=[scaled(sight,-1),unit(difference(b,b1)),unit(difference(b3,b)),d3]
    let v=transverse
    for(let i=1;i<axes.length;i++) v=reflection(v,unit(difference(axes[i],axes[i-1])))
    return v[1]
  }
  let lo=-.32,hi=.32
  for(let k=0;k<42;k++){
    const trial=.5*(hi+lo)
    if(twist(trial)<0) lo=trial
    else hi=trial
  }
  const b2=secondary(.5*(hi+lo))
  const b5=plus(b4,[slope*d45,0,-d45])
  const b6=plus(b5,[slope*d56,-d56,0])
  const b0=plus(b1,scaled(sight,4.1))
  const points=[b0,b1,b2,b3,b4,b5,b6,end]
  const distances=points.slice(1).map((p,i)=>length(difference(p,points[i])))
  const [,d12,d23,d34]=distances
  const back=distances[4]+distances[5]+distances[6]
  const power=powers(d12,d23,d34,back)
  const dimensions=[
    [1.45,.5,power.k1],[.252,.143,power.k2],[.795,.305,power.k3],
    [.116,.143,0],[.49,.358,0],[.738,.515,0],
  ]
  const folds=dimensions.map(([width,height,k],i):Fold=>{
    const centre=points[i+1]
    const incoming=unit(difference(centre,points[i]))
    const outgoing=unit(difference(points[i+2],centre))
    const normal=unit(difference(outgoing,incoming))
    const u=i>=4 ? x : cross(y,normal)
    return {centre,normal,u,v:cross(normal,u),width,height,power:k,incoming}
  })
  return {view,sight,points,distances,folds,power,back}
}

// Locally toroidal second-order surfaces. At the reference hit the tangential
// and sagittal powers are equal despite the oblique incidence. This only
// matches the linear map at the chief ray, not Gaia's Korsch aberration control.
export function sag(m:Fold,a:number,b:number) {
  if(!m.power) return 0
  const cos=-dot(m.incoming,m.normal)
  const tangent=unit(plus(m.incoming,scaled(m.normal,cos)))
  const l=a*dot(m.u,tangent)+b*dot(m.v,tangent)
  return m.power*.25*(cos*l*l+(a*a+b*b-l*l)/cos)
}

export function mirrorPoint(m:Fold,a:number,b:number,primary=false) {
  let u=a,v=b
  if(primary) {
    // Tip and tilt the concave mirror while keeping the projected entrance
    // pupil exactly 1.45 × 0.50 m at every sampled boundary point.
    const l=cross(m.incoming,y)
    for(let j=0;j<7;j++) {
      const height=sag(m,u,v)
      v=(b-height*m.normal[1])/m.v[1]
      u=(a-height*dot(m.normal,l)-v*dot(m.v,l))/dot(m.u,l)
    }
  }
  return plus(plus(m.centre,scaled(m.u,u)),plus(scaled(m.v,v),scaled(m.normal,sag(m,u,v))))
}
