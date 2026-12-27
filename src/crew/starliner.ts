import { Y, step, type Assembly, type Context, type P } from '../modelAssembly'
import { alloy, at, carbon, glass, iron, range, section, sides, silver, skin, white } from './structure'
import { flushPort, panel, polar, rad, turn } from './capsule'
import { dockingSystem } from './idss'
import { starlinerBus } from './starlinerBus'

// CFT on approach, 6 June 2024. +Y docking, +Z hatch. The axial split is
// estimated from the KSC lift-and-mate photos. Metres at the CM/SM joint.
const scale=1.19
const shell=[[.129,2.28],[.245,2.238],[1.515,1.464],[1.551,1.444],[2.103,1.082],[2.148,1.033]]
const radius=(y:number)=>at(shell,y,1)
const felt='#c9cdce',tile='#222936',edge='#bdbebe',ceramic='#dddfdd'

// Conform a panel to the insulated cone. Its horizontal span is measured
// on the centre parallel. Keep the edges of the blankets on meridians.
function cover(g:Assembly,name:string,a:number,y:number,w:number,h:number,offset:number,tone:string,corner=0) {
  const span=w/(2*radius(y))
  const rows=corner?[-1,-.97,-.89,-.7,0,.7,.89,.97,1]:[-1,0,1]
  skin(g,name,rows,range(-1,1,Math.max(4,Math.ceil(w/.086))),(v,u)=>{
    const r=radius(y+v*h/2)
    const inset=Math.max(0,(Math.abs(v)-.7)/.3)
    const half=span*(1-corner*(1-Math.sqrt(Math.max(0,1-inset**2))))
    return polar(a+u*half,r+offset,y+v*h/2)
  },tone)
}

function backshell(g:Assembly) {
  g.lathe('CFT-backshell',shell.map(([h,r])=>[r,h]),[0,0,0],Y,felt,true,96)
  g.lathe('CM-black-belt',[[2.28,.13],[2.255,.237],[2.237,.267]],[0,0,0],Y,carbon,true,96)
  g.lathe('pressure-vessel',[[1.773,.412],[1.874,.529],[1.815,.742],[1.182,1.645],
    [.906,1.866],[.68,1.951]], [0,0,0],Y,alloy,false,64)
  g.tube('crew-floor',1.783,.058,[0,.423,0],Y,silver,1.806,false,64)
  // Thermal blanket stitch lines follow the flight photos, not a claim
  // about the number of separately manufactured blankets.
  const seams:P[][]=[],quilting:P[][]=[]
  for(let j=0;j<48;j++){
    const p=j*turn/48,q=p+turn/48
    for(const [lo,hi] of [[.267,.723],[.724,1.502],[1.562,2.104]]){
      const v=(a:number,y:number,d=.005)=>polar(a,radius(y)+d,y)
      seams.push([v(p,lo),v(p+.005,lo),v(p+.005,hi),v(p,hi)])
      seams.push([v(p,lo),v(q,lo),v(q,lo+.009),v(p,lo+.009)])
      if(j%3===1)quilting.push([v(p+.006,lo+.012,.003),v(q-.002,lo+.012,.003),v(q-.002,hi-.002,.003),v(p+.006,hi-.002,.003)])
    }
  }
  g.patches('blanket-seams',seams,'#a0a6aa')
  g.patches('blanket-panels',quilting,'#d5d9da')
  for(let j=0;j<24;j++){
    const a=turn*j/24
    if([0,1,17,18,20,21,23].includes(j))continue
    cover(g,'shoulder-band',a,1.45,.313,.116,.019,j%2?'#467ea6':'#638bac')
  }
  for(let j=0;j<32;j++){
    const a=j*turn/32
    panel(g,'belt-tab',[.086,.065,.015],a,2.269,.203,iron)
  }
  // Side hatch, one side window opposite and a trapezoidal forward
  // window near the paired reaction-control apertures.
  cover(g,'side-hatch-surround',0,1.132,1.24,.739,.035,tile,.085)
  cover(g,'side-hatch-frame',0,1.133,1.102,.637,.055,'#828e96',.117)
  cover(g,'side-hatch',0,1.129,1.036,.596,.073,ceramic,.115)
  cover(g,'hatch-lightwell',.02,1.151,.38,.321,.088,tile,.15)
  cover(g,'hatch-glazing',.02,1.151,.262,.221,.102,glass,.18)
  cover(g,'hatch-pull',-.214,1.134,.192,.059,.094,iron,.13)
  for(const s of sides)panel(g,'hatch-hinge',[.099,.194,.109],.34,radius(1.104+s*.17)+.04,1.104+s*.17,alloy)
    .rotateX(-.53)
  const a=rad(-71)
  cover(g,'forward-blanket',a,1.168,.741,.625,.022,tile)
  cover(g,'forward-frame',a,1.17,.672,.578,.051,'#a7afb6')
  cover(g,'forward-window',a,1.171,.531,.444,.069,glass,.05)
  cover(g,'forward-reveal',a,1.343,.49,.065,.079,'#53748c')
  const side=rad(161)
  cover(g,'side-bezel',side,1.073,.549,.471,.024,tile,.28)
  cover(g,'side-window',side,1.073,.43,.376,.041,glass,.33)
  cover(g,'side-reveal',side,1.20,.307,.067,.051,'#67849c',.19)
  // Three hoisting interfaces near the forward shield.
  for(let i=0;i<3;i++){
    const a=rad(-97+120*i)
    cover(g,'lift fitting',a,1.765,.217,.241,.025,iron,.05)
    g.tube('lift-socket',.065,.044,polar(a,radius(1.75)+.044,1.75),polar(a,1,.646),carbon)
  }
}

function reentry(h:Assembly) {
  h.lathe('base-shield',[[.03,-.096],[.945,-.082],[1.645,-.05],[2.086,.017],[2.223,.064],
    [2.261,.116],[2.239,.162],[2.15,.192]], [0,0,0],Y,'#615548',true,80)
  h.tube('shield-plug',.033,.016,[0,-.089,0],Y,'#615548')
  h.lathe('shield-rim',[[2.222,.043],[2.267,.052],[2.28,.092],[2.28,.132],[2.237,.151]],
    [0,0,0],Y,silver,true,96)
  for(let j=0;j<6;j++){
    const a=j*turn/6
    panel(h,'airbag-pack',[1.045,.237,.654],a,1.397,.241,ceramic,false)
    for(const t of [-.324,.324])panel(h,'pack-strap',[.062,.263,.665],a,1.397,.241,'#a37d44',false,t)
    h.tube('airbag-inflator',.116,.277,polar(a,.818,.203),Y,alloy,.116,false)
  }
  h.lathe('forward-shield',[[1.47,1.51],[1.447,1.555],[1.109,2.091],[1.045,2.155],
    [.934,2.155]], [0,0,0],Y,'#dadcda',true,96)
  h.lathe('chute-bay',[[.74,1.94],[.812,1.766],[1.148,1.671],[1.297,1.638]],
    [0,0,0],Y,iron,false,64)
  for(let i=0;i<5;i++){
    const a=rad(36+72*i),main=i<3
    panel(h,main?'main-pack':'drogue-pack',[main?.814:.619,.221,.218],a,1.02,1.868,
      main?'#c39355':white,false).rotateX(-.514)
    for(const t of sides)panel(h,'chute-strap',[.047,.243,.23],a,1.02,1.868,iron,false,t*.203).rotateX(-.514)
  }
}

function nose(g:Assembly,a:Assembly) {
  // The ascent cover has been jettisoned. Only the separate entry cover
  // remains, folded away from the ISS docking tunnel. See ISS071-E-170983.
  dockingSystem(g,2.412,rad(-41),false)
  g.lathe('docking-well',[[.707,1.897],[.921,1.945],[.932,2.144],[.855,2.242],[.724,2.311]],
    [0,0,0],Y,'#b59b70',true,72)
  const axis:P=[0,.814,-.581],mid:P=[0,1.961,-1.585]
  g.lathe('entry-cover',[[.025,-.108],[.435,-.092],[.626,-.062],[.709,-.021],[.725,.045],
    [.681,.077],[.645,.017],[.616,-.019],[.197,-.035]],mid,axis,'#53565d',true,64)
  g.tube('entry-liner',.617,.04,step(mid,axis,-.03),axis,carbon,.617,true,56)
  g.ring('entry-gasket',.584,.62,step(mid,axis,-.008),axis,'#a99070')
  for(const s of sides){
    g.strut('cover-link',[.099*s,2.249,-.801],[.134*s,2.328,-1.038],.032,iron)
    g.strut('cover-actuator',[.118*s,2.142,-.898],[.145*s,2.268,-1.046],.021,silver)
  }
  g.tube('cover-hinge',.053,.374,[0,2.284,-.958],[1,0,0],alloy)
  for(const [i,color] of ['#c24d38','#71b08e','#d7ac52'].entries()){
    const t=rad(65+120*i)
    a.strut('beacon-support',polar(t,.825,2.15),polar(t,.822,2.434),.046,iron)
    a.tube('beacon',.042,.051,polar(t,.822,2.47),Y,color,.036)
  }
  for(const s of sides){
    const t=rad(s*27)
    panel(a,'docking-sensor',[.214,.146,.228],t,.859,2.243,iron)
    a.tube('sensor-hood',.078,.081,polar(t,.87,2.336),Y,alloy)
    a.tube('navigation-lens',.060,.012,polar(t,.87,2.38),Y,glass)
    panel(a,'interface-box',[.685,.312,.29],s*1.43,1.21,.71,iron,false)
    for(let i=0;i<6;i++)panel(a,'interface-card',[.041,.265,.315],s*1.43,1.21,.71,alloy,false,-.239+i*.093)
  }
}

// The public count is 12. Pair locations on the lower and forward
// belts are estimated from the port patterns, not nozzle alignment data.
function returnJets(g:Assembly) {
  const pairs=[[-56,.476],[-45,.476],[-34,.476],[45,.476],[-135,.476],[-49,1.498]]
  for(const [deg,y] of pairs){
    const a=rad(deg),upright=(deg===-56||deg===-34)
    const w=y>1?.336:.354
    cover(g,'return-blanket',a,y,w,upright?.346:.235,.027,tile,.14)
    for(const s of sides){
      const t=a+(upright?0:s*.076/radius(y)),h=y+(upright?s*.08:0)
      flushPort(g,'CM-RCS',polar(t,radius(h)+.062,h),polar(t,1,.591,s*.14),.055,.091,silver)
    }
  }
}

function crewSeats(g:Assembly){
  // Two occupied flight stations facing the instruments. CFT stowage
  // is schematic. Operational passenger-seat arrangements may differ.
  for(const s of sides){
    const z=s*.421
    g.box('crew-seat',[.495,.126,.49],[-.059,.792,z],carbon,false).rotation.z=.23
    g.box('seat-back',[.136,.845,.507],[.393,.996,z],iron,false).rotation.z=-.961
    g.box('seat-cushion',[.129,.741,.458],[.333,1.037,z],'#426594',false).rotation.z=-.961
    g.box('headrest',[.28,.13,.32],[.791,1.303,z],carbon,false).rotation.z=.421
    g.box('calf-support',[.491,.082,.497],[-.486,.686,z],alloy,false).rotation.z=.169
    for(const t of sides){
      const f=z+t*.202
      g.strut('seat-frame',[-.637,.477,f],[.757,1.209,f],.032,silver,false)
      g.strut('seat-pedestal',[.469,.473,f],[.469,1.028,f],.043,alloy,false)
      g.strut('restraint',[.651,1.285,f*.94],[.026,.898,z+t*.096],.029,'#6283a5',false)
      g.box('heel-rest',[.092,.235,.154],[-.719,.714,z+t*.109],iron,false)
    }
    g.strut('support-column',[-.87,.429,z*1.84],[-.568,1.534,z*1.72],.043,alloy,false)
    g.box('screen-bezel',[.084,.342,.406],[-.55,1.417,z*.695],iron,false).rotation.z=-.208
    g.box('display',[.028,.288,.362],[-.491,1.402,z*.695],glass,false).rotation.z=-.208
    g.box('controller-base',[.176,.127,.144],[-.095,.911,z*1.55],iron,false)
    g.strut('hand-controller',[-.102,.958,z*1.55],[-.031,1.103,z*1.55],.047,carbon,false)
    g.box('cargo-bag',[.726,.448,.478],[-.028,.673,s*1.154],ceramic,false)
    g.box('stowage-web',[.077,.467,.495],[-.017,.673,s*1.154],iron,false)
  }
  g.box('control-panel',[.104,.564,1.493],[-.612,1.417,0],carbon,false).rotation.z=-.208
  for(let i=-6;i<=6;i++){
    const z=i*.105
    g.box('overhead-switch',[.067,.067,.062],[-.507,1.615,z],i%3===0?'#ad7956':silver,false)
    g.box('panel-switch',[.057,.049,.05],[-.591,1.201,z],alloy,false)
  }
}

export function buildCalypso(c:Context){
  const part=(id:string,d:P)=>section(c,scale,id,d)
  backshell(part('crew',[0,1.345,0]))
  crewSeats(part('cabin',[1.107,.76,.546]))
  reentry(part('heatshield',[-.682,-.255,1.481]))
  nose(part('docking',[0,1.93,-.516]),part('avionics',[-1.449,.495,-.798]))
  const jets=part('propulsion',[1.14,.05,-.997])
  returnJets(jets)
  starlinerBus(part('service',[0,-1.129,0]),part('solar',[0,-2.629,0]),jets,part('escape',[-1.15,-1.415,.36]))
  return true
}
