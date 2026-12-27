import type {ModelBuilderContext as Context,Point3 as P} from './modelTypes'
import {Part,X,Y,Z,move,span,reference,unit,zero,signs} from './modelDetail'
import {dot,minus,feeds,planckDesign as t,normal,surface} from './submm/optics'

// Nominal two-instrument survey. Metres in the telescope frame.
// +Y = spin axis; the line of sight is 5 degrees above +Z.
// Absolute bus attachment stations, baffle edges and thermal interfaces are
// fitted to Tauber et al. 2010 Figs 1 and 3. They are not alignment data.
export const planckScale=.88
const pi=Math.PI,tau=2*pi
const dark='#202936',carbon='#38444d',steel='#a5b4b8',pale='#e4e2cf',gold='#d79e58',foil='#af9363'
const radial=(a:number):P=>[Math.sin(a),0,Math.cos(a)]
const tangent=(a:number):P=>[Math.cos(a),0,-Math.sin(a)]
const polar=(a:number,r:number,y:number):P=>[r*Math.sin(a),y,r*Math.cos(a)]
function service(c:Context){
  const bus=new Part('bus',[-.48,-1,.17])
  const cap=bus.add('octagonal-platform',steel)
  const shell=bus.add('black-blankets',dark),trim=bus.add('seams',carbon)
  const grids=bus.add('radiator-panels',pale),lines=bus.add('tile-frames','#798690')
  const sockets=bus.add('interfaces',foil),links=bus.add('adaptor-feet',steel)
  const radius=1.81,wall=radius*Math.cos(pi/8),width=2*radius*Math.sin(pi/8)
  for(const y of [-1.737,-.868]){
    const ring=Array.from({length:8},(_,i)=>polar((i+.5)*pi/4,radius,y))
    cap.plate(ring,[0,.035,0])
  }
  for(let j=0;j<8;j++){
    const a=j*pi/4,u=tangent(a),w=radial(a),pos=reference(polar(a,wall,-1.282),u,Y,w)
    shell.block(pos(0,0,-.017),[width,.84,.034],u,Y)
    for(const side of signs){
      trim.block(pos(side*(width/2-.013),0,.007),[.024,.83,.022],u,Y)
      trim.block(pos(0,side*.388,.006),[width,.016,.019],u,Y)
      const x=.492*side
      links.block(pos(x,-.38,.051),[.073,.15,.11],u,Y)
      links.tube(pos(x,-.325,.067),pos(x,-.471,.174),.027,.037,8)
    }
    const x=j%3===1?.055:-.225,y=j%2?.15:-.047
    const n=j%3===1?10:6,m=j%2===0?3:4
    grids.block(pos(x,y,.012),[n*.079,m*.061,.026],u,Y)
    for(let i=1;i<n;i++)lines.block(pos(x+(i-n/2)*.079,y,.026),[.004,m*.061,.003],u,Y)
    for(let i=1;i<m;i++)lines.block(pos(x,y+(i-m/2)*.061,.026),[n*.079,.004,.003],u,Y)
    const jx=x>0?-.49:.43
    sockets.block(pos(jx,-.21,.024),[.168,.097,.05],u,Y)
    for(const d of signs){
      trim.tube(pos(jx+.046*d,-.21,.048),pos(jx+.046*d,-.21,.079),.028,.021,10)
      links.tube(pos(jx+.046*d,-.21,.078),pos(jx+.046*d,-.21,.091),.016,.016,10)
    }
  }
  bus.finish(c,planckScale)

  const array=new Part('solar',[0,-1.42,0])
  array.add('circular-sunshield',steel).disc(-1.768,.062,2.1,96)
  array.add('substrate','#39495b').disc(-1.804,.011,2.075,96)
  const panels=[array.add('cell-strips','#2f5278'),array.add('cell-fields','#365e85')]
  const straps=array.add('conductors','#768e9f')
  // Fixed circular illuminated base. Cell seams indicate zones, not counts.
  for(let i=0;i<48;i++){
    const a=tau*i/48,b=tau*(i+1)/48
    const point=(r:number,h:number)=>polar(h,r,-1.81)
    for(let j=0;j<12;j++){
      const s=.405+j*.136,d=s+.131
      panels[(i+j)%2].face(point(s,a+.003),point(d,a+.003),point(d,b-.003),point(s,b-.003))
    }
    if(i%3===0)straps.tube(point(.388,a),point(2.06,a),.006,.006,5)
  }
  array.add('hub',silverGrey).band(-1.84,-1.801,.284,.383,48)
  array.finish(c,planckScale)
}
const silverGrey='#98a7ae'
const edges=[1.892,1.807,1.729]
const slopes=[.093,.186,.307]
export const groove=(index:number,r:number)=>[-.712,-.654,-.597][index]+r*slopes[index]
function thermal(c:Context){
  for(let j=0;j<3;j++){
    const g=new Part('vg'+(j+1),[.25*(1-j),.43+j*.22,.24*(j-1)])
    const lo=.161,hi=edges[j],y0=groove(j,lo),y1=groove(j,hi)
    // Three coaxial cones, increasing half-slope, with visible vacuum gaps.
    g.add('reflective-skin',['#b5bcc0','#d1d5cc','#c1cacc'][j]).lathe(
      [[lo,y0-.019],[hi,y1-.019],[hi,y1],[lo,y0],[lo,y0-.019]],zero,Y,80)
    g.add('perimeter',silverGrey).band(y1-.022,y1+.004,hi-.009,hi+.003,80)
    const radialFold=g.add('insulation-joints','#839194')
    for(let i=0;i<20;i++){
      const a=tau*i/20
      radialFold.tube(polar(a,lo,y0),polar(a,hi,y1),.004,.004,5)
    }
    g.finish(c,planckScale)
  }
  const legs=new Part('structure',[.72,.5,-.68])
  const web=legs.add('warm-to-cold-truss',carbon)
  const sockets=legs.add('thermal-intercepts',steel)
  for(let i=0;i<6;i++){
    const a=i*pi/3+.19
    const joint=polar(a,1.126,-.84)
    for(const side of signs){
      const end=polar(a+side*.31,.84,groove(2,.84)+.025)
      web.tube(joint,end,.016,.016,10)
      sockets.tube(move(joint,Y,-.013),move(joint,Y,.028),.068,.062)
      for(let k=0;k<3;k++){
        let f=.5
        for(let j=0;j<5;j++){
          const q=span(joint,end,f)
          f=(groove(k,Math.hypot(q[0],q[2]))+.006-joint[1])/(end[1]-joint[1])
        }
        sockets.tube(span(joint,end,f-.032),span(joint,end,f+.028),.04,.042,8)
      }
    }
  }
  const spigot=legs.add('central-feedthrough','#958263')
  spigot.lathe([[.129,-.842],[.168,-.837],[.168,-.58],[.13,-.554],[.123,-.554],[.123,-.84]],zero,Y,32)
  // Rear tetrahedral braces and lower cradle. All attachment pads terminate
  // on the backs of the conic sections, outside the illuminated caps.
  const backs=legs.add('rear-telescope-frame','#343e45')
  const pads=legs.add('kinematic-pads','#a8a58d')
  for(const s of signs){
    const a:P=[s*.564,-.343,-.543],b:P=[s*.565,1.493,-.463],d:P=[s*.418,-.4,-.241]
    const primary=(x:number,y:number)=>move(surface(t.pr,s*x,1.03885+y),normal(t.pr,surface(t.pr,0,1.03885)),-.078)
    const upper=primary(.262,.511),lower=primary(.404,-.466)
    const upperRear:P=[s*.28,1.984,-.09]
    for(const [p,q] of [[a,b],[d,b],[b,upperRear],[upperRear,upper],[b,lower],[a,lower],[d,lower]]){
      backs.tube(p,q,.031,.031,10)
      pads.tube(p,span(p,q,.11),.043,.043,10)
    }
    pads.tube(move(a,Y,-.041),move(a,Y,.033),.068,.068)
    for(const x of [upper,lower]){
      const normalFace=normal(t.pr,surface(t.pr,0,1.03885))
      pads.tube(move(x,normalFace,-.032),move(x,normalFace,.003),.074,.074)
    }
    for(const q of [-.18,.149]){
      const attach=move(surface(t.sr,s*.315,-.32815+q),normal(t.sr,surface(t.sr,0,-.32815)),-.064)
      const r=Math.hypot(attach[0],attach[2])
      const p:P=[attach[0],groove(2,r)-.008,attach[2]]
      backs.tube(p,attach,.024,.034,10)
      pads.tube(p,move(p,Y,.034),.054,.048)
    }
  }
  backs.tube([-.55,1.48,-.463],[.55,1.48,-.463],.025)
  legs.finish(c,planckScale)
}

// Cross-section fitted to the seven curved walls and planar back in the
// optical-system paper. Mirror-facing foil is distinct from the black skin.
// The front rim rises at the middle; it stays below rays from the PR edge.
function shield(c:Context){
  const p=new Part('baffle',[-1,.7,.04])
  const walls=[p.add('external-black','#202631'),p.add('blanket-panels','#262f39')]
  const shine=p.add('reflective-lining','#adbcc2'),lip=p.add('rolled-edge',pale)
  const joint=p.add('vertical-seams',carbon),anchor=p.add('perimeter-rail',steel)
  const front:P[]=[
    [0,.621,1.656],[.14,.614,1.648],[.28,.598,1.641],[.43,.57,1.621],
    [.535,.559,1.592],[.617,.581,1.557],[.69,.629,1.504],[.751,.713,1.433],
    [.814,.867,1.314],[.879,1.094,1.152],[.956,1.382,.915],[1.038,1.676,.681],
    [1.085,1.92,.469],[1.077,2.047,.348],[1.016,2.145,.222],[.954,2.203,.093],
    [.873,2.246,-.037],[.776,2.276,-.153],[.646,2.294,-.227],
  ]
  // The side flares in width; the rear panel is a plane tilted forward.
  const contour=[...front,[0,2.294,-.227] as P,...front.slice(1).reverse().map(([x,y,z]):P=>[-x,y,z])]
  const edge=contour.map(([x,y,z])=>{
    const r=Math.hypot(x,z-.33)
    const outside:P=[x,y,z]
    const inner:P=[x-.013*x/r,y,z-.013*(z-.33)/r]
    const a=x*.77,b=z*.84-.46
    const foot=groove(2,Math.hypot(a,b))-.002
    const base:P=[a,foot,b]
    const under:P=[a-.013*x/r,foot,b-.013*(z-.33)/r]
    return {outside,inner,base,under}
  })
  for(let j=0;j<edge.length;j++){
    const a=edge[j],b=edge[(j+1)%edge.length]
    walls[(j>>2)%2].face(a.outside,a.base,b.base,b.outside)
    shine.face(a.inner,b.inner,b.under,a.under)
    lip.face(a.inner,a.outside,b.outside,b.inner)
    lip.tube(a.inner,b.inner,.007,.007,8)
    anchor.tube(a.base,b.base,.019,.019,8)
    if(j%4===0)joint.tube(a.outside,a.base,.006,.006,6)
  }
  p.finish(c,planckScale)
}

function mirror(c:Context,second:boolean){
  const s=second?t.sr:t.pr
  const [a,b,cy]=second?t.second:t.pupil
  const plate=new Part(second?'secondary':'primary',second?[.76,.18,.9]:[-.62,1.1,.08])
  const clear=plate.add('ellipsoid',second?'#a3bbc8':'#d1dee0')
  const side=plate.add('kapton-rim',foil),back=plate.add('rear-face','#5d6a73')
  const bonds=plate.add('rear-inserts',gold),pads=plate.add('support-ring',steel)
  const axis=normal(s,surface(s,0,cy))
  const thickness=second?.065:.08
  const N=80,M=second?23:18
  const edge=(j:number,i:number):P=>{
    const f=second?Math.sin(pi*j/(2*M)):j/M
    return surface(s,a*f*Math.cos(tau*i/N),cy+b*f*Math.sin(tau*i/N))
  }
  // Keep the IIDA optical cut unchanged. Ease out the back of the sandwich
  // to the physical span from Tauber Table 1, distinguishing the wider part
  // from its optical contour. The actual edge taper is not specified.
  const chord=unit(edge(M,3*N/4),edge(M,N/4))
  const rear=(q:P)=>{
    const x=q[0]/a,v=(dot(minus(q,s.vertex),s.vertical)-cy)/b
    return move(move(move(q,axis,-thickness),X,x*(second?.01618:.02799)),
      chord,second?v*.03058:0)
  }
  for(const layer of [clear,back]){
    const outside=layer===clear
    const vertex=(p:P)=>{
      layer.positions.push(...(outside?p:rear(p)))
      const n=normal(s,p)
      layer.normals.push(...(outside?n:move(zero,n,-1)))
    }
    const triangle=(x:number,y:number,z:number)=>{
      if(outside!==second)layer.indices.push(x,y,z)
      else layer.indices.push(x,z,y)
    }
    vertex(edge(0,0))
    for(let j=1;j<=M;j++)for(let i=0;i<N;i++){
      vertex(edge(j,i))
      const u=(j-1)*N+1,v=u+i,w=u+(i+1)%N
      if(j===1)triangle(0,v,w)
      else {triangle(v-N,v,w);triangle(v-N,w,w-N)}
    }
  }
  for(let i=0;i<N;i++){
    const h=edge(M,i),k=edge(M,i+1)
    if(second)side.face(h,k,rear(k),rear(h))
    else side.face(h,rear(h),rear(k),k)
    if(i%4===0){
      const q=rear(edge(M-3,i))
      bonds.tube(move(q,axis,.003),move(q,axis,-.008),.013,.011,8)
    }
    const u=rear(edge(second?11:12,i)),v=rear(edge(second?11:12,i+1))
    pads.tube(u,v,.006,.006,6)
  }
  plate.finish(c,planckScale)
}

function instrument(c:Context){
  const h=new Part('focal-plane',[.75,.45,1.1])
  const l=new Part('lfi',[-.91,.29,1.15])
  const frame=reference(t.focal,X,t.up,t.forward)
  const deck=l.add('common-support',foil),mount=l.add('mounting-joints',steel)
  const shape=[[-.19,.14],[.19,.14],[.202,.115],[.202,-.021],[.145,-.102],
    [.103,-.205],[-.103,-.205],[-.145,-.102],[-.202,-.021],[-.202,.115]]
  deck.plate(shape.map(([x,y])=>frame(x,y,-.164)),move(zero,t.forward,.031))
  mount.plate(shape.map(([x,y])=>frame(x*.963,y*.963,-.186)),move(zero,t.forward,.022))
  const bolts=l.add('deck-fittings','#836646')
  for(const s of signs){
    for(const [x,y] of [[.18,.118],[.106,.118],[.047,.118],[.014,.118],[.181,.028],
      [.145,-.057],[.118,-.093],[.077,-.186],[.017,-.188]]){
      bolts.tube(frame(s*x,y,-.134),frame(s*x,y,-.13),.005,.006,10)
      mount.tube(frame(s*x,y,-.13),frame(s*x,y,-.127),.0035,.0035,6)
    }
  }
  const cryo=new Part('cryo',[.63,-.31,-.79])
  const bridge=cryo.add('cold-frame',carbon)
  const feet=cryo.add('mounts',steel)
  for(const sign of signs){
    const a=frame(.089*sign,-.164,-.153),b=frame(.15*sign,.099,-.15)
    const foot:P=[.244*sign,-.446,-.318]
    bridge.tube(foot,a,.02)
    bridge.tube(foot,b,.02)
    bridge.tube(a,span([.564*sign,-.343,-.543],[.565*sign,1.493,-.463],.291),.018)
    feet.tube(foot,move(foot,Y,-.063),.04,.045)
  }
  const stage=h.add('cold-stage',gold)
  stage.lathe([[.084,-.135],[.089,-.121],[.089,-.075],[.084,-.067],[.082,-.058],
    [.074,-.058],[.071,-.063],[0,-.063]],t.focal,t.forward,48)
  const chamber=h.add('shield-rings','#c4c7b5')
  for(const z of [-.119,-.096,-.078])
    chamber.lathe([[.088,z-.002],[.091,z-.002],[.091,z+.002],[.088,z+.002]],t.focal,t.forward,48)
  const studs=h.add('cold-stage-fasteners','#926938')
  for(let j=0;j<24;j++){
    const a=j*tau/24,x=.079*Math.cos(a),y=.079*Math.sin(a)
    studs.tube(frame(x,y,-.061),frame(x,y,-.056),.0026,.0026,8)
    chamber.tube(frame(x,y,-.056),frame(x,y,-.055),.0017,.0017,6)
  }
  const cavities=h.add('bolometer-cavity','#947044',true)
  const low=l.add('radiometer-pairs','#687885',true)

  // LFI: six designs, flange-to-phase-centre and total lengths in mm.
  // HFI: 100 GHz reference dimensions; other mouths and profiles illustrative.
  const horn=(v:typeof feeds[number])=>{
    const {number:n,lfi,band,ray:{axis:q,end:o}}=v
    const g=lfi?l:h
    const [length,phase,r0]=lfi?
      n>=27?[156.12,119.60,25]:n>=25?[133.04,83.83,20]:n===24?[150.44,122.23,18]:
      n===18||n===23?[61.54,59.18,9.2]:n===20||n===21?[68.49,66.13,9.1]:[66,63.63,9.2]:
      band===100?[62,52,7.5]:band===143?[58,49,6.1]:band===217?[55,47,5]:
      band===353?[53,46,4.15]:[53,46,4.7]
    const a=move(o,q,-phase/1000),r=r0/1000,L=length/1000
    const shell=g.add(band+'GHz-front-horns',band===857?'#ffd077':'#ce8c3f')
    const lip=g.add('aperture-rings','#ffcc77')
    const inner=g.add('corrugations','#986032')
    const mouths=g.add('throats','#412e27')
    const flange=g.add('flanges','#d3ad70')
    const thickness=lfi?.0019:.00065
    const aperture=r+thickness
    const N=lfi?18:12
    shell.lathe([[r*.38,0],[r*.51,.36*L],[r*.72,.75*L],[aperture,L-thickness],
      [aperture,L]],a,q,N)
    lip.lathe([[aperture,L-.001],[aperture,L],[r,L],[r,L-.001]],a,q,N)
    inner.lathe([[r,L],[r*.687,.74*L],[r*.46,.36*L],[r*.32,0]],a,q,N)
    mouths.tube(a,move(a,q,.04*L),r*.34,r*.34,N)
    if(lfi)for(let k=1;k<5;k++){
      const f=k*.042,ri=r*(1-f*.313/.26)
      lip.lathe([[ri,L*(1-f)],[ri-.00058,L*(1-f)],[ri-.00058,L*(1-f)-.00063]],a,q,N)
    }
    flange.tube(move(a,q,-.003),move(a,q,.002),aperture*.686,aperture*.686,N)
    // Simplified feed bases terminate on their respective cold stages.
    const z=-(lfi?.151:.077)
    const p=move(a,t.forward,z-dot(minus(a,t.focal),t.forward))
    flange.tube(p,a,aperture*.56,aperture*.55,N)
    if(lfi)for(const e of signs)low.block(move(move(p,X,e*.006),t.forward,-.036),[.011,.016,.087],X,t.up)
    else cavities.tube(p,move(p,t.forward,-.046),r*.59,r*.59,8)
  }
  for(const feed of feeds)horn(feed)
  const pipes=cryo.add('waveguides','#c8b389')
  for(let i=0;i<11;i++)for(const sign of signs){
    const a=(i-5)*.015+sign*.0034
    pipes.cable([frame(a,-.09,-.18),frame(a,-.1,-.236),[a,.21,-.436],[a,-.22,-.436],
      [a,-.385,-.298],[a,-.528,-.11],[a,-.78,-.08],[a,-.844,-.068]],.00285)
  }
  h.finish(c,planckScale);l.finish(c,planckScale);cryo.finish(c,planckScale)
}

export function buildPlanck(c:Context){
  service(c)
  thermal(c)
  shield(c)
  mirror(c,false);mirror(c,true)
  instrument(c)
}
