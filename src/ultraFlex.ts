import {Part,add,signs} from './modelDetail'
import type {Point3 as P} from './modelTypes'

const {cos,sin,PI}=Math, step=PI/5, half=step/2
const alloy='#b8c0c3',steel='#677889',ink='#242e37',copper='#b77636',foil='#dcad62'

// Both wings are radially folded UltraFlex arrays. Keep the ten straight
// edges & deployed support spar. Cell pitches, repeat counts, bypass gaps,
// folds and open area are textures for reading the architecture only.
// Layout cues: Lucy engineering paper Fig 3, InSight photo PIA19664.
export function ultraFlex(
  part:Part,kind:'lucy'|'insight',side:-1|1,centre:P,
  radius:number,clockDeg:number,root:P,
){
  const lucy=kind==='lucy',seam=lucy&&side===1
  const colour=lucy?['#142e61','#214278','#21477e','#2e518a']:['#151f36','#20293d','#242d45','#17263f']
  const core=lucy?.115:.049
  const face=part.add('folding-web',lucy?'#c7ad7a':'#af7444')
  const spar=part.add('radial-ribs',alloy),trace=part.add('string-interconnects',lucy?'#ad9060':'#cf9053')
  const wires=part.add('collector-bus',foil),cells=colour.map((c,i)=>part.add('cell-bank-'+i,c))
  const rear=part.add('rear-mesh',lucy?'#a4977e':'#94795a'),rearPads=part.add('rear-string-pads',lucy?'#595e66':'#605555')
  const cradle=part.add('hub-and-yoke',steel),pins=part.add('hinge-pins',ink)
  const theta=-clockDeg*PI/180
  for(let k=0;k<10;k++){
    const a=theta+(k+.5)*step
    // t is a fraction of the apothem and s traverses the chord [-1,1].
    const pt=(t:number,s:number,h=0):P=>add(centre,[
      side*t*radius*(cos(half)*cos(a)-s*sin(half)*sin(a)),h*radius,
      t*radius*(cos(half)*sin(a)+s*sin(half)*cos(a)),
    ])
    const fill=(batch:typeof face,t:number,u:number,l:number,r:number,h:number)=>{
      const points=[pt(t,l,h),pt(t,r,h),pt(u,r,h),pt(u,l,h)]
      batch.face(...(side*(h<0?-1:1)>0?points:points.reverse()))
    }
    const gap=lucy?.983:.988
    fill(face,core,1,-gap,gap,0)
    fill(rear,core,1,-gap,gap,-.002)
    face.face(pt(1,-gap),pt(1,gap),pt(1,gap,-.002),pt(1,-gap,-.002))
    // Bring the edge bindings together precisely at the nominal vertices,
    // without increasing the published width by the radius of a tube.
    fill(wires,.991,1,-1,1,.00035)
    fill(spar,core,.998,-1,-gap,.00028)
    fill(spar,core,.998,gap,1,.00028)
    fill(trace,core,.986,-.006,.006,.00052)
    spar.tube(pt(core,-1),pt(.988,-1),radius*.002,radius*.0015,6)
    const rows=lucy?30:11
    for(let i=0;i<rows;i++){
      const pitch=((lucy?.984:.977)-core)/rows
      const t=core+i*pitch,u=t+pitch,mid=.5*(t+u)
      const bank=lucy?Math.max(2,Math.floor((mid-.01)*14)):Math.max(1,Math.round(mid*6))
      const gapRow=lucy?(i===8||i===11||i===18||i===25?.20:.04):.042
      for(const s of signs){
        // Use short strips of constant physical width. Leave a pair of
        // bright rectangles in each InSight gore as on the test article.
        const padding=lucy?.017:.024
        const rowWidth=lucy?Math.min(.936,.066*bank/mid):.925
        const dx=rowWidth/bank
        for(let j=0;j<bank;j++){
          const l=s*(padding+dx*(j+.027)),r=s*(padding+dx*(j+.973))
          const left=Math.min(l,r),right=Math.max(l,r)
          if(!lucy&&i===6&&j===1){
            fill(wires,t+.018*pitch,u-.018*pitch,left,right,.001)
            fill(rearPads,t+.18*pitch,u-.18*pitch,left+.033,right-.033,.0014)
            continue
          }
          const bankId=(k+Math.floor(i/4)+Math.floor(j/3)+(s>0?1:0))%4
          fill(cells[bankId],t+gapRow*pitch,u-gapRow*pitch,left,right,.00095)
        }
        fill(rearPads,t+gapRow*pitch,u-gapRow*pitch,s>0?padding:-rowWidth,s>0?rowWidth:-padding,-.0024)
      }
      if(lucy&&gapRow>.08||!lucy&&i%2===0)fill(trace,t-.08*pitch,t+.08*pitch,-gap,gap,.0011)
    }
    const hub=pt(.024,-1,-.005)
    if(lucy||k%2===0)cradle.tube(hub,pt(core+.008,-1,-.003),radius*.002,radius*.002,6)
    const bolt=pt(.029,-1,.004)
    pins.tube(bolt,add(bolt,[0,radius*.006,0]),radius*.0028,radius*.0028,6)
    // This line identifies the side +Y_SC. The width of a deployed gap
    // cannot be measured from a CK and is deliberately not encoded.
    if(k===5&&seam){
      const marker=part.add('unlatched-edge','#eb783e',false,'deployment-seam')
      marker.tube(pt(.033,-.958,.01),pt(.982,-.958,.01),.017,.017,8)
    }
  }
  const joint=add(centre,[0,-radius*.014,0])
  const ring=(a:number,b:number,r:number)=>[add(centre,[0,a*radius,0]),add(centre,[0,b*radius,0]),r*radius] as const
  cradle.tube(...ring(-.022,.005,.034),.034*radius,24)
  wires.tube(...ring(.005,.011,.025),.024*radius,24)
  pins.tube(...ring(.011,.016,.012),.012*radius,16)
  spar.tube(...ring(-.03,-.021,.023),.023*radius,18)
  const corner:P=[root[0]+side*(lucy?.12:.073),joint[1],root[2]]
  const standoff=lucy?.042:.021
  cradle.box(root,lucy?[.20,.21,.16]:[.103,.078,.1])
  pins.tube(root,corner,standoff*1.4,standoff*1.4,12)
  spar.tube(corner,joint,standoff,standoff*.69,10)
  for(const k of signs){
    const delta:P=[0,0,k*standoff*.76]
    wires.tube(add(corner,delta),add(joint,delta),standoff*.18,standoff*.18,6)
  }
  const axes=lucy?.125:.06
  cradle.tube(add(corner,[0,-axes,0]),add(corner,[0,axes,0]),standoff*1.5,standoff*1.5,12)
  part.add('rotary-drum',copper).tube(add(corner,[0,.72*axes,0]),add(corner,[0,axes,0]),standoff*1.63,standoff*1.63,12)
}
