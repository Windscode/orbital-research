import { X, Y, Z, step, vec, type Assembly, type P } from '../modelAssembly'
import { alloy, bronze, carbon, glass, iron, range, sides, silver, skin, white } from './structure'
import { polar, rad, turn } from './capsule'

// 3KA No. 3, spherical descent module. +Y is the radio pole, +Z the
// cosmonaut's feet. Angles below are estimates from the section drawing.
const R=1.15, elevation=[14,24,25,21], hatch=rad(25)
const vzor:P=[0,Math.sin(rad(14)),Math.cos(rad(14))]
const d=(az:number,el:number)=>polar(az,Math.cos(el),Math.sin(el))
const point=(u:P,r:number):P=>vec(u).multiplyScalar(r).toArray()
const foil='#dae0df', cloth='#e2dfce', gum='#65433b'

/** Four adjoining spherical rectangles. Interpolate each edge towards
 * the circular rim, preserving a true metre-wide clear opening. No
 * complete sphere remains underneath the three covers or the side port.
 * Thickness is interpolated between the two published thermal limits. */
export function descentShell(heat:Assembly,crew:Assembly,optics:Assembly) {
  const lo=rad(-39),hi=rad(61),steps=24
  const angles=range(-Math.PI/4,turn-Math.PI/4,4*steps)
  const thickness=(u:P)=>.075-.035*u[1]
  for(const cap of [range(-Math.PI/2+.003,lo,12),range(hi,Math.PI/2-.003,9)]){
    skin(heat,'3KA-spherical-cap',angles,cap,(a,b)=>point(d(a,b),R),foil)
    skin(heat,'pressure-cap',angles,cap,(a,b)=>point(d(a,b),R-thickness(d(a,b))),iron)
  }
  for(const sign of sides)heat.tube('pole-closure',.008,.009,[0,sign*(R-.0045),0],Y,foil)
  elevation.forEach((latitude,i)=>{
    const a=turn*i/4,n=d(a,rad(latitude)),hole=i===3?.154:.5
    const s=vec(n),corners=[[-1,lo],[1,lo],[1,hi],[-1,hi],[-1,lo]]
    const azimuth=a-Math.PI/4
    // End the reinforcement strips at the shell. The contact band around
    // the lower hemisphere attaches to the instrument section.
    skin(heat,'foil-joint',[azimuth-.007,azimuth+.007],range(rad(-54),rad(73),31),
      (u,v)=>point(d(u,v),R+.0025),alloy)
    const edges:P[]=[]
    for(let k=0;k<4;k++)for(let j=0;j<steps;j++){
      const l=corners[k],r=corners[k+1],t=j/steps
      edges.push(d(a+(l[0]*(1-t)+r[0]*t)*Math.PI/4,l[1]*(1-t)+r[1]*t))
    }
    edges.push(edges[0])
    const edgeIndex=edges.map((_,j)=>j)
    const at=(j:number,t:number,outer:boolean)=>{
      const e=vec(edges[j])
      const tangent=e.clone().addScaledVector(s,-e.dot(s)).normalize()
      let radius=outer?R:1.08
      // Apply the local thermal thickness to the inside of the shell
      // whilst keeping both edges on a common cylindrical bore.
      for(let k=0;k<3;k++){
        const p=s.clone().multiplyScalar(Math.sqrt(radius*radius-hole*hole)).addScaledVector(tangent,hole)
        const u=p.normalize().lerp(e,t).normalize()
        if(outer||k===2)return u.multiplyScalar(radius).toArray()
        radius=R-thickness(u.toArray())
      }
      return n
    }
    skin(heat,'3KA-spherical-skin',edgeIndex,range(1,0,11),(j,t)=>at(j,t,true),foil)
    skin(heat,'3KA-pressure-wall',edgeIndex,range(0,1,11),(j,t)=>at(j,t,false),iron)
    skin(heat,i===3?'port-reveal':'hatch-reveal',edgeIndex,[0,1],(j,t)=>at(j,0,!!t),gum)
    const front=Math.sqrt(R*R-hole*hole)
    const detail=i===3?optics:crew
    detail.lathe('compression-ring',[[hole,front-.012],[hole,front+.018],[hole+.023,front+.018],
      [hole+.039,front+.008],[hole+.054,front-.031]],[0,0,0],n,alloy,true,64)
    detail.lathe('gasket',[[hole-.012,front-.008],[hole-.012,front+.014],[hole,front+.014],[hole,front]], [0,0,0],n,carbon,true,64)
    if(i===3){
      optics.tube('side-light',hole-.011,.017,point(n,front),n,glass)
      return
    }
    const local=detail.joint('hatch-'+[3,2,1][i])
    local.root.quaternion.setFromUnitVectors(vec(Y),s)
    const bore=i===0?.163:i===1?.006:.126
    const curve=range(hole-.010,bore,12).map((r):[number,number]=>[r,Math.sqrt(R*R-r*r)+.002])
    local.lathe(['technical-cover','parachute-cover','ejection-cover'][i],curve,[0,0,0],Y,
      i===1?'#b8c4c6':'#cbd4d5',true,64)
    if(i===1){
      local.tube('chute-cap',.054,.012,[0,R,0],Y,alloy)
      for(const p of sides)local.box('cover-dog',[.11,.032,.06],[p*.195,R-.015,0],silver)
    }else{
      const view=i===0?optics:detail
      const end=i===0?R+.072:R
      view.lathe('port-frame',[[bore-.025,1.066],[bore-.025,end],[bore,end],[bore+.022,R-.007],
        [bore+.027,1.102]],[0,0,0],n,iron,true,48)
      view.tube(i===0?'vzor-outer-glass':'entry-port',bore-.022,.023,point(n,end-.019),n,glass)
      view.ring('retainer',bore-.025,bore-.011,point(n,end+.001),n,silver)
    }
    const bolts:P[][]=[]
    for(let j=0;j<30;j++){
      const c=polar(j*turn/30,hole+.014,front+.020)
      bolts.push(range(0,turn*5/6,5).map(z=>step(c,polar(z,1,0),.009)))
    }
    local.patches('retaining-nuts',bolts,iron)
  })
  for(const [i,b] of [-35,-26,55].entries()){
    skin(heat,'blanket-join',angles,[rad(b)-.009,rad(b)+.009],(a,t)=>point(d(a,t),R+.003),
      i===0?white:alloy)
  }
  for(let i=0;i<20;i++){
    const a=i*turn/20
    skin(heat,'cap-seam',[a-.005,a+.005],range(rad(-80),rad(-35),12),
      (u,v)=>point(d(u,v),R+.002),alloy)
  }
}

// The seat is in its own frame. Local +Y is the line of ejection through
// hatch 1. The crown and back pack belong to the cosmonaut, while the
// much wider drum below hatch 2 recovers the descent vehicle independently.
export function lifeSupport(g:Assembly){
  const sled=g.joint('ejection-sled')
  sled.root.rotation.x=hatch-Math.PI/2
  const seat='#91462f',pad='#673628'
  sled.box('ejection-frame',[.457,1.025,.063],[0,.126,-.236],alloy,false)
  sled.box('main-personal-pack',[.446,.231,.193],[0,.604,-.226],cloth,false)
  sled.box('reserve-personal-pack',[.352,.471,.107],[0,.178,-.321],cloth,false)
  sled.box('survival-pack',[.391,.159,.203],[0,-.319,-.175],'#7a7e63',false)
  sled.box('support',[.398,.511,.149],[0,.155,-.125],pad,false)
  sled.box('lower-seat',[.423,.142,.378],[0,-.157,.049],seat,false)
  sled.box('neck-rest',[.251,.236,.139],[0,.517,-.052],seat,false)
  for(const s of sides){
    sled.tube('launch-guide',.035,1.342,[s*.257,.048,-.221],Y,silver,.035,false,12)
    for(const y of [-.456,.098,.582])
      sled.box('slide-bracket',[.083,.057,.088],[s*.247,y,-.221],iron,false)
    sled.box('side-pad',[.065,.328,.167],[s*.182,.204,-.027],seat,false)
    sled.box('head-wing',[.049,.261,.167],[s*.15,.513,-.014],iron,false)
    sled.tube('neck-bolster',.036,.257,[s*.129,.518,.033],Y,pad,.034,false)
    sled.strut('upper-sling',[s*.217,.507,-.067],[s*.259,.672,-.214],.019,bronze,false)
    sled.strut('arm-support',[s*.225,-.15,.119],[s*.237,.047,.175],.013,silver,false)
    sled.box('arm-rest',[.047,.073,.286],[s*.236,.065,.109],alloy,false)
    sled.strut('leg-guide',[s*.196,-.214,.173],[s*.154,-.713,.104],.026,silver,false)
    sled.box('foot-rest',[.173,.059,.248],[s*.139,-.724,.116],iron,false)
    for(let j=0;j<4;j++)
      sled.box('pedal-grip',[.142,.012,.015],[s*.139,-.693,.041+j*.047],carbon,false)
    sled.box('back-strap',[.044,.231,.009],[s*.118,.607,-.325],bronze,false)
    const belt:P[]=[[s*.134,.46,-.02],[s*.108,.259,.006],[s*.047,-.013,.072]]
    sled.patches('harness',[0,1].map(j=>[step(belt[j],X,-.022),step(belt[j],X,.022),
      step(belt[j+1],X,.022),step(belt[j+1],X,-.022)]),cloth,false)
    sled.strut('lap-restraint',[s*.202,-.053,.055],[s*.025,-.02,.074],.015,cloth,false)
  }
  sled.tube('buckle',.045,.017,[0,-.014,.081],Z,silver,.045,false,12)
  const lower=d(turn/4,rad(elevation[1]))
  g.lathe('capsule-parachute-bin',[[.002,.644],[.325,.644],[.465,.925],[.455,.931],[.318,.662]],
    [0,0,0],lower,'#727772',false,40)
  for(let j=0;j<7;j++){
    g.tube('stowed-canopy',.308+j*.018,.038,point(lower,.679+.046*j),lower,cloth,.321+j*.018,false)
  }
  g.tube('packed-bridle',.117,.052,point(lower,.987),lower,cloth,.085,false)
  for(const s of sides)g.strut('container-link',[.57,.23,s*.252],[.821,.338,s*.402],.012,iron,false)
}

// NASA aircrew station inventory, TP-2006-213725, photo 4. The camera
// fields and globe setting are not reconstructed flight telemetry.
export function instruments(panel:Assembly,optics:Assembly) {
  optics.tube('vzor-tube',.149,.192,point(vzor,.971),vzor,iron,.135,false,36)
  optics.tube('vzor-glass',.147,.014,point(vzor,.878),vzor,glass,.147,false)
  optics.ring('vzor-eyepiece',.117,.167,point(vzor,.869),vzor,silver,false)
  const viewer=optics.joint('vzor-sight',point(vzor,.865))
  viewer.root.rotation.x=-rad(14)
  for(let j=0;j<8;j++){
    const a=j*turn/8
    const m=viewer.box('sight-index',[.075,.008,.007],[.108*Math.cos(a),.108*Math.sin(a),0],white,false)
    m.rotation.z=a
  }
  const desk=panel.joint('control-desk',[0,.695,.431])
  desk.root.rotation.x=-.48
  desk.box('dash-housing',[.596,.303,.134],[0,0,0],'#8e9a8c',false)
  desk.box('dash-board',[.574,.277,.018],[0,0,-.075],cloth,false)
  desk.tube('globe-rim',.112,.039,[-.119,.004,-.107],Z,iron,.112,false,36)
  desk.sphere('mechanical-globe',.092,[-.119,.004,-.126],'#739397',false)
  for(const s of [-1,0,1]){
    const r=Math.sqrt(.092**2-(s*.044)**2)
    desk.tube('globe-parallel',r+.0007,.003,[-.119,.004+s*.044,-.126],Y,white,r+.0007,false,32)
    const m=desk.tube('globe-meridian',.093,.003,[-.119,.004,-.126],X,bronze,.093,false,32)
    m.rotateOnWorldAxis(vec(Y),s*.57)
  }
  for(let j=0;j<4;j++){
    const x=.082+.121*(j%2),y=j<2?.067:-.057
    desk.tube('instrument-ring',.052,.035,[x,y,-.095],Z,silver,.052,false)
    desk.tube('gauge',.044,.009,[x,y,-.113],Z,carbon,.044,false)
    desk.strut('index',[x,y,-.121],[x+.031*Math.sin(j),y+.031*Math.cos(j),-.121],.003,white,false)
  }
  for(const [i,target] of [[0,[0,.53,.716]],[1,[.474,.414,.473]]] as const){
    const p:P=[...target]
    const n=vec([0,.315,-.39]).sub(vec(p)).normalize().toArray()
    panel.box('TV-camera',[.135,.1,.121],p,cloth,false)
    panel.tube('camera-barrel',.045,.097,step(p,n,.097),n,iron,.037,false)
    panel.tube('camera-lens',.033,.006,step(p,n,.146),n,glass,.033,false)
    panel.strut('camera-mount',step(p,Y,.02),i===0?[0,.719,.493]:[.314,.645,.457],.017,iron,false)
  }
  for(const s of sides){
    const unit=panel.joint(s===1?'switchboard':'hand-control',[s*.554,.381,.06])
    unit.root.rotation.y=s*.856
    unit.box('side-console',[.281,.265,.197],[0,0,0],cloth,false)
    panel.strut('console-arm',[s*.56,.491,.094],[s*.26,.72,.433],.023,iron,false)
    if(s===1){
      for(let k=0;k<15;k++){
        const x=(k%5-2)*.048,y=.082-Math.floor(k/5)*.079
        unit.box('switch',[.023,.037,.02],[x,y,-.102],k===4?'#91351e':iron,false)
      }
    }else{
      unit.tube('control-base',.075,.067,[0,0,-.116],Z,iron,.075,false)
      unit.strut('attitude-stick',[0,0,-.116],[0,.022,-.236],.017,silver,false)
      unit.box('grip',[.058,.102,.045],[0,.022,-.244],carbon,false)
    }
  }
}
