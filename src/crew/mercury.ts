import { Y, Z, step, type Assembly, type Context, type P } from '../modelAssembly'
import { alloy, carbon, glass, iron, range, section, sides, silver, skin, white } from './structure'
import { flushPort, panel, polar, rad, turn } from './capsule'
import { mercuryForebody, inch, station, base } from './mercuryForebody'

// MA-6 orbital coast. The astronaut looks toward +Y (antenna end).
// TY above the astronaut is +Z. RX, his right, is +X. This is a body
// frame; +Y need not point in the direction of orbital velocity.
const scale=1.79
const neck=16*inch,black='#222933',edge='#59626b',eggshell='#dadad2',rust='#b86745'
const radius=(z:number)=>base+(neck-base)*(z-104.50)/(161.71-104.50)
const frame=(a:number,z:number,d:number)=>polar(a,radius(z)+d,station(z))

function capsule(g:Assembly) {
  const upper=station(161.71)
  g.lathe('Mercury-cone',[[base,0],[neck,upper]],[0,0,0],Y,black,true,104)
  g.lathe('titanium-vessel',[[.829,.066],[.792,.196],[.662,.572],[.452,1.096],
    [.288,1.259]], [0,0,0],Y,alloy,false,64)
  g.tube('pressure-floor',.838,.033,[0,.047,0],Y,silver,.835,false,64)
  g.tube('escape-hatch',.268,.049,[0,1.267,0],Y,carbon,.276,false,48)
  g.ring('escape-gasket',.199,.287,[0,1.233,0],Y,silver,false)
  // Short beads rather than continuous generatrices. Leave interrupted
  // fields around the observation window, entry hatch and optical door.
  const rows=[106.6,119.9,134.1,147.1,161.25],beads:P[][]=[],joins:P[][]=[]
  for(let j=0;j<144;j++){
    const a=j*turn/144
    for(let i=0;i<rows.length-1;i++){
      const low=rows[i],hi=rows[i+1]
      const skip=(Math.cos(a)>.933&&i!==0)||(Math.sin(a)>.885&&i!==3)||
        (Math.cos(a)<-.966&&i===2)
      if(skip)continue
      const v=(z:number,u:number,d:number)=>frame(a+u,z,d)
      if(j%6===0){
        joins.push([v(low,-.009,.007),v(low,.009,.007),v(hi,.009,.007),v(hi,-.009,.007)])
      }else for(const s of sides){
        beads.push([v(low+.88,0,.01),v(low+.54,.011*s,.003),v(hi-.39,.011*s,.003),v(hi-.69,0,.01)])
      }
    }
  }
  g.patches('beaded-shingles',beads,'#434e5a')
  g.patches('shingle-seams',joins,'#606975')
  for(const z of rows){
    g.lathe('skin-joint',[[radius(z)+.005,station(z)],[radius(z+.37)+.006,station(z+.37)]],
      [0,0,0],Y,carbon,true,104)
  }
  g.lathe('forebody-band',[[base,-.009],[base,.018],[radius(106.5),station(106.5)]],
    [0,0,0],Y,iron,true,104)
  for(let j=0;j<12;j++){
    const a=(j+.5)*turn/12
    panel(g,'forebody-vent',[.117,.037,.016],a,.941,.029,carbon).rotateX(-.315)
  }
  const layer=(name:string,start:number,end:number,a:number,halfArc:number,d:number,color:string,cut=.091)=>{
    skin(g,name,[-1,-.965,-.892,-.748,.748,.892,.965,1],range(-1,1,24),(v,u)=>{
      const z=start+(v+1)*.5*(end-start)
      const q=Math.max(0,(Math.abs(v)-.748)/.252)
      const taper=1-cut*(1-Math.sqrt(Math.max(0,1-q*q)))
      return frame(a+u*halfArc*taper,z,d)
    },color)
  }
  layer('observation-frame',122.34,147.07,0,.363,.017,edge)
  layer('window-seal',123.09,146.126,0,.333,.031,rust)
  layer('outer-window',123.82,145.44,0,.303,.043,'#254458')
  layer('window-reflection',139.61,145.07,0,.298,.046,'#456375')
  for(const s of sides){
    for(let i=0;i<7;i++){
      const z=124.26+3.34*i,a=s*.342
      g.tube('window-fastener',.012,.008,frame(a,z,.027),polar(a,1,.363),silver,.012,true,8)
    }
  }
  const angle=rad(65)
  layer('side-hatch-sill',112.8,148.7,angle,.439,.018,edge)
  layer('hatch-border',113.48,148.04,angle,.411,.032,'#7f5440')
  layer('entrance-hatch',114.01,147.42,angle,.39,.044,black)
  const strips:P[][]=[]
  for(const a of range(angle-.344,angle+.344,19)){
    for(const [start,end] of [[116,129],[130,145]]){
      strips.push([frame(a,start,.047),frame(a+.011,start,.053),
        frame(a+.011,end,.053),frame(a,end,.047)])
    }
  }
  g.patches('hatch-beading',strips,edge)
  for(let i=0;i<12;i++)for(const s of sides){
    const z=115.5+i*2.75,a=angle+s*.411
    g.tube('hatch-fastener',.013,.026,frame(a,z,.043),polar(a,1,.373),silver,.013,true,8)
  }
  g.strut('hatch-pull',frame(angle,140,.087),frame(angle,144,.088),.022,silver)
  for(const z of [140,144])g.strut('handle-stay',frame(angle,z,.04),frame(angle,z,.09),.019,iron)
  layer('snorkel-hatch',148.1,159.2,0,.197,.023,iron)
  layer('snorkel-plate',148.6,158.6,0,.167,.029,black)
  layer('scope-sill',134.48,145.88,Math.PI,.209,.016,iron)
  layer('optical-opening',135.37,144.26,Math.PI,.17,.027,carbon)
}

function recovery(g:Assembly,jets:Assembly){
  const lo=station(161.71),hi=station(184.57),rim=station(209.07),end=11.06*inch
  g.lathe('recovery-cylinder',[[neck,lo],[neck,hi]],[0,0,0],Y,'#b7bfc1',true,80)
  for(let j=0;j<16;j++){
    const t=j*turn/16
    panel(g,'recovery-stiffener',[.042,hi-lo,.022],t,neck+.004,(lo+hi)/2,iron)
    for(const s of sides){
      g.tube('recovery-stud',.008,.023,polar(t,neck+.013,(lo+hi)/2+s*.222),polar(t,1,0),alloy,.008,true,8)
    }
  }
  for(const y of [lo,hi-.054])g.lathe('recovery-belt',[[neck+.01,0],[neck+.01,.041]],[0,y,0],Y,iron,true,80)
  // Main and reserve in the right-hand container. Aids on the left.
  for(const s of sides){
    const pos:P=[.114,(lo+hi)/2,.152*s]
    g.tube(s===1?'main-parachute':'reserve-parachute',.137,.49,pos,Y,'#aa916d',.137,false)
    for(const k of sides)g.tube('chute-binding',.14,.023,step(pos,Y,k*.143),Y,carbon,.14,false)
  }
  g.box('recovery-radio',[.186,.401,.249],[-.171,lo+.251,-.08],iron,false)
  g.tube('recovery-beacon',.065,.317,[-.151,lo+.321,.187],Y,silver,.065,false)
  g.lathe('separation-joint',[[.403,hi-.052],[.421,hi-.036],[.398,hi],[.337,hi]],[0,0,0],Y,iron,true,80)
  const dielectric=8*inch,wide=.323,mid=wide-(wide-end)*dielectric/(rim-hi)
  const radAt=(y:number)=>wide+(end-wide)*(y-hi)/(rim-hi)
  g.lathe('dielectric-window',[[wide,hi],[mid,hi+dielectric]],[0,0,0],Y,eggshell,true,72)
  g.lathe('antenna-fairing',[[mid,hi+dielectric],[end,rim]],[0,0,0],Y,carbon,true,72)
  for(let j=0;j<54;j++){
    const t=turn*j/54
    g.strut('fairing-flute',polar(t,mid,hi+dielectric+.025),polar(t,end+.001,rim-.044),.008,iron,true,6)
  }
  for(let j=0;j<3;j++){
    const t=turn*j/3
    g.strut('tower-guide',polar(t,wide+.003,hi+.003),polar(t,end+.006,rim-.021),.013,silver)
  }
  g.ring('fairing-face',.061,end,[0,rim,0],Y,iron)
  g.tube('centre-post',.031,.142,[0,rim+.029,0],Y,silver)
  g.tube('drogue-cartridge',.093,.287,[0,rim-.159,.159],Y,alloy,.093,false)
  g.tube('drogue-cover',.089,.009,[0,rim+.003,.163],Y,silver)
  g.tube('flap-axis',.018,.445,[0,rim+.021,-.093],[1,0,0],silver)
  g.box('destabilizing-flap',[.368,.016,.131],[0,rim+.063,-.128],alloy).rotation.x=.198
  for(const s of sides)g.strut('flap-link',[s*.114,rim+.018,-.091],[s*.114,rim+.072,-.121],.014,carbon)
  g.lathe('bicone',[[.264,0],[.036,.083],[.264,.169]],[0,hi+.018,0],Y,'#a48050',false,48)
  for(const [i,t] of [rad(42),rad(-51)].entries()){
    const h=rim-.114,normal:P=i===0?polar(t,1,.083):[0,1,0]
    const pos:P=i===0?polar(t,radAt(h)+.017,h):[-.148,rim+.012,.066]
    g.tube('scanner-barrel',.065,.151,step(pos,normal,-.074),normal,alloy,.06)
    g.tube('horizon-scanner',.047,.014,step(pos,normal,.005),normal,glass)
    g.ring('scan-rim',.043,.061,step(pos,normal,.014),normal,iron)
  }
  // Four groups at 90 degrees. In each, two discrete automatic jets and
  // a manually controlled proportional jet. Six more units handle roll.
  for(let j=0;j<4;j++){
    const t=turn*j/4,tag=j%2?'yaw':'pitch'
    for(let k=0;k<3;k++){
      const y=hi-.226+.063*k,mode=k===1?'manual':'auto'
      flushPort(jets,mode+'-'+tag,polar(t,neck+.034,y),polar(t,1,0),k===2?.017:.027,.077,iron)
    }
  }
}

function instruments(g:Assembly,a:Assembly,scope:Assembly){
  // Fitted couch with a central lap belt and shoulder harness. Raised
  // knees leave room for the periscope viewing screen between the legs.
  const line=[[.131,.556],[.114,.412],[.16,.34],[.206,.13],[.246,-.163],
    [.284,-.303],[.372,-.364],[.462,-.316],[.661,-.198],[.742,-.178]]
  const pos=(t:number,u:number):P=>{
    const [y,z]=line[t]
    const width=t<2?.161:t>6?.249:.29
    return [u*width,y+Math.abs(u)**3*.086,z]
  }
  skin(g,'moulded-couch',range(0,line.length-1,line.length-1),range(-1,1,24),pos,'#b4a692',false)
  for(const s of sides){
    for(let j=1;j<line.length;j++)g.strut('couch-rail',pos(j-1,s),pos(j,s),.017,alloy,false)
    for(const j of [1,3,5,8]){
      const q=pos(j,s*.832)
      g.strut('couch-frame',[q[0],.062,q[2]],q,.016,iron,false)
    }
    g.strut('shoulder-strap',pos(2,.663*s),pos(5,.244*s),.027,'#867553',false)
    g.strut('lap-belt',pos(5,s),[0,.342,-.267],.026,carbon,false)
    g.strut('shin-rest',[.187*s,.73,-.209],[.181*s,.44,-.539],.077,alloy,false)
    g.box('heel-pad',[.144,.184,.057],[.184*s,.424,-.561],iron,false)
    g.box('armrest',[.153,.322,.131],[s*.329,.333,-.029],iron,false)
    g.strut('arm-brace',[s*.325,.341,-.081],[s*.255,.351,-.324],.021,alloy,false)
    g.strut('couch-bolster',pos(1,s*.87),pos(3,s*.891),.032,'#81766a',false)
    g.strut('couch-bolster',pos(3,s*.891),pos(5,s*.877),.032,'#81766a',false)
    g.strut('harness',pos(2,.612*s),[.046*s,.391,-.068],.016,'#b29567',false)
    g.strut('harness',[.046*s,.391,-.068],[.015*s,.368,-.265],.017,'#99774e',false)
    g.strut('leg-rail',[.187*s,.731,-.205],[.184*s,.321,-.551],.019,silver,false)
    panel(a,'side-bay',[.332,.564,.171],s*1.66,.567,.492,alloy,false).rotateX(-.349)
    a.strut('panel-support',[s*.54,.486,.12],[.321*s,.756,.151],.021,iron,false)
    a.strut('bottle-collar',[s*.297,.364,-.463],[s*.538,.373,-.192],.026,alloy,false)
    for(let i=0;i<4;i++){
      g.box('side-switch',[.037,.073,.029],[s*.34,.521,.11-i*.067],silver,false)
      panel(a,'equipment-module',[.062,.44,.19],s*1.66,.571,.492,iron,false,-.115+i*.078).rotateX(-.349)
    }
    a.tube('oxygen-bottle',.073,.33,[.303*s,.379,-.466],Z,'#71959d',.073,false)
  }
  g.tube('restraint-hub',.053,.036,[0,.413,-.07],Y,iron,.053,false)
  g.box('restraint-buckle',[.148,.034,.071],[0,.368,-.265],silver,false)
  g.box('neck-pad',[.219,.075,.137],[0,.167,.458],'#a09179',false)
  g.strut('hand-controller',[.344,.4,.011],[.318,.51,.117],.028,carbon,false)
  a.box('left-console',[.171,.107,.291],[-.274,.752,.079],alloy,false).rotation.z=.27
  a.box('right-console',[.171,.107,.291],[.274,.752,.079],alloy,false).rotation.z=-.27
  a.box('main-panel',[.414,.084,.393],[0,.846,.201],iron,false)
  for(const s of sides)for(let j=0;j<4;j++){
    a.box('switch-bank',[.122,.038,.05],[s*.276,.699,.177-j*.068],carbon,false).rotation.z=-s*.27
    for(let k=0;k<3;k++)a.box('switch',[.018,.034,.018],[s*(.234+.043*k),.673-.011*k,.177-j*.068],
      j===0?rust:silver,false)
  }
  for(let i=-2;i<=2;i++)for(let j=0;j<3;j++){
    const p:P=[i*.077,.792,.119+.104*j]
    a.tube('dial',.036,.026,p,Y,alloy,.036,false)
    a.tube('dial-plate',.029,.015,step(p,Y,-.018),Y,carbon,.029,false)
    a.strut('needle',step(p,Y,-.027),[p[0]+.017,.764,p[2]+.012],.0027,white,false,6)
  }
  // SEDR 104 figure 1-3 locates the optical cartridge at Z138.80 and
  // gives 14.5 degrees from the transverse line in the side projection.
  const angle=rad(14.5),dir:P=[0,Math.sin(angle),-Math.cos(angle)]
  const port:P=[0,station(138.8),-radius(138.8)]
  scope.box('viewing-head',[.229,.131,.245],[0,.761,-.114],alloy,false)
  const eye:P=[0,.691,-.104],aft:P=[0,-1,0]
  scope.tube('scope-dial',.111,.026,eye,aft,iron,.111,false)
  scope.tube('scope-screen',.091,.009,step(eye,aft,.014),aft,glass,.091,false)
  scope.ring('azimuth-ring',.092,.104,step(eye,aft,.018),aft,silver,false)
  scope.tube('scope-column',.071,.581,step(port,dir,-.254),dir,iron,.071,false)
  scope.tube('objective-cartridge',.067,.225,step(port,dir,.067),dir,alloy)
  scope.tube('objective',.064,.023,step(port,dir,.183),dir,glass)
  scope.ring('objective-rim',.052,.071,step(port,dir,.196),dir,carbon)
  const hinge:P=[.122,port[1],port[2]+.004]
  scope.box('scope-door',[.016,.211,.179],[.124,hinge[1],hinge[2]-.083],silver).rotation.x=.322
  scope.strut('scope-link',step(port,dir,.094),[.121,hinge[1]+.018,hinge[2]-.153],.01,iron)
}

export function buildFriendship(c:Context) {
  const part=(id:string,d:P)=>section(c,scale,id,d)
  const jets=part('rcs',[-.995,-.102,-.581]),a=part('avionics',[-1.244,.341,.425])
  capsule(part('crew',[0,.749,.135]))
  recovery(part('service',[0,2.276,0]),jets)
  instruments(part('cabin',[1.259,.273,.558]),a,part('periscope',[.224,.418,-1.258]))
  mercuryForebody(part('heatshield',[0,-.816,.095]),part('propulsion',[0,-2.035,0]),jets)
  return true
}
