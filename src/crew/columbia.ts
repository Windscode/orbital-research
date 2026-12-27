import { type Assembly, type Context, type P, X, Y, Z, vec, step } from '../modelAssembly'
import { at, alloy, carbon, glass, iron, range, section, sides, silver, skin, white } from './structure'
import { axis, buildServiceModule, deg, height, inch, radial, station } from './serviceModule'

/** Apollo 11, Columbia CSM-107 after undocking on 20 July 1969. The
 * heat-shield bond line defines XA 1000. Dimensions are station readings,
 * not a sum of nominal press-kit heights. See docs/CREW_MODELS_V26.md. */
export const CSM_SCALE=0.60
const copper='#bf8d60', dark='#343739', foil='#b9bec4', bright='#e7e7e3'
const shape=[
  [1014.72,77],[1018,76.85],[1022,74.24],[1032,67.75],[1048,57.36],
  [1062,48.27],[1077,38.54],[1083.5,34.32],[1091,29.44],
  [1097.4,25.28],[1099,23.45],[1099.8,21.58],
]
const onCone=(x:number,a:number,d=0)=>radial(x,at(shape,x,1)+d,a)
const coneAxis=(theta:number):P=>vec(axis(theta)).multiplyScalar(Math.cos(33*deg))
  .addScaledVector(vec(Y),Math.sin(33*deg)).toArray()

function command(crew:Assembly,heat:Assembly) {
  // The convex aft face extends under the SM fairing. In normal flight
  // only the upper shoulder shows; isolate this group to see its curvature.
  const base:[number,number][]=[[0.16,997.46],[12,997.83],[26,999.12],
    [40,1001.41],[52,1004.12],[63,1007.46],[72.74,1011.75],[76.3,1013.7],[77,1014.72]]
  heat.lathe('CM-aft-shield',base.map(([r,x])=>[r*inch,height(x)]),[0,0,0],Y,'#a48972',true,72)
  heat.patches('heat-shield-top',range(0,355,71).map(a=>[
    station(1014.72),radial(1014.72,77,a),radial(1014.72,77,a+5)]),'#877865')
  heat.tube('ablator-center',inch,0.003,station(997.49),Y,'#a48972')
  heat.lathe('CM-shoulder',[[77*inch,height(1014.72)],[77.06*inch,height(1016.5)],
    [76.85*inch,height(1018)]],[0,0,0],Y,dark,true,72)
  const xs=shape.slice(1).map(s=>s[0])
  // Apollo 11's reflective thermal covering is suggested with low-contrast
  // meridional fields. Their divisions are not individual Kapton strips.
  const colors=[foil,'#c1c7cb','#b2b8be','#cdd1d4','#b8c0c6','#c5c9ca']
  for(let j=0;j<24;j++){
    skin(crew,'CM-foil',xs,range(15*j,15*(j+1),5),(x,t)=>onCone(x,t),colors[j%colors.length])
  }
  for(const x of [1028.1,1083.5,1097.4])skin(crew,'CM-heat-shield-joint',
    [x-0.35,x+0.35],range(0,360,96),(u,t)=>onCone(u,t,0.23),x===1083.5?iron:alloy)
  crew.ring('apex-cover',0.416,21.79*inch,station(1099.8),Y,foil)

  // Unified hatch with its 9-inch pane, two side panes and two forward
  // rendezvous windows. The glazing follows the conical shell.
  const patch=(name:string,x:number,a:number,w:number,h:number,d:number,color:string)=>{
    const slant=h*Math.cos(33*deg)*0.5
    const t=w/(at(shape,x,1)*2*deg)
    skin(crew,name,[x-slant,x+slant],range(a-t,a+t,13),(u,b)=>onCone(u,b,d),color)
  }
  patch('unified-hatch-seal',1051.1,0,35.1,35.5,0.21,iron)
  patch('unified-hatch',1051.1,0,33.6,34.4,0.39,'#d7d9d7')
  for(const s of sides) {
    crew.strut('hatch-lift',onCone(1038.5,s*10,0.68),onCone(1038.5,s*13.9,0.68),0.034,iron)
    patch('side-frame',1052,67*s,15.42,15.36,0.24,carbon)
    patch('side-rim',1052,67*s,14.21,14.23,0.36,alloy)
    patch('side-window',1052,67*s,12.86,13,0.52,glass)
    const panel = (name:string,off:number,margin:number,col:string)=>{
      const q=[[1062.8,23.4],[1060.1,35.8],[1075.6,28.5]]
      const poly:P[][]=[]
      const center=q.reduce((p,item)=>[p[0]+item[0]/3,p[1]+item[1]/3],[0,0])
      const vertex=(i:number,t:number):P=>{
        const a=q[i%3],b=q[(i+1)%3]
        const v=(k:number)=>center[k]+((a[k]*(1-t)+b[k]*t)-center[k])*margin
        return onCone(v(0),s*v(1),off)
      }
      for(let j=0;j<3;j++)for(let k=0;k<4;k++){
        poly.push([onCone(center[0],s*center[1],off),vertex(j,k/4),vertex(j,(k+1)/4)])
      }
      crew.patches(name,poly,col)
    }
    panel('rendezvous-frame',0.33,1.19,iron)
    panel('rendezvous-window',0.58,0.94,glass)
    patch('service-port',1041.5,s*113,9.5,8.1,0.29,alloy)
    patch('service-port-label',1041.5,s*113,7.7,6.6,0.44,dark)
    const opt=onCone(1052,180+s*5.1,0.83)
    crew.tube('navigation-optics',0.094,0.049,opt,coneAxis(180+s*5.1),iron)
  }
  const n=coneAxis(0)
  crew.tube('hatch-port-frame',5.3*inch,0.024,onCone(1054,0,0.74),n,dark)
  crew.tube('hatch-window',4.5*inch,0.030,onCone(1054,0,0.83),n,glass)
  crew.strut('hatch-handle',onCone(1045,6,1.46),onCone(1045,12,1.46),0.021,copper)
  for(let j=0;j<4;j++){
    const a=45+90*j
    patch('CM-antenna-recess',1032.6,a,9.9,6.0,0.40,iron)
    patch('CM-omni-antenna',1032.6,a,8.9,5.0,0.56,linen)
    patch('cover-fastener',1088.8,a,7.4,10.2,0.31,alloy)
    crew.tube('attachment-well',0.042,0.024,onCone(1089,a,0.52),coneAxis(a),carbon)
  }
}

const linen='#e4ddc8'
function reentry(heat:Assembly) {
  // News Reference P-200: two redundant six-engine systems, ten exits
  // in the aft compartment and two by the forward compartment.
  function orifice(x:number,t:number){
    const dir=coneAxis(t)
    heat.tube(x>1083?'CM-RCS-forward':'CM-RCS-aft',0.068,0.025,onCone(x,t,0.23),dir,iron,0.069,true,16)
    heat.tube('CM-RCS-mouth',0.049,0.041,onCone(x,t,0.21),dir,carbon,0.047,true,16)
    heat.strut('CM-RCS-engine',onCone(x,t,-0.46),step(onCone(x,t),dir,-0.246),0.054,alloy,false)
  }
  for(const s of sides) {
    orifice(1089.6,s*6.7)
    orifice(1023.1,s*3)
    for(const k of sides){
      orifice(1023,s*(42.7+3*k))
      orifice(1023,s*(90+3*k))
    }
  }
  // Four propellant columns in the CM's aft bay. The smaller tanks are
  // shown tangent to their mounting circle (fig. 2-7).
  for(const [ya,za,az] of [[54.8,32.96,30.95],[26.635,59.85,65.5],[-39.72,52.04,127.4],[-63.1,16.49,165.9]]) {
    heat.tube('CM-RCS-tank',0.156,0.492,station(1022.6,ya,za),axis(az+180),copper,0.156,false)
  }
}

function cabin(crew:Assembly) {
  // Three articulated couches, panel group, optical work area and
  // equipment bays. Pose follows the launch arrangement for readability.
  crew.tube('crew-floor',1.56,0.063,station(1025.3),Y,iron,1.56,false)
  for(const z of [-0.54,0.27])crew.strut('attenuator-beam',[-1.46,0.932,z],[1.46,0.932,z],0.047,alloy,false)
  for(const seat of [-1,0,1]){
    const x=seat*0.657
    crew.box('crew-couch',[0.532,0.084,0.78],[x,1.003,0.153],iron,false)
    crew.box('couch-backrest',[0.464,0.061,0.65],[x,1.071,0.16],linen,false)
    crew.box('couch-headrest',[0.366,0.111,0.234],[x,1.104,0.635],alloy,false)
    crew.box('couch-thigh',[0.51,0.068,0.45],[x,1.187,-0.38],silver,false).rotation.x=0.79
    crew.box('couch-leg',[0.433,0.079,0.464],[x,1.322,-0.731],linen,false).rotation.x=-0.13
    for(const s of sides){
      crew.strut('couch-tube',[x+s*0.248,0.987,-0.28],[x+s*0.248,1.064,0.71],0.025,alloy,false)
      crew.strut('couch-belt',[x+s*0.176,1.106,0.494],[x+s*0.044,1.116,-0.115],0.021,'#967950',false)
    }
  }
  crew.box('main-flight-panel',[1.59,0.181,0.43],[0,1.793,0.05],iron,false).rotation.x=0.12
  for(let j=-5;j<=5;j++){
    crew.tube('panel-gauge',0.050,0.023,[0.132*j,1.686,0.081],Y,j%3?dark:glass,0.05,false,12)
  }
  crew.box('DSKY',[0.244,0.062,0.275],[0.0,1.666,-0.097],alloy,false)
  crew.box('DSKY-readout',[0.194,0.034,0.112],[0,1.624,-0.037],'#315147',false)
  for(const s of sides){
    crew.box('side-equipment-bay',[0.28,0.50,1.03],[s*1.125,0.986,0.042],alloy,false)
    crew.strut('instrument-strut',[s*0.81,1.77,0.16],[s*1.07,1.206,0.11],0.038,silver,false)
    crew.box('storage-case',[0.52,0.274,0.37],[s*0.53,0.819,-1.09],silver,false)
    crew.strut('navigation-sighting-optics',[s*0.121,1.142,-0.956],[s*0.121,1.328,-1.326],0.056,iron,false)
  }
  crew.ring('parachute-shelf',0.384,0.773,station(1083.5),Y,iron,false)
  crew.lathe('CM-transfer-tunnel',[[0.379,height(1073)],[0.379,height(1095.7)]],
    [0,0,0],Y,alloy,false)
  for(let j=0;j<3;j++){
    const a=120*j+60
    const bag=crew.box('main-parachute-pack',[0.47,0.251,0.16],radial(1088.7,23,a),linen,false)
    bag.rotation.y=a*deg
    for(const s of sides)crew.box('pack-restraint',[0.029,0.259,0.165],
      step(radial(1088.7,23,a),axis(a+90),s*0.139),alloy,false).rotation.y=a*deg
  }
}

function probe(g:Assembly) {
  const col=height(1110.25)
  const collar:[number,number][]=[[20.2,1094],[20.2,1107.2],[21.3,1107.2],[21.3,1110.25],
    [16.62,1110.25],[16.62,1094]]
  g.lathe('CM-docking-ring',collar.map(([r,x])=>[r*inch,height(x)]),[0,0,0],Y,silver,true,48)
  g.tube('forward-hatch',15*inch,0.081,station(1095.7),Y,iron)
  for(let j=0;j<12;j++){
    const t=j*30+15
    g.box('automatic-docking-latch',[0.071,0.13,0.158],radial(1108,19.17,t),dark).rotation.y=t*deg
  }
  g.tube('docking-probe',0.078,0.65,[0,col+0.092,0],Y,alloy,0.051)
  g.tube('probe-piston',0.048,0.34,[0,col+0.458,0],Y,iron,0.048)
  g.tube('probe-head',0.125,0.126,[0,col+0.614,0],Y,silver,0.044)
  for(let j=0;j<3;j++){
    const a=j*120
    const base=radial(1107,16.96,a)
    g.strut('probe-support',base,[0,col+0.067,0],0.044,iron)
    g.strut('probe-pitch-arm',base,[0,col+0.554,0],0.027,alloy)
    g.strut('probe-shock-absorber',radial(1114.86,9.87,a),[0,col+0.36,0],0.037,copper)
    g.box('capture-latch',[0.043,0.074,0.041],radial(1134.45,4.08,a),iron).rotation.y=a*deg
  }
}

export function buildColumbia(c:Context) {
  const part=(name:string,offset:P)=>section(c,CSM_SCALE,name,offset)
  const crew=part('crew',[0,1.27,0])
  const heat=part('heatshield',[1.15,0.73,0.25])
  const docking=part('docking',[0,2.5,0.1])
  const service=part('service',[0.87,-0.28,-1.17])
  const propulsion=part('propulsion',[0,-1.56,0])
  const antenna=part('antenna',[-1.19,-0.72,-0.65])
  const jets=part('sm-rcs',[1.69,0,0.39])
  const equipment=part('equipment',[-1.09,0,1.04])
  command(crew,heat)
  cabin(crew)
  reentry(heat)
  probe(docking)
  buildServiceModule(service,propulsion,jets,equipment,antenna)
  return true
}
