import * as T from 'three'
import { OuterProbe, radial, sides, tau } from './outerProbeParts'
import { type Pt, X, Y, Z, vec, neg, off, unit, alloy, silver, white, blue, foil, bronze, carbon, black } from './esaProbeParts'
import type { ModelBuilderContext } from './modelTypes'
import { entryShell } from './cassini/huygensShell'

type Group = T.Group
type Struts = [Pt,Pt][]
const graphite='#303640', gold='#d1a251', apricot='#c9834b', ivory='#e2dfd2', soot='#161d27'
const jade='#527774', agate='#477d98', zinc='#8d9490'
const origin:Pt=[0,0,0]
const point = (a: number,r:number,y:number):Pt=>[r*Math.cos(a),y,r*Math.sin(a)]
const side = (a:number,r:number,h:number,t:number):Pt=>off(point(a,r,h),radial(a+Math.PI/2),t)
const radians = (deg:number)=>deg*Math.PI/180

/** Cassini frame (+X toward the remote sensing pallet, +Y along MAG, +Z aft)
 * maps to display (-X,-Z,-Y). All dimensions below are in metres before the
 * common education-model normalization. Locations without published drawings
 * are illustrative, as catalogued in docs/CASSINI_HUYGENS_V26.md. */
export const cassiniDisplay = ([x,y,z]:Pt):Pt => [-x,-z,-y]
function place(g: Group, first: number, turn: T.Quaternion, base: Pt) {
  for(const m of g.children.slice(first)) {
    m.quaternion.premultiply(turn)
    m.position.applyQuaternion(turn).add(vec(base))
  }
}

function structure(p:OuterProbe) {
  const g=p.part('body',[-.54,.39,-.4])
  p.axis(g,'UEM-core',[0,.25,0],Y,.825,.694,graphite,.825,true,12)
  p.axis(g,'PMS-sleeve',[0,-1.39,0],Y,.816,2.59,'#a87839',.816,true,36)
  p.axis(g,'LEM-tray',[0,-2.93,0],Y,.835,.435,zinc,.792,true,12)
  const beams:Struts=[], pipes:Struts=[]
  for(let i=0;i<12;i++){
    const a=i*tau/12
    p.tangent(g,'avionics-bay',point(a,.859,.251),a,[.139,.58,.431],
      [graphite,alloy,'#504435',bronze][i%4])
    p.tangent(g,'access-plate',point(a,.938,.253),a,[.023,.526,.382],
      [gold,'#645746',ivory,alloy,'#d1b774',carbon][i%6])
    const va=a+Math.PI/12
    if ([0,2,4,7,10].includes(i)){
      for(let j=0;j<7;j++) {
        const y=.046+j*.068
        beams.push([side(a,.96,y,-.15),side(a,.96,y,.15)])
      }
      for(const s of sides)beams.push([side(a,.96,.02,s*.16),side(a,.96,.48,s*.16)])
    } else {
      p.tangent(g,'electronics-connector',side(a,.96,.328,.058),a,[.031,.136,.132],carbon)
      p.tangent(g,'electronics-socket',side(a,.98,.328,.058),a,[.017,.074,.083],silver)
    }
    beams.push([point(va,.97,-.051),point(va,.97,.556)])
    const width=.43
    for(let k=0;k<2;k++){
      const y=-.763 - k*1.255
      p.blanket(g,point(a,.839,y),radial(a),width,1.21,
        ['#bc8740','#deb668','#ab7741','#c79d57'][(i+k)%4])
    }
    pipes.push([point(va,.866,-2.71),point(va,.866,-.11)])
    if(i%2===0) {
      beams.push([point(a,.83,.565),point(a+.24,1.21,1.294)],
        [point(a,.83,.565),point(a-.24,1.21,1.294)])
      pipes.push([point(a,.82,-2.69),point(a+.19,.76,-3.13)])
      p.tangent(g,'lower-equipment-pack',point(a,.809,-2.858),a,[.117,.243,.29],i%4?gold:alloy)
    }
  }
  p.spars(g,'equipment-and-antenna-truss',beams,.017,silver)
  p.spars(g,'bus-stringers',pipes,.015,bronze)
  for(const [h,r] of [[.598,.951],[-.075,.965],[-.135,.86],[-1.392,.869],[-2.664,.876],[-3.151,.85]]) {
    p.ring(g,'bus-ring',[0,h,0],Y,r,.025,h<-.2?alloy:bronze)
  }
  // Narrow telemetry bundles run through the open space under the reflector.
  for (const s of sides) {
    p.cable(g,'RF-harness',[[s*.7,.481,.53],[s*.75,.793,.29],[s*.438,1.028,.16],[s*.29,1.213,.04]],.023,apricot)
    p.cable(g,'UEM-cable',[[s*.87,.19,.11],[s*.829,-.122,.475],[s*.614,-.199,.69],[s*.584,-1.435,.708]],.018,soot)
  }
  for(let i=0;i<4;i++){
    const a=i*tau/4 + .21
    const center=point(a,.563,-3.235)
    const axis=unit(point(a,.5,-.87))
    p.axis(g,'reaction-wheel-housing',center,axis,.183,.132,graphite,.183,false,24)
    p.axis(g,'reaction-wheel-endcap',off(center,axis,.071),axis,.147,.018,zinc,.147,false,24)
  }
}

function highGain(p:OuterProbe) {
  const g=p.part('antenna',[0,1.58,0])
  const dishY=(r:number)=>1.152+.557*(r/2)**2
  const points:[number,number][]=[]
  for(let i=0;i<=24;i++) {
    const r=.19+1.81*i/24
    points.push([r,dishY(r)])
  }
  p.profile(g,'HGA-primary',origin,Y,points,ivory,80)
  p.profile(g,'HGA-back',origin,Y,points.map(([r,y])=>[r,y-.033]),graphite,64)
  p.ring(g,'HGA-edge',[0,dishY(2)-.017,0],Y,1.978,.022,white)
  const ribs:Struts=[]
  for(let i=0;i<12;i++){
    const a=tau*i/12
    for(let j=0;j<6;j++){
      const r1=.31+j*.28,r2=r1+.28
      ribs.push([point(a,r1,dishY(r1)-.054),point(a,r2,dishY(r2)-.054)])
    }
  }
  p.spars(g,'HGA-stiffener',ribs,.019,alloy)
  for(const r of [.48,1.19,1.71]) p.ring(g,'HGA-rear-hoop',[0,dishY(r)-.04,0],Y,r,.026,silver)
  // Cassegrain geometry and the five Ku feed apertures. LGA1 lies above the
  // subreflector. The S-band horn is shown on the prime-focus side.
  p.axis(g,'antenna-feed-base',[0,1.096,0],Y,.318,.199,zinc,.28)
  p.axis(g,'antenna-feed-neck',[0,1.245,0],Y,.174,.281,bronze,.147)
  p.ring(g,'feed-collar',[0,1.235,0],Y,.167,.029,alloy)
  p.axis(g,'cassini-horn',[0,1.438,0],Y,.142,.18,silver,.179)
  p.axis(g,'horn-mouth',[0,1.535,0],Y,.148,.019,black)
  for(let j=-2;j<=2;j++) {
    const z=j*.095
    p.axis(g,'radar-Ku-feed',[.236,1.348,z],Y,.026,.231,gold,.044)
    p.axis(g,'radar-Ku-stop',[.236,1.467,z],Y,.033,.012,black)
    p.rod(g,'radar-waveguide',[.221,1.141,z*.47],[.236,1.243,z],.017,alloy)
  }
  p.profile(g,'subreflector',origin,Y,[[0,2.104],[.183,2.135],[.337,2.201],[.333,2.247],[.115,2.233]],white,40)
  p.ring(g,'subreflector-seat',[0,2.219,0],Y,.338,.018,zinc)
  for(let i=0;i<3;i++){
    const a=tau*i/3+.24
    const foot=point(a,1.272,dishY(1.272)+.03)
    p.axis(g,'feed-tripod-foot',foot,Y,.072,.044,silver)
    for(const s of sides) {
      const head=point(a+s*.69,.31,2.245)
      p.rod(g,'HGA-secondary-support',foot,head,.022,'#515b65')
      p.ball(g,'HGA-support-fitting',head,.042,silver)
    }
  }
  p.axis(g,'S-feed',[0,2.30,0],Y,.162,.152,bronze,.082)
  p.axis(g,'LGA1-apex',[0,2.469,0],Y,.115,.204,white,.014,true,26)
}

function power(p:OuterProbe) {
  const g=p.part('service',[-.84,-.59,.53])
  for(let i=0;i<3;i++){
    const a=Math.PI + i*tau/3, dir=radial(a)
    const rtg=point(a,1.467,-3.153)
    const first=g.children.length
    p.powerUnit(g,'GPHS',0,0,0)
    place(g,first,new T.Quaternion().setFromUnitVectors(vec(X),vec(dir)),rtg)
    p.axis(g,'RTG-socket',point(a,.833,-3.153),dir,.157,.145,alloy)
    p.tangent(g,'RTG-heat-shield',point(a,1.459,-2.889),a,[1.214,.032,.483],graphite)
    for(const s of sides){
      p.rod(g,'RTG-brace',side(a,.783,-2.77,s*.137),side(a,1.38,-2.886,s*.201),.018,silver)
      p.rod(g,'thermal-shield-edge',side(a,.89,-2.869,s*.231),side(a,2.049,-2.869,s*.231),.011,alloy)
    }
  }
}

function tanks(p:OuterProbe) {
  const g=p.part('tank',[-1.29,-.11,.59])
  for(const [name,y,color] of [['MMH',-.563,'#a6bbc3'],['NTO',-2.027,'#b38c62']] as const) {
    p.profile(g,name+'-tank',[0,y,0],Y,[
      [.02,-.695],[.229,-.664],[.437,-.586],[.568,-.485],[.685,-.312],
      [.735,-.163],[.735,.163],[.685,.312],[.568,.485],[.437,.586],[.229,.664],[.02,.695],
    ],color,40)
    for(const sign of sides) {
      p.ring(g,'PMS-clamp',[0,y+sign*.192,0],Y,.739,.012,alloy)
      p.axis(g,name+'-line-port',[0,y+sign*.693,0],Y,.07,.072,bronze)
    }
    p.ring(g,'PMS-tank-equator',[0,y,0],Y,.738,.015,carbon)
  }
  // The smaller hydrazine recharge bottle is a third external vessel.
  const a=radians(65), opposite=a+Math.PI
  const hyd=point(a,1.153,-1.691), he=point(opposite,1.173,-1.537)
  p.ball(g,'hydrazine-sphere',hyd,.343,'#c3c9c1')
  p.ring(g,'hydrazine-belt',hyd,Y,.343,.014,alloy)
  p.profile(g,'bipropellant-helium-tank',he,Y,[
    [.022,-.638],[.149,-.609],[.255,-.505],[.289,-.381],
    [.289,.381],[.255,.505],[.149,.609],[.022,.638],
  ],'#82939d',30)
  for(const s of sides){
    p.ring(g,'helium-bottle-belt',off(he,Y,s*.312),Y,.292,.025,silver)
    p.axis(g,'pressurant-filling-port',off(he,Y,s*.652),Y,.049,.059,bronze)
    p.rod(g,'external-tank-stay',side(a,.877,-1.084,s*.211),side(a,1.274,-1.593,s*.277),.023,alloy)
    p.rod(g,'external-tank-stay',side(a,.849,-2.252,s*.226),side(a,1.226,-1.836,s*.296),.023,alloy)
    p.rod(g,'external-tank-stay',point(opposite,.83,-1.538+s*.788),point(opposite,1.129,-1.538+s*.304),.026,silver)
  }
  p.ball(g,'helium-recharge-tank',point(a+.219,.994,-2.275),.139,silver)
  for(const [a,y] of [[radians(65),-1.32],[opposite,-.856]]){
    p.cable(g,'PMS-external-feed',[point(a,1.166,y),point(a,1.12,y+.108),
      point(a+.38,.901,y+.095),point(a+.553,.881,y-.262),point(a+.553,.881,-2.608)],.014,apricot)
  }
  for(const s of sides) {
    p.cable(g,'main-propellant-feed',[[.043*s,-1.293,0],[.281*s,-1.293,.37],
      [.529*s,-1.299,.576],[.529*s,-2.691,.576],[.202*s,-3.227,.091]],.019,silver)
  }
}

function thrust(p:OuterProbe) {
  const g=p.part('propulsion',[0,-1.61,.1])
  const supports:Struts=[]
  for (const s of sides) for(const t of sides) {
    const corner:Pt=[s*.405,-3.543,t*.241]
    for (const a of [.161,.819]) supports.push([[s*Math.cos(a)*.74,-3.08,t*Math.sin(a)*.74],corner])
    p.box(g,'thrust-box-flange',corner,[.11,.079,.105],carbon)
  }
  p.spars(g,'MEA-strut',supports,.028,silver)
  for (const s of sides){
    p.box(g,'thrust-box-rail',[0,-3.547,.237*s],[.839,.072,.058],silver)
    p.box(g,'thrust-box-side',[s*.402,-3.547,0],[.072,.072,.485],alloy)
    const x=s*.203
    p.axis(g,'main-injector',[x,-3.352,0],Y,.088,.241,carbon)
    p.ring(g,'outer-gimbal',[x,-3.542,0],Y,.175,.019,alloy)
    p.ring(g,'inner-gimbal',[x,-3.542,0],Y,.129,.016,bronze)
    p.axis(g,'gimbal-pitch',[x,-3.54,0],X,.024,.367,silver)
    p.axis(g,'gimbal-yaw',[x,-3.54,0],Z,.024,.457,silver)
    p.axis(g,'main-chamber',[x,-3.554,0],Y,.063,.244,bronze,.074)
    p.profile(g,'main-nozzle',[x,-4.129,0],Y,
      [[.163,0],[.159,.078],[.147,.169],[.113,.269],[.085,.325],[.046,.382],[.028,.425],[.056,.46]],
      '#434b57',32)
    p.axis(g,'engine-throat',[x,-3.726,0],Y,.046,.007,black)
    p.ring(g,'nozzle-lip',[x,-4.121,0],Y,.16,.008,alloy)
    p.ring(g,'nozzle-belt',[x,-3.985,0],Y,.153,.005,silver)
    for(const t of sides) {
      p.axis(g,'actuator-cylinder',[x,-3.405,t*.19],Y,.038,.193,zinc)
      p.rod(g,'actuator-rod',[x,-3.43,t*.19],[x,-3.56,t*.19],.018,silver)
    }
  }
}

function steering(p:OuterProbe) {
  const g=p.part('rcs',[.52,-1.19,-.66])
  const truss:Struts=[]
  for (let i=0;i<4;i++){
    const a=radians(15 + i*90)
    const at=(r:number,h:number,t=0)=>side(a,r,h,t)
    for (const s of sides) {
      truss.push([at(.825,-2.763,.266*s),at(2.136,-3.111,.082*s)],
        [at(.82,-2.164,.177*s),at(2.136,-3.111,.082*s)])
    }
    p.tangent(g,'thruster-cluster',at(2.19,-3.106),a,[.285,.168,.234],alloy)
    p.tangent(g,'cluster-top',at(2.19,-3.004),a,[.254,.036,.226],carbon)
    for (const s of sides){
      p.thruster(g,at(2.423,-3.092,s*.063),radial(a),'RCS-outboard')
      p.thruster(g,at(2.17,-3.273,s*.064),neg(Y),'RCS-aft')
    }
  }
  p.spars(g,'cluster-arm',truss,.021,ivory)
}

function booms(p:OuterProbe) {
  const mag=p.part('mag',[-.4,.27,-1.54])
  const start:Pt=[0,.568,-1.09]
  const along=(m:number)=>off(start,Z,-m)
  p.axis(mag,'MAG-canister',along(-.215),Z,.197,.444,graphite,.197,true,24)
  p.ring(mag,'MAG-canister-rim',start,Z,.196,.019,alloy)
  p.truss(mag,'MAG-mast',start,along(11),.12,40,'#aa7b43','#cfb066',true)
  p.axis(mag,'FGM-clamp',along(5.5),Z,.141,.176,alloy)
  p.box(mag,'FGM-head',off(along(5.5),X,.172),[.137,.142,.169],gold)
  p.ring(mag,'FGM-collar',along(5.57),Z,.139,.012,graphite)
  p.axis(mag,'VSHM-head',along(11),Z,.124,.234,gold,.124,true,24)
  p.ring(mag,'VSHM-lead-in',along(10.951),Z,.124,.012,white)
  p.ball(mag,'VSHM-dome',along(11.092),.091,alloy)

  const rp=p.part('rpws',[.61,.076,-1.43])
  // Mechanical axes in the FK description differ from calibrated effective
  // electrical axes. The 120° pair lies in a plane lifted 37° above SC XY.
  const tilt=radians(37)
  const sensors:[string,Pt,Pt][]=[
    ['EXPLUS',[-.306,.302,-1.082],[Math.sin(Math.PI/3),.5*Math.cos(tilt),-.5*Math.sin(tilt)]],
    ['EXMINUS',[.306,.302,-1.082],[-Math.sin(Math.PI/3),.5*Math.cos(tilt),-.5*Math.sin(tilt)]],
    ['EZPLUS',[0,.108,-1.165],[0,Math.sin(tilt),Math.cos(tilt)]],
  ]
  for(const [id,base,d] of sensors){
    const dir=cassiniDisplay(d)
    p.box(rp,'RPWS-spool',off(base,dir,-.127),[.242,.201,.274],alloy)
    p.axis(rp,'RPWS-preamplifier',off(base,dir,-.021),dir,.087,.077,bronze,.063)
    p.rod(rp,'RPWS-'+id,base,off(base,dir,10),.012,'#c9b18d')
    for (const distance of [.115,.159])
      p.axis(rp,'RPWS-collar',off(base,dir,distance),dir,.025,.021,white)
  }
  p.spars(rp,'RPWS-cradle',[
    [[-.227,.336,-.99],[.258,.328,-.98]],[[.12,.042,-.921],[0,.21,-1.085]],
  ],.022,alloy)
  const lp:Pt=[1.25,.205,.727]
  p.rod(rp,'Langmuir-probe',lp,off(lp,X,1),.011,alloy)
  p.ball(rp,'Langmuir-sensor',off(lp,X,1),.025,silver)
  p.axis(rp,'Langmuir-deployer',lp,X,.072,.127,gold)
}

function cameras(p:OuterProbe){
  const g=p.part('instruments',[-1.42,.37,.536])
  const filters=p.part('filters',[-.87,.47,1.27])
  const height=-.432
  // End-to-end lengths include the camera housing; these are not focal lengths.
  const optics:[string,number,number,number,number,number,number][]=[
    ['nac',-1.388,.95,.4,.121,.0954,12],['wac',-.989,.55,.35,.102,.029,9],
  ]
  for(const [id,x,length,width,outer,pupil,n] of optics) {
    const name='iss-'+id, end=1.108
    const rear=end-length
    const at=(z:number):Pt=>[x,height,z]
    p.box(g,id==='nac'?'iss-electronics-housing':'iss-wac-housing',
      at(rear+.125),[width,.33,.25],id==='nac'?silver:alloy)
    p.profile(g,name+'-barrel',at(rear),Z,[
      [outer,.23],[outer,length-.009],[outer-.006,length],
      [outer-.018,length],[outer-.018,length-.078],
    ],ivory,32)
    p.ring(g,name+'-strap',at(rear+.291),Z,outer,.011,zinc)
    p.ring(g,name+'-lip',at(end-.008),Z,outer,.008,alloy)
    p.axis(g,name+'-aperture',at(end-.025),Z,outer-.015,.008,black,outer-.015,true,32)
    p.axis(g,name+'-entrance-pupil',at(end-.016),Z,pupil,.008,agate,pupil,true,32)
    p.ring(g,name+'-pupil-trim',at(end-.012),Z,pupil,.005,bronze)
    if(id==='nac') {
      p.axis(g,'nac-secondary',at(end-.007),Z,.031,.009,black)
      for(let i=0;i<3;i++) {
        const a=i*tau/3
        p.rod(g,'secondary-spider',at(end-.006),[x+pupil*Math.cos(a),height+pupil*Math.sin(a),end-.006],.003,carbon)
      }
    }
    p.box(g,'iss-radiator',[x,height+.181,rear+.124],[width*.87,.022,.22],white)
    p.cable(g,'camera-readout',[[x,height,rear+.024],[x,height,rear-.036],
      [x-.017,height-.212,rear-.049],[x-.013,height-.223,.69]],.012,bronze)
    // One position on each wheel lies over its own central optical path.
    for(let j=0;j<2;j++){
      const pos=rear+.102+j*.059
      const c:Pt=[x+(j===0?-.066:.066),height,pos]
      p.axis(filters,name+'-filter-wheel',c,Z,.09,.013,j===0?alloy:zinc,.09,false,30)
      p.axis(filters,'filter-hub',off(c,Z,.009),Z,.017,.023,bronze,.017,false,12)
      for(let i=0;i<n;i++){
        const a=i*tau/n + j*Math.PI
        const v:Pt=[c[0]+Math.cos(a)*.066,c[1]+Math.sin(a)*.066,pos+.008]
        p.axis(filters,name+'-filter',v,Z,.014,.004,[black,blue,jade,graphite][(i+2*j)%4],.014,false,12)
      }
    }
  }
}

function remoteSensing(p:OuterProbe){
  const g=p.part('remote',[-1.233,-.42,.36])
  p.box(g,'remote-pallet',[-1.186,-.651,.457],[.736,.079,1.271],graphite)
  p.box(g,'remote-vertical-mount',[-1.038,-.674,.164],[.103,1.612,.603],alloy)
  const poles:Struts=[]
  for (const z of [-.129,.812]){
    poles.push([[-.687,.087,z*.53],[-1.56,-.663,z]],[[-.752,-1.396,z*.57],[-1.56,-.663,z]])
  }
  p.spars(g,'remote-pallet-bracket',poles,.024,silver)
  p.box(g,'CIRS-housing',[-1.216,-1.398,.17],[.65,.698,.598],carbon)
  p.telescope(g,'CIRS',[-1.217,-1.438,.403],Z,.295,.46,'#d0d5d1')
  p.box(g,'VIMS-unit',[-1.167,.075,.422],[.546,.453,.606],gold)
  p.telescope(g,'VIMS',[-1.22,.083,.68],Z,.127,.263,graphite)
  p.box(g,'UVIS-package',[-1.187,-.934,.957],[.462,.267,.29],alloy)
  for(const x of [-1.37,-1.24,-1.11,-1.02])
    p.box(g,'UVIS-port',[x,-.924,1.108],[.069,.124,.017],soot)
  for (const s of sides) {
    p.axis(g,'SRU-housing',[-1.125,.45,s*.166],X,.108,.577,bronze)
    p.axis(g,'SRU-port',[-1.419,.45,s*.166],neg(X),.098,.027,black)
    p.ring(g,'SRU-stop',[-1.44,.45,s*.166],X,.097,.009,alloy)
  }
}

function fields(p:OuterProbe) {
  const g=p.part('fields',[1.25,.55,-.313])
  p.box(g,'fields-pallet',[1.249,.317,.143],[.526,.059,1.282],alloy)
  for(const z of [-.419,.647])
    p.rod(g,'fields-pallet-strut',[.716,-.103,.61*z],[1.377,.305,z],.028,silver)
  p.box(g,'particle-electronics',[1.122,.465,.163],[.393,.246,.522],gold)
  p.axis(g,'INMS-port',[1.437,.459,.13],X,.085,.344,alloy,.068)
  p.axis(g,'INMS-slit',[1.614,.459,.13],X,.044,.012,black)
  p.axis(g,'CAPS-pivot',[1.242,.443,.562],Y,.138,.189,carbon)
  for(let i=0;i<3;i++) {
    const at:Pt=[1.409,.432+i*.072,.56]
    p.axis(g,'CAPS-sector',at,Y,.155,.05,i===1?gold:silver,.155,true,18)
  }
  p.box(g,'MIMI-aperture',[1.111,.623,.316],[.189,.112,.173],graphite)
  const normal=cassiniDisplay([(-1-Math.sqrt(3)-2*Math.sqrt(6))/8,
    (3+Math.sqrt(3)-2*Math.sqrt(2))/8,(-1+Math.sqrt(3))/4])
  const pivot:Pt=[1.321,.567,-.344]
  p.axis(g,'CDA-articulation',pivot,Z,.126,.213,alloy)
  p.profile(g,'CDA-collector',pivot,normal,
    [[.104,0],[.164,.083],[.221,.274],[.221,.367],[.204,.367],[.193,.208],[.096,.045]],gold)
  p.axis(g,'CDA-target',off(pivot,normal,.067),normal,.128,.015,graphite)
  p.ring(g,'CDA-lip',off(pivot,normal,.37),normal,.213,.011,silver)
  for(const r of [.89,1.229]) {
    p.cable(g,'particle-harness',[[r,.352,.044],[r,.294,.086],[r-.072,.198,.179],[.853,.163,.31]],.012,bronze)
  }
}

/** Retain the PSE truss on the orbiter when Huygens leaves the view.
 * The three spring/guide stations are identified in Jones, SP-1177 §4.4.
 * Roller travel, contact surfaces and spring compression are illustrative. */
function probe(p: OuterProbe) {
  const support=p.part('support',[.71,-.17,.773])
  const payload=p.part('payload',[1.77,.19,0])
  const center:Pt=[1.856,-1.286,0]
  entryShell(p,payload,payload)
  place(payload,0,new T.Quaternion().setFromAxisAngle(vec(Z),Math.PI/2),center)
  const C:Pt=[1.674,center[1],0]
  const at=(a:number,r:number,x=0):Pt=>[C[0]+x,C[1]+Math.cos(a)*r,C[2]+Math.sin(a)*r]
  p.ring(support,'SED-load-ring',C,X,.881,.038,carbon)
  p.ring(support,'SED-back-rail',off(C,X,-.063),X,.868,.018,alloy)
  const truss:Struts=[]
  const coil:Struts=[]
  for(let i=0;i<3;i++){
    const a=tau*i/3+.32
    const base=at(a,.881,-.107)
    const anchor:Pt=[.749,center[1]+Math.cos(a)*.929,Math.sin(a)*.31]
    p.box(support,'SED-guide',base,[.15,.112,.126],alloy)
    p.axis(support,'SED-pyronut',at(a+.081,.865,.013),X,.036,.089,bronze)
    const radial:Pt=[0,Math.cos(a),Math.sin(a)]
    for(const s of sides) {
      p.axis(support,'SED-guide-roller',at(a+s*.046,.928,-.072),radial,.026,.024,silver)
      truss.push([base,off(anchor,Z,s*.189)])
      truss.push([at(a+s*.33,.884,-.04),off(anchor,Y,s*.203)])
    }
    const ring:Pt=at(a,.877,0)
    const helix=(j:number):Pt=>[ring[0]-.06+j*.00192,ring[1]+.032*Math.cos(j*tau/8),ring[2]+.032*Math.sin(j*tau/8)]
    for(let j=0;j<64;j++)coil.push([helix(j),helix(j+1)])
    p.axis(support,'SED-spring-seat',at(a,.877,.064),X,.037,.009,alloy)
  }
  p.spars(support,'PSE-truss',truss,.026,'#c0b396')
  p.spars(support,'SED-springs',coil,.0055,silver)
  for(const delta of [-.079,0,.079]){
    const a=2.01+delta
    p.axis(support,'umbilical',at(a,.875),X,.027,.086,bronze)
    p.cable(support,'PSE-cable',[at(a,.874,-.037),at(a,.874,-.196),[1.11,-1.838,.69],[.592,-1.766,.668]],.013,soot)
  }
  // LGA2 and its boom belong to the orbiter and remain below Huygens.
  p.rod(support,'LGA2-boom',[.741,-3.018,0],[1.753,-3.446,0],.032,carbon)
  p.rod(support,'LGA2-brace',[.729,-2.79,.053],[1.718,-3.421,0],.017,alloy)
  p.axis(support,'LGA2-apex',[1.826,-3.446,0],X,.101,.174,white,.021)
}

export function buildCassini(c:ModelBuilderContext) {
  const p = new OuterProbe(c)
  structure(p)
  highGain(p)
  booms(p)
  cameras(p)
  remoteSensing(p)
  fields(p)
  probe(p)
  tanks(p)
  thrust(p)
  power(p)
  steering(p)
}
