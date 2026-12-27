// This file is deliberately independent of the Python replay. Distances are
// in metres, times are small offsets in UTC seconds from MJD 61375, not JS
// timestamps. A millisecond error in the transmit epoch matters here.
export type Vector=[number,number,number]
type Weather=[number,number,number,number] // UTC s, hPa, kelvins, % RH
type Position=[number,number,number,number,number] // UTC s, X,Y,Z, source line
export type Event={line:number;utcS:string;tofS:string;bodies:[Vector,Vector]}
export type Normal=Event&{rmsPs:number;count:number}
export type Session<T extends Event=Event>={
  file:string;event:'11'|'10';h2:string;h4:string;h5:string;wavelengthNm:number
  events:T[];met:Weather[]
}
export type Ephemeris={file:string;record:number;h1:string;h2:string;h5:string|null;interval:number;xyz:Position[]}
export type Station={
  id:string;site:string;solution:string;validFrom:string;reference:string;xyz:Vector;velocity:Vector
  sigmas:number[];eccentricity:Vector;eccFrom:string;biasMm:number;biasFrom:string;biasSigmaMm:number
  comMm:number;signature:string;in2023:boolean;np:Session<Normal>;fr?:Session
}

const C=299792458, omega=7.292115e-5, earthGM=3.986004418e14
const length=(v:Vector)=>Math.hypot(...v)
const add=(a:Vector,b:Vector):Vector=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]]
const scale=(v:Vector,s:number):Vector=>[v[0]*s,v[1]*s,v[2]*s]
const dot=(u:Vector,v:Vector)=>u[0]*v[0]+u[1]*v[1]+u[2]*v[2]
const diff=(a:Vector,b:Vector):Vector=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]]
function rotate([x,y,z]:Vector,a:number):Vector{
  return [x*Math.cos(a)-y*Math.sin(a),x*Math.sin(a)+y*Math.cos(a),z]
}

// On this regular CPF grid, use centered barycentric interpolation with
// weights (-1)^i binomial(n−1,i). Only the XYZ coordinates are interpolated.
// The two-point diagnostic must never be silently substituted near an edge.
const weights={2:[1,-1],8:[1,-7,21,-35,35,-21,7,-1],10:[1,-9,36,-84,126,-126,84,-36,9,-1]}
type Order=keyof typeof weights
export function coordinates(cpf:Ephemeris,t:number,n:Order=10):Vector{
  const {xyz,interval}=cpf
  const start=Math.floor((t-xyz[0][0])/interval)+1-n/2
  if(!Number.isFinite(start)||start<0||start+n>xyz.length)throw new Error('CPF 居中插值缺少相邻历元')
  let x=0,y=0,z=0,sum=0
  for(let i=0;i<n;i++){
    const [epoch,a,b,c]=xyz[start+i]
    if(t===epoch)return [a,b,c]
    const w=weights[n][i]/(t-epoch)
    sum+=w
    x+=a*w
    y+=b*w
    z+=c*w
  }
  return [x/sum,y/sum,z/sum]
}

function geodetic(r:Vector){
  const a=6378137,f=1/298.257222101,e=f*(2-f)
  const hxy=Math.hypot(r[0],r[1]),lon=Math.atan2(r[1],r[0])
  let lat=Math.atan2(r[2],hxy*(1-e)),N=a
  for(let k=0;k<6;k++){
    N=a/Math.sqrt(1-e*Math.sin(lat)**2)
    lat=Math.atan2(r[2]+e*N*Math.sin(lat),hxy)
  }
  const up:Vector=[Math.cos(lat)*Math.cos(lon),Math.cos(lat)*Math.sin(lon),Math.sin(lat)]
  return {lat,height:hxy/Math.cos(lat)-N,up}
}

// The recorded Sun, Moon vectors are from ERFA. Only the real, in-phase
// elastic terms of degrees two and three in IERS 2010 Ch. 7 are included.
export function elasticTide(r:Vector,bodies:Event['bodies']){
  const u=scale(r,1/length(r)),z2=(3*u[2]**2-1)/2
  let shift:Vector=[0,0,0]
  bodies.forEach((v,i)=>{
    const d=length(v),b=scale(v,1/d),q=dot(b,u),transverse=diff(b,scale(u,q))
    const x=6378136.6/d,ratio=i===0?332946.0482:.0123000371
    const h=(.6078-.0006*z2)*(3*q*q-1)/2+x*.292*(5*q*q*q-3*q)/2
    const l=(.0847+.0002*z2)*3*q+x*.015*(15*q*q-3)/2
    shift=add(shift,scale(add(scale(u,h),scale(transverse,l)),6378136.6*ratio*x**3))
  })
  return shift
}

export function conditions(records:Weather[],t:number){
  const i=records.findIndex(row=>row[0]>=t)
  if(i<0||i===0||records[i][0]===t){
    const row=records[i<0?records.length-1:i]
    return {met:row.slice(1) as Vector,held:row[0]!==t,at:row[0]}
  }
  const a=records[i-1],b=records[i],f=(t-a[0])/(b[0]-a[0])
  return {met:[1,2,3].map(j=>a[j]+f*(b[j]-a[j])) as Vector,held:false,at:t}
}

// CIPM-2007 A1.1–3 (water), Mendes–Pavlis (2004) zenith components,
// Mendes et al. (2002) FCULa slant factor. |h| in m, p in hPa, T in K.
export function atmosphere(lat:number,h:number,[p,T,rh]:Vector,nm:number){
  const t=T-273.15
  const e=Math.exp(1.2378847e-5*T*T-.019121316*T+33.93711047-6343.1645/T)
    *(1.00062+3.14e-6*p+5.6e-7*t*t)*rh/10000
  const z=(1000/nm)**2
  const fh=.0099995995*(19990.975*(238.0185+z)/(238.0185-z)**2+579.55174*(57.362+z)/(57.362-z)**2)
  const fw=.003101*(295.235+3*2.6422*z-5*.032380*z*z+7*.004028*z*z*z)
  const f=1-.00266*Math.cos(2*lat)-2.8e-7*h
  const dry=.002416579*p*fh/f,wet=.0001*e*(5.316*fw-3.759*fh)/f
  const a=.00121008+1.7295e-6*t+3.191e-5*Math.cos(lat)-1.8478e-8*h
  const b=.00304965+2.344e-6*t-1.035e-4*Math.cos(lat)-1.856e-8*h
  const c=.068777+1.972e-5*t-3.458e-3*Math.cos(lat)+1.06e-7*h
  const fraction=(s:number)=>s+a/(s+b/(s+c))
  return {dry,wet,vaporHpa:e,along:(s:number)=>(dry+wet)*fraction(1)/fraction(s)}
}

type Omission='eccentricity'|'tide'|'velocity'
export function solve(station:Station,session:Session,event:Event,cpf:Ephemeris,n:Order=10,omit?:Omission){
  const t=Number(event.utcS),observed=Number(event.tofS)*C/2
  // Fixed SLRF reference epoch 15:001:00000, checked at decode.
  const years=(61375-57023+t/86400)/365.25
  const mark=add(station.xyz,scale(station.velocity,omit==='velocity'?0:years))
  const ground=omit==='eccentricity'?mark:add(mark,station.eccentricity)
  const {lat,height,up}=geodetic(ground)
  const site=omit==='tide'?ground:add(ground,elasticTide(ground,event.bodies))
  const meteo=conditions(session.met,t),air=atmosphere(lat,height,meteo.met,session.wavelengthNm)
  const com=station.comMm/1000,bias=station.biasMm/1000
  const instant=length(diff(coordinates(cpf,t,n),site))

  // Use Earth-fixed axes at reflection. The ground ends of the uplink
  // and downlink rotate in opposite directions in this common frame.
  function leg(target:Vector,angle:number){
    const delta=diff(target,rotate(site,angle)),distance=length(delta)
    const s=dot(rotate(up,angle),delta)/distance
    if(!(s>0&&s<=1))throw new Error('预报仰角超出范围')
    const r=length(site)+length(target)
    const gravity=2*earthGM/C**2*Math.log((r+distance)/(r-distance))
    const optical=air.along(s)
    return {distance,optical,gravity,tau:(distance+gravity+optical-com)/C,elevation:Math.asin(s)*180/Math.PI}
  }
  let u=instant/C,v=u
  const paths=()=>{
    const target=coordinates(cpf,t+u,n)
    return [leg(target,-omega*u),leg(target,omega*v)]
  }
  for(let i=0;i<4;i++){
    const [out,back]=paths()
    u=out.tau
    v=back.tau
  }
  const [out,back]=paths()
  const geometry=(out.distance+back.distance)/2
  const optical=(out.optical+back.optical)/2,gravity=(out.gravity+back.gravity)/2
  const residual=observed-geometry-optical-gravity+com-bias
  return {observed,instant,geometry,optical,gravity,com,bias,residual,
    up:out.tau,down:back.tau,elevation:out.elevation,meteo}
}

export type Solution=ReturnType<typeof solve>
