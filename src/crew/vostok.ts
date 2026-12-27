import { Y, step, type Assembly, type Context, type P } from '../modelAssembly'
import { alloy, bronze, carbon, glass, iron, range, section, sides, silver, skin, white } from './structure'
import { aperture, panel, polar, rad, turn } from './capsule'
import { descentShell, instruments, lifeSupport } from './vostokSA'

export function buildVostok(c:Context) {
  const make=(id:string,dir:P)=>section(c,1.31,id,dir)
  const heat=make('heatshield',[-1.9,1.25,0])
  const crew=make('crew',[.3,2.7,-.4])
  const optics=make('vzor',[-.35,.82,1.98])
  descentShell(heat,crew,optics)
  lifeSupport(make('recovery',[2.16,1,.1]))
  instruments(make('avionics',[1.55,.4,1.55]),optics)
  equipment(make('service',[-1.27,-1.8,.55]))
  gasRing(make('tanks',[-1.99,-.38,-1.54]))
  brake(make('propulsion',[.6,-2.31,-1.45]))
  orientation(make('attitude',[2.02,-1.33,.12]))
  radio(make('antenna',[-1.33,-.28,1.63]))
  return true
}

const green='#354f46', shade='#253b36', bottle='#365e4d'
const origin:P=[0,0,0],aft:P=[0,-1,0]

// The two frusta meet at the 2.43 m service shell. Outside the shell the
// ring is rounded to 2.50 m, the body diameter in Chertok's memoir.
// The bowl follows the underside of the descent module instead of ending
// in a flat bulkhead that would cut through the heat shield.
function equipment(g:Assembly) {
  const seat=range(.003,Math.sqrt(1.153**2-.9**2),18)
    .map((r):[number,number]=>[r,-Math.sqrt(1.153**2-r*r)])
  g.lathe('concave-bulkhead',seat,origin,Y,iron,true,64)
  g.lathe('equipment-shell',[[.488,-2.80],[1.215,-1.98],[.721,-.9]],origin,Y,green,true,80)
  g.lathe('separation-ring',[[.702,-.912],[.739,-.912],[.744,-.889],[.706,-.881]],origin,Y,silver,true,64)
  g.lathe('flange',[[1.19,-2.004],[1.246,-2.004],[1.246,-1.954],[1.2,-1.954]],origin,Y,alloy,true,80)
  g.lathe('flange-lip',[[1.22,-1.99],[1.25,-1.99],[1.25,-1.982],[1.22,-1.982]],origin,Y,carbon,true,80)
  g.lathe('engine-bay',[[.488,-2.80],[.461,-2.80],[.461,-2.045],[.001,-2.045]],origin,Y,iron,true,64)
  g.lathe('instrument-shelf',[[.743,-1.916],[1.071,-1.916],[1.071,-1.873],[.743,-1.873]],origin,Y,silver,false)
  for(let i=0;i<12;i++){
    const a=i*turn/12
    panel(g,i%2?'battery':'sequencer',[.338,.282,.182],a,.825,-1.732,
      i%2?iron:alloy,false)
    panel(g,'unit-connector',[.119,.067,.027],a,.922,-1.765,bronze,false)
  }
  // Louver segments and hinge roots wrap the tapered aft radiator.
  const span=turn/24
  for(let i=0;i<24;i++){
    const a=span*i
    g.strut('radiator-rail',polar(a,.5,-2.797),polar(a,1.213,-2.001),.012,alloy)
    const blade=(f:number,t:number,bias:number):P=>polar(a+span*f,.5+.716*t+bias,-2.79+.788*t)
    const rows:P[][]=[]
    for(let j=0;j<13;j++){
      const lo=j/13,hi=(j+.93)/13
      rows.push([blade(.08,lo,.004),blade(.92,lo,.004),blade(.92,hi,.014),blade(.08,hi,.014)])
    }
    skin(g,'radiator-base',range(a+.005,a+span-.005,4),[0,1],(v,j)=>polar(v,.5+.716*j,-2.79+.788*j),carbon)
    g.patches('radiator-louvres',rows,i%3?'#697276':'#768082')
    panel(g,'seam-lug',[.044,.078,.033],a,1.231,-1.98,silver)
  }
  for(let i=0;i<4;i++){
    const a=(i+.5)*turn/4
    skin(g,'tension-strap',[a-.021,a+.021],range(rad(-51),rad(-25.5),8),
      (u,v)=>polar(u,1.159*Math.cos(v),1.159*Math.sin(v)),silver)
    panel(g,'strap-clasp',[.114,.082,.057],a,1.021,-.523,alloy).rotateX(.468)
    g.strut('separation-link',polar(a,.749,-.886),polar(a,.875,-1.212),.018,silver)
    const mid=polar(a,1.062,-1.621),n=polar(a,.91,.416)
    g.tube('access-dome',.152,.049,mid,n,shade,.149)
    g.ring('access-bezel',.131,.152,step(mid,n,.025),n,silver)
    g.tube('connector-plate',.119,.053,mid,n,iron,.119)
    for(let j=0;j<7;j++){
      const u=j*turn/7,offset=.092*Math.cos(u)
      const to=polar(a,1.096-.04*Math.sin(u),-1.604+offset,.092*Math.sin(u))
      const from=polar(a,1.059,-1.292,.021*(j-3))
      g.strut('umbilical',from,to,.009,j%2?white:bronze)
    }
    panel(g,'bundle-cover',[.184,.087,.078],a,1.038,-1.283,alloy)
  }
}

// The published total includes attitude gas and life support. Neither
// a colour nor a specific socket is assigned to either gas here.
function gasRing(g:Assembly) {
  g.lathe('bottle-rack',[[.856,-1.211],[1.123,-1.211],[1.123,-1.25],[.869,-1.25]],origin,Y,green,true,64)
  for(let i=0;i<16;i++){
    const a=(i+.5)*turn/16,n=polar(a,1,0),c=polar(a,1.042,-1.012)
    g.sphere('pressure-bottle',.181,c,bottle,true)
    for(const axis of [n,Y])
      g.lathe('bottle-band',[[.183,-.009],[.187,-.009],[.187,.009],[.183,.009]],c,axis,silver,true,40)
    g.tube('gas-line-coupling',.029,.037,step(c,n,.201),n,iron,.025,true,12)
    g.tube('valve-cap',.016,.011,step(c,n,.224),n,bronze,.016,true,8)
    g.tube('bottle-foot',.054,.033,step(c,aft,.198),Y,silver,.053)
  }
}

// S5.4 / TDU-1. The 8D66 data in Matveev & Semenov §2.5 constrain
// the axial chamber and exit geometry. This shared-unit source describes
// Zenit, so internal placement is a diagram, not a 3KA acceptance drawing.
function brake(g:Assembly) {
  const lip:P=[0,-3.15,0]
  const wall:[number,number][]=[[.027,-.42],[.03,-.392],[.051,-.332],[.087,-.226],
    [.116,-.110],[.131,-.028],[.1345,0]]
  g.lathe('TDU-1-bell',wall,lip,aft,'#3e3938',true,48)
  g.lathe('TDU-wall',wall.map(([r,h])=>[r+.005,h]),lip,aft,'#935744',true,48)
  g.ring('TDU-lip',.1345,.1395,lip,aft,alloy)
  g.tube('preignition-seal',.134,.003,[0,-3.143,0],Y,alloy)
  g.tube('seal-valve',.019,.004,[0,-3.146,0],Y,bronze,.019,true,12)
  g.lathe('TDU-chamber',[[.027,-2.73],[.0725,-2.65],[.0725,-2.483],[.06,-2.45]],
    origin,Y,'#99513e',false,40)
  g.tube('chamber-head',.0725,.021,[0,-2.452,0],Y,silver,.068,false)
  for(let j=0;j<2;j++){
    const y=j===0?-2.199:-2.490
    const surface=range(-Math.PI,Math.PI,24).map((u):[number,number]=>[.308+.14*Math.cos(u),y+.14*Math.sin(u)])
    g.lathe('TDU-toroid',surface,origin,Y,j===0?alloy:green,false,48)
    g.lathe('tank-girth',[[.449,y-.013],[.449,y+.013]],origin,Y,silver,false,48)
    const a=rad(45+j*180)
    const p=polar(a,.299,-2.744)
    g.sphere('TDU-pressurant',.091,p,silver)
    g.tube('TDU-valve',.022,.03,step(p,aft,.107),Y,bronze,.022,false)
    g.strut('TDU-pipe',polar(a,.299,-2.856),polar(a,.187,-2.856),.009,bronze,false)
    g.strut('TDU-elbow',polar(a,.187,-2.856),polar(a,.116,-2.735),.009,bronze,false)
  }
  g.tube('TDU-hub',.141,.256,[0,-2.292,0],Y,iron,.126,false)
  g.lathe('retro-blanket',[[.16,-3.148],[.226,-3.084],[.442,-2.812],[.46,-2.80]],origin,Y,shade,true,40)
  g.lathe('exit-bezel',[[.14,-3.142],[.14,-3.149],[.16,-3.149],[.182,-3.123]],origin,Y,silver,true,40)
  // Two pitch, two yaw and four roll outlets during the burn only.
  for(let i=0;i<4;i++){
    const a=i*turn/4,n=polar(a,1,0),t=polar(a,0,0,i%2===0?-1:1)
    panel(g,'vernier-pack',[.107,.089,.081],a,.397,-2.88,iron)
    aperture(g,i%2===0?'TDU-pitch':'TDU-yaw',polar(a,.476,-2.88),n,.026,.048,silver)
    aperture(g,'TDU-roll',step(polar(a,.401,-2.88),t,.084),t,.019,.048,silver)
    g.strut('cone-bead',polar(a+Math.PI/4,.183,-3.134),polar(a+Math.PI/4,.441,-2.813),.004,alloy)
  }
}

// Each circuit has four radial outlets and opposed tangential pairs.
// Clocking and grouping are illustrative. These are independent of the
// turbine exhaust used to maintain orientation during the retro burn.
function orientation(g:Assembly){
  for(let i=0;i<4;i++){
    const a=i*turn/4,n=polar(a,1,0),t=polar(a,0,0,i%2===0?-1:1)
    panel(g,'attitude-housing',[.157,.246,.179],a,1.16,-1.781,green)
    panel(g,'jet-plate',[.169,.214,.023],a,1.25,-1.781,silver)
    for(const sign of sides){
      const y=-1.781+.052*sign
      const name=sign===1?'primary-cold':'backup-cold'
      aperture(g,name,polar(a,1.302,y),n,.025,.049,iron)
      aperture(g,name,step(polar(a,1.216,y),t,.128),t,.024,.055,alloy)
    }
    g.strut('attitude-line',polar(a,1.16,-1.66),polar(a,1.09,-1.246),.012,iron)
    g.strut('attitude-brace',polar(a,1.077,-1.619),polar(a,1.196,-1.669),.021,silver)
    const b=a+rad(24),axis=polar(b,1,0)
    panel(g,'sun-head',[.101,.105,.146],b,1.254,-1.94,alloy)
    g.tube('sun-sensor',.049,.057,polar(b,1.35,-1.94),axis,iron,.051)
    g.tube('sensor-glazing',.039,.005,polar(b,1.381,-1.94),axis,glass)
  }
}

// Keldysh Institute preprint No. 15 (2025), fig. 3. The folded elements
// and deployed tape lengths are read from illustrations, not RF data.
function radio(g:Assembly){
  g.lathe('pole-base',[[.29,1.107],[.229,1.174],[.152,1.219],[.03,1.219]],origin,Y,iron,true,40)
  g.lathe('pole-band',[[.266,1.127],[.25,1.147]],origin,Y,silver,true,40)
  g.tube('VHF-mast',.023,.206,[0,1.287,0],Y,alloy,.012)
  g.strut('VHF-dipole',[-.169,1.348,0],[.169,1.348,0],.011,silver)
  for(let i=0;i<4;i++) {
    const a=rad(45+i*90),n=polar(a,1,0)
    // Two parallel legs and a rounded tip. Each leg terminates on
    // the local spherical or conical surface at a different height.
    for(const front of [true,false]){
      const r=front?.604:.793,sign=front?1:-1,y=front?1.72:-3.402
      const name=front?'command':'Tral'
      for(const q of sides){
        const j=r+q*.059,base=front?Math.sqrt(1.15**2-j*j):-2.79+(j-.5)*.788/.716
        const p=polar(a,j,base)
        g.tube(name+'-feed',.026,.056,p,Y,iron,.026,true,12)
        g.strut(name+'-leg',p,polar(a,j,y),.008,silver)
      }
      skin(g,name+'-loop',range(0,Math.PI,12),range(0,turn,7),(u,v)=>{
        const rho=.059+.008*Math.sin(v)
        return polar(a,r+rho*Math.cos(u),y+sign*rho*Math.sin(u),.008*Math.cos(v))
      },silver)
    }
    const phase=a+rad(18)
    panel(g,'tape-root',[.132,.175,.204],phase,1.063,-1.525,alloy)
    panel(g,'tape-housing',[.119,.13,.105],phase,1.172,-1.525,iron)
    const angle=(i%2===0?1:-1)*rad(33)
    const p=polar(phase,1.217,-1.525),dir=polar(phase,Math.cos(angle),Math.sin(angle))
    g.strut('aerial-joint',p,step(p,dir,.169),.025,alloy)
    const curved=polar(phase,-Math.sin(angle),Math.cos(angle))
    skin(g,'Zarya-element',[-1,-.5,0,.5,1],[.127,2.507],(t,h)=>{
      const strip=step(step(p,dir,h),polar(phase,0,0,1),t*.019)
      return step(strip,curved,.011*t*t)
    },silver)
    if(i%2===0){
      const from=polar(a,.206,-3.098),to=polar(a,.832,-4.934)
      g.tube('signal-feed',.037,.114,from,n,iron,.029,true,12)
      g.strut('Signal-whip',from,to,.009,alloy)
    }
  }
}
