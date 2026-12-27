import * as THREE from 'three'
import {hardware,vec} from './missionHardware'
import type {ModelBuilderContext,Point3} from './modelTypes'

export function buildLunarMissions(c:ModelBuilderContext) {
  switch(c.vehicle.id) {
    case 'lro':buildLro(c);return true
    case 'ladee':buildLadee(c);return true
    case 'queqiao-2':buildQueqiao(c);return true
    default:return false
  }
}

// Instrument deck on the left, +Z looks at the Moon. This particular
// articulation of the solar wing and HGA is for inspection, not a CK attitude.
function buildLro(c:ModelBuilderContext) {
  const {group,box,cylinder,detailRod,SILVER,GOLD,DARK}=c
  const {panel,reflector,lens}=hardware(c)
  const bus=group('bus',vec(0,1.16,0))
  box(bus,[1.32,2.24,1.34],[0,0,0],'#b98d45',true).name='insulated-bus'
  for(const x of [-.65,.65])for(const z of [-.67,.67])detailRod(bus,[x,-1.14,z],[x,1.14,z],.021,SILVER,true)
  for(const y of [-1.14,1.14])box(bus,[1.39,.055,1.39],[0,y,0],SILVER,true)
  for(const z of [-.68,.68]){
    for(const x of [-.5,.13,.57])box(bus,[.016,2.14,.01],[x,0,z],'#edd396',true)
    for(const y of [-.91,-.18,.87])box(bus,[1.28,.016,.01],[0,y,z],'#ddbb77',true)
  }
  for(const x of [-.38,.36]){
    box(bus,[.53,1.56,.035],[x,.17,-.716],'#dee2dd',true)
    box(bus,[.135,.09,.26],[x,1.21,-.44],DARK,true)
  }
  cylinder(bus,.55,.13,[0,-1.22,0],DARK,.62,true)
  cylinder(bus,.52,.028,[0,-1.3,0],SILVER,.52,true)
  box(bus,[.14,.27,.14],[-.41,1.29,.14],GOLD,true)
  detailRod(bus,[0,1.14,0],[0,1.73,0],.023,SILVER,true)
  cylinder(bus,.104,.06,[0,1.75,0],DARK,.092,true)

  const wing=group('solar',vec(1.23,0,0))
  const length=3.2004-(1.084-.66), width=4.2672, gap=.054, span=(width-2*gap)/3
  detailRod(wing,[.64,-.96,0],[1.14,-.96,0],.069,DARK)
  for(const x of [.76,.93])detailRod(wing,[x,-.96,0],[x+.1,-.96,0],.136,SILVER)
  for(let i=-1;i<=1;i++){
    panel(wing,[1.084+length/2,-.96,i*(span+gap)],length,span,
      {cols:18,rows:9,near:i===-1?.49:0,far:i===1?.49:0,name:'rigid-wing-'+(i+2)})
  }
  for(const x of [1.81,3.55])for(const sign of [-1,1]) {
    box(wing,[.203,.069,.14],[x,-.96,sign*(span+gap)/2],'#b9924b',true)
  }
  const hga=group('hga',vec(-.72,.84,-1.15))
  for(const x of [-.16,.16])detailRod(hga,[x,-.94,-.66],[0,-.94,-1.01],.034,DARK)
  detailRod(hga,[0,-.94,-.82],[0,-.94,-3.12],.068,SILVER)
  for(const z of [-1.1,-1.2,-2.62,-3.05])detailRod(hga,[0,-.94,z],[0,-.94,z-.078],.108,DARK)
  detailRod(hga,[0,-.94,-3.04],[-.255,-.74,-3.12],.073,GOLD)
  reflector(hga,[-.255,-.74,-3.12],.39,[-.62,.79,.12])
  lens(hga,[.06,-.69,-2.56],.055,.14,[.1,1,0],GOLD)

  const lroc=group('lroc',vec(-1.28,.24,.86))
  box(lroc,[.25,1.34,1.18],[-.798,.144,0],'#c0b59b')
  for(const y of [-.14,.31]) {
    lens(lroc,[-.946,y,.223],.168,1.09).name='narrow-angle-camera'
    box(lroc,[.35,.36,.35],[-.95,y,-.396],'#c5ab71')
    box(lroc,[.12,.34,.28],[-1.13,y,-.046],SILVER)
  }
  lens(lroc,[-.89,.665,.473],.084,.33).name='wide-angle-camera'
  const lola=group('lola',vec(-1.05,.96,.4))
  box(lola,[.32,.42,.56],[-1.146,.763,-.108],'#b69866')
  lens(lola,[-1.188,.8,.3],.104,.37)
  lens(lola,[-1.345,.73,.33],.045,.236)
  const science=group('sensors',vec(-1.16,-1.07,.38))
  box(science,[.44,.34,.63],[-.93,-.78,.61],SILVER)
  for(const x of [-1.04,-.82])for(const y of [-.7,-.86])lens(science,[x,y,.928],.06,.06)
  box(science,[.36,.38,.19],[-.45,.66,.76],DARK)
  lens(science,[-.45,.69,.876],.10,.16,[.24,0,1])
  box(science,[.19,.26,.42],[-1.21,.244,-.04],GOLD)
  const rf=group('mini-rf',vec(.912,0,.96))
  const array=box(rf,[.57,1.61,.057],[.355,0,.91],'#565d5e',true)
  array.rotation.y=-.61
  for(const y of [-.61,.61])detailRod(rf,[.19,y,.651],[.6,y,1.032],.027,SILVER)
  const av=group('avionics',vec(.8,1,.54))
  for(const y of [.33,.48,.63,.78]) {
    box(av,[1.04,.131,.65],[0,y,.08],y>.55?SILVER:GOLD)
    for(const x of [-.36,-.24,.28,.4])box(av,[.063,.061,.05],[x,y,.418],DARK)
  }
  for(const x of [-.412,.412])for(const z of [-.38,.38])cylinder(av,.158,.194,[x,-.69,z],DARK)
  const tank=group('tank',vec(0,-1.29,.13))
  for(const x of [-.289,.289]){
    c.sphere(tank,.296,[x,-.196,-.036],'#959fa9')
    cylinder(tank,.302,.022,[x,-.196,-.036],GOLD)
    detailRod(tank,[x,-.4,0],[x,-1,0],.026,GOLD)
  }
}

function buildLadee(c:ModelBuilderContext) {
  const {group,box,cylinder,mesh,sphere,detailRod,engine,DARK,SILVER,GOLD}=c
  const {panel,lens}=hardware(c)
  const bus=group('bus',vec(.97,.2,-.65))
  const panels=group('cells',vec(-1.14,0,-.56))
  const optics=group('science',vec(-1.08,.37,.86))
  const terminal=group('laser',vec(.84,1.1,0))
  const deck=group('radiator',vec(0,1.27,-.77))
  const engineBay=group('propulsion',vec(0,-1.14,0))
  const store=group('tanks',vec(.98,-.57,.87))
  // Eight faces, three complete belts, with two sites left for payloads.
  const radius=.773
  for(let row=0;row<4;row++){
    const y=-.604+row*.45
    const top=row===3?.577:radius
    const tube=mesh(bus,new THREE.CylinderGeometry(top,radius,.438,8,1,true),DARK,[0,y,0],true)
    tube.rotation.y=Math.PI/8
    const rim=mesh(bus,new THREE.CylinderGeometry(radius+.01,radius+.01,.026,8),GOLD,[0,y-.221,0],true)
    rim.rotation.y=Math.PI/8
    for(let k=0;k<8;k++){
      if(row===2&&(k===7||k===2))continue
      const a=k*Math.PI/4, high=row===3
      const d=(top+radius)*.5*Math.cos(Math.PI/8)+.028
      panel(panels,[d*Math.sin(a),y,d*Math.cos(a)],high?.44:.565,high?.454:.405,
        {rotation:new THREE.Euler(high?1.173:Math.PI/2,a,0,'YXZ'),color:'#192a48',cols:8,rows:7,name:'body-mounted-panel'})
    }
  }
  const cap=mesh(deck,new THREE.CylinderGeometry(.53,.55,.042,8),SILVER,[0,.98,0])
  cap.rotation.y=Math.PI/8
  for(const x of [-.216,.216]) {
    box(deck,[.25,.057,.36],[x,1.017,-.154],'#e4dfcd')
    detailRod(deck,[x,1,0],[x,1.193,-.18],.017,GOLD)
  }
  box(terminal,[.386,.282,.37],[.185,1.16,.19],GOLD)
  lens(terminal,[.312,1.226,.34],.082,.32,[.69,.1,1]).name='optical-terminal'
  box(optics,[.245,.32,.38],[.786,.29,0],SILVER)
  lens(optics,[.913,.294,.054],.083,.149,[1,0,0])
  box(optics,[.31,.32,.28],[-.57,.274,.55],GOLD).rotation.y=-Math.PI/4
  lens(optics,[-.69,.27,.65],.144,.164,[-1,0,1],DARK)
  lens(optics,[-.515,1.048,.054],.059,.26,[-1,.23,.4])
  box(optics,[.188,.147,.145],[-.392,1.047,.042],SILVER)
  cylinder(engineBay,.455,.06,[0,-.878,0],DARK)
  engine(engineBay,.178,-.886)
  for(const x of [-.296,.296])for(const z of [-.296,.296]){
    sphere(store,.263,[x,-.402,z],x*z>0?'#a7aba8':'#c3975b')
    sphere(store,.131,[x,.078,z],'#c8cecd')
    detailRod(store,[x,-.68,z],[x,-.824,z],.019,SILVER)
    engine(engineBay,.057,-.882,x*1.4,z*1.4)
  }
}

// Antenna diameters are tied by the published 7:1 ratio. Boom azimuth,
// panel folds and the high-power unit layout are representational.
function buildQueqiao(c:ModelBuilderContext) {
  const {group,box,cylinder,detailRod,SILVER,GOLD,DARK}=c
  const {panel,lens,reflector}=hardware(c)
  const bus=group('bus',vec(0,-.64,-.47))
  box(bus,[1.34,1.36,1.4],[0,-.13,0],'#a88342',true)
  for(const y of [-.797,.56])box(bus,[1.45,.054,1.473],[0,y,0],SILVER,true)
  cylinder(bus,.516,.094,[0,-.87,0],DARK,.582,true)
  for(const side of [-1,1])for(const x of [-.37,0,.37]){
    box(bus,[.336,.938,.022],[x,-.146,side*.715],x===0?'#bf9955':'#e1dcc5',true)
    box(bus,[.24,.21,.04],[x,-.496,side*.736],DARK,true)
  }
  const lunar=group('lunar-dish',vec(0,1.437,0))
  cylinder(lunar,.204,.328,[0,.735,0],DARK,.153)
  for(const x of [-.49,.49])for(const z of [-.49,.49])detailRod(lunar,[x,.58,z],[0,.88,0],.035,GOLD)
  reflector(lunar,[0,.88,0],2.1,[0,1,0],'#c79847',24).name='lunar-link'
  const earth=group('earth-dish',vec(.53,.17,1.39))
  const boom:Point3[]=[[.46,-.37,.68],[.51,-.17,1.51],[.62,.173,2.066],[.62,.271,2.242]]
  boom.slice(1).forEach((pt,i)=>{
    detailRod(earth,boom[i],pt,.038,SILVER)
    c.sphere(earth,.081,pt,DARK)
  })
  reflector(earth,[.62,.271,2.242],.3,[.6,.67,.5],'#e1e0d3').name='earth-link'
  const solar=group('solar',vec(1.08,-.38,-.42))
  for(const side of [-1,1]){
    detailRod(solar,[side*.63,-.26,0],[side*1.235,-.26,0],.091,SILVER)
    for(let i=0;i<3;i++)panel(solar,[side*(1.652+i*.934),-.26,0],.906,1.45,
      {rotation:new THREE.Euler(.34,0,0),color:'#20385c',cols:8,rows:12})
  }
  const science=group('payload',vec(-1.16,.14,1.08))
  box(science,[.35,.46,.28],[-.38,.251,.826],DARK)
  lens(science,[-.399,.297,1.016],.119,.214)
  box(science,[.22,.361,.46],[-.77,.22,.358],GOLD)
  const relay=group('relay',vec(-1.4,-.68,0))
  for(let i=0;i<5;i++) {
    box(relay,[.92,.113,.646],[0,-.15+.14*i,.14],i%2?SILVER:GOLD)
    for(const x of [-.312,.212])box(relay,[.124,.06,.05],[x,-.15+.14*i,.475],DARK)
  }
  const battery=group('battery',vec(.23,-1.27,.62))
  box(battery,[1.04,.308,.722],[0,-.514,.04],DARK)
  for(const x of [-.425,-.164,.164,.425])box(battery,[.036,.333,.756],[x,-.514,.04],SILVER)
}
