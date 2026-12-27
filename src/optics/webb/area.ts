import {webbSegments, webbStruts, type XY} from './reference'

// Independent of the point-in-polygon counter and the Python reference
// (polygon clipping). At any horizontal coordinate y the intersection
// with one polygon consists of intervals. Segment and support edge
// ordering can change only at a vertex or an edge/edge intersection.
// Inside each open strip the interval endpoints vary linearly with y,
// so midpoint quadrature integrates their total width exactly up to
// rounding. Merge support intervals before subtracting their union.
type Edge = readonly [low:number,high:number,xAtLow:number,slope:number]
type Span = [number,number]

function edges(corners:readonly XY[]){
  const result:Edge[]=[]
  corners.forEach((p,i)=>{
    const q=corners[(i+1)%corners.length]
    const [a,b]=p[1]<q[1]?[p,q]:[q,p]
    const dy=b[1]-a[1]
    if(dy>1e-14)result.push([a[1],b[1],a[0],(b[0]-a[0])/dy])
  })
  return result
}
const xAt=(e:Edge,y:number)=>e[2]+(y-e[0])*e[3]

function levels(edges:Edge[]){
  const cuts=new Set(edges.flatMap(([lo,hi])=>[lo,hi]))
  edges.forEach((a,i)=>{
    for(let k=i+1;k<edges.length;k++){
      const b=edges[k]
      const lo=Math.max(a[0],b[0]),hi=Math.min(a[1],b[1])
      if(lo>=hi||a[3]===b[3])continue
      const crossing=lo+(xAt(b,lo)-xAt(a,lo))/(a[3]-b[3])
      if(crossing>lo && crossing<hi)cuts.add(crossing)
    }
  })
  return Array.from(cuts).sort((a,b)=>a-b)
}
function intervals(edges:Edge[],y:number){
  const xs=edges.filter(([lo,hi])=>lo<=y&&y<hi).map(e=>xAt(e,y)).sort((a,b)=>a-b)
  if(xs.length%2!==0)throw new Error('投影轮廓未闭合。')
  const spans:Span[]=[]
  for(let i=0;i<xs.length;i+=2)spans.push([xs[i],xs[i+1]])
  return spans
}
function union(spans:Span[]){
  const result:Span[]=[]
  for(const [l,r] of spans.sort((a,b)=>a[0]-b[0])){
    const last=result.at(-1)
    if(!last||l>last[1])result.push([l,r])
    else last[1]=Math.max(last[1],r)
  }
  return result
}
function integrate(){
  const primary=webbSegments.map(s=>edges(s.corners))
  const masks=webbStruts.map(a=>edges(a.corners))
  const ys=levels([...primary.flat(),...masks.flat()])
  const segmentAreas=webbSegments.map(({id})=>({id,primaryM2:0,supportM2:0,unmaskedM2:0}))
  for(let i=1;i<ys.length;i++){
    const dy=ys[i]-ys[i-1],y=ys[i-1]+dy/2
    if(dy<=1e-14)continue
    const blocked=union(masks.flatMap(m=>intervals(m,y)))
    primary.forEach((segment,j)=>{
      const a=segmentAreas[j]
      for(const [l,r] of intervals(segment,y)){
        a.primaryM2+=dy*(r-l)
        for(const [left,right] of blocked)
          a.supportM2+=dy*Math.max(0,Math.min(r,right)-Math.max(l,left))
      }
    })
  }
  let primaryM2=0, supportM2=0
  for(const a of segmentAreas){
    a.unmaskedM2=a.primaryM2-a.supportM2
    primaryM2+=a.primaryM2
    supportM2+=a.supportM2
  }
  return {primaryM2,supportM2,unmaskedM2:primaryM2-supportM2,segmentAreas}
}

/** Area on the STPSF pupil plane. No photon weighting, alignment telemetry,
 * downstream vignetting, mirror reflectivities, detector QE or bandpass. */
export const webbProjected=integrate()
