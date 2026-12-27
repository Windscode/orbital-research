/** Viking 1 EDR camera directions (Guinness, GEOMINFO sections 4–6).
 * All image positions below are one-based source samples and lines.
 * Lengths in metres, using the deck-centred LSCS of USGS PP 1389 Fig. 5.
 * Axes X down, Y left from the lander, Z forward. */
export type Key='trenches'|'survey'|'ridge'
export type Camera=0|1
export type V=[number,number,number]
export type Pixel=[number,number]
export type Pair=[number,number,number,number]
export type Frame={
  file:string;url:string;start:string;end:string;sol:number;az:number;el:number;step:number;diode:string
  gain:number;offset:number;samples:number;rescan:Pixel;missing:number[];origin:Pixel
}
export type Tie={pick:Pair;ranges:Pixel;missMm:number;midpoint:V;pds:V}
export type Printed={points:[number,number,number,number,number][];tickFitMm:number
  medianMm:number;medianAbsMm:number;maxAbsMm:number}
export type Terrain={count:number;medianReverseMm:number;repeatRms:Pixel;figures:Record<'103'|'107',Printed>}
export type Meta={width:number;height:number;usable:number;frames:[Frame,Frame];ties:Tie[]
  bytes:number;sha256:string;rawSha256:string;cloud?:Terrain}
export type Catalog=Record<Key,Meta>
export type Data={meta:Meta;images:[Uint8Array,Uint8Array];depth?:Uint16Array}
export type State={key:Key;pick:Pair|null;contrast:boolean}
export const names={trenches:'采样沟',survey:'全景扫描',ridge:'远焦扫描'}
export const landmarks={
  trenches:['长沟暗缘','中央岩块','右侧沟壁','狭长石片','后方岩块'],
  survey:['岩脊中峰','岩脊左峰','岩脊右峰','坡前小石','近处长石'],
  ridge:['岩脊中峰','岩脊左峰','岩脊右峰','坡前小石','坡顶石块'],
}
export const baseline=.822
export const eyes:[V,V]=[[-.487,.411,.472],[-.487,-.411,.472]]
export const rad=Math.PI/180
const sign=(d:string)=>['BB1','BB3','IR1','IR2','IR3','SURVEY'].includes(d)?-1:1
const wrap=(v:number)=>(v%360+360)%360
const dot=(a:V,b:V)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
const cross=(a:V,b:V):V=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
export const sub=(a:V,b:V):V=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]]
export const add=(a:V,b:V,s=1):V=>[a[0]+b[0]*s,a[1]+b[1]*s,a[2]+b[2]*s]
export const clamp=(n:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,n))
export const pixel=(pick:Pair,k:Camera):Pixel=>[pick[2*k],pick[2*k+1]]
export function movePoint(pick:Pair,k:Camera,q:Pixel):Pair{
  return k?[pick[0],pick[1],...q]:[...q,pick[2],pick[3]]
}
export function limits(meta:Meta,k:Camera){
  const [left,top]=meta.frames[k].origin
  return {left,top,right:left+meta.usable-1,bottom:top+meta.height-1}
}
export function bounded(meta:Meta,k:Camera,[x,y]:Pixel):Pixel{
  const {left,right,top,bottom}=limits(meta,k)
  return [clamp(Math.round(x),left,right),clamp(Math.round(y),top,bottom)]
}
export function inside(meta:Meta,k:Camera,[x,y]:Pixel){
  const {left,right,top,bottom}=limits(meta,k)
  return x>=left&&x<=right&&y>=top&&y<=bottom
}
export function value(data:Data,k:Camera,[x,y]:Pixel){
  const [x0,y0]=data.meta.frames[k].origin
  return data.images[k][(y-y0)*data.meta.width+(x-x0)]
}

// PDS Eq. 4: the diode sign applies to the whole difference (USGS Eq. 18).
// The sampling/diode mismatch D is zero for all three selected pairs.
export function coning(diode:string,elevation:number){
  return sign(diode)*(Math.atan(Math.tan(.48*rad)/Math.cos(elevation*rad))/rad-.48)
}
function offset(k:Camera,correction:boolean){
  return {az:(k?95.5:-80.5)+(correction?(k?-.2:-.79):0),el:correction?(k?-.07:-.18):0}
}
export function ray(f:Pick<Frame,'az'|'el'|'diode'|'step'>,k:Camera,[x,y]:Pixel,correct=true){
  const b=offset(k,correct)
  const el=f.el+(256.5-y)*f.step+b.el
  const cone=correct?coning(f.diode,el):0
  const az=f.az+(x-1)*f.step+b.az+cone
  const a=az*rad,e=el*rad
  const u:V=[-Math.sin(e),Math.sin(a)*Math.cos(e),-Math.cos(a)*Math.cos(e)]
  return {k,az:wrap(az),el,u,cone}
}
export function project(f:Pick<Frame,'az'|'el'|'step'|'diode'|'origin'>,k:Camera,p:V):Pixel {
  const [x,y,z]=sub(p,eyes[k])
  const el=Math.atan2(-x,Math.hypot(y,z))/rad
  const b=offset(k,true)
  const raw=Math.atan2(y,-z)/rad-f.az-b.az-coning(f.diode,el)
  // Unwrap about the crop, not the start of the 300° panorama.
  const start=(f.origin[0]-1)*f.step
  return [f.origin[0]+(wrap(raw-start+180)-180)/f.step,256.5-(el-f.el-b.el)/f.step]
}
// Local east, north and up relative to the camera midpoint, PDS Eq. 10.
// The 2.99 degree landing tilt is already included.
export function enu(p:V):V{
  const q=sub(p,[-.487,0,.472])
  return [dot(q,[.0503457,.785801,.616424]),dot(q,[-.0136545,.617689,-.786299]),
    dot(q,[-.998637,.0311701,.0418279])]
}

export function range(m:Meta,pick:Pair,correct=true){
  if(!inside(m,0,pixel(pick,0))||!inside(m,1,pixel(pick,1)))return null
  const left=ray(m.frames[0],0,pixel(pick,0),correct)
  const right=ray(m.frames[1],1,pixel(pick,1),correct)
  const u=left.u,v=right.u,b=sub(eyes[1],eyes[0])
  // Avoid the subtraction of two nearly equal numbers in 1-(u·v)^2.
  const n=cross(u,v),gap=dot(n,n)
  if(gap<1e-12)return null
  // Shortest segment of two skew lines. A virtual intersection behind
  // either lens cannot represent the same surface feature.
  const s=dot(cross(b,v),n)/gap,t=dot(cross(b,u),n)/gap
  if(!(s>0&&t>0))return null
  const p=add(eyes[0],u,s),q=add(eyes[1],v,t)
  const m0=add(p,sub(q,p),.5)
  const miss=Math.hypot(...sub(p,q))
  // Independent horizontal intersection, PDS equations 11–16, with
  // altitude supplied by camera 1. Near-parallel bearings can fail even
  // when a closest point for the two spatial lines exists.
  const a=right.az*rad,b1=left.az*rad
  const sine=Math.sin(b1-a)
  const factor=Math.abs(sine)>1e-9?-baseline/sine:0
  const f=factor*Math.cos(a),g=factor*Math.cos(b1)
  const pds=f>0&&g>0?add(eyes[0],u,f/Math.cos(left.el*rad)):null
  const crossTrack=Math.atan2(miss,Math.min(s,t))/rad/m.frames[0].step
  const angle=Math.atan2(Math.sqrt(gap),dot(u,v))/rad
  return {left,right,s,t,p,q,midpoint:m0,local:enu(m0),miss,crossTrack,pds,
    angle,subPixel:angle<Math.max(m.frames[0].step,m.frames[1].step),
    sPds:pds?Math.hypot(...sub(pds,eyes[0])):null}
}
export type Solution=NonNullable<ReturnType<typeof range>>

export function shifted(m:Meta,marks:Pair,dx:number,dy=0):Pair|null{
  const q:Pixel=[marks[2]+dx,marks[3]+dy]
  return inside(m,1,q)?movePoint(marks,1,q):null
}
export function sensitivity(m:Meta,pick:Pair,span=1){
  return Array.from({length:2*span+1},(_,i)=>{
    const dx=i-span,next=shifted(m,pick,dx)
    return {dx,pick:next,result:next?range(m,next):null}
  })
}
export function epipolar(m:Meta,start:Pixel){
  const {u}=ray(m.frames[0],0,start)
  const result:{distance:number;xy:Pixel}[]=[]
  // Equal increments in inverse range keep the near part of the curve
  // densely sampled. Source coordinates include the crop offset.
  for(let j=1024;j>=0;j--){
    const distance=1024/(j+1/4)
    const xy=project(m.frames[1],1,add(eyes[0],u,distance))
    if(inside(m,1,xy))result.push({distance,xy})
  }
  return result
}

// Correlation of the unwarped digital-number patches. This deliberately
// differs from the local plane warp used by the offline terrain builder.
export function similarity(data:Data,pick:Pair,radius=6){
  let a=0,b=0,aa=0,bb=0,ab=0
  const {meta,images}=data
  const [x,y]=meta.frames[0].origin,[u,v]=meta.frames[1].origin
  const x1=pick[0]-x,y1=pick[1]-y,x2=pick[2]-u,y2=pick[3]-v
  if(Math.min(x1,x2,y1,y2)<radius||Math.max(x1,x2)+radius>=meta.usable||
    Math.max(y1,y2)+radius>=meta.height)return null
  const n=(2*radius+1)**2
  for(let j=-radius;j<=radius;j++){
    const a0=(y1+j)*meta.width+x1,b0=(y2+j)*meta.width+x2
    for(let i=-radius;i<=radius;i++){
      const r=images[0][a0+i],s=images[1][b0+i]
      a+=r;b+=s;aa+=r*r;bb+=s*s;ab+=r*s
    }
  }
  const d=(aa-a*a/n)*(bb-b*b/n)
  return d>0?clamp((ab-a*b/n)/Math.sqrt(d),-1,1):null
}

/** Search unwarped patches only on explicit request. A strong runner-up
 * on another feature is evidence of ambiguity, even for a large score. */
export function propose(data:Data,p:Pixel){
  const {meta}=data
  const scores:{pick:Pair;score:number}[]=[]
  const seen=new Set<number>()
  for(const sample of epipolar(meta,p)){
    const [x,y]=bounded(meta,1,sample.xy)
    for(let dy=-3;dy<=3;dy++){
      const token=x+4096*(y+dy)
      if(seen.has(token))continue
      seen.add(token)
      const pick:Pair=[...p,x,y+dy],score=similarity(data,pick)
      if(score!==null&&score>0&&range(meta,pick))scores.push({pick,score})
    }
  }
  scores.sort((a,b)=>b.score-a.score)
  if(!scores.length)return null
  const best=scores[0]
  const rival=scores.find(t=>Math.hypot(t.pick[2]-best.pick[2],t.pick[3]-best.pick[3])>=10)
  return {...best,rival:rival?.score??null}
}

export type TerrainPoint={position:V;source:Pixel;target:Pixel;dn:number}
export function points(data:Data):TerrainPoint[]{
  if(!data.depth)return []
  const result:TerrainPoint[]=[]
  data.depth.forEach((mm,i)=>{
    if(!mm)return
    const source:Pixel=[2*(i%375+1),2*(Math.floor(i/375)+1)]
    const {u}=ray(data.meta.frames[0],0,source)
    const position=add(eyes[0],u,(mm/1000+.487)/u[0])
    result.push({position,source,target:project(data.meta.frames[1],1,position),dn:value(data,0,source)})
  })
  return result
}
export function unpack(meta:Meta,bytes:Uint8Array):Data{
  const n=meta.width*meta.height
  if(bytes.length!==2*n+(meta.cloud?192000:0)||bytes.subarray(0,n*2).some(x=>x%4))
    throw new Error('扫描记录长度或像元编码有误')
  const images:[Uint8Array,Uint8Array]=[bytes.subarray(0,n),bytes.subarray(n,2*n)]
  if(!meta.cloud)return {meta,images}
  const view=new DataView(bytes.buffer,bytes.byteOffset+2*n)
  const depth=Uint16Array.from({length:96000},(_,i)=>view.getUint16(2*i,true))
  if(depth.some(v=>v!==0&&(v<650||v>1110))||depth.reduce((a,v)=>a+Number(v>0),0)!==meta.cloud.count)
    throw new Error('采样沟格网与索引不匹配')
  return {meta,images,depth}
}
export async function inflate(meta:Meta,buffer:ArrayBuffer){
  if(buffer.byteLength!==meta.bytes)throw new Error('文件不完整')
  const stream=new Blob([buffer]).stream().pipeThrough(new DecompressionStream('deflate'))
  return unpack(meta,new Uint8Array(await new Response(stream).arrayBuffer()))
}
export function state(hash:string):State{
  const q=new URLSearchParams(hash.split('?')[1]),id=q.get('pair')
  const key:Key=id==='survey'||id==='ridge'?id:'trenches'
  const pick=q.get('points')?.split('.').map(Number)
  return {key,contrast:q.get('contrast')!=='0',
    pick:pick?.length===4&&pick.every(x=>Number.isInteger(x)&&x>0)?pick as Pair:null}
}
export function selected(m:Meta,p:Pair|null){
  return p&&inside(m,0,pixel(p,0))&&inside(m,1,pixel(p,1))?p:m.ties[0].pick
}
export function address({key,pick,contrast}:State){
  const q=new URLSearchParams({view:'viking-stereo',pair:key})
  if(pick)q.set('points',pick.join('.'))
  if(!contrast)q.set('contrast','0')
  return '#/research?'+q
}
export function toCSV(m:Meta,p:Pair){
  const head='file1,sample1,line1,file2,sample2,line2,s1_m,s2_m,miss_m,angle_deg,X_down_m,Y_left_m,Z_forward_m,local_e_m,local_n_m,local_up_m,s1_PDS_m'
  const rows=sensitivity(m,p,6).flatMap(({pick,result})=>{
    if(!pick||!result)return []
    const {s,t,miss,angle,midpoint,local,sPds}=result
    return [[m.frames[0].file,pick[0],pick[1],m.frames[1].file,pick[2],pick[3],
      ...[s,t,miss,angle,...midpoint,...local,sPds].map(v=>v?.toFixed(8)??'')].join(',')]
  })
  return [head,...rows].join('\r\n')+'\r\n'
}

export function cloudCSV(cloud:TerrainPoint[]){
  const rows=['sample1,line1,sample2_projected,line2_projected,dn1,X_down_m,Y_left_m,Z_forward_m']
  for(const p of cloud)rows.push([...p.source,...p.target.map(x=>x.toFixed(4)),p.dn,
    ...p.position.map(x=>x.toFixed(6))].join(','))
  return rows.join('\r\n')+'\r\n'
}
