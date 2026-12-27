import { Y, type Assembly, type P } from '../modelAssembly'
import { alloy, carbon, glass, iron, nozzle, range, sides, silver, skin, white } from './structure'
import { flushPort, panel, polar, rad, turn, vessel } from './capsule'

// McDonnell SEDR 300, Vol II, figs 2-3 and 2-4. Drawing stations Z in
// inches. The heat shield joint Z103.44 is Y=0 in the display frame.
export const inch=.0254
export const station=(z:number)=>(z-103.44)*inch
const r=(z:number)=>(60-(z-13.44)*15.85/90)*inch
const gold='#b28a54',foil='#cfaa69',shadow='#414951',edge='#abb0af'
const aft=14.94,between=66.74,joint=103.44
const down:P=[0,-1,0]

function walls(g:Assembly,name:string,start:number,end:number) {
  const lo=station(start),hi=station(end)
  g.lathe(name,[[r(start),lo],[r(end),hi]],[0,0,0],Y,white,true,112)
  const seams:P[][]=[],highlights:P[][]=[]
  for(let j=0;j<84;j++){
    const a=j*turn/84
    const pos=(z:number,t:number,d=.003)=>polar(a+t,r(z)+d,station(z))
    const strip=(t:number,w:number,d?:number)=>[pos(start,t,d),pos(start,t+w,d),pos(end,t+w,d),pos(end,t,d)]
    seams.push(strip(-.003,.006,.004))
    highlights.push(strip(.004,.005))
    if(j%3===0)g.strut('coolant-stringer',pos(start+.26,0,-.021),pos(end-.26,0,-.021),.012,alloy,false,8)
  }
  g.patches('coolant-runs',seams,'#b3b6ba')
  g.patches('radiator-lights',highlights,'#ffffff')
  for(const [k,z] of [start,end].entries()){
    const h=z+(k?-.66:.66)
    g.lathe('adapter-frame',[[r(z)-.004,station(z)],[r(z)-.064,station(z)],
      [r(h)-.064,station(h)],[r(h)-.006,station(h)]],[0,0,0],Y,silver,false,80)
  }
}

function equipment(g:Assembly){
  walls(g,'equipment-shell',aft,between)
  g.lathe('separation-rim',[[r(aft)-.056,station(aft)],[r(aft),station(aft)],
    [r(aft)-.002,station(aft+.42)]],[0,0,0],Y,iron,true,96)
  g.lathe('equipment-band',[[r(between-.92)+.008,station(between-.92)],
    [r(between)+.008,station(between)]],[0,0,0],Y,edge,true,96)
  const doors:P[][]=[]
  for(let i=0;i<24;i++){
    const t=i*turn/24
    const from=i%2===0?52:57,to=65
    const face=(z:number,u:number,e:number)=>polar(t+u,r(z)+e,station(z))
    for(const s of sides){
      const a=s*.047
      doors.push([face(from,a,.008),face(from,a+.007,.008),face(to,a+.007,.008),face(to,a,.008)])
    }
    for(const z of [from,to]){
      doors.push([face(z,-.047,.008),face(z,.054,.008),face(z+.38,.054,.008),face(z+.38,-.047,.008)])
    }
  }
  g.patches('adapter-access-outline',doors,alloy)
  // Gemini 8 press kit pp. 70-71. Two fuel cell sections, each with
  // three stacks. Tank locations schematic, volumes intentionally unset.
  for(const s of sides){
    const a=rad(90*s)
    panel(g,'fuel-cell-section',[.669,.507,.329],a,.958,station(53),iron,false)
    for(const t of [-.216,0,.216]){
      const p=polar(a,.952,station(53),t)
      g.tube('fuel-cell-stack',.097,.566,p,Y,silver,.097,false)
      for(let j=0;j<4;j++){
        g.tube('stack-band',.1,.021,[p[0],p[1]-.221+j*.147,p[2]],Y,carbon,.1,false,12)
      }
    }
    panel(g,'electrical-bay',[.491,.264,.302],a,.977,station(33),alloy,false)
    for(let j=0;j<4;j++)panel(g,'power-card',[.073,.29,.307],a,.977,station(33),silver,false,-.164+j*.11)
    const gas=polar(s*.28,1.026,station(42))
    g.sphere(s===1?'cryogenic-hydrogen':'cryogenic-oxygen',.262,gas,s===1?gold:silver)
    g.lathe('gas-saddle',[[.266,.023],[.276,.023],[.276,-.023],[.266,-.023],[.266,.023]],gas,Y,iron,false,48)
    const route=[polar(s*.28,1.308,station(42)),polar(s*.364,1.341,station(42)),
      polar(s*.791,1.315,station(51)),polar(s*1.146,1.302,station(52)),polar(s*1.302,1.117,station(56))]
    route.slice(1).forEach((p,i)=>g.strut('reactant-line',route[i],p,.017,edge,false))
  }
  g.tube('blast-shield',1.207,.019,[0,station(65.72),0],Y,alloy,1.207,false,64)
}

function retro(g:Assembly){
  walls(g,'retro-shell',between,joint)
  // Two intersecting I-beams carry one retro motor per quadrant. Show
  // the four exhaust bells facing aft with an illustrative outward cant.
  for(const s of sides){
    const a=rad(s*45)
    panel(g,'retro-web',[2.381,.503,.029],a,0,station(81),alloy,false)
    for(const z of [71.1,90.9])panel(g,'retro-flange',[2.381,.03,.114],a,0,station(z),silver,false)
  }
  for(let i=0;i<4;i++){
    const a=i*Math.PI/2,axis=polar(a,.212,-.977),p=polar(a,.548,station(85.1))
    g.sphere('retro-motor',.215,p,'#939b9f',false).scale.y=1.107
    g.tube('motor-band',.222,.041,p,Y,iron,.222,false)
    const end=polar(a,.635,station(67.58))
    g.lathe('retro-nozzle',[[.057,-.272],[.068,-.167],[.118,-.037],[.128,0],
      [.118,0],[.106,-.037],[.052,-.18]],end,axis,'#775944',false,32)
    for(const s of sides)g.strut('retro-stay',polar(a,.543,station(85),.187*s),
      polar(a,.462,station(83),.447*s),.024,alloy,false)
  }
  for(const deg of [60,180,300]){
    const a=rad(deg)
    const edge=(z:number,t:number)=>polar(a,z>joint?1.143-(z-joint)*.00924:r(z),station(z),t)
    const p=(z:number,t:number)=>{const q=edge(z,t);return [q[0]+.022*Math.sin(a),q[1],q[2]+.022*Math.cos(a)] as P}
    g.patches('retaining-strap',[[p(96,-.068),p(96,.068),p(joint,.047),p(joint,-.047)],
      [p(joint,-.047),p(joint,.047),p(111,.059),p(111,-.059)]],iron)
    for(const z of [96,110])g.tube('strap-bolt',.029,.036,p(z,0),polar(a,1,.237),silver)
  }
  for(const a of [0,Math.PI]){
    const t=station(99)
    panel(g,'rendezvous-light-housing',[.174,.203,.091],a,r(99)+.022,t,iron)
    g.tube('rendezvous-light',.062,.036,polar(a,r(99)+.078,t),Y,glass)
  }
}

function manoeuvre(g:Assembly,eight:Assembly) {
  // Mission report MSC-G-R-66-4, figs. 3.1-1 and 3.1-5. Numbering is
  // local to the OAMS and is independent of both RCS rings on the nose.
  for(const [deg,n,m] of [[45,5,4],[135,2,3],[-135,1,8],[-45,6,7]]){
    const a=rad(deg)
    const segment=(t:number,z:number)=>polar(a+t,r(z)+.014,station(z))
    const pad=range(-.081,.081,5)
    g.patches('aft-attitude-pad',pad.slice(1).map((t,i)=>[
      segment(pad[i],17),segment(t,17),segment(t,25),segment(pad[i],25)]),silver)
    for(const [id,side] of [[n,false],[m,true]] as const){
      const x=Math.sign(Math.sin(a)),z=Math.sign(Math.cos(a))
      const t=a+(side?1:-1)*x*z*.044
      const dir:P=side?[x,0,0]:[0,0,z]
      const part=id===8?eight:g
      const exit=polar(t,r(21)+.038,station(21))
      const name='OAMS-'+String(id).padStart(2,'0')
      flushPort(part,name,exit,dir,.044,.128,shadow)
      const body:P=[exit[0]-.183*dir[0],exit[1],exit[2]-.183*dir[2]]
      part.tube(name+'-valve',.042,.116,body,dir,iron,.049,false)
      part.strut(name+'-feed',body,polar(t,1.371,station(29)),.012,gold,false)
    }
  }
  for(const s of sides){
    flushPort(g,'OAMS-'+(s===1?'09':'10'),polar(s===1?0:Math.PI,1.338,station(15.34)),down,.071,.228,iron)
    const a=s*Math.PI/2
    panel(g,'translation-fairing',[.322,.362,.111],a,r(95)+.011,station(95),white).rotateX(-.173)
    flushPort(g,'OAMS-'+(s===-1?'11':'12'),polar(a,1.231,station(102.16),s*.107),polar(a,.281,.961),.058,.197,iron)
    flushPort(g,'OAMS-'+(s===-1?'13':'14'),polar(a,r(95)+.116,station(95),-s*.058),polar(a,1,0),.062,.163,iron)
    const u=s===1?0:Math.PI
    panel(g,'vertical-translation-pad',[.196,.205,.074],u,r(76)+.032,station(76),silver).rotateX(-.173)
    flushPort(g,'OAMS-'+(s===1?'16':'15'),polar(u,r(76)+.092,station(76)),polar(u,1,0),.061,.153,iron)
  }
  // Internal distribution at the adapter, intentionally without fill
  // quantities or pressure data. Reserve tank per report §3.1.2.7.
  for(const s of sides){
    const q=s*.79
    vessel(g,'OAMS-oxidizer',polar(Math.PI-q,.935,station(45)),.208,.816,silver)
    vessel(g,'OAMS-fuel',polar(q,.966,station(45)),.18,.692,iron)
    g.sphere('OAMS-pressurant',.144,polar(Math.PI-s*.248,1.069,station(54)),gold)
    g.strut('OAMS-line',polar(Math.PI-q,.938,station(61.35)),polar(Math.PI-q,.946,station(74)),.022,alloy,false)
  }
  vessel(g,'OAMS-reserve',polar(Math.PI,1.008,station(32)),.098,.43,alloy)
}

function evaKit(g:Assembly){
  // Flight-specific EVA allowances, mission report figs 3.1-9 and -10.
  // Keep the aft cover shut. The EVA and retrieval were not performed.
  const h=station(18.13),faces:P[][]=[],creases:P[][]=[]
  for(let j=0;j<88;j++){
    const a=j*turn/88,b=(j+1)*turn/88
    const at=(t:number,f:number)=>{
      const r=.631+f*.818
      return polar(t,r,h+f*.031+Math.sin(t*27+f*2)*.023)
    }
    for(let i=0;i<3;i++){
      const p=i/3,q=(i+1)/3
      const target=(j+2*i)%4===0?creases:faces
      target.push([at(a,p),at(b,p),at(b,q),at(a,q)])
    }
  }
  g.patches('thermal-curtain',faces,foil)
  g.patches('curtain-fold',creases,gold)
  g.tube('ESP-stowage-cover',.66,.044,[0,h,0],Y,'#b89664',.655,true,48)
  const w=21*inch,d=17*inch,height=26*inch
  const stow=station(20.37)
  // Back pack dimensions are of the box envelope. The protective
  // adapter cover and mounting hardware are separate meshes.
  g.box('support-pack',[w,d,height],[0,stow+d/2,0],alloy,false)
  g.box('cover-handle',[.257,.039,.057],[0,h-.033,.253],iron)
  g.box('ESP-access',[w+.166,.03,height+.14],[0,h-.027,0],edge)
  for(const s of sides){
    g.strut('ESP-lock',[s*.238,h-.044,-.341],[s*.238,h-.044,.341],.022,iron)
    g.strut('foot-rest',polar(s*2.27,.608,h-.01),polar(s*2.27,1.276,h-.019),.035,iron)
    g.strut('foot-rest-edge',polar(s*2.27,1.265,h-.019,-.154),polar(s*2.27,1.265,h-.019,.154),.044,silver)
    g.tube('pack-feed-port',.038,.053,[s*.21,stow+d+.021,.176],Y,iron,.038,false)
  }
  for(const [lo,hi,a] of [[21,60,.246],[72,88,.159]]){
    const p=(z:number,d:number)=>polar(a,r(z)+d,station(z))
    g.strut('EVA-handrail',p(lo,.048),p(hi,.048),.023,silver)
    for(const z of [lo,hi])g.strut('handrail-root',p(z,.004),p(z,.048),.026,iron)
  }
  const patch=(z:number,a:number,base:number,tone:string)=>{
    g.tube('EVA-pad',.042,.014,polar(a,base+.01,station(z)),polar(a,1,z>joint?0:.174),tone,.042,true,12)
  }
  for(const z of [18,98]){
    for(const a of range(-1.33,1.33,10))patch(z,a,r(z),shadow)
  }
  for(const z of [29,42,54,65,79,89])patch(z,-.338,r(z),shadow)
  for(const z of [177.5,187,197])patch(z,.442,19.33*inch,silver)
  const tether=station(233.1)
  g.ring('tether-anchor',.022,.034,[0,tether,.395],Y,silver)
}

export function geminiAdapter(service:Assembly,retrograde:Assembly,prop:Assembly,eight:Assembly,eva:Assembly) {
  equipment(service)
  retro(retrograde)
  manoeuvre(prop,eight)
  evaKit(eva)
}
