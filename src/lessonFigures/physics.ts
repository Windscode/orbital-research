import {stateAt, passage, type Orbit} from '../lunar/geometry'

export function residuals(o:Orbit,midpoints:number[][]){
  if(midpoints.length!==o.samples.length-1)throw new RangeError('对照点和采样区间数不一致')
  return midpoints.map((ref,i)=>{
    const t=(i+.5)*o.step,a=o.samples[i],b=o.samples[i+1]
    const {r}=stateAt(o,t)
    const dr=r.map((x,k)=>(x-ref[k])*1000)
    const dc=r.map((_,k)=>((a[k]+b[k])/2-ref[k])*1000)
    return {t,linear:Math.hypot(...dc),hermite:Math.hypot(...dr),dc,dr}
  })
}
export type Outage='none'|'X'|'Y'|'Z'|'D'
/** Pure positive body-Z torque. Motor torque signs use tau_body = -A u.
 * Intact allocation minimizes peak absolute demand for identical limits.
 * If a wheel is lost the remaining three commands are unique. */
export function allocateTorque(outage:Outage,request:number,limit:number){
  const root=Math.sqrt(3)
  const inclined=outage==='Z'?request:outage==='none'?request/(1+root):0
  const wanted=[inclined,inclined,inclined-request,-root*inclined]
  const peak=Math.max(...wanted.map(Math.abs))
  const maxZ=outage==='Z'?limit/root:outage==='none'?limit*(1+1/root):limit
  const factor=peak>limit?limit/peak:1
  const applied=wanted.map(t=>t*factor)
  return {wanted,applied,peak,maxZ,actual:request*factor,feasible:peak<=limit+1e-9}
}

export function discharge(o:Orbit,load:number,wh:number,efficiency:number,offset:number){
  const {sun}=passage(o,offset)
  const required=load*sun.duration/(3600*efficiency)
  const reserve=wh-required
  const gap=Math.max(0,-reserve*3600*efficiency/load)
  return {required,reserve,gap,sun}
}
