import type {ModelBuilderContext as Context, Point3 as P} from './modelTypes'
import {Part,Detail,X,Y,Z,zero,signs,move,span,cross,unit,reference,type Profile} from './modelDetail'
import {webbPupil} from './webbPupil'

// V2, V3, V1 in metres. The cold side faces +Y, open sky is at +Z.
// McElwain et al. (2023), Figs. 2-4 and Table 2. The transverse vertices
// in that table and the centres of the off-axis clear apertures differ.
export const webbScale=.345
const {PI,sqrt,sin,cos,hypot,abs}=Math,tau=PI*2
const iron='#4b5e6b',dark='#222e3e',black='#111923',steel='#8ca0ac',silver='#c4d0cf',bronze='#9f7b48',ochre='#bfa26a'
const polar=(r:number,a:number,z:number):P=>[cos(a)*r,sin(a)*r,z]
const conic=(x:number,y:number,r:number,k:number)=>(x*x+y*y)/(r+sqrt(r*r-(1+k)*(x*x+y*y)))
const surface=(x:number,y:number)=>conic(x,y,15.8797,-.9967)
type XY=readonly [number,number]
type Segment=typeof webbPupil[number]
const points=(v:XY,w:XY,t:number):XY=>[v[0]*(1-t)+w[0]*t,v[1]*(1-t)+w[1]*t]

// Tile each projected segment in concentric homothetic strips. All surface
// vertices, including the 108 input corners, lie on the same parent conic.
function segmentFace(d:Detail,s:Segment){
  const N=7
  for(let i=0;i<6;i++){
    const a=s.corners[i],b=s.corners[(i+1)%6]
    const row=(u:number,v:number):P=>{
      const [x,y]=points(s.center,points(a,b,u),v)
      return [x,y,surface(x,y)]
    }
    for(let j=0;j<N;j++)for(let k=0;k<N;k++){
      const f=(u:number,v:number)=>row((j+u)/N,(k+v)/N)
      d.face(f(0,0),f(1,1),f(0,1))
      if(k)d.face(f(0,0),f(1,0),f(1,1))
    }
  }
  // Smooth normals from the analytic surface retain specular continuity.
  for(let i=0;i<d.positions.length;i+=3){
    const [x,y,z]=d.positions.slice(i,i+3)
    const q=unit(zero,[-x,-y,15.8797-.0033*z])
    for(let j=0;j<3;j++)d.normals[i+j]=q[j]
  }
}

function outer(a:XY,b:XY,s:Segment){
  const m=points(a,b,.5)
  const beyond=points(s.center,m,1.12)
  if(hypot(...beyond)<1)return false
  return !webbPupil.some(q=>q!==s&&hypot(beyond[0]-q.center[0],beyond[1]-q.center[1])<.674)
}

const finishMirrors=(p:Part,c:Context)=>{
  const g=p.finish(c,webbScale)
  for(const obj of g.children){
    if(obj.name.startsWith('primary-mirror-segment-')||obj.name==='round-secondary-mirror'){
      obj.userData.layer='equipment'
      obj.userData.feature=obj.name==='round-secondary-mirror'?'secondary-mirror':'primary-mirror-segment'
      if(obj.name.startsWith('primary'))obj.userData.segment=webbPupil[Number(obj.name.slice(-2))-1].id
    }
  }
}

function segments(c:Context){
  const shade=['#d9a847','#edbe5e','#e0af54','#e8b14a','#c8943b','#dfb656']
  const centre=(s:Segment):P=>[s.center[0],s.center[1],surface(s.center[0],s.center[1])]
  const band=(s:Segment)=>abs(s.center[0])>2?Math.sign(s.center[0]):0
  const anchor=(s:Segment)=>move(centre(s),Z,-.386)

  for(const side of [0,...signs]){
    const name=side?side>0?'wing-v2-plus':'wing-v2-minus':'instruments'
    const p=new Part(name,side?[side*1.18,.12,.68]:[0,.27,1.25])
    const edges=p.add('beryllium-edges',steel,true),pads=p.add('lightweight-backs',iron,true)
    const rims=p.add('aperture-seams','#704a22',true),ribs=p.add('rear-stiffeners',silver,true)
    const rods=p.add('hexapods',ochre,true),fittings=p.add('jack-collars',steel,true)
    const roc=p.add('radius-actuators',bronze,true),bases=p.add('support-plates',dark,true)
    const frill=p.add('stray-light-frill',black),panels=p.add('backplane-beams',iron,true)
    const nodes=p.add('support-pads',steel,true),latch=p.add('deployment-links',silver,true)
    if(side===0)latch.box([0,2.883,-.155],[.396,.192,.125])
    const selected=webbPupil.filter(q=>band(q)===side)
    for(const s of selected){
      const i=Number(s.id.split('-')[1]),suffix=String(i).padStart(2,'0')
      const d=p.add('segment-'+suffix,shade[(i*5+Math.floor(i/4))%6],true,'primary-mirror-segment-'+suffix)
      segmentFace(d,s)
      const o=centre(s),foot=anchor(s)
      const n=unit(zero,[-o[0],-o[1],15.8797-.0033*o[2]])
      const u=cross(Y,n),v=cross(n,u),q=reference(o,u,v,n)
      const mount=(r:number,a:number,z:number)=>q(r*cos(a),r*sin(a),z)
      for(let j=0;j<6;j++){
        const a=s.corners[j],b=s.corners[(j+1)%6]
        const x=outer(a,b,s)
        for(let k=0;k<7;k++){
          const at=(t:number,r:number,h:number):P=>{
            const [x,y]=points(s.center,points(a,b,t),r)
            return [x,y,surface(x,y)+h]
          }
          const l=k/7,h=(k+1)/7
          const A=at(l,1,0),B=at(h,1,0),C=at(l,1,-.092),D=at(h,1,-.092)
          edges.face(A,B,D,C)
          rims.face(A,B,at(h,.994,.0005),at(l,.994,.0005))
          pads.face(C,D,move(o,Z,-.092))
          if(x){
            frill.face(at(l,1,-.017),at(h,1,-.017),at(h,1.195,-.028),at(l,1.195,-.028))
            frill.face(at(l,1.195,-.028),at(h,1.195,-.028),at(h,1.19,-.274),at(l,1.19,-.274))
          }
        }
        const r=j*PI/3
        ribs.tube(mount(.13,r,-.103),mount(.603,r,-.103),.018,.018,6)
        ribs.tube(mount(.548,r,-.103),mount(.548,r+PI/3,-.103),.022,.022,6)
        const alpha=Math.floor(j/2)*tau/3,beta=j%2===0?-1:1
        const head=mount(.398,alpha+beta*.377,-.11)
        const end=mount(.288,alpha+beta*.089,-.359)
        rods.tube(head,end,.027,.029,8)
        fittings.tube(mount(.398,alpha+beta*.377,-.073),span(head,end,.421),.045,.042,8)
        fittings.tube(span(head,end,.808),mount(.288,alpha+beta*.089,-.398),.039,.039,8)
        bases.tube(mount(.288,alpha+beta*.089,-.373),mount(0,0,-.373),.037,.037,6)
        panels.tube(mount(.302,alpha+beta*.089,-.373),move(foot,Z,-.109),.039,.039,6)
      }
      roc.tube(q(0,0,-.089),q(0,0,-.372),.062,.065,12)
      bases.tube(q(0,0,-.284),q(0,0,-.407),.151,.151,12)
      nodes.tube(foot,move(foot,Z,-.174),.095,.113,10)
      for(const other of selected){
        if(other.id<=s.id)continue
        const r=anchor(other)
        if(hypot(foot[0]-r[0],foot[1]-r[1])>1.43)continue
        panels.tube(foot,r,.052,.052,7)
        const a=move(foot,Z,-.156),b=move(r,Z,-.156)
        panels.tube(a,b,.049,.049,7)
        ribs.tube(a,r,.018,.018,6)
      }
      if(side){
        const amid:P=[side*1.916,o[1],-.331]
        const connection:P=[side*1.145,o[1]*.5,-.379]
        panels.tube(foot,amid,.076,.076,7)
        panels.tube(move(foot,Z,-.167),move(amid,Z,-.117),.052,.052,7)
        latch.tube(amid,connection,.059,.059,7)
        nodes.tube(move(amid,Y,-.127),move(amid,Y,.127),.092,.092,10)
      }
    }
    if(side){
      panels.tube([side*1.916,-1.42,-.331],[side*1.916,1.42,-.331],.057,.057,9)
    }else{
      for(const s of signs){
        panels.tube([s*1.146,-2,-.389],[s*1.146,2,-.389],.059,.059,8)
        panels.tube([s*1.146,2,-.389],[0,2.854,-.16],.059,.059,8)
        nodes.box([s*1.145,0,-.383],[.189,.215,.206])
      }
    }
    finishMirrors(p,c)
  }
}

// Projected arm centre lines follow STPSF's rectangular shadow masks.
// The wide upper arm has an elbow. The tripod has four tubular members.
function secondary(c:Context){
  const p=new Part('frame',[.22,.48,1.36])
  const hub=p.add('secondary-hub',iron),sleeve=p.add('secondary-mounting-cell',dark)
  const silvered=p.add('joints',steel),brace=p.add('hinge-details',silver)
  const stops=p.add('actuator-pairs',ochre,true),pads=p.add('rear-panel',iron)
  const m=p.add('gold-secondary','#e5b65c',true,'round-secondary-mirror')
  const profile:Profile=[]
  const height=7.169
  for(let i=0;i<=12;i++){
    const r=.369*i/12
    profile.push([r,conic(r,0,1.7789,-1.6598)])
  }
  // Lathe around +Z. The secondary presents its convex face to the primary.
  m.lathe(profile,[0,0,height],Z,72)
  hub.lathe([[.369,.037],[.369,.097],[0,.097]],[0,0,height],Z,72)
  sleeve.lathe([[.368,.037],[.392,.023],[.409,.117],[.404,.237],[.387,.238],[.375,.091],[.368,.037]],[0,0,height],Z,48)
  pads.tube([0,0,height+.226],[0,0,height+.276],.404,.387,36)
  for(let k=0;k<3;k++)for(const sign of signs){
    const a=(.25+k/3)*tau
    stops.tube(polar(.242,a+sign*.451,height+.095),polar(.239,a+sign*.104,height+.235),.027,.029,8)
    silvered.tube(polar(.221,a+sign*.237,height+.25),polar(.221,a+sign*.237,height+.318),.041,.041,10)
  }
  for(let i=0;i<3;i++){
    const a=i===0?PI/2:-i*PI/3,h=i===0?3.428:3.33
    const start=polar(h,a,.38),end=polar(.368,a,height+.2)
    const heel=polar(h,a,-.133)
    const foot=i===0?[0,2.858,-.162] as P:polar(2.292,a,-.218)
    const strut=p.add('leg-'+i,'#364453',false,'secondary-mirror-support-arm')
    const runs=i?[start,end]:[start,span(start,end,.52),end]
    for(let j=1;j<runs.length;j++)strut.tube(runs[j-1],runs[j],i?.0612:.0594,i?.0612:.0594,10)
    silvered.tube(heel,start,.093,.095,12)
    brace.tube(foot,heel,.068,.068,8)
    const b=span(heel,foot,.243)
    silvered.tube(b,move(start,Z,-.037),.061,.061,8)
    for(const h of [0,.016,.94,.982]){
      silvered.tube(span(start,end,h),span(start,end,h+.019),.081,.081,8)
    }
    const hinge=polar(h,a,.374),v=polar(1,a+PI/2,0)
    brace.tube(move(hinge,v,-.121),move(hinge,v,.121),.08,.08,10)
    if(i===0){
      const node=runs[1]
      sleeve.tube(span(start,end,.495),span(start,end,.558),.081,.081,10)
      brace.tube(move(node,X,-.122),move(node,X,.122),.093,.093,12)
    }
  }
  finishMirrors(p,c)
}

function aftOptics(c:Context){
  const p=new Part('aft-optics',[.98,.19,-.2])
  // Off-axis patch. Table 2 gives the parent conic's vertex near the
  // axis, not the outline centroid. Only the width and height are nominal.
  const tertiary=p.add('tertiary','#dbaf54',true)
  const brace=p.add('tertiary-cell',steel,true),clip=p.add('mounts',iron,true)
  const point=(x:number,y:number):P=>[x,y,-.7963+conic(x,y+.00019,3.0162,-.6595)]
  const n=20
  for(let i=0;i<n;i++)for(let j=0;j<n;j++){
    const xy=(u:number,v:number)=>point(.728*((i+u)/n-.5),.223+.517*((j+v)/n-.5))
    tertiary.face(xy(0,0),xy(1,0),xy(1,1),xy(0,1))
    if(j===0||j===n-1){
      const v=j===0?0:1
      const a=xy(0,v),b=xy(1,v)
      brace.face(a,b,[b[0],b[1],-.861],[a[0],a[1],-.861])
    }
    if(i===0||i===n-1){
      const u=i===0?0:1
      const a=xy(u,0),b=xy(u,1)
      brace.face(a,b,[b[0],b[1],-.861],[a[0],a[1],-.861])
    }
  }
  brace.box([0,.223,-.877],[.744,.528,.042])
  for(const s of signs){
    clip.block([s*.418,.203,-.842],[.138,.286,.055],X,Y)
    clip.tube([s*.343,.399,-.891],[s*.48,.399,-.778],.019,.019,8)
  }
  const flat=p.add('steering-flat','#ecc777',true),fsm=p.add('steering-housing',dark,true)
  const centre:P=[0,-.00236,1.0478]
  flat.tube(centre,move(centre,Z,.008),.08625,.08625,48)
  fsm.tube(move(centre,Z,.007),move(centre,Z,.069),.092,.091,32)
  for(const s of signs){
    clip.tube(move(centre,X,s*.075),[s*.242,-.055,1.09],.011,.012,8)
    clip.tube([s*.072,-.038,1.089],[s*.235,-.155,1.05],.009,.01,8)
  }
  p.finish(c,webbScale)

  const q=new Part('aos',[-.83,.3,.71])
  const tube=q.add('black-baffle',black,false,'aft-optics-baffle'),lip=q.add('cassegrain-stop',iron)
  const side=q.add('support-frame',steel,true),edge=q.add('baffle-rims',iron)
  const stations:[number,number,number,number][]=[
    [-.912,.477,-.427,.523],[-.371,.469,-.422,.519],[.305,.429,-.303,.425],
    [.977,.251,-.204,.347],[1.27,.219,-.149,.302],[1.363,.217,-.137,.294]]
  const rim=([z,x,lo,hi]:typeof stations[number]):P[]=>[
    [-x,lo+.051,z],[-x+.051,lo,z],[x-.051,lo,z],[x,lo+.051,z],
    [x,hi-.051,z],[x-.051,hi,z],[-x+.051,hi,z],[-x,hi-.051,z]]
  for(let i=0;i<stations.length;i++){
    const a=rim(stations[i])
    edge.cable([...a,a[0]],.013,6)
    if(i){
      const b=rim(stations[i-1])
      for(let j=0;j<8;j++){
        const k=(j+1)%8
        tube.face(a[j],a[k],b[k],b[j])
        if(j%2)side.tube(a[j],b[j],.014,.014,8)
      }
    }
  }
  // The AOS front aperture lies above the flat mirror. Its opening and
  // the detector pickoffs behind the tertiary are deliberately schematic.
  lip.box([0,-.004,1.356],[.429,.265,.019])
  for(const s of signs){
    lip.box([s*.195,.191,1.351],[.052,.129,.029])
    side.tube([s*.225,-.057,1.092],[s*.252,-.071,.992],.016,.016,8)
    side.tube([s*.459,.343,-.417],[s*1.148,.662,-.331],.028,.028,7)
    edge.tube([s*.438,-.31,-.307],[s*1.148,-.661,-.335],.032,.032,7)
  }
  q.finish(c,webbScale)
}

export function buildWebbOptics(c:Context){
  segments(c)
  secondary(c)
  aftOptics(c)
}
