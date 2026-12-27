export type Wing = {
 frame:string
 normal:number[]
 geometricDeg:number
 betaDeg:number
 fraction:number
}
export type SunSample = {
 utc:string
 sun:number[]
 distanceKm:number
 lightTime:number
 radiusDeg:number
 wings:Wing[]
}
export type Illumination = {
 host:string
 files:Record<string,string>
 solarRadiusKm:number
 correction:string
 days:SunSample[]
}

const rad=Math.PI/180
export function pointSource(betaDeg:number){
 return betaDeg>=90 ? 0 : Math.cos(betaDeg*rad)
}

// Project the visible part of a spherical cap onto a plane. The apparent
// limb is an ellipse, cut by the unit horizon circle. The boundary integral
// 1/2 ∮(x dy-y dx) has one limb arc and one circular arc. Normalize by the
// projected solid angle for normal incidence. See bepi_sun.py for independent
// ring integration using Gauss-Legendre quadrature, including grazing angles.
export function diskSource(betaDeg:number,radiusDeg:number){
 if(!Number.isFinite(betaDeg+radiusDeg)||betaDeg<0||betaDeg>180||radiusDeg<=0||radiusDeg>=90)throw RangeError('Invalid solar geometry')
 if(betaDeg<=90-radiusDeg)return pointSource(betaDeg)
 if(betaDeg>=90+radiusDeg)return 0
 const beta=betaDeg*rad, alpha=radiusDeg*rad
 const ca=Math.cos(alpha),sa=Math.sin(alpha),cb=Math.cos(beta),sb=Math.sin(beta)
 const phi=Math.acos(Math.min(1,Math.max(-1,cb*ca/(sb*sa))))
 const horizon=Math.atan2(sa*Math.sin(phi),ca/sb)
 const area=horizon-sb*ca*sa*Math.sin(phi)+cb*sa*sa*(Math.PI-phi)
 return Math.max(0,Math.min(1,area/(Math.PI*sa*sa)))
}

export function readIncidence(query:string){
 const q=new URLSearchParams(query)
 const day=Number(q.get('day')||'18'),beta=q.get('beta')||''
 return {day:Number.isInteger(day)&&day>=1&&day<=31?day:18,
  beta:/^\d{1,2}(\.\d{1,3})?$/.test(beta)&&Number(beta)>=89&&Number(beta)<=91?Number(beta):null}
}
