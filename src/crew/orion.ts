import { Y, step, vec, type Assembly, type Context, type P } from '../modelAssembly'
import { alloy, at, carbon, glass, iron, range, section, sides, silver, white } from './structure'
import { aperture, panel, polar, rad, turn } from './capsule'
import { buildESM, scale } from './orionService'

// Integrity, Artemis II. Axial datum at the bottom centre of the Avcoat
// heat shield. +Y points to the docking hatch, +Z to the side hatch.
// Nominal widths and heights come from NASA Orion by the Numbers (2026).
const titanium='#a4adba', dark='#2d343e', graphite='#383b42'
const ivory='#f1efe7', pewter='#a9b2b6'
const cone=[[.42,2.485],[.54,2.443],[2.60,1.338],[2.73,1.278]]
const radius=(y:number)=>at(cone,y,1)

function shield(g:Assembly){
  // 186 billets of Avcoat. Concentric rows are an area/count proxy, not
  // a recovered manufacturing pattern. The gaps reveal the substrate.
  const h=(r:number)=>.34*(r/2.5)**2
  const points=range(.015,2.5,20).map((r):[number,number]=>[r,h(r)+.028])
  g.lathe('heat-shield-carrier',[...points,[2.50,.417],[2.475,.446],[2.292,.446]], [0,0,0],Y,iron,true,96)
  g.tube('Avcoat-block',.158,.037,[0,.0185,0],Y,'#bfbab3',.158,true,40)
  const tones=['#c5c0b6','#b2b0ac','#aaa9a6','#d8d6ce']
  const rings=[6,13,19,26,33,40,48]
  let inner=.164
  for(const [j,n] of rings.entries()){
    const outer=(j+1)*2.336/7+.164
    for(let i=0;i<n;i++){
      const a=(i+j*.37)*turn/n
      const us=range(a+.0025,a+turn/n-.0025,4)
      const face=(i:number,r:number)=>polar(us[i],r,h(r))
      const top=outer-.004
      g.patches('Avcoat-block',us.slice(1).map((_,k)=>[face(k,inner),face(k+1,inner),face(k+1,top),face(k,top)]),tones[(i+2*j)%tones.length])
    }
    inner=outer+.004
  }
  g.lathe('heat-shield-shoulder',[[2.48,.337],[2.5,.35],[2.5,.397],[2.487,.412]],[0,0,0],Y,'#626366',true,96)
}

function backshell(g:Assembly){
  // The visual grid of aluminized tiles follows the conical radius.
  // Variable pitch, visible metallic seams, schematic blanket shading.
  const tones=['#8b95a3','#626f80','#84929f','#afb8c0','#667381','#97a6b2']
  const facets:P[][][]=tones.map(()=>[])
  g.lathe('backshell-liner',cone.map(([h,r])=>[r-.012,h]),[0,0,0],Y,dark,true,96)
  for(let j=0;j<13;j++){
    const n=124-4*j
    for(let i=0;i<n;i++){
      const at=(u:number,k:number)=>{
        const y=.42+(2.73-.42)*(j+k)/13
        return polar(turn*(i+.25*(j%2)+u)/n,radius(y),y)
      }
      const shade=Math.floor(15+4*Math.sin(6*turn*i/n)+1.1*Math.cos(j*.45))%tones.length
      facets[shade].push([at(.012,.013),at(.988,.013),at(.988,.987),at(.012,.987)])
    }
  }
  facets.forEach((polys,j)=>g.patches('back-shell-tiles',polys,tones[j]))
  g.lathe('back-shell-foot',[[2.485,.42],[2.471,.497],[2.44,.561]], [0,0,0],Y,silver,true,96)
  for(let j=0;j<12;j++){
    const angle=(j+.5)*turn/12
    g.strut('backshell-joint',polar(angle,2.453,.54),polar(angle,1.283,2.73),.011,'#d2d6db')
  }
  // Seven pressure-vessel weldments. The aft pan and ring form the
  // pressure boundary above the thermal shield. Upper cone in 3 sectors.
  g.tube('aft-bulkhead',1.81,.151,[0,.492,0],Y,titanium,2.015,false,60)
  g.lathe('pressure-barrel',[[2.015,.568],[2.015,.939]], [0,0,0],Y,'#cbb16d',false,60)
  for(let i=0;i<3;i++){
    const a=range((i/3)*turn,(i+1)*turn/3-.003,21)
    g.patches('pressure-cone',a.slice(1).map((u,k)=>[
      polar(u,2.015,.939),polar(a[k],2.015,.939),polar(a[k],1.122,2.543),polar(u,1.122,2.543)
    ]),i===0?alloy:'#b7b6aa',false)
  }
  g.ring('forward-bulkhead',.506,1.122,[0,2.543,0],Y,silver,false)
  g.lathe('pressure-tunnel',[[.506,2.543],[.506,3.307]],[0,0,0],Y,titanium,false,48)
}

function cutouts(g:Assembly){
  // Clocking from the overhead window diagram in the Artemis II
  // Preliminary Lunar Science Report, Fig. 3.4. Clockwise from hatch.
  const port=(a:number,y:number,length:number,width:number,color:string,offset:number,name:string)=>{
    const h=(a:number,f:number)=>polar(a,radius(f)+offset,f)
    const lo=y-length/2,hi=y+length/2,t=width/(radius(y)*2)
    const angles=range(a-t,a+t,8)
    g.patches(name,angles.slice(1).map((u,i)=>[h(angles[i],lo),h(u,lo),h(u,hi),h(angles[i],hi)]),color)
  }
  port(0,1.331,1.20,1.12,carbon,.022,'side-hatch-seal')
  port(0,1.331,1.122,1.044,'#96a3ad',.041,'side-hatch')
  for(let j=0;j<3;j++)port(0,.972+j*.37,.018,1.043,iron,.049,'hatch-joint')
  for(const s of sides){
    const a=rad(16*s)
    g.strut('hatch-edge',polar(a,radius(.80)+.042,.80),polar(a,radius(1.873)+.042,1.873),.026,alloy)
  }
  const normal=vec([0,.536,1]).normalize().toArray()
  g.tube('side-hatch-window',.146,.059,polar(0,radius(1.484)+.078,1.484),normal,glass)
  g.ring('side-window-frame',.125,.173,polar(0,radius(1.484)+.12,1.484),normal,carbon)
  g.strut('hatch-release',polar(0,radius(1.055)+.084,1.055,.155),polar(0,radius(1.055)+.084,1.055,.368),.034,dark)
  for(const [j,deg] of [-137,-105,-75,-43].entries()){
    const a=rad(deg)
    const central=j===1||j===2
    const w=central?.585:.399,y=central?1.937:1.782,h=central?.289:.197
    port(a,y,h+.154,w+.143,silver,.013,'viewport-rim')
    port(a,y,h+.114,w+.11,dark,.024,'viewport-seal')
    port(a,y,h,w,'#925d34',.035,'forward-window-'+(j+1))
    port(a,y+.052,h*.39,w-.045,'#bd9459',.043,'solar-window-coating')
  }
  for(const t of [-120,-60,60,120]){
    port(rad(t),1.167,.248,.334,'#d0d5da',.02,'CM-phased-array')
    port(rad(t),1.167,.209,.278,'#6c7584',.034,'CM-antenna-cover')
  }
}

function returnJets(g:Assembly){
  // Two redundant CM strings. Positive/negative control in each axis.
  // A historical controls diagram is used for distribution, not surveyed
  // jet angles on the flown Artemis II vehicle.
  for(const sign of sides){
    for(const [name,deg,y] of [['roll',-90+sign*62,1.01],['pitch',sign<0?-90:90,sign<0?.875:2.346],
      ['yaw',sign<0?180:0,.629]] as const){
      const a=rad(deg)
      for(const bank of sides){
        const exit=polar(a,radius(y)+.061,y,bank*.119)
        const n=vec(polar(a,name==='roll'?.48:.91,.40,name==='roll'?sign*.778:0)).normalize().toArray()
        g.tube('CM-RCS-housing',.108,.15,step(exit,n,-.10),n,iron,.098)
        aperture(g,'CM-'+name+'-jet',exit,n,.081,.091,dark)
      }
    }
  }
}

function recovery(g:Assembly,cam:Assembly){
  g.lathe('forward-bay-cover',[[1.279,2.72],[1.238,2.84],[1.016,3.248],[.94,3.326],[.544,3.33]],
    [0,0,0],Y,pewter,true,64)
  g.lathe('forward-bay-seal',[[1.287,2.715],[1.28,2.748],[1.252,2.792]],[0,0,0],Y,dark,true,64)
  g.ring('tunnel-ring',.451,.592,[0,3.341,0],Y,silver)
  g.tube('docking-hatch',.459,.038,[0,3.301,0],Y,'#cbc9c1')
  g.tube('docking-hatch-window',.119,.02,[0,3.338,0],Y,glass)
  g.ring('docking-window-edge',.115,.148,[0,3.35,0],Y,carbon)
  for(let k=0;k<12;k++){
    const a=k*Math.PI/6
    panel(g,'tunnel-latch',[.063,.018,.077],a,.519,3.34,iron)
  }
  for(let k=0;k<3;k++){
    const a=k*turn/3
    panel(g,'main-chute-pack',[.568,.324,.398],a,.846,2.781,ivory,false)
    panel(g,'pilot-chute-pack',[.208,.195,.24],a,.796,3.048,'#b39a73',false)
    g.tube('cover-chute-pack',.132,.274,polar(a+.764,.819,2.995),Y,titanium,.132,false)
  }
  for(const s of sides){
    g.tube('drogue-pack',.196,.404,polar(s*Math.PI/2,.846,2.812),Y,iron,.196,false)
    for(const b of sides){
      const a=rad((b===1?-90:90)+s*59)
      panel(g,'LAS-release',[.19,.216,.117],a,1.122,2.997,dark)
      panel(g,'release-slot',[.106,.073,.094],a,1.173,2.985,silver)
    }
  }
  for(const [a,label] of [[rad(112),'OpNav'],[rad(92),'CMA-camera']] as const){
    panel(cam,label+'-cover',[.217,.215,.238],a,2.469,-.159,white)
    cam.tube(label,.081,.134,polar(a,2.608,-.159),polar(a,1,0),dark)
    cam.tube(label+'-optic',.066,.022,polar(a,2.685,-.159),polar(a,1,0),glass)
  }
  cam.tube('docking-camera',.079,.075,[.754,3.305,0],Y,iron)
  cam.tube('docking-camera-optic',.061,.009,[.754,3.344,0],Y,glass)
}

// Looking in through the side hatch, commander and pilot are on the left
// and the two mission specialists on the right (Artemis II guide, p. 81).
function cockpit(g:Assembly){
  for(const s of sides){
    g.box('backbone-longeron',[3.29,.094,.076],[0,.61,.745*s],iron,false)
    g.box('backbone-beam',[.076,.105,2.79],[.947*s,.61,0],iron,false)
    g.box('seat-crossbeam',[.069,.14,1.819],[1.499*s,.657,0],alloy,false)
    for(const k of [-1,0,1])g.box('floor-locker',[.608,.233,.467],[s*.51,.66,k*.504],pewter,false)
    for(const b of sides) {
      const z=.477*b
      const couch=g.box('crew-couch',[.782,.131,.507],[1.04*s,.911,z],'#394760',false)
      couch.rotation.z=.226*s
      const head=g.box('seat-headrest',[.253,.21,.404],[1.514*s,1.051,z],iron,false)
      head.rotation.z=.226*s
      g.box('seat-pan',[.308,.16,.5],[.531*s,.826,z],pewter,false)
      g.box('foot-pan',[.134,.248,.472],[.172*s,1.359,z],iron,false)
      for(const edge of sides){
        const w=z+edge*.247
        g.strut('seat-frame',[1.594*s,.902,w],[.465*s,.74,w],.031,alloy,false)
        g.strut('seat-strut',[1.47*s,.676,w],[1.459*s,.967,w],.034,iron,false)
        g.strut('leg-support',[.485*s,.815,w],[.236*s,1.359,w],.031,titanium,false)
        g.strut('footplate-attachment',[.236*s,1.359,w],[.155*s,1.359,w],.022,silver,false)
        g.strut('armrest-post',[.804*s,.777,w],[.766*s,1.074,w],.035,pewter,false)
        g.box('arm-pad',[.412,.079,.103],[.805*s,1.089,w],carbon,false)
      }
      g.strut('restraint',[1.359*s,1.054,z-.18],[.718*s,.948,z+.18],.025,'#c8793b',false)
      if(s<0){
        g.strut('rotational-controller',[-.683,1.112,z+.238],[-.62,1.249,z+.238],.052,graphite,false)
        g.strut('cursor-controller',[-.683,1.112,z-.238],[-.62,1.227,z-.238],.046,alloy,false)
      }
    }
  }
  // Panel faces the recumbent pilots. Three displays, not one duplicated
  // per seat. The middle display is shared.
  g.box('instrument-panel',[.49,.148,1.64],[-.672,1.851,0],iron,false)
  for(let i=-1;i<=1;i++){
    g.box('display-unit',[.382,.062,.433],[-.682,1.778,i*.479],pewter,false)
    g.box('instrument-screen',[.327,.022,.372],[-.682,1.742,i*.479],glass,false)
    g.box('display-label-bar',[.019,.009,.311],[-.809,1.727,i*.479],'#5e98ab',false)
  }
  for(const s of sides){
    g.strut('instrument-support',[-.69,1.898,.785*s],[-1.006,1.875,.894*s],.044,alloy,false)
    g.strut('instrument-stay',[-1.006,1.875,.894*s],[-1.318,.589,.968*s],.035,alloy,false)
    g.strut('instrument-stay',[-1.006,1.875,.894*s],[-.336,.609,.964*s],.029,alloy,false)
    g.strut('display-base',[-1.51,.608,.977*s],[-.098,.608,.951*s],.042,iron,false)
    g.strut('equipment-post',[.105,.599,1.465*s],[.105,.81,1.465*s],.071,titanium,false)
    g.strut('equipment-rib',[.105,.599,1.465*s],[.105,.599,.732*s],.051,iron,false)
    g.box('translational-controller',[.143,.176,.12],[-.58,1.725,.769*s],graphite,false)
    g.box('ECLSS-equipment',[.468,.446,.426],[.152,1.02,-1.463*s],silver,false)
  }
}

export function buildIntegrity(c:Context){
  const part=(id:string,d:P)=>section(c,scale,id,d)
  const cameras=part('cameras',[1.02,.115,1.1])
  buildESM(c,cameras)
  const shell=part('crew',[0,1.28,0])
  backshell(shell)
  cutouts(shell)
  returnJets(shell)
  shield(part('heatshield',[0,.453,0]))
  recovery(part('docking',[0,2.05,0]),cameras)
  cockpit(part('cabin',[-1.336,.861,.744]))
  return true
}
