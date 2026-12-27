import { Part, X, Y, Z, reference, cross, type Detail } from '../modelDetail'
import { type P, step } from '../modelAssembly'
import { alloy, bronze, iron, sides, silver, white } from './structure'
import { rad } from './capsule'

// A wing uses a longitudinal unit vector u, a transverse unit vector v,
// and a fixed roll. Roll angles reproduce a readable, contact-free pose,
// not an attitude solution. All distances in this file are in metres.
const copper='#b88e59'
const rigid='#23466a'
const hinge='#6e8495'

function drive(g:Part,key:string,p:P,u:P,v:P,length:number,width:number) {
  const q=reference(p,u,v,cross(u,v))
  const spar=g.add(key+'-actuator',silver)
  const joint=g.add(key+'-drive',iron)
  spar.tube(q(0,0,0),q(.34,0,0),.196,.229,20)
  joint.tube(q(.28,0,0),q(.445,0,0),.25,.25,20)
  spar.tube(q(.402,0,0),q(length,0,0),.108,.084,12)
  for(const s of sides) {
    spar.tube(q(.414,s*.16,0),q(length,s*width*.43,0),.041,.031,8)
    spar.tube(q(length,0,0),q(length,s*width*.47,0),.041,.041,8)
  }
}

// Coarse cell fields on conventional wings indicate panel boundaries.
// The detailed series and parallel wiring below applies only to the MCSA.
export function rigidWing(g:Part,key:string,p:P,u:P,v:P,arm:number,
  length:number,width:number,rows:number,bays:number) {
  const n=cross(u,v),q=reference(step(p,u,arm),u,v,n)
  drive(g,key,p,u,v,arm,width)
  const frame=g.add(key+'-frame',alloy)
  const stripe=g.add(key+'-contacts',hinge)
  const cells=[g.add(key+'-blue',rigid),g.add(key+'-navy','#263e5c')]
  const h=width/bays,l=length/rows
  for(let i=0;i<rows;i++){
    for(let j=0;j<bays;j++){
      const x=i*l,y=j*h-width/2
      const edge=i===rows-1 || i===0
      const cut=edge&&bays>=3&&(j===0||j===bays-1)&&key.startsWith('core')
      const x0=cut&&i===0?x+l*.13:x
      const x1=cut&&i===rows-1?x+l*.87:x+l
      const b=(x0+x1)/2
      frame.block(q(b,y+h/2,0),[x1-x0,h,.04],u,v)
      const skin=cells[(i+j)%2]
      for(const s of sides) {
        const z=s*.021
        skin.face(q(x0+.025,y+.027,z),q(x1-.025,y+.027,z),q(x1-.025,y+h-.027,z),q(x0+.025,y+h-.027,z))
        for(let k=1;k<4;k++){
          const a=x0+(x1-x0)*k/4
          stripe.face(q(a-.005,y+.026,s*.023),q(a+.005,y+.026,s*.023),
            q(a+.005,y+h-.026,s*.023),q(a-.005,y+h-.026,s*.023))
        }
      }
    }
    if(i%2===0)for(const s of sides) {
      frame.tube(q(l*i,0,-.045),q(l*(i+1)-.03,s*(width/2-.055),-.045),.021,.021,6)
    }
  }
  frame.block(q(length/2,0,-.048),[length,.098,.062],u,v)
  for(let i=1;i<rows;i++){
    g.add(key+'-hinges',bronze).block(q(i*l,0,.024),[.078,.21,.065],u,v)
  }
}

export function coreArrays(g:Part){
  // NASA RP-1357 p.104. 76 m² across the opposing wings, increased
  // to 98 m² by a later third wing. The two deployment axes differ.
  const length=29.73/2-2.685
  for(const s of sides)rigidWing(g,s<0?'core-left':'core-right',[s*1.421,5.55,0],[s,0,0],Y,
    2.685-1.421,length,38/length,8,3)
  rigidWing(g,'third',[0,5.55,1.417],Z,Y,.9,9.24,22/9.24,8,2)
}

// The two Kristall wings were installed together in 1990. On 22 May
// 1995 one was redeployed at Kvant; 13 of the OTHER wing's 28 segments
// were closed (Walking to Olympus, EVA 128). No symmetry between them.
export function kristallArray(g:Part,p:P,u:P,v:P,closed:number) {
  const key=closed?'partial':'relocated',arm=1.052,width=2.76,n=cross(u,v)
  const pos=reference(step(p,u,arm),u,v,n)
  drive(g,key,p,u,v,arm,width)
  const panels=g.add(key+'-deployed',rigid)
  const folds=closed?g.add(key+'-folds',iron):null
  const rim=g.add(key+'-edge',silver)
  const spine=g.add(key+'-spine',alloy)
  const stepSize=12.2/28
  for(let j=0;j<28;j++){
    const folded=j<closed
    const a=folded?j*.029:closed*.029+(j-closed)*stepSize
    const b=a+(folded?.029:stepSize)
    const h=folded?.417:.066
    const z=j%2===0?-h/2:h/2
    const p=(x:number,y:number,d=0)=>pos(a+x*(b-a),y,z-2*x*z+d)
    const field=folded?folds!:panels
    field.face(p(0,-width/2),p(1,-width/2),p(1,width/2),p(0,width/2))
    rim.tube(p(0,-width/2),p(0,width/2),.011,.011,6)
    if(folded)continue
    for(let k=-3;k<=3;k++) {
      const y=k*width/6
      rim.face(p(.01,y-.007,.006),p(.99,y-.007,.006),p(.99,y+.007,.006),p(.01,y+.007,.006))
    }
    if((28-j)%2===0) {
      for(const s of sides)spine.tube(p(0,0,-.071),p(2,s*.27,-.071+4*z),.016,.016,6)
    }
  }
  const length=closed*.029+(28-closed)*stepSize
  rim.tube(pos(length,-width/2,-.033),pos(length,width/2,-.033),.023,.023,8)
  for(const s of sides)spine.block(pos(length/2,s*.27,-.097),[length,.034,.036],u,v)
}

// Figure 4, NASA TM-107502, base to tip. The six connected current
// generators in August 1996 cover 19 panels, not one contiguous half.
export const MCSA_GROUPS=[3,4,4,4,4,4,4,3,3,3,3,3] as const
export const MCSA_FIRST=[1,2,9,10,11,12] as const

export function mcsa(g:Part){
  // Group coordinates parallel Kvant-1. Nominal deployment is along
  // Mir -Z (display -Y); x measures distance from the array base.
  const base:P=[-2.022,2.921,0],arm=.922
  const q=reference(step(base,X,-arm),[-1,0,0],Y,Z)
  drive(g,'base',base,[-1,0,0],Y,arm,2.7)
  const frame=g.add('frame',silver)
  const edge=g.add('copper',copper)
  const carrier=g.add('PPM',hinge)
  const diodes=g.add('diodes',iron)
  const gauge=g.add('RTD',white)
  const len=.428,half=.644,angle=rad(7)
  const pitch=len*Math.cos(angle),dz=.5*len*Math.sin(angle)
  const margin=(18-42*pitch)/2
  frame.block(q(margin/2,0,-dz),[margin,2.7,.052],X,Y)
  frame.block(q(18-margin/2,0,-dz),[margin,2.7,.052],X,Y)
  for(const s of sides)edge.block(q(9,s*1.33,0),[18,.039,.024],X,Y)
  let j=0
  for(const [i,rows] of MCSA_GROUPS.entries()){
    const gs=i+1,first=MCSA_FIRST.some(n=>n===gs)
    const grid=g.add('GS-'+gs,gs%2===0?'#143862':'#1d4875')
    // Amber is a diagram key for wiring state, not an optical property
    // or an estimate of power. The centre fields keep the same colours.
    const tab=g.add('cable-'+(first?'May':'December'),first?'#ff8833':'#526476')
    for(const s of sides){
      tab.block(q(margin+(j+rows*.5)*pitch,s*1.329,0),[rows*pitch-.041,.042,.084],X,Y)
      tab.block(q(margin+(j+rows*.5)*pitch,s*1.259,-.039),[rows*pitch-.041,.182,.018],X,Y)
    }
    for(let k=0;k<rows;k++,j++) {
      const x=margin+j*pitch,z=(j%2===0?-1:1)*dz
      const p=(t:number,y:number,d=0)=>q(x+t*Math.cos(angle),y,z*(1-2*t/len)+d)
      frame.tube(p(0,-1.35),p(0,1.35),.01,.01,6)
      for(const s of sides) {
        const offset=s*.661
        carrier.face(p(0,offset-half),p(0,offset+half),p(len,offset+half),p(len,offset-half))
        moduleCells(grid,diodes,(t,y,d)=>p(t,offset+y,d))
      }
      if([2,5,7,10].includes(j+1))gauge.block(p(.212,-1.075,-.009),[.127,.09,.015],X,Y)
    }
  }
  const brace=g.add('tie-bars',alloy)
  for(const s of sides) {
    brace.block(q(9,s*.159,-.068),[18,.043,.058],X,Y)
    for(let i=0;i<42;i+=2){
      const x=margin+i*pitch
      brace.tube(q(x,s*.159,-.085),q(x+2*pitch,-s*.159,-.085),.015,.015,6)
    }
  }
}

// Figure 3. Each PPM has sixteen columns of five series cells, 8 cm
// square except that the five cells on each end are 5 mm shorter.
// The small visual gap is taken from the pitch, not added to the span.
function moduleCells(grid:Detail,diodes:Detail,p:(t:number,y:number,d:number)=>P) {
  let y=-.635
  for(let i=0;i<16;i++){
    const w=i===0||i===15?.075:.08
    for(let j=0;j<5;j++){
      const x=.021+.08*j
      grid.face(p(x,y+.001,.002),p(x,y+w-.001,.002),p(x+.078,y+w-.001,.002),p(x+.078,y+.001,.002))
    }
    if(i%2===0)diodes.face(p(.002,y+.05,.003),p(.002,y+.098,.003),
      p(.019,y+.098,.003),p(.019,y+.05,.003))
    y+=w
  }
}
