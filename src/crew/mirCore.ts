import { Part, X, Y, Z, zero, cross, reference } from '../modelDetail'
import { step, type P } from '../modelAssembly'
import { alloy, bronze, carbon, glass, iron, sides, silver, white } from './structure'
import { polar, turn, rad } from './capsule'
import { kristallArray } from './mirArrays'

export const blanket='#d8d4c8',clay='#985236',warm='#c8b48c'

// Local axes run from the forward docking plane toward the rear.
// At y=1.45 is the centre of the transfer node, with five external ports
// plus the tunnel to the base block. Individual collar details are schematic.
export function transferNode(g:Part) {
  // Six open caps. A sphere primitive here would visibly plug the cones
  // and would leave an artificial wall in the axial tunnel.
  const base:P=[0,1.45,0],radius=1.223
  const ports:P[]=[X,Z,[-1,0,0],[0,0,-1],Y,[0,-1,0]]
  const hub=g.add('spherical-hub',blanket)
  for(const n of ports) {
    const u=n[1]===0?Y:X,v=cross(n,u)
    const q=reference(base,u,v,n)
    const p=(a:number,t:number):P=>{
      const lo=Math.asin(.69/radius)
      const hi=Math.atan(1/Math.max(Math.abs(Math.sin(a)),Math.abs(Math.cos(a))))
      const e=lo+(hi-lo)*t,d=radius*Math.sin(e)
      return q(d*Math.cos(a),d*Math.sin(a),radius*Math.cos(e))
    }
    for(let i=0;i<48;i++) {
      const a=turn*i/48,b=turn*(i+1)/48
      for(let j=0;j<4;j++)hub.face(p(a,j/4),p(a,(j+1)/4),p(b,(j+1)/4),p(b,j/4))
    }
  }
  const bands=g.add('transfer-girdles',silver)
  passivePort(g,'forward',zero,[0,-1,0])
  for(const [i,u] of ports.slice(0,4).entries()){
    passivePort(g,'radial-'+i,step(base,u,1.45),u)
    const post=g.add('Lyappa-sockets',iron)
    const a=Math.PI*(.25+i*.5)
    post.tube(polar(a,1.178,1.45),polar(a,1.314,1.45),.104,.132,12)
    g.add('Lyappa-seats',bronze).tube(polar(a,1.31,1.45),polar(a,1.35,1.45),.084,.075)
    for(const side of sides) {
      const t=1.45+side*.357,h=side*.13
      bands.cable([polar(a-.114,1.135,t),polar(a-.114,1.204,t+h),polar(a+.114,1.204,t+h),polar(a+.114,1.135,t)],.021)
    }
  }
  bands.band(2.34,2.70,.405,.739,32)
}

export function passivePort(g:Part,name:string,p:P,u:P) {
  const ring=g.add(name+'-face',silver)
  ring.lathe([[.40,-.133],[.641,-.133],[.65,-.128],[.65,-.004],[.646,0],[.404,0],[.40,-.004],[.4,-.133]],p,u,48)
  const v=u[1]===0?Y:X
  const q=reference(p,v,u,cross(v,u))
  const bolts=g.add('dock-fittings',bronze)
  const light=g.add('dock-spacers',alloy)
  for(let j=0;j<8;j++){
    const angle=(j+.5)*turn/8
    const c=q(...polar(angle,.693,-.152))
    bolts.tube(c,step(c,u,.089),.048,.048,8)
    light.tube(c,q(...polar(angle,.737,-.363)),.052,.072,8)
  }
  g.add('adapter-rings',iron).lathe([[.391,-.562],[.779,-.562],[.692,-.114],[.386,-.114]],p,u,36)
  // Common relief at each unused port. No change of actual hatch states
  // or inference about crew passage during the three exterior snapshots.
  g.add('cone',alloy).lathe([[.077,-.281],[.384,-.124],[.407,-.108]],p,u,32)
  g.add('socket',carbon).tube(step(p,u,-.29),step(p,u,-.236),.089,.09,16)
}

export function windowPort(g:Part,a:number,y:number,r:number,size:number) {
  const n=polar(a,1,0),p=polar(a,r,y)
  g.add('rim',bronze).lathe([[size*.78,-.027],[size*.79,.065],[size,.057],[size*1.12,-.1]],p,n,24)
  g.add('glazing',glass).tube(step(p,n,-.015),step(p,n,.034),size*.803,size*.803,24)
  g.add('glint','#85a5b6').lathe([[size*.76,.039],[size*.78,.037]],p,n,24)
  const shutter=g.add('shield',silver)
  shutter.box(polar(a,r+.031,y+size*1.04),[size*.984,.043,.064],a)
  const v=polar(a,.414,.91)
  shutter.tube(polar(a,r+.068,y+size*1.062),step(polar(a,r+.068,y+size*1.062),v,.055),size*.55,size*.55,16)
}

export function rails(g:Part,r:number,lo:number,hi:number,n:number,angles:number[]) {
  const feet=g.add('feet',iron),rod=g.add('EVA-bars',warm)
  for(const a of angles) {
    for(let i=0;i<n;i++) {
      const x=lo+i*(hi-lo)/n,y=x+(hi-lo)/n-.07
      feet.box(polar(a,r+.026,x),[.081,.086,.088],a)
      feet.box(polar(a,r+.026,y),[.081,.086,.088],a)
      rod.cable([polar(a,r+.037,x),polar(a,r+.127,x+.056),polar(a,r+.127,y-.056),polar(a,r+.037,y)],.024)
    }
  }
}

export function radiator(g:Part,key:string,r:number,lo:number,hi:number,bays:number,start=0) {
  const skin=g.add(key+'-white',white),gray=g.add(key+'-silver','#d8dfe0')
  for(let i=0;i<bays;i++) {
    const u=start+i*turn/bays
    const blade=i%4===0?gray:skin
    for(let j=0;j<3;j++){
      const a=u+(turn/bays-.013)*j/3,b=u+(turn/bays-.013)*(j+1)/3
      blade.face(polar(a,r,lo),polar(b,r,lo),polar(b,r,hi),polar(a,r,hi))
    }
  }
}

export function coreModule(g:Part) {
  // NASA RP-1357 fig.2-11 and SP-4225 p.166. Two working cylinders
  // of different diameters with the systems and propulsion compartment aft.
  g.add('working-hull',blanket).lathe([[.4,2.7],[.753,2.7],[.813,2.811],[1.382,3.305],
    [1.45,3.523],[1.45,6.876],[2.075,7.501],[2.075,10.292],[1.979,10.463],
    [1.878,10.523],[.607,10.557],[.4,10.557]])
  g.add('rear-systems',silver).lathe([[.42,10.533],[1.931,10.533],[1.924,11.902],[1.843,12.287],
    [1.589,12.372],[.929,12.531],[.69,12.861],[.4,12.853]])
  g.add('aft-interface',alloy).band(12.665,13.13,.4,.65,48)
  const hoops=g.add('girth-bands',iron)
  for(const [y,r] of [[3.584,1.45],[4.597,1.45],[6.803,1.45],[7.575,2.075],[10.234,2.075],[11.87,1.924]])
    hoops.band(y-.028,y+.028,r-.017,r+.022,48)
  radiator(g,'nose',1.452,3.674,4.547,16)
  radiator(g,'gallery',2.08,7.641,8.826,24)
  radiator(g,'equipment',1.937,10.584,11.781,24)
  for(const a of [rad(90),rad(-90)])windowPort(g,a,9.523,2.077,.231)
  for(const a of [rad(36),rad(-36),rad(154),rad(-154)])windowPort(g,a,4.966,1.451,.209)
  for(const k of [0,1,2,3]) {
    const a=rad(45+k*90)
    const cover=g.add('small-boxes',white)
    cover.box(polar(a,2.106,9.472),[.467,.869,.153],a)
    hoops.box(polar(a,2.188,9.663),[.342,.284,.051],a)
    cover.box(polar(a,1.503,6.211),[.48,.87,.157],a)
    const nozzle=g.add('orbit-control',carbon)
    const u=polar(a,.88,.474)
    const start=polar(a,1.855,11.994)
    cover.tube(start,step(start,u,.225),.151,.161)
    nozzle.tube(step(start,u,.199),step(start,u,.336),.073,.114)
  }
  // With Kvant permanently over the rear port, the original main
  // engines could not provide a clear exhaust path (RP-1357 p.162).
  for(const s of sides) {
    const p:P=[s*1.207,12.429,0]
    g.add('inactive-motor',bronze).lathe([[.23,-.17],[.163,.031],[.309,.441],[.261,.441],[.11,.031]],p,Y,24)
    g.add('motor-throat',carbon).tube(p,step(p,Y,.111),.151)
  }
  rails(g,2.08,7.711,10.029,3,[rad(22),rad(-22),rad(158),rad(-158)])
  rails(g,1.45,3.561,6.765,3,[rad(131),rad(-131),rad(51),rad(-51)])
  // The second Strela was installed on 15 March 1996 (TP-1998-208920).
  // Two stowed telescopic booms, on opposite sides of the base block.
  for(const s of sides){
    const a=rad(s>0?65:245)
    const q=(r:number,y:number)=>polar(a,r,y)
    const clamp=g.add('Strela-cradles',alloy)
    clamp.tube(q(2.039,8.146),q(2.482,8.146),.149,.146)
    clamp.tube(q(1.86,11.044),q(2.482,11.044),.068,.081)
    const boom=g.add('Strela-'+s,white)
    for(let j=0;j<4;j++){
      const y=8.146+j*.798
      boom.tube(q(2.423,y),q(2.423,y+.772),.128-.012*j,.128-.012*j)
      clamp.tube(q(2.423,y+.747),q(2.423,y+.817),.147-.012*j,.147-.012*j)
    }
  }
  // Longitudinal service conduit visible between two rows of handrails.
  const harness=g.add('outboard-cables',alloy)
  for(const t of [-.099,0,.099])harness.cable([[t,3.486,-1.484],[t,6.877,-1.484],
    [t,7.537,-2.132],[t,10.319,-2.132],[t,10.618,-1.993],[t,12.123,-1.928]],.035,8)
  const mast=g.add('aft-mast',alloy)
  mast.tube([0,11.219,1.888],[0,11.983,3.121],.091,.073)
  mast.tube([0,11.998,1.86],[0,11.785,2.795],.039,.039,8)
  const axis:P=[0,.829,.559],p:P=[0,11.983,3.121]
  g.add('antenna',white).lathe([[.017,.051],[.206,.086],[.413,.171],[.566,.261],[.571,.229],
    [.423,.127],[.218,.046],[.02,.015]],p,axis,32)
  mast.tube(p,step(p,axis,.426),.033)
  g.add('antenna-feed',bronze).tube(step(p,axis,.402),step(p,axis,.494),.066)
}

export function crewQuarters(g:Part) {
  // SP-4225 p.166 is a functional inventory; rack stations, passageway
  // and personal areas are an illustrative layout within the pressure hull.
  const deck=g.add('decks','#91a49f',true)
  const trim=g.add('racks','#ddd7c4',true)
  const metal=g.add('fittings',silver,true)
  const panel=g.add('screens',glass,true)
  const keys=g.add('switches',white,true)
  const wood=g.add('galley','#c09155',true)
  deck.box([0,5.384,-.977],[1.786,3.19,.068])
  deck.box([0,8.857,-1.188],[2.915,2.485,.068])
  deck.plate([[-.89,6.975,-.946],[.89,6.975,-.946],[1.457,7.619,-1.154],[-1.457,7.619,-1.154]],[0,0,-.068])
  for(const s of sides) {
    const x=s*1.101
    for(let k=0;k<4;k++) {
      const y=4.132+k*.753
      trim.box([x,y,-.087],[.282,.717,1.135])
      metal.box([s*.946,y,.299],[.041,.626,.057])
      if(k===1)panel.box([s*.938,y,-.024],[.038,.515,.457])
      for(let j=0;j<4;j++)keys.box([s*.93,y+(j-1.5)*.137,-.42],[.026,.078,.084])
    }
    trim.box([s*.981,8.897,-.537],[.098,2.097,1.025])
    trim.box([s*1.305,7.891,-.124],[.724,.112,1.845])
    const bag=g.add('sleeping-bag-'+s,s<0?'#61848a':'#6c81a4',true)
    bag.box([s*1.372,9.008,-.308],[.484,1.544,.287])
    keys.box([s*1.372,9.877,-.284],[.412,.247,.245])
    for(let j=0;j<4;j++)metal.box([s*1.393,8.421+j*.365,-.154],[.475,.033,.023])
    wood.box([s*1.192,8.252,.237],[.409,.396,.075])
    g.add('chair-back',alloy,true).box([s*1.411,8.255,.433],[.069,.406,.43])
  }
  // Galley worktop and three recessed warming positions.
  wood.box([0,6.489,-.049],[1.267,.752,.082])
  metal.box([0,6.489,-.543],[.167,.252,.937])
  for(const x of [-.36,0,.36]){
    metal.tube([x,6.494,-.018],[x,6.494,.024],.148,.148,18)
    panel.tube([x,6.494,.021],[x,6.494,.036],.121,.121,18)
  }
  const cycle=g.add('ergometer',iron,true)
  cycle.tube([-.192,5.014,-.63],[.192,5.014,-.63],.235,.235,24)
  cycle.tube([0,5.042,-.92],[0,4.796,-.136],.032)
  trim.box([0,4.793,-.136],[.374,.237,.061])
  for(const s of sides) {
    const p:P=[s*.216,5.014,-.63+s*.192]
    metal.tube([s*.199,5.014,-.63],p,.022)
    cycle.box(p,[.132,.223,.051])
  }
  const treadmill=g.add('treadmill',carbon,true)
  treadmill.box([0,8.891,-1.098],[.699,1.972,.082])
  for(const s of sides)metal.box([s*.391,8.891,-1.079],[.071,1.997,.127])
  for(let j=0;j<9;j++)metal.box([0,8.141+j*.182,-1.052],[.597,.018,.023])
}

export function kvantOne(g:Part) {
  // RP-1357 pp.162–163. The front docking cone is at y=0.
  g.add('front',alloy).band(0,.27,.4,.65,48)
  g.add('hull',blanket).lathe([[.401,.201],[.691,.201],[.801,.449],[.974,.644],[2.075,1.56],
    [2.075,4.49],[1.906,4.592],[1.677,4.746],[1.286,4.976],[.736,5.392],[.393,5.392]])
  passivePort(g,'aft',[0,5.8,0],Y)
  radiator(g,'shield',2.079,1.658,2.358,20)
  radiator(g,'experiment',2.079,3.289,4.331,20)
  const paint=g.add('stripe',clay)
  paint.band(2.523,3.061,2.054,2.084,48)
  for(const a of [rad(-43),rad(42),rad(-137),rad(142)]) {
    const cover=g.add('science-enclosures',white)
    cover.box(polar(a,2.124,3.096),[.578,1.067,.248],a)
    cover.box(polar(a,2.052,2.157),[.617,.744,.24],a)
    g.add('sunshield',alloy).box(polar(a,2.261,2.986),[.496,.428,.07],a)
    const p=polar(a,1.252,4.598)
    g.add('instrument-tubes',silver).tube(p,step(p,Y,.452),.207,.207,18)
    g.add('apertures',iron).tube(step(p,Y,.435),step(p,Y,.475),.175,.175,18)
  }
  for(const i of [0,1,2,3]){
    const a=i*rad(90)+rad(22)
    g.add('struts',alloy).cable([polar(a,1.91,4.479),polar(a,1.815,4.864),polar(a,1.193,5.077),polar(a,.681,5.352)],.041)
  }
  rails(g,2.077,1.589,4.158,3,[rad(62),rad(-64),rad(157),rad(-159)])
  windowPort(g,rad(128),2.909,2.079,.185)
  kristallArray(g,[2.019,2.922,0],X,Y,0)
}

// Keep the two small experiment trusses separate. EVA 146 added the
// 5.9 m Strombus in June. Rapana's move to its tip was only in December.
export function trusses(g:Part) {
  const mount=g.add('pedestal',silver)
  const spar=g.add('Sofora',alloy),tie=g.add('Sofora-web','#84949a')
  const u:P=[0,-Math.sin(rad(11)),Math.cos(rad(11))]
  const v:P=[0,u[2],-u[1]]
  const origin:P=[0,2.328,2.434]
  const q=reference(origin,X,v,u)
  const bottom:P=[0,2.576,2.02]
  mount.box(bottom,[.991,1.065,.189])
  for(const s of sides)for(const t of sides){
    mount.tube([s*.407,2.537+t*.357,2.069],q(s*.25,t*.25,0),.062)
    const x=s*.25,y=t*.25
    spar.tube(q(x,y,0),q(x,y,14.5),.026,.026,8)
    for(let j=0;j<20;j++) {
      const a=14.5*j/20,b=14.5*(j+1)/20
      if(s===t) {
        spar.tube(q(x,y,a),q(-x,y,a),.021,.021,6)
        tie.tube(q(x,y,a),q(-x,y,b),.017,.017,6)
      }else{
        spar.tube(q(x,y,a),q(x,-y,a),.021,.021,6)
        tie.tube(q(x,y,a),q(x,-y,b),.017,.017,6)
      }
    }
  }
  for(const z of [0,7.25,14.5])mount.block(q(0,0,z),[.635,.635,.088],X,v,u)
  const vdu=g.add('VDU',blanket)
  vdu.block(q(0,0,14.914),[1.85,.921,.749],X,v,u)
  for(const s of sides) {
    mount.block(q(s*.579,0,14.914),[.089,.938,.791],X,v,u)
    for(const t of sides){
      const p=q(s*.916,0,14.912+t*.175)
      const axis:P=[s,0,0]
      g.add('VDU-throat',iron).lathe([[.081,-.022],[.073,.08],[.129,.225],[.104,.225],[.058,.083]],p,axis,16)
    }
  }
  const support=g.add('experiments',silver)
  for(const [name,len,off,sign,n] of [['Rapana',5,3.932,1,8],['Strombus',5.9,3.02,-1,4]] as const){
    support.box([0,off,sign*2.129],[.719,.629,.181])
    const frame=g.add(name,alloy)
    for(let k=0;k<6;k++){
      const p=(i:number,h:number):P=>[.212*Math.sin(turn*i/6),off+.212*Math.cos(turn*i/6),sign*(2.21+h)]
      frame.tube(p(k,0),p(k,len),.019,.019,6)
      for(let j=0;j<n;j++){
        const a=j*len/n,b=(j+1)*len/n
        frame.tube(p(k,a),p(k+1,a),.013,.013,6)
        frame.tube(p(k,a),p(k+1,b),.012,.012,6)
      }
      frame.tube(p(k,len),p(k+1,len),.014,.014,6)
    }
    support.box([0,off,sign*(2.232+len)],[.415,.425,.044])
  }
}
