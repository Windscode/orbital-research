import type {ModelBuilderContext as Context,Point3 as P} from './modelTypes'
import {Part,X,Y,Z,zero,signs,move,span,unit,cross,reference,type Detail} from './modelDetail'
import {buildWebbOptics,webbScale as scale} from './webbOptics'

// The warm side is -V3 (below), the telescope looks toward +V1 (forward).
// The origin is on the primary. Menzel et al. (2023) Figs. 4, 6, 7, 9,
// 10 and 15 constrain topology. Local interfaces are schematic.
const {PI,sin,cos,max,abs}=Math,tau=2*PI
const iron='#516370',shade='#344455',black='#111921',carbon='#25313c',steel='#8ea4b1'
const silver='#c4d0cf',ivory='#dfe7e7',gold='#bfa26a',ochre='#ad7842',orange='#d69f55',foil='#b2c2cc'
const rad=(r:number,h:number,a:number,z=0):P=>[r*cos(a),h,z+r*sin(a)]
const centerZ=-1.116
const dir=(a:P,b:P)=>unit(a,b)

function scienceInstruments(c:Context){
  // NASA NTRS 20160012344, slides 31 and 37. The entrance pattern viewed
  // along -V1 differs from the order of the mechanical envelopes.
  type Instrument=[string,P,P,P,string]
  const rows:Instrument[]=[
    ['nircam',[0,-.253,-2.938],[1.119,1.126,1.239],[0,.18,-.98],'#aa834e'],
    ['nirspec',[1.099,.048,-2.383],[.861,1.629,1.835],[.98,.21,-.55],'#98adbf'],
    ['miri',[-1.067,.061,-2.463],[.866,1.456,1.547],[-.98,.28,-.51],'#a7b1b2'],
    ['niriss',[0,.816,-2.729],[1.162,.849,1.413],[.07,.92,-.34],'#b6a685']
  ]
  for(const [id,p,d,axis,col] of rows){
    const part=new Part(id,axis)
    const box=part.add('cryogenic-bench',col,true),lid=part.add('insulated-housing',silver,true)
    const trim=part.add('foil-tape',orange,true),edge=part.add('mounting-feet',iron,true)
    const inlet=part.add('pickoff-hood',carbon,true)
    const glass=part.add('entry-reference','#a9d1da',true)
    const at=reference(p,X,Y,Z)
    const [w,h,l]=d
    box.box(p,d)
    for(const s of signs){
      lid.box(at(.5*w*s,0,0),[.039,h-.073,l-.051])
      trim.box(at(.521*w*s,.261*h,0),[.023,.044,l-.041])
      trim.box(at(.521*w*s,-.297*h,0),[.023,.044,l-.041])
      lid.box(at(0,.5*h*s,0),[w-.043,.053,l-.092])
      for(const t of signs){
        trim.box(at(0,.51*h*s,.366*l*t),[w+.018,.046,.04])
        edge.box(at(.421*w*s,-.51*h,.362*l*t),[.112,.107,.122])
        const end=at(.421*w*s,-.51*h,.362*l*t)
        const rail=id==='niriss'||id==='nircam'?s*.625:Math.sign(p[0])*(s*p[0]>0?1.622:.625)
        edge.tube(end,[rail,end[1]-.149,end[2]],.027,.027,7)
      }
    }
    // An illustrative reception surface, not detector glass. The reference
    // station at -1.96 m is also used in the independent geometric test.
    const ports=id==='nircam'?[[.056,-.317],[-.056,-.317]]:id==='nirspec'?[[.244,-.291]]:id==='miri'?[[-.263,-.286]]:
      [[-.193,-.474],[.01,-.474],[.113,-.474]]
    for(const [x,y] of ports){
      inlet.box([x,y,-1.996],[.096,.112,.062])
      glass.box([x,y,-1.966],[.086,.094,.012])
      const tail:P=id==='niriss'?[x,y,-2.242]:[x,y,-2.174]
      inlet.tube([x,y,-2.023],tail,.039,.039,8)
      if(id==='niriss'){
        inlet.tube(tail,[x,.497,-2.242],.041,.041,8)
      }else if(id==='nircam'){
        inlet.tube(tail,[x*3.18,y,-2.416],.042,.079,8)
      }else{
        inlet.tube(tail,[p[0]*.76,y,-2.216],.069,.076,8)
      }
    }
    const ends=part.add('rear-electronics',shade,true)
    if(id==='nircam'){
      for(const s of signs){
        ends.tube(at(.279*s,0,-.593),at(.279*s,0,-.714),.229,.229,16)
        trim.tube(at(.279*s,0,-.702),at(.279*s,0,-.729),.194,.194,16)
        edge.tube(at(.279*s,0,-.714),at(.279*s,0,-.761),.109,.109,16)
      }
    }else{
      for(const s of signs){
        ends.box(at(0,h*s*.219,-.538*l),[.634*w,.33*h,.117*l])
        trim.box(at(0,h*s*.219,-.59*l),[.389*w,.138*h,.046*l])
      }
    }
    if(id==='miri'){
      const cold=part.add('cold-head-lines',ochre,true)
      for(const s of signs)cold.cable([at(.391*s,-.25,-.551),at(.461*s,-.813,-.551),at(.356*s,-1.041,-.309),
        [-.69+s*.044,-1.307,-2.176],[-.311+s*.037,-2.448,-1.399]],.018,7)
    }
    part.finish(c,scale)
  }
}

function coldStructure(c:Context){
  const p=new Part('backplane',[.63,.28,-1.09])
  const rail=p.add('carbon-spaceframe',shade,true),crosses=p.add('cross-braces',steel,true)
  const mounts=p.add('support-sockets',silver,true),web=p.add('thermal-standoffs',gold,true)
  const x=1.649,y=-1.22,z=-3.874
  for(const s of signs){
    const side=x*s
    const front:P=[side,2.642,-.644],rear:P=[side,1.327,z]
    rail.cable([front,rear,[side,y,z],[side,y,-.682],front],.064,8)
    for(const a of [front,rear,[side,y,z] as P,[side,y,-.682] as P]){
      rail.tube(a,[0,a[1],a[2]],.061,.061,8)
      mounts.box(a,[.144,.144,.144])
    }
    const join:P=[1.147*s,1.979,-.36],base:P=[1.146*s,-1.983,-.338]
    rail.tube(front,join,.081,.081,8)
    rail.tube([side,y,-.682],base,.078,.078,8)
    crosses.tube(join,[side,y,-.682],.044,.044,6)
    for(let i=0;i<3;i++){
      const a=span(front,rear,i/3),b=span(front,rear,(i+1)/3)
      const v:P=[side,y,a[2]],w:P=[side,y,b[2]]
      crosses.tube(a,v,.037,.037,7)
      crosses.tube(a,w,.031,.031,7)
      crosses.tube(v,b,.036,.036,7)
    }
    // The AOS remains unobstructed; beams surround the rectangular core.
    rail.box([s*.615,.021,-2.679],[.085,2.431,.097])
    for(const j of [-3.382,-2.429,-1.898]){
      rail.box([0,y,j],[3.277,.082,.079])
      rail.box([s*.615,.133,j],[.084,2.683,.089])
      crosses.box([1.134*s,1.018,j],[1.035,.083,.095])
    }
    for(const j of [0,.84,-.997]){
      rail.box([side,j,-2.277],[.085,.084,3.205])
      rail.box([s*.615,j,-2.571],[.084,.081,2.111])
    }
    for(const j of [-.671,.903]){
      web.box([1.597*s,j,-2.337],[.163,.293,.217])
    }
    // Tie the two central modules and the cross-rails below them to the frame.
    mounts.box([s*.525,-1.039,-2.9],[.142,.357,1.137])
    mounts.box([s*.523,.369,-2.692],[.18,.132,1.293])
    mounts.box([s*1.371,-1.02,-2.385],[.192,.409,.916])
    mounts.tube([s*.429,.292,-.86],[s*.603,.56,-1.924],.052,.052,8)
    const socket:P=[s*.478,-2.126,centerZ]
    rail.tube([side,y,z],socket,.118,.096,9)
    rail.tube(base,socket,.093,.094,9)
    rail.tube([side,y,-.682],socket,.083,.093,9)
  }
  p.finish(c,scale)

  const shield=new Part('radiators',[-.65,.77,-.78])
  const wall=shield.add('thermal-enclosure',carbon),frame=shield.add('edge-trim',iron)
  const strips=shield.add('support-battens',steel),insulation=shield.add('aft-blanket','#68798b')
  const cells=shield.add('five-cryogenic-surfaces','#a8b6c8')
  const mask=shield.add('radiator-to-space-edges',silver)
  const top:P=[0,2.656,-.684],back:P=[0,1.333,-3.907]
  const v=dir(top,back),w=cross(X,v),q=reference(top,X,v,w)
  const length=(top[1]-back[1])/-v[1]
  for(const side of signs){
    const x=side*1.691
    const corners:P[]=[[x,-1.258,-.644],[x,-1.258,-3.924],[x,1.36,-3.924],[x,2.687,-.644]]
    wall.face(...corners)
    frame.cable([...corners,corners[0]],.049,8)
    for(let i=0;i<3;i++){
      const a=span(corners[3],corners[2],i/3),b=span(corners[3],corners[2],(i+1)/3)
      strips.tube([x,-1.258,a[2]],b,.022,.022,6)
      strips.tube([x,-1.258,b[2]],a,.022,.022,6)
    }
  }
  wall.box([0,.023,-3.897],[3.352,2.63,.049])
  for(const s of signs){
    insulation.box([s*.799,.516,-3.936],[1.513,1.349,.046])
    frame.box([s*1.133,.516,-3.975],[.043,1.341,.042])
  }
  // Three roof heat sinks plus two deployed aft radiators (ADIR). Their
  // projected footprints are simplified; detector temperatures are not inferred.
  wall.block(q(0,length/2,0),[3.398,length,.082],X,v,w)
  for(let i=0;i<3;i++){
    const a=[-1.639,-.019,.899][i],b=[-.037,.878,1.637][i],mid=(a+b)/2
    cells.block(q(mid,length/2,.067),[b-a,length-.137,.073],X,v,w)
    frame.block(q(a,length/2,.114),[.028,length,.057],X,v,w)
    for(let j=1;j<5;j++)strips.block(q(mid,length*j/5,.112),[b-a,.015,.023],X,v,w)
  }
  for(const side of signs){
    const u=dir(zero,[0,-.274,-1]),n=cross(X,u)
    const a=reference([side*.808,1.222,-3.921],X,u,n)
    const end=side<0?2.138:2.77
    mask.tube(a(-.731,0,0),a(.731,0,0),.078,.078,10)
    frame.block(a(0,end/2,0),[1.594,end,.086],X,u,n)
    cells.block(a(0,end/2,.047),[1.493,end-.12,.042],X,u,n)
    for(let j=1;j<4;j++)strips.block(a(0,end*j/4,.079),[1.491,.02,.025],X,u,n)
    for(const sx of signs)strips.tube(a(sx*.678,end-.148,-.025),a(sx*.678,.017,-.563),.032,.032,6)
  }
  // IEC directional radiator slats on the lower aft face.
  const iec=shield.add('electronics-compartment',shade)
  const louvres=shield.add('directional-reflectors',ochre)
  for(let i=0;i<3;i++){
    const x=(i-1)*1.066
    iec.box([x,-1.211,-3.978],[1.007,1.579,.295])
    for(let j=0;j<6;j++)louvres.box([x,-1.883+.241*j,-4.168],[.943,.053,.307],0,-.381)
  }
  shield.finish(c,scale)
}

// Six catenary attachment points, a central rim, light lines over the
// fill-in region, and five independent layers. Layer 1 is sunward.
// Global length and width follow NASA's sunshield page; only qualitative
// curvature and typical centre/edge clearances are publicly constrained.
const xz:[number,number][]=[
  [-1.037,10.154],[1.037,10.154],[7.081,0],
  [1.037,-11.043],[-1.037,-11.043],[-7.081,0]
]
const edgeAngle=[-PI*.108,PI*.108,PI*.5,PI*.892,PI*1.108,PI*1.5]
const warmHeight=(x:number,z:number)=>-4.887+.294*max(0,-z-1.727)-.073*max(0,z-.812)+.126*(x/7.081)**2
function membrane(layer:number,side:number,t:number,r:number):P{
  const i=(side+1)%6,f=1-layer*.0138
  const [x1,z1]=xz[side],[x2,z2]=xz[i]
  const a=edgeAngle[side],b=i===0?edgeAngle[0]+tau:edgeAngle[i]
  const u=a+(b-a)*t
  const bend=4*t*(1-t)
  const xc=(x1+(x2-x1)*t)*f,zc=(z1+(z2-z1)*t)*f
  // Broad edge scallops are filled. Both the inner rim and six attachment
  // points remain closed. Small quilted deflections are deterministic.
  const x=1.034*sin(u)*(1-r)+r*xc,z=centerZ+1.034*cos(u)*(1-r)+r*zc
  const gap=.0381+(.254-.0381)*r*r
  const warp=bend*r*(1-r)*(.183+.019*layer)-.041*bend*r*r
  const ripple=.009*sin(17*t*PI)*sin(8*PI*r)*bend
  return [x,warmHeight(x,z)+gap*layer+warp+ripple,z]
}

function thermalBarrier(c:Context){
  const p=new Part('heatshield',[.11,-.42,1.2])
  const foilColours=['#a77365','#b08d82','#8e99ad','#adb6c9','#d5dce2']
  const rim=p.add('inner-rim-and-hems',silver),piping=p.add('compliant-border',steel)
  const marks=p.add('fold-and-panel-seams','#9daec1')
  const lines=p.add('light-lines',ivory)
  const pulls=p.add('corner-tabs',iron),ties=p.add('core-membrane-hold-downs',ochre)
  for(let l=0;l<5;l++){
    const sheet=p.add('layer-'+(l+1),foilColours[l],false,'sunshield-membrane-'+(l+1))
    for(let i=0;i<6;i++){
      const N=i%3===0?5:19,M=15
      const q=(t:number,r:number)=>membrane(l,i,t,r)
      for(let j=0;j<N;j++){
        const a=j/N,b=(j+1)/N
        for(let k=0;k<M;k++){
          const r=k/M,s=(k+1)/M
          const A=q(a,r),B=q(a,s),C=q(b,s),D=q(b,r)
          if((j+k)%2===0){sheet.face(A,B,C);sheet.face(A,C,D)}
          else {sheet.face(A,B,D);sheet.face(B,C,D)}
          if(l===4&&j%4===1&&k<14){
            const v=move(span(A,D,.042),Y,.0032),w=move(span(B,C,.042),Y,.0032)
            marks.face(move(A,Y,.0032),move(B,Y,.0032),w,v)
          }
          if(l===4&&k%4===1){
            marks.face(move(A,Y,.0032),move(span(A,B,.032),Y,.0032),move(span(D,C,.032),Y,.0032),move(D,Y,.0032))
          }
        }
        const hem=q(a,1),end=q(b,1)
        piping.tube(hem,end,.014,.014,5,true)
        if(l===4||l===0){
          const fill=(t:number)=>q(t,1-(i%3?.168:.034)*4*t*(1-t))
          lines.tube(fill(a),fill(b),.015,.015,5)
        }
        rim.tube(q(a,0),q(b,0),.012,.012,5,true)
      }
      const start=q(0,1)
      const u=unit([0,start[1],centerZ],start)
      pulls.block(start,[.163,.056,.132],u,Y)
      if(l===4){
        const control=q(.5,.11)
        ties.tube(move(control,Y,-.176),move(control,Y,.013),.024,.029,8)
      }
    }
  }
  const g=p.finish(c,scale)
  for(const layer of g.children)if(layer.name.startsWith('sunshield-membrane-'))layer.userData.feature='sunshield-membrane'
}

function pallets(c:Context){
  const p=new Part('spreaders',[-1.11,-.28,-.21])
  const bars=p.add('pallet-longerons',iron),web=p.add('truss-diagonals',steel)
  const tube=p.add('telescoping-mid-booms',shade),tips=p.add('boom-stage-rings',silver)
  const join=p.add('tensioning-hubs',ochre),cable=p.add('tension-cables',silver),hinge=p.add('spreader-hinges',black)
  // Four endpoints carry six vertical spreader bars. Generic cable bundles
  // indicate tension transfer, not the full deployment routing.
  const a:P[]=[]
  for(let i=0;i<6;i++){
    const start=membrane(0,i,0,1),top=membrane(4,i,0,1)
    const mid=i%3===2,u=unit([0,start[1],centerZ],start)
    const low=move(move(start,u,.236),Y,-.39)
    const high=move(move(top,u,.25),Y,.115)
    bars.tube(low,high,.048,.048,9)
    hinge.tube(low,span(low,high,.113),.077,.077,10)
    join.tube(span(low,high,.939),high,.061,.061,9)
    for(let j=0;j<5;j++){
      const eye=span(low,high,.275+.168*j)
      const h=membrane(j,i,0,1)
      cable.tube(eye,h,.012,.012,5)
      const d=cross(Y,u)
      web.tube(move(eye,d,-.074),move(eye,d,.074),.019,.019,7)
    }
    if(mid){
      const s=Math.sign(start[0])
      const A:P=[1.154*s,-5.178,centerZ]
      const B:P=[s*5.57,low[1]-.086,centerZ]
      const C:P=[s*6.323,low[1]-.277,centerZ]
      bars.box([s*1.438,-5.226,centerZ],[.739,.426,.833])
      for(let j=0;j<5;j++){
        const r=.143-j*.013
        tube.tube(span(A,B,j/5),span(A,B,(j+1)/5),r,r-.009,12)
        tips.tube(span(A,B,j/5),span(A,B,(j+.069)/5),r+.019,r+.019,12)
      }
      join.tube(span(A,B,.963),span(A,B,1.028),.147,.147,12)
      bars.cable([B,C,low],.065,8)
      for(const v of signs){
        web.tube(move(B,Z,.103*v),move(low,Z,.033*v),.038,.038,7)
        if(v===1)hinge.tube(move(C,Z,-.193),move(C,Z,.193),.064,.064,9)
      }
    }
    a.push(low)
  }
  for(const side of signs){
    const left=side>0?a[0]:a[4],right=side>0?a[1]:a[3]
    const mid=span(left,right,.5)
    bars.tube(left,right,.081,.081,10)
    const base=side>0?1.864:-1.913
    const station=(t:number,s:number,lower=0):P=>{
      const z=centerZ+base+(mid[2]-centerZ-base)*t
      return [s*(.704+.307*t),warmHeight(0,z)-.309+.033*t-lower,z]
    }
    for(const s of signs){
      const anchor=s>0?right:left
      bars.tube(station(1,s),anchor,.064,.064,8)
      for(let i=0;i<6;i++){
        const r=i/6,t=(i+1)/6
        const A=station(r,s),B=station(t,s),C=station(r,s,.294),D=station(t,s,.294)
        bars.tube(A,B,.047,.047,7)
        bars.tube(C,D,.051,.051,7)
        web.tube(A,C,.037,.037,6)
        web.tube(i%2?A:C,i%2?D:B,.032,.032,6)
        if(s>0){
          bars.tube(A,station(r,-1),.041,.041,7)
          web.tube(C,station(t,-1,.294),.029,.029,6)
        }
      }
      const drive=station(0,s)
      join.tube(move(drive,X,-.134),move(drive,X,.134),.148,.148,10)
      bars.tube(drive,[s*.574,-5.358,centerZ+side*1.317],.099,.099,9)
      web.tube(station(0,s,.294),[s*.43,-5.626,centerZ+side*1.353],.071,.071,8)
      bars.tube(station(1,s,.294),anchor,.059,.059,7)
    }
  }
  p.finish(c,scale)

  // Momentum trim flap is a deployed passive surface on the aft end.
  const trim=new Part('trim',[-.14,.15,-1.21])
  const cover=trim.add('reflective-blanket','#bc9254'),beam=trim.add('edge-rails',iron)
  const seam=trim.add('surface-seams',gold),shaft=trim.add('hinges',silver)
  const v=dir(zero,[0,-.823,-.513]),u=X,n=cross(u,v),q=reference(span(a[3],a[4],.5),u,v,n)
  cover.block(q(0,1.133,0),[2.273,2.076,.039],u,v,n)
  shaft.tube(q(-1.186,0,0),q(1.186,0,0),.063,.063,10)
  for(const s of signs){
    beam.tube(q(s*1.137,0,0),q(s*1.137,2.175,0),.032,.032,7)
    beam.tube(q(s*.39,0,0),q(s*.39,2.175,0),.024,.024,7)
    seam.tube(q(-1.116,1.129+s*.436,.02),q(1.116,1.129+s*.436,.02),.01,.01,6)
  }
  trim.finish(c,scale)
}

function tower(c:Context){
  const t=new Part('tower',[.16,-1.26,.44])
  const base=t.add('deployment-tower',iron),joints=t.add('telescopic-sleeves',silver)
  const inset=t.add('thermal-isolation',carbon),mli=t.add('thermal-blanket',foil)
  const lines=t.add('service-loops',orange),ribs=t.add('pallet-sockets',shade)
  const q=(y:number):P=>[0,y,centerZ]
  base.tube(q(-5.056),q(-3.403),.417,.398,20)
  base.tube(q(-3.408),q(-2.185),.346,.346,20)
  joints.tube(q(-2.303),q(-2.104),.548,.541,24)
  joints.tube(q(-3.557),q(-3.264),.439,.412,24)
  for(const y of [-2.481,-2.673,-3.874,-4.523])inset.tube(q(y),q(y+.065),y<-3?.428:.362,y<-3?.428:.362,24)
  // A real central installation opening, bridged by a faceted thermal skirt.
  const angle=[-.108,.108,.5,.892,1.108,1.5].map(x=>x*PI)
  for(let i=0;i<6;i++){
    const n=i%3===0?5:19
    const f=(s:number)=>{
      const a=angle[i]+((i===5?angle[0]+tau:angle[i+1])-angle[i])*s
      return rad(.51,-4.054,PI/2-a,centerZ)
    }
    for(let j=0;j<n;j++){
      const top=f(j/n),u=f((j+1)/n),a=membrane(4,i,j/n,0),b=membrane(4,i,(j+1)/n,0)
      mli.face(a,b,u,top)
      inset.face(a,b,move(b,Y,-.228),move(a,Y,-.228))
      mli.face(top,u,q(-3.935))
    }
  }
  for(const s of signs){
    base.tube([s*.39,-2.207,centerZ],[s*.648,-2.071,centerZ],.135,.113,10)
    ribs.cable([[s*.295,-4.018,centerZ],[s*.841,-4.761,centerZ],[s*.865,-5.112,centerZ]],.038,7)
    lines.cable([[s*.484,-2.197,centerZ],[s*.449,-2.617,centerZ+.106],[s*.538,-3.041,centerZ+.061],
      [s*.453,-3.714,centerZ],[s*.393,-4.283,centerZ]],.029,7)
  }
  t.finish(c,scale)
}

function spacecraft(c:Context){
  const p=new Part('body',[.04,-1.14,-.37])
  const skin=p.add('bus',steel,false,'warm-spacecraft-bus'),ring=p.add('launch-adapter',iron)
  const cone=p.add('central-cone',carbon,true),web=p.add('shear-panels',shade,true)
  const rails=p.add('corner-rails',silver),panels=p.add('equipment-doors',gold)
  const cells=p.add('electronics-panels','#c7a373'),tiles=p.add('side-radiators','#c0cdd2')
  const edge=p.add('radiator-shields',ivory),insulation=p.add('blanket-clips',ochre)
  const q=(x:number,y:number,z:number):P=>[x,y,z+centerZ]
  const outline=(y:number)=>[q(.851,y,-1.58),q(1.813,y,-1.1),q(1.813,y,.986),q(.999,y,1.54),
    q(-.999,y,1.54),q(-1.813,y,.986),q(-1.813,y,-1.1),q(-.851,y,-1.58)]
  const bottom=-6.593,top=-4.961
  skin.plate(outline(top),[0,-.064,0])
  ring.plate(outline(bottom),[0,.073,0])
  cone.tube(q(0,-6.559,0),q(0,-5.023,0),.874,.587,16,true)
  ring.lathe([[.741,-.114],[.827,-.114],[.859,.02],[.753,.041],[.741,-.114]],q(0,bottom,0),Y,36)
  // Central interface ring and the radial load paths on the warm face.
  const bulk=p.add('underside-radial-load-paths',steel)
  const foil=p.add('lower-thermal-panels','#8297a3')
  for(let j=0;j<12;j++){
    const a=tau*(j+.5)/12,n:P=[cos(a),0,sin(a)],u=cross(Y,n)
    const r=abs(cos(a))>.7?1.481:1.339
    bulk.block(move(q(0,bottom-.025,0),n,(r+.856)/2),[r-.856,.048,.057],n,Y,u)
    foil.block(move(q(0,bottom-.005,0),n,1.096),[.416,.022,.329],n,Y,u)
    insulation.tube(move(q(0,bottom-.117,0),n,.788),move(q(0,bottom-.082,0),n,.788),.019,.019,6)
  }
  for(let j=0;j<8;j++){
    const i=(j+1)%8,A=outline(top)[j],B=outline(top)[i],u=unit(A,B),v=cross(Y,u)
    const w=Math.hypot(A[0]-B[0],A[2]-B[2])
    rails.tube(A,outline(bottom)[j],.051,.051,8)
    const place=reference(span(A,B,.5),u,Y,v)
    const sun=j===1||j===5
    panels.block(place(0,-.812,-.014),[w-.042,1.509,.07],u,Y,v)
    const material=sun?tiles:cells
    material.block(place(0,-.81,.032),[w-.133,1.402,.047],u,Y,v)
    for(const t of signs)rails.block(place(0,t*.477-.819,.072),[w-.156,.036,.046],u,Y,v)
    web.tube(place(0,-.011,-.088),q(0,-5.804,0),.067,.067,7)
    if(!sun){
      for(const k of signs)insulation.block(place(k*.371*w,-.818,.086),[.039,1.211,.054],u,Y,v)
    }else{
      for(let k=-1;k<=1;k++)edge.block(place(k*.657,-.806,.064),[.023,1.324,.037],u,Y,v)
    }
  }
  for(const s of signs){
    const h=q(s*1.789,-5.099,-.015)
    for(let j=0;j<3;j++){
      rails.box(move(h,X,s*(j+.58)*.526),[.523,.054,2.091])
      edge.box(move(move(h,X,s*(j+.58)*.526),Y,-.039),[.495,.034,2.025])
    }
    rails.tube(move(h,X,s*.031),move(h,X,s*1.646),.049,.049,8)
    for(const z of signs){
      edge.box(q(s*1.923,-5.85,z*1.117),[.446,1.501,.052])
      rails.tube(q(s*1.817,-5.159,z*1.063),q(s*3.338,-5.159,z*1.063),.043,.043,8)
    }
    edge.box(q(s*.791,-5.762,1.746),[.063,1.421,.549])
  }
  p.finish(c,scale)

  // Four SCAT thrusters and eight MRE-1 thrusters. No flight vector or
  // propellant loading is inferred from the representative attachment points.
  const ops=new Part('propulsion',[-.89,-.53,.28])
  const vessels=ops.add('two-propellant-tanks','#998662',true)
  const lines=ops.add('feed-lines',orange,true),seat=ops.add('mounting-pads',iron)
  const housings=ops.add('valve-housings',silver)
  for(const s of signs){
    const p=q(s*.62,-5.832,0)
    vessels.lathe([[0,-.664],[.289,-.611],[.427,-.472],[.487,-.226],[.487,.267],[.439,.472],
      [.264,.612],[0,.664]],p,Y,18)
    for(const a of signs)lines.cable([move(p,Y,a*.633),q(s*.621,-5.826+a*.717,.367),q(s*1.176,-5.826+a*.717,.543)],.022,6)
    for(const t of signs){
      const scat=ops.add('scat-'+s+'-'+t,black)
      const base=q(s*.263,-6.427,t*1.411),f=dir(zero,[.043*s,-1,.424*t])
      seat.tube(base,move(base,f,.186),.127,.12,10)
      housings.tube(move(base,f,.164),move(base,f,.267),.071,.063,10)
      scat.lathe([[0,.252],[.054,.252],[.038,.309],[.118,.485],[.105,.485],[.023,.31],[0,.309]],base,f,14)
      for(const k of signs){
        const mre=ops.add('mre-'+s+'-'+t+'-'+k,shade)
        const a=q(s*1.721,-6.363+k*.142,t*.833),d=dir(zero,[s,-.471,t*k*.58])
        seat.tube(a,move(a,d,.212),.094,.089,10)
        housings.tube(move(a,d,.171),move(a,d,.262),.051,.044,10)
        mre.lathe([[0,.235],[.039,.235],[.023,.268],[.066,.412],[.058,.412],[.014,.27],[0,.27]],a,d,10)
      }
    }
  }
  ops.finish(c,scale)

  const av=new Part('avionics',[.68,-.56,.74])
  const casings=av.add('star-trackers',shade),optics=av.add('three-star-heads','#497b94')
  const controllers=av.add('control-and-power',steel,true),wheels=av.add('six-wheels',iron,true)
  for(let j=0;j<3;j++){
    const base=q((j-1)*.426,-5.869+.237*(j%2),1.487),n=dir(zero,[(j-1)*.51,j%2?.297:-.297,1])
    casings.tube(base,move(base,n,.326),.184,.187,16)
    optics.tube(move(base,n,.324),move(base,n,.341),.117,.117,16)
    for(const s of signs){
      const x=q(s*1.332,-5.761,(j-1)*.591)
      controllers.box(x,[.326,.492,.489])
      controllers.box(move(x,Y,.494),[.181,.587,.197])
      wheels.tube(move(x,X,.138*s),move(x,X,.367*s),.209,.211,12)
    }
  }
  av.finish(c,scale)
}

function powerAndData(c:Context){
  const p=new Part('solar',[-.18,-.76,-1.192])
  const face=p.add('cell-interconnects','#6592b8'),frames=p.add('panel-edge-rails',silver)
  const tabs=p.add('panel-hinges',gold),cables=p.add('array-harness',ochre)
  const backing=p.add('honeycomb',iron),mount=p.add('array-bracket',steel)
  const u=dir(zero,[0,.232,-1]),normal=cross(u,X),start:P=[0,-6.089,centerZ-1.744]
  const q=reference(start,X,u,normal)
  for(let i=0;i<5;i++){
    const a=1.2*i,b=1.2*(i+1),mid=(a+b)/2
    const panel=p.add('gaas-'+(i+1),i%2?'#214671':'#213f69',false,'solar-array-panel-'+(i+1))
    panel.block(q(0,mid,.02),[2.15,1.2,.024],X,u,normal)
    backing.block(q(0,mid,-.014),[2.15,1.197,.052],X,u,normal)
    for(const s of signs){
      frames.block(q(s*1.058,mid,0),[.036,1.2,.091],X,u,normal)
      frames.block(q(0,mid+.586*s,0),[2.139,.028,.091],X,u,normal)
      tabs.tube(q(.804*s-.127,a,0),q(.804*s+.127,a,0),.061,.061,9)
      frames.block(q(.504*s,mid,-.044),[.024,1.113,.029],X,u,normal)
    }
    const rect=(d:Detail,x:number,h:number,w:number,l:number,r:number)=>{
      d.face(q(x,h,r),q(x+w,h,r),q(x+w,h+l,r),q(x,h+l,r))
    }
    for(let j=1;j<29;j++)rect(j%7?face:cables,-1.043+j*2.084/29,a+.023,.0047,1.154,.0323)
    for(let j=1;j<14;j++)rect(face,-1.046,a+.024+1.137*j/14,2.092,.005,.0327)
  }
  for(const s of signs){
    mount.tube(q(s*.78,0,0),q(s*.402,-.375,.025),.054,.054,9)
    cables.tube(q(1.038*s,-.04,0),q(1.038*s,6,0),.017,.017,6)
  }
  p.finish(c,scale)

  const data=new Part('antenna',[.59,-1.13,-.563])
  const arm=data.add('deployable-gimbal',steel),base=data.add('mounts',shade)
  const rim=data.add('dish-backs',silver),feed=data.add('ka-s-feed',gold)
  const dish=data.add('high-gain',ivory),mid=data.add('medium-gain',ochre)
  const pivot:P=[-.741,-6.516,centerZ-.437],end:P=[-.77,-7.498,centerZ-.721]
  const d=dir(zero,[.319,-1,.256])
  base.box(pivot,[.39,.326,.369])
  arm.tube(pivot,end,.054,.054,10)
  for(const x of signs)arm.tube(move(pivot,X,x*.151),move(end,X,x*.114),.031,.031,8)
  base.tube(move(end,X,-.146),move(end,X,.146),.088,.088,10)
  const hub=move(end,d,.146)
  rim.tube(end,hub,.087,.113,16)
  const bowl:[number,number][]=[]
  for(let i=0;i<=9;i++)bowl.push([i*.3/9,.077*(i/9)**2])
  rim.lathe(bowl.map(([r,h])=>[r,h-.023]),hub,d,36)
  dish.lathe(bowl.slice().reverse(),hub,d,36)
  feed.tube(move(hub,d,-.012),move(hub,d,.23),.01,.016,8)
  mid.tube(move(hub,d,.226),move(hub,d,.274),.047,.031,12)
  data.finish(c,scale)
}

export function buildWebb(c:Context){
  buildWebbOptics(c)
  scienceInstruments(c)
  coldStructure(c)
  thermalBarrier(c)
  pallets(c)
  tower(c)
  spacecraft(c)
  powerAndData(c)
}
