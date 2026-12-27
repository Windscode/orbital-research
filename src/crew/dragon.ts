import type { Object3D } from 'three'
import { X, Y, step, vec, type Assembly, type Context, type P } from '../modelAssembly'
import { alloy, at, carbon, glass, iron, range, section, sides, silver, white } from './structure'
import { aperture, panel, polar, rad, turn } from './capsule'
import { dockingSystem } from './idss'

// Crew-13 Grace, on approach to Harmony, 1 October 2026. Stations in m.
// Origin on the capsule/trunk interface. +Y toward docking, +Z side hatch.
// The drawing proportions come from NASA's Commercial Crew press kit p.20.
const scale=.79, nacre='#e2e4e4', ink='#262932', seam='#79838b', pewter='#a1a5a5'
const outline=[[.242,1.975],[.406,1.953],[1.09,1.895],[1.358,1.849],
  [1.53,1.812],[1.80,1.714],[2.57,1.382],[3.128,1.211],[3.585,1.063]]
const r=(y:number)=>at(outline,y,1)

// Project onto the curved outer mold line. The same projection is used for
// the windows, their seals and the rounded outer hatch, avoiding flat cards.
function patch(g:Assembly,name:string,a:number,y:number,w:number,h:number,depth:number,
  exponent:number,tone:string){
  const n=2/exponent
  const rim=range(0,turn,32).map(t=>{
    const u=Math.sin(t),v=Math.cos(t),d=(Math.abs(u)**n+Math.abs(v)**n)**(1/n)
    return [u/d,v/d]
  })
  const project=(k:number,f:number)=>{
    const [u,v]=rim[k]
    const z=y+f*h*v/2
    return polar(a+f*u*w/(2*r(z)),r(z)+depth,z)
  }
  // Tessellate inwards as well as along the edge so a broad hatch cannot
  // dip back into the conical shell between its centre and corners.
  const faces:P[][]=[]
  const rows=w>.70?6:2
  for(let j=0;j<rows;j++)for(let i=0;i<rim.length-1;i++){
    const f=j/rows,b=(j+1)/rows
    const q=[project(i,b),project(i+1,b),project(i+1,f)]
    if(j)q.push(project(i,f))
    faces.push(q)
  }
  g.patches(name,faces,tone)
}

function shell(g:Assembly){
  g.lathe('pressure-shell',[[1.463,.738],[1.603,.933],[1.614,1.371],[1.27,2.453],
    [.93,3.136],[.729,3.507],[.517,3.59]], [0,0,0],Y,alloy,false,72)
  g.tube('pressure-floor',1.466,.065,[0,.728,0],Y,iron,1.479,false,48)
  g.lathe('capsule-backshell',outline.map(([h,r])=>[r,h]),[0,0,0],Y,white,true,96)
  g.ring('forward-bulkhead',.507,1.064,[0,3.585,0],Y,nacre)
  g.lathe('nose-seal',[[1.067,3.569],[1.068,3.581],[1.062,3.593]],[0,0,0],Y,'#aa553b',true,80)
  g.ring('hatch-clearance',.402,.51,[0,3.515,0],Y,iron)
  for(const deg of [20,-20,41,-41,78,-78,106,-106,142,-142,171,-171]){
    const a=rad(deg)
    const profile=outline.map(([h,r])=>polar(a,r+.002,h))
    const strips=profile.slice(1).map((v,i)=>[profile[i],v,polar(a+.005,outline[i+1][1]+.002,outline[i+1][0]),
      polar(a+.005,outline[i][1]+.002,outline[i][0])])
    g.patches('shell-bond-line',strips,'#b8bab7')
  }
  // The two viewing windows flank the side hatch. The third is in the
  // forward hatch, inside the docking tunnel.
  for(const s of sides){
    const a=rad(29.7*s)
    patch(g,'window-lip',a,2.167,.501,.728,.017,1,alloy)
    patch(g,'window-seal',a,2.167,.462,.692,.041,1,ink)
    patch(g,'side-window',a,2.167,.399,.609,.059,1,'#27475f')
    patch(g,'window-glint',a,2.339,.267,.086,.069,1,'#587287')
    panel(g,'service-latch',[.128,.051,.077],s*rad(12),r(2.235)+.027,2.235,carbon)
    for(const h of [1.764,2.49])panel(g,'side-hinge',[.105,.144,.08],s*rad(16),r(h)+.037,h,alloy)
  }
  patch(g,'hatch-surround',0,2.183,1.104,1.269,.018,.24,ink)
  patch(g,'side-hatch',0,2.183,1.053,1.216,.047,.24,nacre)
  patch(g,'side-hatch-frame',0,2.183,.943,1.11,.072,.24,white)
  patch(g,'release-handle',0,2.399,.217,.048,.102,.32,iron)
  patch(g,'lower-door-frame',0,.876,1.184,1.16,.013,.162,seam)
  patch(g,'lower-door',0,.876,1.145,1.121,.028,.162,nacre)
  // A single external umbilical connects the two elements.
  const a=rad(19.2)
  panel(g,'trunk-umbilical',[.284,.643,.141],a,1.959,-.073,alloy)
  panel(g,'umbilical-fairing',[.285,.447,.26],a,1.985,-.026,nacre)
  g.strut('umbilical-link',polar(a,1.918,.066),polar(a,r(.70),.70),.112,white)
  for(const s of sides){
    patch(g,'aft-service-access',rad(s*149),1.802,.618,.277,.018,.47,alloy)
    patch(g,'equipment-cover',rad(s*149),1.806,.57,.236,.032,.47,nacre)
  }
}

function thermal(g:Assembly){
  g.lathe('base-heat-shield',[[.022,0],[.72,.008],[1.281,.031],[1.777,.074],[1.94,.109],
    [1.984,.136],[2,.175],[1.992,.243],[1.957,.26]], [0,0,0],Y,ink,true,80)
  g.tube('shield-centre',.022,.009,[0,.0045,0],Y,carbon)
  g.lathe('shield-rim',[[1.982,.131],[2,.165],[2,.191]], [0,0,0],Y,'#64656a',true,80)
  for(const s of sides)for(const t of sides) {
    const a=rad(90+90*s+21*t)
    g.box('main-parachute-pack',[.452,.515,.389],polar(a,1.512,.420),alloy,false).rotation.y=a
  }
  for(const x of sides)g.tube('drogue-pack',.117,.267,polar(x*rad(154),.991,3.246),Y,iron,.117,false)
}

function jets(m:Assembly,escape:Assembly){
  // Four forward-bulkhead Draco openings inside the nose cone. Four
  // independent groups of three side Draco openings outside the shell.
  for(const s of sides)for(const q of sides){
    const a=rad(q*90+s*25)
    const pos=polar(a,.889,3.612)
    m.ring('forward-Draco-seat',.092,.115,pos,Y,iron)
    aperture(m,'forward-Draco',pos,Y,.087,.141,carbon)
    const angle=rad(q*90+s*59)
    for(const [i,[offset,y,side]] of [[-.05,1.078,-.59],[.075,1.296,.54],[.112,.794,.21]].entries()){
      const t=angle+offset*s,dir=vec(polar(t,.815,i===1?.28:-.22,side*s)).normalize().toArray()
      patch(m,'side-Draco-base',t,y,.247,.282,.032,1,iron)
      aperture(m,'side-Draco',polar(t,r(y)+.068,y),dir,.08,.131,carbon)
    }
    // Two SuperDracos in each external abort fairing. Their axes point
    // aft and outward, separate from the orbital thrusters.
    const pod=rad(q*90+s*31)
    const shell=(u:number,y:number):P=>{
      const widen=Math.min(1,Math.max(.2,(1.72-y)/.54))
      const height=Math.max(.05,1-Math.abs(y-1.22)/.52)
      return polar(pod+u*.219*widen,r(y)+.013+height*(1-u*u)*.167,y)
    }
    const us=range(-1,1,12),hs=[.292,.81,1.015,1.22,1.49,1.664]
    const fairing:P[][]=[],cap:P[][]=[]
    for(let j=1;j<hs.length;j++)for(let i=1;i<us.length;i++){
      const a=us[i-1],b=us[i],lo=hs[j-1],hi=hs[j]
      const dest=j===3&&Math.abs((a+b)/2)<.80?cap:fairing
      dest.push([shell(a,lo),shell(b,lo),shell(b,hi),shell(a,hi)])
    }
    escape.patches('abort-fairing',fairing,'#c3c8cb')
    escape.patches('abort-recess',cap,'#90999d')
    for(const offset of [-1,1]){
      const t=pod+offset*.079
      const exit=polar(t,1.899,1.115)
      const n=vec(polar(t,.405,-.916)).normalize().toArray()
      aperture(escape,'SuperDraco',exit,n,.132,.193,carbon)
      escape.tube('abort-chamber',.101,.291,step(exit,n,-.288),n,iron,.101,false)
    }
    // Protected propellant supply region. Bottle arrangement is not
    // asserted without manufacturer station drawings.
    escape.strut('abort-feed',polar(pod,1.851,1.419),polar(pod,1.697,.853),.037,silver,false)
  }
}

function trunk(g:Assembly){
  // Half the cylindrical wall rejects heat, the opposite half generates
  // power. The lower end remains open, with annular load paths and ribs.
  g.lathe('trunk-barrel',[[1.815,-3.524],[1.815,-.029],[1.886,-.029],[1.886,-3.525]],
    [0,0,0],Y,iron,true,96)
  for(const y of [-3.552,-.068]){
    g.lathe('trunk-end-ring',[[1.796,-.018],[1.919,-.018],[1.919,.042],[1.883,.07],[1.818,.060]],
      [0,y,0],Y,alloy,true,96)
  }
  const gaps:P[][]=[],crossbars:P[][]=[]
  for(let j=0;j<36;j++){
    const a=-Math.PI/2+j*turn/36,pa=range(a+.002,a+turn/36-.002,4)
    const pv=j>=18
    g.patches(pv?'solar-strip':'radiator-strip',pa.slice(1).map((t,i)=>[
      polar(pa[i],1.902,-3.495),polar(t,1.902,-3.495),polar(t,1.902,-.10),polar(pa[i],1.902,-.10)]),
      pv?(j%2?'#243953':'#293d59'):(j%3?nacre:white))
    if(pv){
      for(const t of pa.slice(1,-1)){
        gaps.push([polar(t,1.904,-3.488),polar(t+.002,1.904,-3.488),polar(t+.002,1.904,-.114),polar(t,1.904,-.114)])
      }
      for(let i=1;i<24;i++){
        const y=-3.494+3.386*i/24
        const color=i%6?gaps:crossbars
        const h=i%6?.005:.016
        pa.slice(1).forEach((t,k)=>color.push([polar(pa[k],1.905,y),polar(t,1.905,y),
          polar(t,1.905,y+h),polar(pa[k],1.905,y+h)]))
      }
    }
    if(j%2===0){
      panel(g,'trunk-stiffener',[.044,3.38,.067],a,1.79,-1.79,alloy,false)
      panel(g,'trunk-lock',[.098,.112,.113],a,1.846,-.036,silver)
    }
  }
  g.patches('cell-strings',gaps,'#62738a')
  g.patches('array-bus',crossbars,'#cfad69')
  for(let i=0;i<4;i++){
    const a=i*Math.PI/2
    const side=(s:number):P[]=>[
      polar(a,1.885,-3.547,s*.058),polar(a,2.531,-3.499,s*.027),polar(a,2.531,-2.201,s*.024),
      polar(a,2.045,-.748,s*.046),polar(a,1.902,-.434,s*.057)
    ]
    const left=side(-1),right=side(1)
    g.patches('abort-fin',[left,right],white)
    g.patches('fin-edge',left.map((v,j)=>[v,left[(j+1)%5],right[(j+1)%5],right[j]]),alloy)
    for(const s of [-1,1]){
      g.strut('fin-root',polar(a,1.901,-3.502,s*.064),polar(a,1.901,-.629,s*.064),.026,alloy)
      g.strut('fin-reinforcement',polar(a,1.901,-2.161,s*.064),polar(a,2.495,-2.26,s*.027),.017,silver)
    }
  }
  for(const s of sides){
    const a=s*rad(46)
    g.strut('trunk-track',polar(a,1.901,-3.514),polar(a,1.901,-.056),.066,pewter)
    for(const h of [-3.3,-.28])panel(g,'track-cover',[.196,.26,.126],a,1.915,h,alloy)
  }
}

const opening=rad(105)
const hinge='Dragon-nose-hinge'
/** An illustrative single-axis motion, bounded to a closed and an open
 * stop. Re-evaluating a fraction is absolute, never cumulative. */
export function setDragonNose(root:Object3D,fraction:number){
  const node=root.getObjectByName(hinge)
  if(!node||!Number.isFinite(fraction))return false
  node.rotation.x=-opening*Math.min(1,Math.max(0,fraction))
  node.updateWorldMatrix(true,true)
  return true
}

function nose(g:Assembly) {
  const joint=g.joint(hinge,[0,3.592,-1.132])
  const base:P=[0,.012,1.132]
  const cap:[number,number][]=[[1.065,0],[1.021,.117],[.933,.298],[.835,.454],
    [.704,.615],[.561,.741],[.413,.833],[.236,.898],[.068,.925]]
  joint.lathe('nose-cap',cap,base,Y,white,true,64)
  joint.lathe('nose-liner',cap.map(([r,y])=>[r-.034,y*.968]),base,Y,'#bdc4c5',true,64)
  joint.tube('nose-tip',.071,.022,step(base,Y,.915),Y,nacre)
  joint.ring('nose-lip',1.031,1.065,base,Y,'#a76542')
  joint.lathe('nose-seal-ring',[[.74,.282],[.77,.335],[.77,.477],[.80,.498]],
    base,Y,carbon,true,48)
  joint.ring('nose-liner-ring',.701,.790,step(base,Y,.282),Y,silver)
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6
    joint.strut('nose-liner-rib',step(base,polar(a,.73,.312),1),step(base,polar(a,.28,.819),1),.021,alloy)
  }
  for(const s of sides){
    g.strut('hinge-brace',[s*.111,3.387,-1.019],[s*.111,3.592,-1.132],.054,iron)
    joint.strut('nose-arm',[s*.109,0,0],[s*.109,.065,.201],.039,alloy)
  }
  g.tube('nose-pivot',.076,.379,[0,3.592,-1.132],X,carbon)
  setDragonNose(g.root,1)
}

function avionics(g:Assembly){
  // Navigation equipment is represented by sensor heads near the capture
  // assembly. Individual optical prescriptions and wiring remain unknown.
  for(const s of sides){
    panel(g,'sensor-head',[.206,.07,.122],rad(31*s),.893,3.619,iron)
    for(const n of [-1,1]){
      g.tube('alignment-optic',.038,.022,polar(rad(31*s),.891,3.663,n*.051),Y,glass)
    }
    g.tube('dock-light',.069,.063,polar(s*Math.PI/2,.894,3.612),Y,silver)
    g.tube('dock-light-glass',.052,.012,polar(s*Math.PI/2,.894,3.646),Y,'#f8e9be')
    panel(g,'computer-rack',[.587,.432,.213],rad(s*90),1.632,.581,alloy,false)
    for(let i=0;i<3;i++)panel(g,'guidance-computer',[.146,.373,.124],rad(s*90),1.552,.581,iron,false,.18*(i-1))
    g.strut('avionics-brace',polar(rad(s*90),1.565,.4),polar(rad(s*90),1.781,.267),.039,iron,false)
  }
}

function command(g:Assembly){
  for(const s of sides){
    g.box('seat-rail',[2.41,.062,.071],[0,.849,s*.63],alloy,false)
    for(const x of [-.88,0,.88]){
      g.strut('rail-anchor',[x,.756,s*.63],[x,.853,s*.63],.041,iron,false)
    }
    g.strut('panel-post',[s*.693,.828,.638],[s*.681,2.067,.19],.038,pewter,false)
    g.strut('panel-link',[s*.69,1.973,.244],[s*.846,2.155,-.037],.03,silver,false)
    g.box('life-support-rack',[.42,.438,.309],[s*.42,1.008,-1.171],alloy,false)
    g.strut('rack-brace',[s*.42,.85,-1.171],[s*.42,.85,-.568],.049,iron,false)
    g.tube('rack-duct',.088,.456,[s*.42,1.003,-.832],[0,0,1],iron,.088,false)
  }
  for(let j=0;j<4;j++){
    const x=(j-1.5)*.546
    g.box('seat-tub',[.459,.155,.563],[x,1.038,.166],white,false)
    g.box('flight-seat',[.421,.106,.424],[x,1.114,.111],ink,false)
    g.box('seat-back-shell',[.458,.103,.786],[x,1.186,-.436],white,false).rotation.x=.448
    g.box('seat-back-pad',[.412,.068,.683],[x,1.281,-.402],carbon,false).rotation.x=.448
    g.box('headrest',[.317,.142,.233],[x,1.489,-.799],iron,false).rotation.x=.448
    g.box('footplate',[.358,.205,.086],[x,1.426,.912],pewter,false)
    for(const s of sides){
      const w=x+.212*s
      g.strut('leg-rail',[w,1.054,.308],[x+.161*s,1.43,.91],.029,alloy,false)
      g.strut('rear-seat-support',[w,.841,-.63],[w,1.236,-.683],.035,iron,false)
      g.strut('seat-support',[w,.843,.637],[w,1.051,.326],.031,silver,false)
      g.strut('seat-restraint',[x+s*.142,1.441,-.589],[x,1.168,.146],.023,'#686973',false)
      g.box('armrest',[.071,.193,.398],[w,1.208,.085],nacre,false)
    }
    g.box('seat-buckle',[.095,.052,.106],[x,1.164,.13],'#c47346',false)
  }
  g.box('control-panel',[1.77,.133,.49],[0,2.158,.041],iron,false).rotation.x=.367
  for(const s of sides){
    g.box('instrument-case',[.623,.041,.253],[s*.42,2.232,.016],alloy,false).rotation.x=.367
    for(let j=0;j<6;j++)g.box('display-cooling-slot',[.028,.015,.159],[(.2+j*.085)*s,2.252,-.004],ink,false).rotation.x=.367
  }
  for(let j=-1;j<=1;j++){
    g.box('touchscreen',[.535,.043,.354],[j*.552,2.087,.018],glass,false).rotation.x=.367
    g.box('display-header',[.481,.014,.029],[j*.552,2.008,.159],'#6f94a5',false).rotation.x=.367
    for(let i=0;i<3;i++)g.box('manual-switch',[.092,.046,.04],[j*.552+.122*(i-1),1.989,.225],i===1?alloy:carbon,false)
  }
}

export function buildGrace(c:Context){
  const part=(id:string,d:P)=>section(c,scale,id,d)
  shell(part('crew',[0,1.07,0]))
  command(part('cabin',[1.629,.706,.484]))
  trunk(part('service',[0,-1.812,0]))
  thermal(part('heatshield',[0,-.61,.01]))
  jets(part('propulsion',[-1.02,.11,.42]),part('escape',[1.24,.122,-.354]))
  avionics(part('avionics',[-1.39,.81,-.304]))
  dockingSystem(part('docking',[0,1.949,.182]),3.673,Math.PI/2)
  nose(part('nose',[0,1.681,-.976]))
  return true
}
