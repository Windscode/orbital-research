import type { ModelBuilderContext, Point3 as P } from '../modelTypes'
import { Part, X, Y, Z, move, reference, signs, unit, zero, type Detail, type Profile } from '../modelDetail'
import { alloy, amber, bronze, carbon, ceramic, copper, dark, foil, slate } from './geometry'

const {sin,cos,PI}=Math
const radial=(r:number,a:number,z:number):P=>[r*cos(a),r*sin(a),z]

// A shallow triangulated foil surface. The perimeter is constrained to the
// mounting plane. This is deterministic display geometry, not a thermal mesh.
function blanket(d:Detail,p:P,u:P,v:P,n:P,w:number,h:number) {
  const at=reference(p,u,v,n)
  const nx=Math.ceil(w/.17),ny=Math.ceil(h/.18)
  function node(i:number,j:number):P {
    const b=i===0||i===nx||j===0||j===ny?0:1
    const f=sin(70.2*i-37.3*j+.7*p[2]),t=cos(12.3*i+75.4*j)
    return at(w*((i+.25*f*b)/nx-.5),h*((j+.32*t*b)/ny-.5),
      b*(.017+.012*sin(21.48*i+5*j)+.005*t))
  }
  for(let i=0;i<nx;i++)for(let j=0;j<ny;j++) {
    const a=node(i,j),b=node(i+1,j),c=node(i+1,j+1),e=node(i,j+1)
    d.face(a,b,e)
    d.face(e,b,c)
  }
}

export function service(c:ModelBuilderContext) {
  const p=new Part('body',[-.71,.52,.47])
  const shell=p.add('support-panels',carbon),skin=p.add('blankets',foil)
  const strap=p.add('thermal-seams',amber),edge=p.add('panel-rails',alloy)
  const radFace=p.add('radiators',ceramic),pipes=p.add('heat-pipe-strips','#a9bbc5')
  const lid=p.add('instrument-deck',slate),covers=p.add('connectors',dark)
  const grid=p.add('deck-tiles','#a6b1af')
  // Hollow side walls. They can be removed to inspect both axial tanks.
  for(const s of signs) {
    shell.box([s*1.018,0,1.8],[.034,2.39,3.12])
    shell.box([0,s*1.176,1.8],[2.022,.036,3.12])
    for(const t of signs) {
      edge.box([s*1.032,t*1.188,1.803],[.047,.062,3.15])
      for(const z of [.262,1.108,1.815,2.53,3.325]) {
        strap.box([s*1.038,t*.602,z],[.024,1.164,.025])
        strap.box([s*.52,t*1.201,z],[1.02,.023,.024])
      }
      const n:P=[s,0,0], axis:P=[0,s,0]
      for(const [z,h] of [[.685,.817],[1.458,.672],[2.172,.68],[2.93,.763]]) {
        blanket(skin,[s*1.035,t*.595,z],axis,Z,n,1.146,h)
      }
      for (const z of [.655,2.956]) {
        radFace.box([s*1.064,t*.677,z],[.038,.704,.435])
        for(let i=-2;i<=2;i++)pipes.box([s*1.084,t*.677+i*.121,z],[.006,.009,.416])
      }
      for(let i=0;i<4;i++)covers.box([s*1.064,t*.978,1.238+i*.096],[.064,.121,.054])
      edge.box([s*1.061,t*.978,1.38],[.051,.156,.475])
      for(const z of [.354,3.269]) {
        edge.box([s*1.067,t*.51,z],[.067,.105,.086])
        covers.tube([s*1.09,t*.51,z],[s*1.112,t*.51,z],.031)
      }
    }
    // Sun-facing blanket behind the HGA, radiator tiles on the cold (+Xsc) side.
    for(const [z,h] of [[.683,.808],[1.467,.657],[2.165,.661],[2.921,.755]]) {
      blanket(skin,[s*.51,1.194,z],[-1,0,0],Z,Y,.985,h)
    }
    for (const [z,h] of [[.661,.764],[1.424,.633],[2.131,.639],[2.899,.719]]) {
      radFace.box([s*.509,-1.219,z],[.961,.057,h])
      for(let j=-3;j<=3;j++)pipes.box([s*.509+j*.118,-1.252,z],[.01,.012,h-.02])
    }
    edge.box([s*1.015,-1.219,1.787],[.025,.076,3.09])
  }
  for(const z of [.275,3.305])edge.box([0,-1.245,z],[2.04,.055,.041])
  for(const z of [.272,3.325])edge.box([0,1.211,z],[2.04,.041,.046])
  // External harness trunks, mounting pucks and small connector panels.
  // These provide readable scale without adding a draw call per fitting.
  const loom=p.add('harness-trunks',bronze)
  for(const s of signs) {
    for(const t of signs) {
      for(let i=0;i<2;i++){
        const at=(y:number,z:number):P=>[s*(1.076+.012*i),t*y,z]
        loom.cable([at(.85,1.04),at(.97,1.16),at(.97,1.56),at(.83,1.678),at(.49,1.678),at(.34,1.825),at(.34,2.212),at(.556,2.424),at(.82,2.424),at(.96,2.566)],.008)
      }
      for(const [y,z] of [[.96,1.167],[.78,1.674],[.34,2.127],[.742,2.424]]) {
        edge.box([s*1.065,t*y,z],[.064,.057,.045])
        covers.box([s*1.097,t*y,z],[.009,.031,.025])
      }
      const x=.947*s
      edge.box([x,t*.554,3.392],[.132,.238,.033])
      for(let i=-1;i<=1;i++) {
        covers.tube([x,t*.554+i*.066,3.409],[x,t*.554+i*.066,3.441],.026,.026,10)
      }
    }
  }
  lid.box([0,0,3.336],[2.09,2.423,.06])
  // The deck at the opposite end is annular around the engine.
  lid.lathe([[.43,.203],[1.047,.203],[1.047,.257],[.43,.257],[.43,.203]],zero,Z,60)
  for(const s of signs) {
    for(const t of signs)lid.box([s*.737,t*.867,.226],[.614,.661,.054])
    lid.box([0,s*1.099,.23],[1.006,.2,.058])
    for(let j=-2;j<=2;j++)grid.box([s*.505,j*.462,3.373],[.948,.442,.02])
    for(let j=-3;j<=3;j++)strap.box([j*.298,s*1.177,3.379],[.146,.022,.034])
  }
  p.finish(c,1)
}

export function interior(c:ModelBuilderContext) {
  const frame=new Part('frame',[-1.2,-.21,.16])
  const rails=frame.add('central-cylinder',slate,true)
  const hoops=frame.add('bearing-rings',alloy,true)
  const bins=frame.add('vaults','#778586',true)
  const cards=frame.add('avionics',amber,true)
  const face=frame.add('connectors',carbon,true)
  // Open sectors in the central cylinder for a didactic cutaway.
  for(const z of [.256,1.757,1.841,3.256]) {
    hoops.lathe([[.755,z],[.805,z],[.805,z+.045],[.755,z+.045],[.755,z]],zero,Z)
    for(let j=0;j<8;j++) {
      const a=(j+.5)*PI/4
      const r=Math.min(1.017/Math.abs(cos(a)),1.18/Math.abs(sin(a)))
      rails.tube(radial(.795,a,z+.021),radial(r,a,z+.021),.024)
    }
  }
  for(let j=0;j<10;j++) {
    const a=j*PI/5
    rails.tube(radial(.775,a,.262),radial(.775,a,3.29),.021)
    for(let k=0;k<2;k++) {
      const z=.283+1.565*k
      rails.tube(radial(.771,a,z),radial(.771,a+PI/5,z+1.426),.013)
    }
  }
  for(const s of signs) {
    bins.box([0,s*.985,1.652],[1.528,.35,2.663])
    for(let i=-2;i<=2;i++)for(let j=-1;j<=1;j++) {
      const x=j*.487,z=1.676+i*.505
      cards.box([x,s*1.154,z],[.432,.047,.427])
      face.box([x,s*1.18,z-.136],[.293,.016,.061])
      for(let k=-2;k<=2;k++)face.box([x,s*1.178,z+.071+.043*k],[.345,.009,.01])
    }
    for(let i=0;i<2;i++) {
      const x=s*.904,z=1.244+i*.924
      face.tube([x-.081,0,z],[x+.081,0,z],.22,.22,32)
      for(const n of signs)hoops.tube([x+n*.064,0,z],[x+n*.083,0,z],.225,.225,32)
      rails.box([x,0,z-.204],[.192,.482,.054])
    }
  }
  frame.finish(c,1)
}

// Set the idealised tank's volume from the published capacity. Dimensions
// are *derived* for a sphere. Actual dome shape and ullage are not known.
export const tankRadius=Math.cbrt(3*1.630/(4*PI))
function nozzle(outer:Detail,liner:Detail,ring:Detail,p:P,d:P,r:number) {
  const bell:Profile=[[.46,0],[.54,.26],[.302,.53],[.30,.61],[.52,.95],[.79,1.48],[1,2.04]]
  outer.lathe(bell.map(([w,h])=>[r*w,r*h]),p,d,r>.1?48:14)
  const bore:Profile=bell.slice(2).map(([w,h])=>[r*(w-.036),r*h])
  liner.lathe([[0,.53*r],...bore],p,d,r>.1?48:14)
  ring.tube(move(p,d,1.936*r),move(p,d,2.045*r),1.006*r,1.023*r,r>.1?48:14,true)
  ring.tube(p,move(p,d,.165*r),.551*r,.55*r)
}

export function propulsion(c:ModelBuilderContext) {
  const prop=new Part('propulsion',[.36,-.74,-.97])
  const ring=prop.add('launch-adapter',alloy)
  const sleeve=prop.add('adapter-struts',slate)
  const manifold=prop.add('feed-lines',copper,true)
  const belts=prop.add('tank-clamps',alloy,true)
  for(const [kind,z,paint] of [['NTO',1.038,bronze],['MMH',2.568,amber]] as const) {
    const tank=prop.add(kind,paint,true)
    const profile:Profile=[]
    for(let i=0;i<=24;i++) {
      const a=i*PI/24
      profile.push([i===0||i===24?0:tankRadius*sin(a),-tankRadius*cos(a)])
    }
    tank.lathe(profile,[0,0,z],Z,44)
    belts.tube([0,0,z-.024],[0,0,z+.024],tankRadius+.007,tankRadius+.007,48,true)
    for(const s of signs) {
      const t=z+s*tankRadius
      belts.tube([0,0,t-.026],[0,0,t+.026],.088)
    }
    manifold.cable([[0,0,z-.722],[.28,0,z-.722],[.411,.224,z-.672],[.543,.495,z-.516],[.56,.535,.293],[.25,.106,.268],[0,0,.262]],.014)
  }
  ring.lathe([[.766,0],[.85,0],[.85,.046],[.819,.046],[.821,.22],[.767,.22],[.766,0]],zero,Z,76)
  for(let i=0;i<32;i++) {
    const a=2*PI*i/32
    sleeve.tube(radial(.805,a,.004),radial(.805,a,-.007),.018,.018,8)
    ring.tube(radial(.833,a,.043),radial(.828,a,.208),.016,.012,8)
  }
  const main=prop.add('425N',bronze)
  const orbit=prop.add('22N',slate)
  const jets=prop.add('10N',slate)
  const mouth=prop.add('expansion-cones',dark)
  sleeve.tube([0,0,.247],[0,0,.301],.12,.103)
  nozzle(main,mouth,ring,[0,0,.296],[0,0,-1],.14)
  for(const s of signs)for(const t of signs) {
    const p:P=[s*.937,t*1.031,.226]
    sleeve.box(p,[.19,.214,.116])
    for(const k of signs) {
      const origin:P=[p[0],p[1]+k*.053,.17]
      nozzle(orbit,mouth,ring,origin,unit(zero,[.19*s,.22*t,-1]),.041)
    }
    for(const top of [false,true]) {
      if(top&&s!==t)continue
      const m:P=[s*1.04,t*1.188,top?3.268:.417]
      sleeve.box(m,[.127,.159,.156])
      for(const k of signs) {
        const b:P=[s*1.094,t*1.224,m[2]+k*.032]
        nozzle(jets,mouth,ring,b,unit(zero,[.87*s,.49*t,k*.24]),.025)
      }
    }
  }
  prop.finish(c,1)
}
