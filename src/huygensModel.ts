import * as T from 'three'
import { OuterProbe, radial, sides, tau } from './outerProbeParts'
import { type Pt, X, Y, Z, vec, neg, off, unit, alloy, silver, white, bronze, foil, black, carbon, blue } from './esaProbeParts'
import type { ModelBuilderContext } from './modelTypes'

const zero: Pt = [0,0,0]
const gold = '#c09a53', umber = '#806039', cloth = '#a99e85', enamel = '#d3d0bd'
const point = (a: number, r: number, y: number): Pt => [r*Math.cos(a), y, r*Math.sin(a)]
const y0 = -.386 // nose relative to the bottom face of the experiment platform
const height = .985
const tail = y0 + height
const angle = (90 - 59.8)*Math.PI/180
const nose = 1.25, shoulder = .05
const center = 1.35 - shoulder
const tangentR = nose*Math.sin(angle)
const rimY = y0 + nose - (nose - shoulder)/Math.cos(angle) + center*Math.tan(angle)
const noseY = (r: number) => y0 + nose - Math.sqrt(nose*nose - r*r)
const shieldY = (r: number) => r <= tangentR ? noseY(r) :
  noseY(tangentR) + (r - tangentR)*Math.tan(angle)

type Profile = [number,number][]
function blanket(p: OuterProbe, g: T.Group, name: string, profile: Profile, amplitude: number, color: string) {
  const segments = 84, data: number[] = []
  function at(j:number, i:number) {
    const a = i * tau/segments
    const [r,y] = profile[j]
    const f = j === 0 || j === profile.length - 1 ? 0 : amplitude * (
      Math.sin(29*a + j*4.1)*.42 + Math.sin(19*a - j*.19)*.42 + Math.cos(7*a+j*3.73)*.23
    )
    return point(a,r + f*.57,y + f)
  }
  for (let i=0; i<segments; i++) for (let j=0; j<profile.length-1; j++) {
    const a=at(j,i), b=at(j,i+1), c=at(j+1,i), d=at(j+1,i+1)
    data.push(...a,...c,...b,...b,...c,...d)
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(data,3))
  geo.computeVertexNormals()
  const m = p.mesh(g,name,geo,zero,color)
  const mat = m.material as T.MeshStandardMaterial
  mat.roughness=.4
  mat.metalness=.54
}

/** NASA/TM-2009-215732 fig. B-1. The 1.25 m spherical nose is tangent to
 * the 59.8° half cone. The 50 mm shoulder is tangent to the same line.
 * The smaller aft cover is recessed inside the lip of the forebody. */
export function entryShell(p: OuterProbe, front: T.Group, cover: T.Group) {
  const patch = Math.sqrt(.17 / Math.PI)
  const edge = center + shoulder*Math.sin(angle)
  const shield: Profile = []
  for (let j=0; j<=14; j++) shield.push([j*edge/14,shieldY(j*edge/14)])
  for (let j=1; j<=8; j++) {
    const t=angle + (Math.PI/2-angle)*j/8
    shield.push([center+shoulder*Math.sin(t),rimY-shoulder*Math.cos(t)])
  }
  shield.push([1.34,rimY+.012],[1.308,rimY+.012],[1.29,rimY+.004])
  for (let i=12; i>=0; i--) shield.push([i*.10,shieldY(i*.10)+.039])
  p.profile(front,'entry-front-shield',zero,Y,shield,'#624231',72)
  const thermal: Profile = [[0,y0]]
  for (let j=1; j<=5; j++) {
    const r = patch*j/5
    thermal.push([r,noseY(r)-.001])
  }
  p.profile(front,'thermal-window',zero,Y,thermal,white,56)
  p.ring(front,'window-seam',[0,noseY(patch),0],Y,patch,.005,alloy)
  const outside: Profile = [], inside: Profile = []
  for(let i=0;i<=10;i++){
    const r=patch+(edge-patch)*i/10
    outside.push([r,shieldY(r)-.009])
    const ri=.78+.51*i/10
    inside.push([ri,shieldY(ri)+.046])
  }
  blanket(p,front,'fore-blanket',outside,.009,'#cea65f')
  blanket(p,front,'inner-blanket',inside,.009,gold)
  p.ring(front,'forebody-edge',[0,rimY+.002,0],Y,1.334,.011,'#c3b188')
  p.ring(front,'shield-retaining-ring',[0,rimY-.012,0],Y,1.335,.009,umber)
  const seams:[Pt,Pt][]=[]
  for(let i=0;i<24;i++){
    const a=tau*i/24
    for(let j=1;j<outside.length;j++) {
      const [r1,h1]=outside[j-1], [r2,h2]=outside[j]
      seams.push([point(a,r1,h1-.002),point(a,r2,h2-.002)])
    }
    seams.push([point(a,.79,shieldY(.79)+.049),point(a,1.287,shieldY(1.287)+.049)])
  }
  p.spars(front,'forebody-blanket-seams',seams,.0033,bronze)
  p.profile(front,'entry-shield-inner-ring',zero,Y,[[.737,-.056],[.737,.036],[.803,.038],[.806,-.044]],carbon,56)
  p.ring(front,'entry-shield-interface',[0,.038,0],Y,.782,.014,alloy)
  for(let i=0;i<3;i++) {
    const a=tau*i/3+.32
    p.tangent(front,'shield-latch',point(a,.778,.063),a,[.075,.058,.12],silver)
    p.axis(front,'latch-socket',point(a,.778,.095),Y,.023,.012,carbon)
  }

  const top:Profile=[[.79,.048],[.79,.092],[.784,.14],[.759,.211],[.722,.27],
    [.672,.33],[.612,.392],[.554,.448],[.484,.509],[.36,.551],[.225,.591],[.16,tail]]
  p.profile(cover,'entry-back-cover',zero,Y,
    [[.765,.047],[.755,.166],[.70,.267],[.474,.485],[.158,tail-.016],[.16,tail]],cloth,56)
  blanket(p,cover,'folded-thermal-blanket',top,.010,'#deae57')
  const coverSeams:[Pt,Pt][]=[]
  for(let i=0;i<12;i++) {
    const a=tau*i/12
    for(let j=1;j<top.length;j++){
      const [ra,ya]=top[j-1], [rb,yb]=top[j]
      coverSeams.push([point(a,ra+.003,ya+.003),point(a,rb+.003,yb+.003)])
    }
  }
  p.spars(cover,'aft-blanket-seams',coverSeams,.003,umber)
  for (let i=0;i<3;i++) {
    const a=tau*i/3+.32
    const at=(r:number,y:number,t:number):Pt=>off(point(a,r,y),radial(a+Math.PI/2),t)
    p.tangent(cover,'release-bracket',point(a,.80,.103),a,[.047,.075,.107],alloy)
    for(const s of sides) {
      p.rod(cover,'cover-retainer',at(.818,.091,s*.043),at(.749,.251,s*.033),.011,silver)
      p.axis(cover,'bolt-head',at(.826,.112,s*.029),radial(a),.010,.013,carbon)
    }
  }
  p.ring(cover,'aft-lower-band',[0,.068,0],Y,.788,.009,bronze)
  p.ring(cover,'aft-middle-band',[0,.270,0],Y,.722,.006,bronze)
  p.ring(cover,'parachute-aperture',[0,tail-.009,0],Y,.154,.009,alloy)
  p.axis(cover,'rear-cover-parachute-membrane',[0,tail-.009,0],Y,.15,.011,enamel,.15,true,40)
  for(let j=0;j<12;j++){
    const a=tau*j/12
    p.axis(cover,'membrane-retainer',point(a,.152,tail-.0016),Y,.004,.002,carbon)
  }
}

// Stand-alone probe frame. ESA HUYGENS_PROBE (+X,+Y,+Z) maps to
// display (+Y,-X,+Z). The aperture block protrudes on the +Z side.
function descent(p: OuterProbe, g: T.Group) {
  const fore: Profile = [[0,-.289],[.135,-.284],[.26,-.272],[.385,-.243],[.482,-.21],
    [.545,-.166],[.602,-.116],[.636,-.061],[.65,-.022],[.65,.006],[.631,.006]]
  p.profile(g,'fore-dome',zero,Y,fore,'#c6baa0',56)
  p.profile(g,'after-cone',zero,Y,[[.649,.073],[.613,.158],[.539,.332],[.517,.344]],enamel,56)
  p.profile(g,'structural-ring',zero,Y,[[.633,.078],[.65,.078],[.65,0],[.633,0]],alloy,60)
  for (const y of [.002,.074]) p.ring(g,'joint-flange',[0,y,0],Y,.648,.0055,silver)
  const ribs:[Pt,Pt][]=[]
  for(let i=0;i<36;i++){
    const a=tau*i/36
    if(i%2===0 && i!==8 && i!==10) ribs.push([point(a,.646,.078),point(a,.537,.338)])
    const vane = p.box(g,'descent-spin-vane',point(a,.632,-.09),[.019,.087,.055],
      i%2 ? '#f2dfb9' : '#d6c29c',false)
    vane.rotation.set(.43,-a,-.47,'YZX')
    p.tangent(g,'vane-bracket',point(a,.624,-.073),a,[.015,.018,.061],bronze)
  }
  p.spars(g,'cone-straps',ribs,.0055,alloy)
  // Top platform and experiment platform use the thicknesses in SP-1177 §4.5.
  p.axis(g,'top-platform',[0,.3445,0],Y,.536,.025,cloth,.536,true,56)
  p.ring(g,'top-flange',[0,.354,0],Y,.53,.01,alloy)
  p.axis(g,'parachute-canister',[0,.38,0],Y,.15,.146,alloy,.15,true,32)
  p.axis(g,'canister-lid',[0,.456,0],Y,.151,.013,enamel,.151,true,32)
  p.ring(g,'canister-collar',[0,.442,0],Y,.152,.005,bronze)
  p.axis(g,'parachute-pilot-cap',[0,.475,0],Y,.087,.028,gold,.073)
  p.ring(g,'swivel',[0,.496,0],Y,.032,.006,silver)
  for(let i=0;i<3;i++) {
    const a=tau*i/3+.32
    p.tangent(g,'bridle-load-plate',point(a,.413,.364),a,[.114,.014,.075],silver)
    p.ring(g,'descent-bridle-attachment',point(a,.413,.388),radial(a),.025,.006,alloy)
    p.rod(g,'stowed-bridle',point(a,.413,.39),point(a,.137,.413),.008,white)
    p.tangent(g,'separation-fork',point(a,.68,.041),a,[.088,.069,.054],alloy)
    p.axis(g,'separation-socket',point(a,.721,.04),radial(a),.023,.018,black)
    p.tangent(g,'static-discharge-tab',point(a+.25,.495,.366),a+.25,[.038,.013,.028],alloy)
  }
  // Altimeter patches, two antenna pairs, distinct from the S-band relay.
  for(let i=0;i<4;i++){
    const a=tau*(i+.3)/4
    p.tangent(g,'radar-altimeter-antenna',point(a,.605,.185),a,[.035,.061,.107],cloth)
    p.tangent(g,'radar-altimeter-window',point(a,.622,.176),a,[.007,.049,.083],gold)
  }
  for(const s of sides) {
    const a=-Math.PI/2+s*.65
    p.tangent(g,'HASI-stowage-base',point(a,.637,.122),a,[.049,.083,.094],carbon)
    p.axis(g,'HASI-hinge',point(a,.66,.148),Y,.026,.083,silver)
  }
  const seals:[Pt,Pt][]=[]
  for(let i=0;i<18;i++){
    const a=tau*i/18
    // Blanket joints on the hemispherical fore dome.
    for(let j=4;j<=7;j++){
      const [r,h]=fore[j], [u,w]=fore[j+1]
      seals.push([point(a,r,h-.001),point(a,u,w-.001)])
    }
    p.axis(g,'top-retainer',point(a,.508,.359),Y,.009,.006,i%3?alloy:carbon,.009,true,6)
  }
  p.spars(g,'dome-seal',seals,.0027,'#8a7d69')
  p.ring(g,'fore-thermal-belt',[0,-.209,0],Y,.484,.004,'#91826e')
  p.ring(g,'platform-vent',[.047,.361,.261],Y,.014,.004,alloy)
  p.axis(g,'vent-port',[.047,.361,.261],Y,.0125,.009,black)
  for(const s of sides){
    p.tangent(g,'upper-patch',[s*.166,.36,.27],-.43*s,[.11,.006,.129],gold)
    p.tangent(g,'blanket-anchor',[s*.166,.367,.27],-.43*s,[.092,.008,.032],silver)
    const from:Pt=[s*.25,.36,.175], tip:Pt=[s*.351,.36,.123]
    p.cable(g,'upper-harness',[from,tip,[s*.359,.364,-.023],[s*.33,.369,-.101]],.0055,carbon)
  }
}

function electronics(p: OuterProbe, g:T.Group) {
  p.axis(g,'experiment-platform',[0,.0365,0],Y,.613,.073,cloth,.613,false,52)
  p.ring(g,'honeycomb-edge',[0,.007,0],Y,.609,.007,alloy)
  p.ring(g,'deck-ring',[0,-.004,0],Y,.575,.006,bronze)
  for(let i=0;i<20;i++){
    const a=tau*i/20
    p.axis(g,'deck-fastener',point(a,.557,-.005),Y,.011,.013,carbon,.011,false,6)
  }
  for(let i=0;i<3;i++){
    const a=tau*i/3+.32
    p.rod(g,'platform-titanium-strut',point(a,.413,.073),point(a,.413,.332),.015,alloy,false)
    p.rod(g,'radial-titanium-strut',point(a,.579,.042),point(a,.676,.042),.018,silver,false)
    for(const y of [.089,.313]) p.axis(g,'strut-stud',point(a,.413,y),Y,.027,.023,carbon)
  }
  const lines:[Pt,Pt][]=[]
  for(let i=0;i<5;i++){
    const a=1.07 + i*.79
    p.tangent(g,'battery-pack',point(a,.417,-.057),a,[.18,.114,.205],a<2 ? '#babfb9':'#adb6bf',false)
    const at=(r:number,t:number,h:number):Pt=>off(point(a,r,h),radial(a+Math.PI/2),t)
    const straps:[Pt,Pt][]=[]
    for(const r of [.340,.381,.417,.453,.494])straps.push([at(r,-.101,-.116),at(r,.101,-.116)])
    for(const t of [-.077,.077])straps.push([at(.33,t,-.118),at(.504,t,-.118)])
    p.spars(g,'battery-straps',straps,.0055,'#776d60')
    p.tangent(g,'pack-connector',point(a,.308,-.046),a,[.044,.065,.102],carbon,false)
    p.cable(g,'battery-lead',[point(a,.31,-.075),point(a,.281,-.034),point(a+.18,.284,-.015)],.006,gold)
    lines.push([point(a,.308,-.071),point(a,.277,-.075)])
  }
  p.spars(g,'power-terminals',lines,.008,alloy)
  for(let k=0;k<3;k++) {
    const loom:Pt[]=[]
    for(let j=0;j<=16;j++) loom.push(point(.68 + j*.232, .541+k*.012,-.007))
    p.cable(g,'deck-rim-harness',loom,.0055,k===1?carbon:bronze)
  }
  const a=-.668
  p.tangent(g,'power-conditioning-and-distribution',point(a,.384,-.066),a,[.183,.132,.47],'#3e5e59',false)
  for(let i=-3;i<=3;i++){
    const t=radial(a+Math.PI/2)
    p.rod(g,'regulator-rail',off(point(a,.3,-.132),t,i*.065),off(point(a,.47,-.132),t,i*.065),.007,silver,false)
  }
  for(const r of [.31,.454]){
    const t=radial(a+Math.PI/2)
    p.rod(g,'regulator-header',off(point(a,r,-.138),t,-.226),off(point(a,r,-.138),t,.226),.005,alloy,false)
  }
  const boxes:[Pt,Pt,string][]=[
    [[-.087,.195,-.19],[.235,.244,.181],silver],
    [[.18,.161,-.147],[.196,.176,.215],alloy],
    [[-.245,.177,.067],[.189,.208,.218],carbon],
    [[.19,.126,.101],[.189,.106,.104],gold],
    [[-.036,.173,.079],[.173,.20,.127],bronze],
  ]
  for(const [where,size,color] of boxes){
    p.box(g,'experiment-unit',where,size,color,false)
    p.box(g,'unit-fastener-panel',off(where,Y,size[1]/2),[size[0]*.85,.012,size[2]*.86],enamel,false)
  }
}

// The ESA FK gives the optical directions, not three parallel openings.
export const disrChannels = [
  { id:'SLI', depression:19.5, h:12.8, v:25.5, aperture:[-.024,.146,.737] },
  { id:'MRI', depression:59, h:10.55, v:15, aperture:[.038,.091,.715] },
  { id:'HRI', depression:76, h:4.8, v:7.6, aperture:[.018,.086,.683] },
] as const
function sensorHead(p: OuterProbe, g: T.Group) {
  p.box(g,'DISR-electronics',[0,.151,.348],[.148,.154,.172],alloy,false)
  p.box(g,'DISR-sensor-head',[0,.146,.532],[.158,.142,.172],'#687b7c',false)
  p.box(g,'DISR-rim',[0,.153,.615],[.164,.155,.014],silver)
  p.box(g,'DISR-window-block',[0,.151,.672],[.14,.104,.117],'#9b9a83')
  for (const sign of sides) {
    p.box(g,'DISR-optics-flange',[sign*.072,.151,.666],[.006,.115,.097],alloy)
    p.axis(g,'DISR-upward-window',[sign*.035,.209,.655],Y,.025,.014,black)
    p.ring(g,'DISR-upward-baffle',[sign*.035,.218,.655],Y,.025,.003,silver)
    p.axis(g,'DISR-upward-glass',[sign*.035,.218,.655],Y,.017,.003,blue)
    for(const h of [.105,.15,.196]) p.axis(g,'DISR-side-fastener',[sign*.075,h,.644],X,.0028,.005,silver)
    for(const z of [.475,.58]){
      p.box(g,'DISR-foot',[sign*.088,.081,z],[.04,.017,.035],alloy)
      p.rod(g,'DISR-mount-brace',[sign*.098,.093,z],[sign*.079,.137,z],.0045,silver)
      p.axis(g,'DISR-foot-fastener',[sign*.096,.09,z],Y,.004,.006,carbon,.004,true,6)
    }
    for(const x of [-.058,0,.058]) {
      p.axis(g,'DISR-bezel-fastener',[x,.151+sign*.044,.732],Z,.0025,.004,silver)
    }
  }
  p.box(g,'DISR-shadow-bar',[.036,.229,.691],[.004,.048,.052],carbon)
  p.box(g,'DISR-sunshade',[-.024,.167,.737],[.041,.003,.025],silver)
  p.box(g,'DISR-solar-aureole-window',[.041,.161,.732],[.017,.032,.004],blue)
  p.axis(g,'DISR-sun-sensor',[.017,.163,.731],Z,.007,.009,carbon)
  p.ring(g,'DISR-sun-sensor-rim',[.017,.163,.737],Z,.006,.001,bronze)
  for (const { id, depression, aperture } of disrChannels) {
    const t = depression*Math.PI/180, sight:Pt = [0,-Math.sin(t),Math.cos(t)]
    const end:Pt = [...aperture]
    p.axis(g,'DISR-'+id+'-recess',off(end,sight,-.012),sight,.014,.024,carbon)
    p.ring(g,'DISR-'+id+'-bezel',end,sight,.013,.002,silver)
    p.axis(g,'DISR-'+id+'-axis',end,sight,.010,.002,black)
    p.axis(g,'DISR-camera-window',off(end,sight,.0016),sight,.008,.0014,'#5aa7bf')
  }
  const lamp:Pt = [-.032,.087,.691], axis = unit([0,-1,.25])
  p.axis(g,'DISR-lamp-housing',off(lamp,axis,-.014),axis,.026,.028,alloy)
  p.axis(g,'DISR-surface-lamp',lamp,axis,.021,.005,'#ffe09a')
  p.ring(g,'DISR-lamp-collar',lamp,axis,.024,.002,carbon)
  p.box(g,'DISR-detector-rail',[0,.074,.522],[.088,.008,.095],alloy)
  for (const x of [-.026,0,.026]) p.box(g,'DISR-trace',[x,.068,.522],[.01,.004,.086],bronze)
  for(const sign of sides) p.cable(g,'DISR-harness',[
    [sign*.055,.107,.36],[sign*.087,.092,.43],[sign*.089,.111,.498],[sign*.073,.128,.572],
  ],.006,bronze)
}

function channels(p:OuterProbe, g:T.Group) {
  const instruments:[string,number,number,number][]=[
    ['GCMS',-.17,.147,.052], ['ACP',.051,-.122,.063], ['SSP',.074,.126,.045],
  ]
  for(const [name,x,z,r] of instruments) {
    const y=-.29 + .245*(x*x+z*z)
    p.axis(g,name+'-mount',[x,-.007,z],Y,r*1.27,.014,alloy,r*1.27,false)
    p.axis(g,name+'-body',[x,-.109,z],Y,r,.2,name==='SSP'?carbon:'#727d70',r,false,24)
    p.axis(g,name+'-collar',[x,y+.037,z],Y,r*.75,.10,silver,r*.85,true,24)
    const normal=unit([.49*x,-1,.49*z])
    p.axis(g,name+'-base-plate',[x,y+.003,z],normal,1.28*r,.014,'#9d8b65',1.28*r,true,8)
    p.ring(g,name+'-trim',[x,y,z],normal,r*1.19,.003,alloy)
    for(let j=0;j<6;j++){
      const a=tau*j/6, dx=Math.cos(a)*r, dz=Math.sin(a)*r
      p.axis(g,name+'-stud',[x+dx,y-.004+.49*(x*dx+z*dz),z+dz],normal,.0045,.009,silver,.0045,true,6)
    }
    p.axis(g,name+'-opening',[x,y-.016,z],neg(Y),r*.66,.007,black)
    p.ring(g,name+'-inlet-seal',[x,y-.018,z],Y,r*.71,.004,bronze)
    if(name==='SSP'){
      p.axis(g,'SSP-tip',[x,y-.030,z],Y,.013,.035,alloy)
      p.ball(g,'SSP-penetrometer',[x,y-.048,z],.013,enamel)
    }else if(name==='GCMS') {
      for(const sign of sides) p.axis(g,'GCMS-line',[x+sign*.014,y-.028,z],neg(Y),.009,.029,silver)
    }else {
      for(const sign of sides)p.box(g,'ACP-lip',[x+sign*.024,y-.027,z],[.007,.022,.034],alloy)
    }
  }
}

function relay(p: OuterProbe, g:T.Group) {
  for (const s of sides) {
    const x=s*.204, z=-.185
    p.axis(g,'relay-antenna-base',[x,.369,z],Y,.064,.024,alloy)
    p.profile(g,'relay-antenna-radome',[x,.377,z],Y,
      [[.063,0],[.061,.025],[.049,.043],[.025,.053],[0,.058]],'#ebe9da')
    p.ring(g,'relay-baseband',[x,.379,z],Y,.059,.005,bronze)
    p.cable(g,'relay-cable',[[x,.368,z],[x,.366,z+.097],[x+s*.027,.366,.038],[x+s*.065,.367,.059]],.006,carbon)
  }
}

export function buildHuygens(c:ModelBuilderContext) {
  const p=new OuterProbe(c)
  function part(id:string, dir:Pt) {
    const g=p.part(id,dir)
    g.scale.setScalar(1.4)
    return g
  }
  const front = part('front-shield',[-.25,-1.55,.12])
  const cover = part('back-cover',[.25,1.55,-.1])
  entryShell(p,front,cover)
  descent(p,part('descent-module',[-1.06,-.15,-.06]))
  electronics(p,part('instrument-deck',[0,.88,.31]))
  sensorHead(p,part('disr',[.43,.14,1.46]))
  channels(p,part('fore-inlets',[.55,-.82,.45]))
  relay(p,part('relay',[1.1,1.04,-.23]))
}
