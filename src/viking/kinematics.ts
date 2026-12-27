/** USGS Professional Paper 1389, Figs. 5 and 151, Tables 39 and 44.
 * LSCS [X down, Y left, Z forward] in metres about the centre of the
 * deck. WebGL takes [Y,-X,Z]. See docs/VIKING_V27.md for discrepancies
 * with the printed Eq. 11 and the tabulated displacement of pad 2. */
import type {TerrainPoint,V} from './stereo'

const {PI,sin,cos,atan2,acos,hypot}=Math
const degree=PI/180
export const display=([x,y,z]:V):V=>[y,-x,z]

export const strokes=[.070,.032,.083] as const
export const gearAngles=[180,60,-60] as const
export const geometry={
  a:.8192,b:.1016,r:.6833,l0:1.2957,R0:.5588,h0:.3932,
  // Flight design, Fig. 8. Distance of the two lower clevises
  // from the centre line is the half width of the secondary struts.
  lowerRadius:33*.0254,halfWidth:11.78*.0254,
  // 18 in deep box, plus the distance from its underside to the
  // lower fittings. All heights use the same unloaded pad datum.
  lowerX:(18+20.73-15.48-1.25)*.0254,
}
export function landingGear(stroke:number){
  const {a,b,r,l0,R0,h0,lowerRadius,lowerX}=geometry
  const length=l0-stroke
  const lambda=acos((length**2+a*a+b*b-r*r)/(2*length*hypot(a,b)))
  const theta=lambda-atan2(b,a)
  const R=length*sin(theta)+b,h=length*cos(theta)-a
  // Orient the cup with the bipod, treating zero-stroke rims as level.
  return {R,h,theta,length,radius:lowerRadius+R,x:lowerX+h,
    tilt:atan2(h0,R0)-atan2(h,R),radial:R-R0,vertical:h-h0}
}
export function leg(index:0|1|2,stroke:number=strokes[index]){
  const t=gearAngles[index]*degree
  const {a,b,lowerRadius,lowerX,halfWidth}=geometry
  const {radius,x,...motion}=landingGear(stroke)
  const station=(r:number,d:number,u=0):V=>[d,r*sin(t)+u*cos(t),r*cos(t)-u*sin(t)]
  return {...motion,radius,x,station,upper:station(lowerRadius+b,lowerX-a),
    inner:station(lowerRadius,lowerX,-halfWidth),outer:station(lowerRadius,lowerX,halfWidth),
    joint:station(radius,x)}
}

/** PP 1389 Fig. 2. Interpolate between the measured extreme radii. */
export function padRadius(a:number){
  const u=sin(a),v=cos(a)
  return 1/hypot(u/.225,v/(v>=0?.182:.206))
}
export function pad(index:0|1|2,stroke:number=strokes[index]){
  const g=leg(index,stroke),c=cos(g.tilt),s=sin(g.tilt)
  const local=(t:number,y:number,z:number):V=>g.station(
    g.radius+c*z-s*(y-.0318),g.x-c*(y-.0318)-s*z,t)
  const rim=(a:number,r=.178,y=.099)=>local(r*sin(a),y,r*cos(a))
  return {g,local,rim,skirt:(a:number)=>rim(a,padRadius(a),.074)}
}

export const operations=[
  {sol:280,fig:'103',az:198.6,down:34.4,initial:62,end:68.6,item:17},
  {sol:311,fig:'107',az:203,down:28.8,initial:74.6,end:81.2,item:26},
  {sol:312,fig:'107',az:203,down:29.4,initial:74.6,end:81.2,item:26},
] as const
export type Operation=typeof operations[number]
export const pivot:V=[-.0444,-.254,.965]
export function sampler(op:Operation,extensionInches:number){
  const dir=(op.az-80)*degree,e=op.down*degree
  const D=.472+.0254*extensionInches
  const c=cos(e),s=sin(e),cy=cos(dir),sz=sin(dir)
  // Algebraic simplification of Eqs. 9–11 with an offset of 0.215 m
  // normal to the boom. Retain the elevation bearing offset as well.
  const station=(distance:number,offset:number,lateral=0):V=>{
    const r=.0254+distance*c+offset*s
    return [pivot[0]+distance*s-offset*c,pivot[1]+cy*r+sz*lateral,pivot[2]+sz*r-cy*lateral]
  }
  return {station,D,hinge:station(0,0),axis:station(0,.215),tip:station(D,.215)}
}

/** Five closest matched points by horizontal distance, limited to the
 * local patch. Points can come from either wall and are not contact data. */
export function vicinity(points:TerrainPoint[],tip:V){
  const near:{point:TerrainPoint;d:number}[]=[]
  for(const point of points){
    const dy=point.position[1]-tip[1],dz=point.position[2]-tip[2]
    const d=dy*dy+dz*dz
    if(d>.025**2)continue
    near.push({point,d})
  }
  if(near.length<5)return null
  near.sort((a,b)=>a.d-b.d)
  const x=near.slice(0,5).map(p=>p.point.position[0]).sort((a,b)=>a-b)[2]
  return {x,r:Math.sqrt(near[4].d),point:near[0].point}
}
