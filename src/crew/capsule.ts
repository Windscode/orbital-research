import { step, vec, type Assembly, type P } from '../modelAssembly'
import { alloy, carbon } from './structure'

export const turn=Math.PI*2
export const rad=(degrees:number)=>degrees*Math.PI/180

// The reference meridian faces +Z. Positive azimuth moves toward +X.
// t is the displacement along the local tangent in metres.
export function polar(a:number,r:number,y:number,t=0):P {
  return [r*Math.sin(a)+t*Math.cos(a),y,r*Math.cos(a)-t*Math.sin(a)]
}

export function panel(a:Assembly,name:string,size:P,angle:number,r:number,h:number,color:string,
  outer=true,t=0) {
  const m=a.box(name,size,polar(angle,r,h,t),color,outer)
  m.rotation.y=angle
  return m
}

export function aperture(a:Assembly,name:string,at:P,normal:P,r:number,depth:number,color=alloy){
  const n=vec(normal).normalize().toArray()
  a.lathe(name,[[r*.39,-depth],[r*.78,-depth*.31],[r,0],[r*1.16,0],[r*1.10,-depth*.43]],
    at,n,color,true,16)
  a.tube(name+'-throat',r*.52,depth*.28,step(at,n,-depth*.86),n,carbon,r*.52,true,16)
}

// A recessed port set in a continuous thermal blanket. Back the lip with
// a dark diaphragm so that the uncut carrier doesn't occlude its throat.
export function flushPort(g:Assembly,name:string,at:P,normal:P,r:number,depth:number,color=alloy){
  const dir=vec(normal).normalize().toArray()
  aperture(g,name,at,dir,r,depth,color)
  g.tube(name+'-recess',r*.92,.005,step(at,dir,-.009),dir,'#21242c',r*.92,true,16)
}

// Surface of a sphere-ended tank with the longitudinal axis along Y.
// 'length' includes both rounded ends, radius excludes any support bands.
export function vessel(a:Assembly,name:string,center:P,r:number,length:number,color:string){
  const straight=length/2-r
  if(straight<=0)throw new Error('Tank length must exceed diameter')
  const cap=Array.from({length:11},(_,i):[number,number]=>{
    const t=i*Math.PI/20
    return [Math.max(.00015,r*Math.cos(t)),straight+r*Math.sin(t)]
  })
  const bottom=cap.map(([d,h]):[number,number]=>[d,-h]).reverse()
  return a.lathe(name,[...bottom,...cap],center,[0,1,0],color,false,32)
}
