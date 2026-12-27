/** Image-space check of the deployed footprint, independent of stereo
 * triangulation. Compare the nominal rim and skirt outline to brightness
 * transitions in 12A001, without adjusting the position to fit the image. */
import {pad,strokes} from './kinematics'
import {project} from './stereo'
import type {Pixel,V} from './stereo'

export const frame={az:102.5,el:-50,diode:'BB1',step:.04,origin:[1,1] as Pixel}
export const measured=strokes[2]*1000
export const locator=(q:V)=>project(frame,1,q)
type Kind='left'|'top'
export type Edge={kind:Kind;p:Pixel;contrast:number}
export type Datum='hinge'|'floor'

// At fixed rows and columns, take a 5-pixel tangential median before
// differencing two pixels apart. Break ties toward the lower index. The
// two windows are fixed on the dark left and sunlit upper edge.
export function measureEdges(dn:Uint8Array):Edge[]{
  if(dn.length!==1439*512)throw new Error('首帧尺寸不符')
  const out:Edge[]=[]
  function scan(kind:Kind,i:number,lo:number,hi:number,threshold:number){
    const median=(p:number)=>{
      const a=[]
      for(let k=-2;k<=2;k++){
        const x=kind==='top'?i+k:p,y=kind==='left'?i+k:p
        a.push(dn[(y-1)*1439+x-1])
      }
      return a.sort((a,b)=>a-b)[2]
    }
    let contrast=0,hit=0
    for(let k=lo;k<=hi;k++){
      const rise=median(k+1)-median(k-1)
      if(rise>contrast){contrast=rise;hit=k}
    }
    if(contrast>=threshold)out.push({kind,p:kind==='top'?[i,hit]:[hit,i],contrast})
  }
  for(let y=340;y<=500;y+=10)scan('left',y,1015,1080,12)
  for(let x=1290;x<=1380;x+=5)scan('top',x,228,241,36)
  return out
}

export function contours(strokeMm=measured,datum:Datum='hinge'){
  const cup=pad(2,strokeMm/1000)
  // The early rendering placed the lower hinge level with the
  // rounded nominal body depth. Vary only that height for comparison.
  const translate=([x,y,z]:V):V=>[x+(datum==='floor'?.46-.5588:0),y,z]
  const curve=(p:(a:number)=>V)=>Array.from({length:721},(_,i)=>locator(translate(p(i*Math.PI/360))))
  return {rim:curve(cup.rim),skirt:curve(cup.skirt),joint:locator(translate(cup.g.joint)),g:cup.g}
}
function firstCrossing(path:Pixel[],e:Edge){
  const a=e.kind==='top'?0:1,b=1-a,k=e.p[a]
  let low=Infinity
  for(let i=1;i<path.length;i++){
    const A=path[i-1],B=path[i]
    if((A[a]>k)===(B[a]>k))continue
    low=Math.min(low,A[b]+(B[b]-A[b])*(k-A[a])/(B[a]-A[a]))
  }
  return low
}
export function audit(path:ReturnType<typeof contours>,samples:Edge[]){
  const points=samples.map(e=>{
    const u=Math.min(firstCrossing(path.rim,e),firstCrossing(path.skirt,e))
    return {...e,diff:Number.isFinite(u)?u-e.p[e.kind==='top'?1:0]:null}
  })
  const ds=points.flatMap(e=>e.diff==null?[]:[e.diff])
  const median=(d:number[])=>{
    const s=d.slice().sort((a,b)=>a-b)
    return s.length?(s[s.length>>1]+s[(s.length-1)>>1])/2:null
  }
  return {points,total:samples.length,count:ds.length,
    horizontal:median(points.flatMap(e=>e.kind==='left'&&e.diff!==null?[e.diff]:[])),
    vertical:median(points.flatMap(e=>e.kind==='top'&&e.diff!==null?[e.diff]:[])),
    med:median(ds.map(Math.abs)),peak:ds.length?Math.max(...ds.map(Math.abs)):null}
}

// The browser can draw the original PNG directly. Pin the 32 gradient
// readings so device-dependent colour conversion cannot perturb the test.
const left:number[][]=[[1045,340,20],[1039,350,20],[1034,360,20],[1030,370,20],[1027,380,24],[1025,390,20],[1024,400,20],[1024,410,20],[1025,420,16],[1027,430,16],[1030,440,20],[1034,450,16],[1040,460,16],[1046,470,12],[1054,480,12]]
const top:number[][]=[[1290,238,40],[1295,238,60],[1300,237,64],[1305,236,68],[1310,235,64],[1315,235,56],[1320,234,52],[1325,234,36],[1335,232,44],[1340,232,44],[1345,232,56],[1350,231,72],[1355,231,68],[1360,231,40],[1365,230,36],[1375,230,40],[1380,230,68]]
export const observations:Edge[]=[...left.map(([x,y,contrast]):Edge=>({kind:'left',p:[x,y],contrast})),
  ...top.map(([x,y,contrast]):Edge=>({kind:'top',p:[x,y],contrast}))]
export const compare=(mm:number)=>{
  const model=contours(mm),initial=contours(mm,'floor')
  return {mm,model,initial,now:audit(model,observations),old:audit(initial,observations)}
}
export function padCsv(data:ReturnType<typeof compare>){
  const cols=['product,stroke_mm,side,sample,line,rise_dn,compared_axis,model_minus_edge_px,old_minus_edge_px']
  for(const [i,{p:[x,y],kind,contrast,diff}] of data.now.points.entries()){
    cols.push(['12A001-BB1',data.mm,kind,x,y,contrast,kind==='left'?'sample':'line',
      diff?.toFixed(6)??'',data.old.points[i].diff?.toFixed(6)??''].join(','))
  }
  return cols.join('\r\n')+'\r\n'
}
