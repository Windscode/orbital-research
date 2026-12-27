import { Y, type Assembly, type P } from '../modelAssembly'
import { alloy, carbon, iron, nozzle, range, sides, silver, skin, white } from './structure'
import { flushPort, panel, polar, rad, turn } from './capsule'

// The flight photos locate the four external propulsion modules and
// their perforated circumferential band. See NASA ISS071-E-193498.
const bays=[-135,-45,45,135].map(rad)
const fair='#e5e5e0',dark='#293446',gold='#b08a56'
const down:P=[0,-1,0]

function drum(g:Assembly) {
  g.lathe('SM-barrel',[[2.198,-2.082],[2.226,-2.082],[2.257,-.655],[2.264,-.191],
    [2.241,-.026],[2.172,-.026],[2.162,-1.98],[2.198,-2.082]], [0,0,0],Y,silver,true,96)
  g.lathe('CM-SM-joint',[[2.278,-.176],[2.278,.017]],[0,0,0],Y,white,true,96)
  g.lathe('joint-lower-lip',[[2.116,-.195],[2.278,-.176]],[0,0,0],Y,alloy,true,96)
  g.lathe('joint-upper-lip',[[2.278,.017],[2.261,.041],[2.083,-.006]],[0,0,0],Y,silver,true,96)
  g.lathe('array-seat',[[2.148,-2.11],[2.208,-2.11],[2.254,-2.071],[2.246,-1.99],
    [2.165,-1.994]],[0,0,0],Y,iron,true,96)
  // Central cylindrical recess, annular equipment volume and radial
  // supports from Boeing's exploded view. No unseen tank count assumed.
  g.lathe('centre-cylinder',[[1.101,-2.061],[1.101,-.166],[1.172,-.166],[1.172,-2.061]],
    [0,0,0],Y,iron,false,64)
  for(const a of bays){
    for(const s of sides){
      const t=a+s*.629
      panel(g,'bulkhead',[.035,1.874,.98],t,1.664,-1.104,alloy,false)
      g.strut('radial-brace',polar(t,1.164,-1.903),polar(t,2.156,-.218),.043,silver,false)
      g.strut('bus-feed',polar(t,1.628,-1.849),polar(a+s*.081,2.181,-.681),.036,gold,false)
      panel(g,'service-pallet',[.505,.603,.421],a+s*.33,1.737,-.613,iron,false)
    }
  }
  const ports:P[][]=[]
  for(let i=0;i<48;i++){
    const a=i*turn/48
    if(i%12>=5&&i%12<=7)continue
    skin(g,'radiator',[-2.016,-.784,-.691,-.221],range(a-.063,a+.063,4),
      (y,t)=>polar(t,y<-.78?2.273:2.276,y),i%3===0?'#e0e0db':fair)
    for(const t of [a-.046,a+.046])for(let j=0;j<8;j++){
      const y=j<2?-.256-.161*j:-.829-(j-2)*.201
      const hull=range(0,turn*7/8,7).map(x=>polar(t+.0055*Math.sin(x),2.279,y+.013*Math.cos(x)))
      ports.push(hull)
    }
  }
  g.patches('radiator-fasteners',ports,'#81878d')
  const cells:P[][]=[]
  for(const a of bays){
    const lo=a+.164,hi=a+Math.PI/2-.164
    skin(g,'perforated-band',[0,.1,.87,1],range(lo,hi,23),
      (u,t)=>polar(t,2.266+.172*u,-.47-.167*u),carbon)
    for(let j=0;j<3;j++){
      for(let k=0;k<27;k++){
        const u=.201+.302*j,t=lo+.037+(k+(j%2)*.43)*(hi-lo-.096)/26
        const points=range(0,turn*7/8,7).map(x=>{
          const q=u+.113*Math.sin(x)
          return polar(t+.0115*Math.cos(x),2.271+.172*q,-.465-.167*q)
        })
        cells.push(points)
      }
    }
    for(const d of range(lo,hi,5))g.strut('band-rib',polar(d,2.274,-.466),polar(d,2.435,-.637),.009,alloy)
  }
  g.patches('band-apertures',cells,silver)
  // Covered transfer line at the side-hatch meridian.
  const spine=[[2.001,.790],[2.126,.718],[2.334,.332],[2.399,.213],[2.412,-.202],[2.275,-.345]]
  const surface=(j:number,s:number)=>polar(0,spine[j][0],spine[j][1],s*.216)
  const faces:P[][]=[]
  for(let j=1;j<spine.length;j++){
    faces.push([surface(j-1,-1),surface(j-1,1),surface(j,1),surface(j,-1)])
    for(const s of sides){
      const inset=(i:number)=>polar(0,spine[i][0]-.225,spine[i][1],s*.216)
      faces.push([surface(j-1,s),surface(j,s),inset(j),inset(j-1)])
    }
  }
  g.patches('CM-SM-umbilical',faces,'#aaafb3')
  panel(g,'transfer-sleeve',[.454,.069,.137],0,2.358,.115,iron)
}

function propulsion(g:Assembly,abort:Assembly){
  for(const a of bays){
    // Preserve the asymmetry between forward and aft ports. Directions
    // are exterior opening normals, not measured thrust vectors.
    const hull=[[2.253,-.205],[2.315,-.14],[2.544,-.377],[2.604,-.661],[2.604,-1.982],
      [2.557,-2.086],[2.208,-2.086],[2.208,-.263]]
    const p=(i:number,s:number)=>polar(a,hull[i][0],hull[i][1],s*.414)
    const faces=hull.map((_,i)=>{
      const j=(i+1)%hull.length
      return [p(i,-1),p(i,1),p(j,1),p(j,-1)]
    })
    for(const s of sides)faces.push(hull.map((_,i)=>p(i,s)))
    g.patches('doghouse',faces,fair)
    panel(g,'doghouse-band',[.832,.07,.077],a,2.568,-.56,carbon)
    for(const s of sides){
      panel(g,'flange',[.052,1.449,.054],a,2.253,-1.317,silver,true,s*.428)
      flushPort(g,'OMAC-forward',polar(a,2.443,-.211,s*.114),polar(a,.741,.682),.084,.18,iron)
      flushPort(g,'SM-RCS-forward',polar(a,2.453,-.229,s*.312),polar(a,.741,.682),.048,.116,iron)
      flushPort(g,'SM-RCS-aft',polar(a,2.272,-2.113,s*.163),down,.048,.115,iron)
      flushPort(g,'SM-RCS-tangent',polar(a,2.426,-.909,s*.452),polar(a,0,0,s),.05,.12,iron)
    }
    flushPort(g,'SM-RCS-radial',polar(a,2.645,-.822),polar(a,1,0),.051,.097,iron)
    for(const t of [-.242,0,.242])flushPort(g,'OMAC-aft',polar(a,2.472,-2.133,t),down,.094,.214,iron)
    const p0=polar(a,1.872,-2.260)
    nozzle(abort,'LAE',p0,down,.214,.412,'#946c4c',32,3)
    abort.tube('launch-abort-chamber',.116,.407,polar(a,1.872,-1.656),Y,iron,.125,false)
    abort.tube('LAE-carrier',.167,.084,polar(a,1.872,-1.721),Y,alloy,.167,false)
    for(const s of sides){
      abort.strut('LAE-brace',polar(a,1.872,-1.679,s*.126),polar(a,2.129,-1.339,s*.332),.026,alloy,false)
    }
  }
}

function array(g:Assembly){
  // Four circular notches clear the launch abort engines. Generate
  // concentric strips from the intersection of the notch circle and
  // each latitude of the array. Central cells use a rectangular grid.
  const centre=1.872,clear=.283,rim=2.203
  const limit=(r:number)=>Math.PI/4-.008-Math.acos(Math.min(1,(r*r+centre**2-clear**2)/(2*r*centre)))
  const lo=1.504
  const radii=[lo,...range(centre-clear,centre+clear,32),rim]
  g.tube('array-core',1.498,.053,[0,-2.125,0],Y,iron,1.498,true,96)
  g.tube('solar-disc',1.452,.022,[0,-2.157,0],Y,dark,1.452,true,96)
  g.ring('array-core-rim',1.451,1.499,[0,-2.166,0],Y,gold)
  const grid:P[][]=[]
  for(let j=-10;j<=10;j++){
    const x=j*.137,half=Math.sqrt(1.434**2-x*x)
    grid.push([[x,-2.172,-half],[x+.006,-2.172,-half],[x+.006,-2.172,half],[x,-2.172,half]])
    grid.push([[-half,-2.172,x],[-half,-2.172,x+.006],[half,-2.172,x+.006],[half,-2.172,x]])
  }
  const gaps:P[][]=[]
  for(let j=0;j<4;j++){
    const a=j*Math.PI/2
    panel(g,'array-backbone',[.098,.081,1.109],a,1.654,-2.052,alloy,false)
    skin(g,'solar-sector',radii,range(-1,1,48),(r,u)=>polar(a+u*limit(r),r,-2.157),dark)
    const strip=(r:number,t:number,e:number)=>polar(a+t,r,-2.162+e)
    for(const r of range(lo+.062,rim-.069,5)){
      const span=Math.min(limit(r),limit(r+.008))
      const angles=range(-span,span,36)
      angles.slice(1).forEach((t,i)=>grid.push([strip(r,t,0),strip(r,angles[i],0),strip(r+.008,angles[i],0),strip(r+.008,t,0)]))
    }
    for(const t of range(-.72,.72,18)){
      const q=radii.filter(r=>limit(r)>=Math.abs(t)+.004)
      q.slice(1).forEach((r,i)=>{
        if(r-q[i]>.1)return
        grid.push([strip(r,t,0),strip(r,t+.004,0),strip(q[i],t+.004,0),strip(q[i],t,0)])
      })
    }
    for(const s of sides){
      const v=(r:number,d:number)=>strip(r,s*(limit(r)-d),-.003)
      radii.slice(1).forEach((r,i)=>gaps.push([v(r,0),v(r,.012),v(radii[i],.012),v(radii[i],0)]))
    }
  }
  g.patches('solar-strings',grid,'#60728d')
  g.patches('array-sector-edge',gaps,gold)
}

export function starlinerBus(service:Assembly,solar:Assembly,jets:Assembly,escape:Assembly){
  drum(service)
  propulsion(jets,escape)
  array(solar)
}
