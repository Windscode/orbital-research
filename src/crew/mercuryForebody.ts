import { Y, step, type Assembly, type P } from '../modelAssembly'
import { alloy, carbon, iron, nozzle, range, sides, silver, skin } from './structure'
import { flushPort, panel, polar, rad, turn } from './capsule'

export const inch=.0254
export const station=(z:number)=>(z-104.50)*inch
export const base=74.50*inch/2
const sphere=80*inch,shift=Math.sqrt(sphere**2-base**2)
const surface=(r:number)=>shift-Math.sqrt(sphere**2-r*r)
const rust='#9c6647',light='#cdc7b8',gold='#aa8748'

// SEDR 104-3, figs 1-3, 1-4 and 2-1. The impact skirt is folded
// between the pressure bulkhead and the ablative shield in orbit.
function forebody(g:Assembly){
  const profile=range(.001,base,23).map((r):[number,number]=>[r,surface(r)])
  g.lathe('MA6-heat-shield',profile,[0,0,0],Y,'#93553b',true,96)
  g.tube('centre-plug',.003,.003,[0,surface(0)+.0013,0],Y,rust)
  g.lathe('retention-ring',[[.883,-.009],[base,-.002],[base,.024],[.912,.036]],
    [0,0,0],Y,'#65574f',true,96)
  g.lathe('folded-impact-skirt',[[.711,-.043],[.764,-.071],[.818,-.034],[.845,-.019],[.79,.008],[.732,.004]],
    [0,0,0],Y,'#81776b',false,72)
  for(let i=0;i<24;i++){
    const a=i*turn/24
    panel(g,'skirt-restraint',[.052,.053,.121],a,.816,-.018,iron,false)
  }
}

function reaction(g:Assembly){
  // One half toroidal tank per independent peroxide circuit. This
  // drawing places the split and line routing schematically.
  const R=.589
  for(const [i,tag] of ['auto','manual'].entries()){
    const lo=i*Math.PI+.147,hi=(i+1)*Math.PI-.147,minor=i===0?.055:.049
    const at=(t:number)=>polar(t,R,-.051)
    skin(g,tag+'-peroxide',range(lo,hi,40),range(0,turn,16),(t,u)=>
      polar(t,R+minor*Math.sin(u),-.051+minor*Math.cos(u)),i===0?silver:gold,false)
    for(const t of [lo,hi])g.sphere('closed-tank-end',minor,at(t),i===0?silver:gold)
    for(let k=1;k<5;k++){
      const t=lo+k*(hi-lo)/5
      const clip=(a:number,u:number)=>polar(a,R+(minor+.001)*Math.sin(u),-.051+(minor+.001)*Math.cos(u))
      skin(g,'peroxide-clamp',[t-.037,t+.037],range(0,turn,16),clip,iron,false)
    }
    const s=i===0?1:-1
    const helium:P=[s*.215,1.042,-.135]
    const radius=(3*265/(4*Math.PI))**(1/3)*inch
    g.sphere('helium-supply',radius,helium,silver)
    g.tube('regulator',.035,.064,step(helium,Y,-radius-.033),Y,iron,.035,false)
    const path:P[]=[step(helium,Y,-radius-.064),[s*.383,.816,-.122],[s*.504,.216,-.079],at(lo+.63)]
    path.slice(1).forEach((p,i)=>g.strut('feed-line',path[i],p,.009,alloy,false))
  }
  // Two opposite groups near the rim, with discrete and proportional
  // channels at each station. Exhaust directions are indicative only.
  for(const s of sides){
    const a=s*Math.PI/2
    for(const k of [-1,0,1]){
      const t=a+k*.061,exit=polar(t,.969,.013)
      flushPort(g,(k?'auto':'manual')+'-roll',exit,polar(t,.552,0,s*.835),k<0?.016:.021,.058,carbon)
    }
  }
}

function retro(g:Assembly) {
  const plate=station(85.69),end=station(77.50),upper=station(94.01)
  const r=32.45*inch/2
  g.lathe('retropack',[[.147,plate+.042],[r-.023,plate],[r,plate+.037],
    [r,upper],[.437,surface(.437)],[.381,surface(.381)-.009]],
    [0,0,0],Y,light,true,72)
  g.tube('rocket-plate',r-.028,.026,[0,plate+.012,0],Y,'#a19a8c',r-.028,true,64)
  g.tube('strap-hub',.064,.144,[0,plate-.057,0],Y,iron,.068)
  g.tube('centre-fastener',.034,.105,[0,end+.0525,0],Y,silver)
  for(let j=0;j<3;j++){
    const a=rad(-60+120*j),t=a+Math.PI/3
    const axis=polar(a,.215,-.9766),p=polar(a,.253,plate-.121)
    g.tube('retro-motor',.109,.203,polar(a,.214,plate+.139),axis,iron,.117,false,32)
    g.tube('retro-base',.117,.024,polar(a,.229,plate-.003),axis,silver,.124)
    const profile:[number,number][]=[[.027,-.119],[.022,-.095],[.053,-.033],[.066,0],[.061,0],[.034,-.061]]
    g.lathe('retro-bell',profile,p,axis,iron,false,32)
    // Before retrofire the nozzle covers are intact. Their station
    // and profile follow the three-orbit manual, section VIII.
    g.lathe('retro-cover',[[.103,-.108],[.109,-.026],[.094,.006],[.056,.023],[.004,.028]],
      p,axis,'#d2cabb',true,32)
    g.tube('cover-cap',.008,.011,step(p,axis,.023),axis,light)
    const sm=polar(t,.328,plate-.111)
    nozzle(g,'posigrade',sm,polar(t,.082,-.997),.045,.117,rust,24,1)
    g.tube('posigrade-case',.043,.202,polar(t,.309,plate+.104),polar(t,.082,-.997),alloy,.046,false)
    const az=rad(22+120*j)
    const route=[[.033,end+.017],[.136,plate-.078],[r+.003,plate+.017],[r+.017,surface(.444)-.023],
      [.586,surface(.586)-.015],[.762,surface(.762)-.016],[.922,surface(.922)-.013],[.951,.046]]
    const v=(i:number,u:number)=>polar(az,route[i][0],route[i][1],u*.022)
    const straps=route.slice(1).map((_,i)=>[v(i,-1),v(i,1),v(i+1,1),v(i+1,-1)])
    g.patches('retention-strap',straps,'#9e7853')
    route.slice(1).forEach((_,i)=>g.strut('strap-bundle',v(i,.83),v(i+1,.83),.008,carbon))
    panel(g,'strap-anchor',[.092,.117,.037],az,.934,.05,alloy).rotateX(-.31)
    g.tube('strap-lock',.024,.025,polar(az,.953,.036),polar(az,1,.315),iron)
    g.strut('strap-link',polar(az,.022,end+.017),polar(az,.085,end+.049),.011,alloy)
  }
}

export function mercuryForebody(shield:Assembly,pack:Assembly,jets:Assembly){
  forebody(shield)
  reaction(jets)
  retro(pack)
}
