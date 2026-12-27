import * as THREE from 'three'
import { Part, Y, X, zero } from '../modelDetail'
import { type P, step, vec } from '../modelAssembly'
import { alloy, bronze, carbon, iron, sides, silver, white } from './structure'
import { polar, rad, turn } from './capsule'

const PAO='#313638', warmFoil='#bea98c'
const stern=(tm:boolean)=>tm?1.36:1.35

export function aftSection(g:Part,engine:Part,tm:boolean) {
  const r=stern(tm)
  const radiators=g.add('PAO-radiators',white)
  radiators.lathe([[r,-3.535],[1.103,-3.081],[1.103,-2.202]])
  const skirt=g.add('aft-ring',iron)
  skirt.band(-3.60,-3.535,1.256,r,56)
  skirt.lathe([[1.259,-3.549],[1.174,-3.356],[.347,-3.356],[.347,-3.284]],zero,Y,56)
  const ring=g.add('radiator-straps',alloy)
  for(const y of [-3.076,-2.216])ring.band(y-.012,y+.009,1.096,1.111)
  const skin=g.add('service-wrap',tm?'#404942':PAO)
  skin.lathe([[1.108,-2.204],[1.086,-2.17],[1.077,-1.574],[1.121,-1.315],
    [1.12,-1.144],[1.076,-1.10],[1.038,-1.10]])
  const body=g.add('PO-vessel','#8a8e8f',true)
  body.lathe([[.012,-2.471],[.612,-2.447],[.991,-2.342],[1.056,-2.251],
    [1.055,-1.769],[.975,-1.713],[.521,-1.64],[.015,-1.623]],zero,Y,36)
  const truss=g.add('transfer-truss',silver,true)
  for(let k=0;k<12;k++){
    const a=k*turn/12
    truss.tube(polar(a,1.03,-1.113),polar(a+turn/24,.957,-1.721),.021,.021,8)
    truss.tube(polar(a,1.03,-1.113),polar(a-turn/24,.957,-1.721),.021,.021,8)
    const fin=g.add('radiator-ribs',silver)
    fin.tube(polar(a,1.103,-3.078),polar(a,1.103,-2.212),.006,.006,6)
    fin.tube(polar(a,1.103,-3.083),polar(a,r,-3.535),.006,.006,6)
    g.add('insulation-joins',iron).tube(polar(a,1.08,-2.16),polar(a,1.08,-1.57),.007,.007,6)
    ring.box(polar(a,1.292,-3.41),[.05,.059,.045],a,.492)
    if(k%3!==0)continue
    ring.box(polar(a,1.109,-2.518),[.108,.213,.052],a)
    g.add('vent',iron).box(polar(a,1.146,-2.56),[.081,.094,.034],a)
  }
  const frame=g.add('joint-band',alloy)
  frame.band(-1.159,-1.112,1.098,1.137)
  frame.band(-1.562,-1.536,1.064,1.098)
  for(const s of sides){
    const pipe=g.add('service-lines',warmFoil)
    const cable:P[]=[[s*.441,-1.194,1.023],[s*.371,-1.38,1.074],[s*.168,-1.62,1.078],
      [s*.109,-1.845,1.106],[s*.109,-2.23,1.113]]
    pipe.cable(cable,.027)
    frame.box([s*.426,-1.206,1.04],[.136,.138,.063],s*.31)
    ring.box([s*.561,-2.233, .971],[.108,.189,.071],s*.52)
  }
  if(!tm){
    // Instrument feed-through and a segmented cable cover on the
    // periscope meridian. The orbital assembly remains connected.
    g.add('conduit',alloy).box([-.186,-2.68,1.099],[.122,.901,.042])
    for(let i=0;i<12;i++)
      radiators.box([-.186,-3.08+i*.073,1.129],[.116,.058,.023])
    g.add('box-on-PO',iron).box([0,-2.07,1.12],[.32,.405,.13])
  }
  // The main orbit correction engine is recessed into the service base.
  engine.add('SKD-bell',bronze).lathe([[.288,-3.558],[.241,-3.424],[.162,-3.276],
    [.078,-3.144],[.057,-3.081],[.064,-3.021]],zero,Y,36)
  engine.add('SKD-interior',carbon).lathe([[.278,-3.555],[.232,-3.42],[.152,-3.274],
    [.068,-3.14],[.047,-3.079],[.051,-3.018]],zero,Y,36)
  engine.add('exit-lip',silver).band(-3.566,-3.541,.277,.294,36)
  engine.add('throat',iron).disc(-3.022,.015,.055)
  if(tm)return
  const chamber=engine.add('SKD-body','#855444',true)
  chamber.lathe([[.064,-3.029],[.112,-2.977],[.125,-2.727],[.112,-2.622],[.01,-2.577]])
  const pipe=engine.add('tank-feed',silver,true)
  const cradle=engine.add('engine-cradle',alloy,true)
  cradle.band(-3.351,-3.323,.939,1.045,40)
  cradle.band(-2.480,-2.466,.544,.907,40)
  cradle.band(-3.268,-3.251,.608,.784,40)
  for(let i=0;i<4;i++){
    const a=(i+.5)*turn/4
    engine.add('propellant-tank-'+i,i%2?alloy:'#53735c',true)
      .put(new THREE.SphereGeometry(.327,20,14),polar(a,.705,-2.819))
    const bands=engine.add('tank-restraints',silver,true)
    bands.lathe([[.332,-.022],[.338,-.021],[.338,.021],[.332,.022]],polar(a,.705,-2.819),polar(a,1,0),32)
    bands.tube(polar(a,.705,-2.491),polar(a,.705,-2.472),.068,.081,12)
    bands.tube(polar(a,.705,-3.147),polar(a,.705,-3.256),.068,.073,12)
    pipe.cable([polar(a,.705,-3.149),polar(a,.705,-3.223),polar(a,.243,-3.223),polar(a,.119,-2.916)],.013)
    cradle.tube(polar(a+turn/8,1.005,-3.348),polar(a+turn/8,.131,-2.736),.028)
  }
}

// Orbit-control jets are separate from the eight peroxide ports on the
// descent module. The two MS manifolds each feed fourteen DPO-B. TM
// carries 14 DPO-B and 12 DPO-M, distributed differently around the base.
function jet(g:Part,key:string,at:P,n:P,r:number){
  const u=vec(n).normalize().toArray()
  g.add(key,alloy).lathe([[.46*r,-1.81*r],[.70*r,-.81*r],[r,0],[1.085*r,0],
    [1.08*r,-.14*r],[.58*r,-1.94*r]],at,u,12)
  g.add('DPO-throats',carbon).tube(step(at,u,-.51*r),step(at,u,-.259*r),.826*r,.878*r,12)
}

export function control(g:Part,tm:boolean){
  const fairings=g.add('DPO-fairings','#605f60')
  const trays=g.add('SKD-shelf',alloy)
  trays.band(-3.379,-3.354,.873,1.018,40)
  trays.band(-1.391,-1.329,1.102,1.118,40)
  for(let j=0;j<4;j++){
    const a=(j+.5)*turn/4
    const forward=j%2===0
    fairings.box(polar(a,1.118,-1.35),[.252,.314,.152],a)
    trays.box(polar(a,.959,-3.399),[.338,.093,.182],a)
    if(!tm){
      for(const s of sides){
        const branch=s<0?'A':'B'
        const key='DPO-B-'+branch+'-'+j
        const back=polar(a,Math.sin(rad(18)),-Math.cos(rad(18)))
        jet(g,key+'-aft',polar(a,1.038,-3.579,.071*s),back,.058)
        jet(g,key+'-side',polar(a,1.284,-1.329,.063*s),polar(a,1,0),.053)
        jet(g,key+'-roll',polar(a,1.145,-1.4+.057*s,forward?.219:-.219),polar(a,0,0,forward?1:-1),.045)
        if(forward)jet(g,key+'-fore',polar(a,1.191,-1.104,.065*s),polar(a,.354,.936),.052)
      }
    }else{
      const key='DPO-B-'+j
      jet(g,key+'-aft',polar(a,1.038,-3.579),polar(a,Math.sin(rad(20)),-Math.cos(rad(20))),.06)
      jet(g,key+'-side',polar(a,1.284,-1.336),polar(a,1,0),.057)
      jet(g,key+'-roll',polar(a,1.139,-1.346,forward?.225:-.225),polar(a,0,0,forward?1:-1),.052)
      if(forward)jet(g,key+'-fore',polar(a,1.19,-1.104),polar(a,.354,.936),.058)
      for(const s of sides){
        jet(g,'DPO-M-'+j+'-'+s,polar(a,.957,-3.441,s*.231),polar(a,0,0,s),.033)
        if(forward)jet(g,'DPO-M-'+j+'-forward-'+s,polar(a,1.13,-1.44,s*.192),polar(a,0,0,s),.033)
      }
    }
  }
}

function photovoltaic(g:Part,x:number,y:number,length:number,h:number,tm:boolean){
  const cell=g.add('array-cell',tm?'#3c526f':'#183963')
  const backing=g.add('array-backing',tm?'#766046':'#8b795e')
  const traces=g.add('array-grid','#829aaf')
  const braces=g.add('array-truss','#cccbc0')
  const end=length/2,edge=h/2
  cell.box([x,y,-.011],[length,h,.021])
  backing.box([x,y,.008],[length,h,.016])
  for(let i=-3;i<=3;i++){
    const z=i*.126*h
    traces.box([x,y+z,-.023],[length,.008,.004])
    if(i%2===0)braces.box([x,y+z,.019],[length,.012,.006])
  }
  for(let i=-4;i<=4;i++)traces.box([x+i*length/10,y,-.023],[.006,h,.004])
  for(const s of sides){
    braces.box([x+s*end,y,0],[.021,h+.036,.067])
    braces.box([x,y+s*edge,0],[length,.031,.067])
    for(const t of sides)braces.tube([x,y+s*edge,.031],[x+t*end,y,.031],.014,.014,6)
  }
  braces.box([x,y,.032],[length,.03,.027])
}

export function wings(g:Part,tm:boolean){
  const hinge=g.add('hinges',white),y=-2.282
  const r=1.168,L=(5.30-r)/4,h=tm?1.258:1.414
  for(const s of sides){
    hinge.tube([s*1.056,y,0],[s*1.204,y,0],.127,.138,12)
    for(let j=0;j<4;j++){
      const x=s*(r+(j+.5)*L)
      photovoltaic(g,x,y,L-.043,h,tm)
      if(j>0)for(const t of sides)hinge.box([x-s*L/2,y+t*h*.367,0],[.094,.088,.079])
    }
    // Outer end rails, not extrapolated antenna tips, define span.
    hinge.box([s*5.279,y,0],[.042,h+.025,.063])
    const lamp=g.add('tip-fixture',silver)
    for(const t of sides){
      const tip:P=[s*5.249,y+t*(h/2+.116),0]
      lamp.tube([s*5.249,y+t*h/2,0],tip,.013,.013,8)
      lamp.tube(step(tip,X,-.042),step(tip,X,.042),.032,.05,12)
    }
  }
}
