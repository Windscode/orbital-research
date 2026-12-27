import { type Context, type Assembly, type P, X, Y, Z, vec } from '../modelAssembly'
import { section, skin, range, at, sides, nozzle, alloy, iron, silver, white, carbon, glass } from './structure'
import { loadBay } from './shuttleBay'

/** Atlantis, STS-135 rendezvous on 10 July 2011. Common orbiter stations
 * read from NASA's HAER OV-103 sheets 4, 5, 7 and 10. u increases aft,
 * x to port, y dorsal, z = -u. y=0 is a local belly datum. No landing gear,
 * launch stack or pad-level height is implied. Details in CREW_MODELS_V26. */
export const ORBITER_SCALE = 0.18
const rcc = '#58595b', tiles = '#34363b', trim = '#797d83'
const PI = Math.PI
// [aft of nose, half-width, underside, shoulder, crown] in metres.
// The lower surface follows the closed nose gear doors, not the deployed gear.
const loft = [
  [0,0.014,2.001,2.016,2.031],[0.07,0.22,1.75,2.016,2.28],
  [0.12,0.32,1.67,2.02,2.36],[0.3,0.54,1.49,2.03,2.57],
  [0.5,0.72,1.35,2.05,2.75],[0.8,0.93,1.2,2.08,2.94],
  [1,1.04,1.11,2.11,3.06],[1.5,1.26,0.97,2.20,3.31],
  [2,1.45,0.86,2.30,3.56],[2.5,1.61,0.77,2.45,3.79],
  [3,1.77,0.69,2.61,4.0],[3.5,1.90,0.63,2.76,4.20],
  [4,2.03,0.59,2.91,4.40],[4.5,2.14,0.55,3.05,4.60],
  [5,2.24,0.52,3.20,4.81],[5.25,2.29,0.51,3.28,5.04],
  [5.5,2.34,0.49,3.36,5.31],[6,2.44,0.47,3.51,5.79],
  [6.25,2.49,0.46,3.61,5.93],[6.5,2.53,0.46,3.71,6.04],
  [7,2.60,0.44,3.91,6.13],[7.5,2.65,0.43,4.01,6.12],
  [8,2.67,0.42,4.08,6.12],[8.62,2.69,0.41,4.08,6.12],
  [9,2.69,0.4,4.08,6.12],[16,2.69,0.24,4.08,6.12],
  [23,2.69,0.08,4.08,6.12],[27.18,2.69,0,4.08,6.12],
  [27.8,2.78,0,4.08,6.11],[29,2.96,0.04,4.08,6.10],
  [31,3.16,0.23,4.08,6.08],[32.42,3.26,0.37,4.08,5.98],
]
// t is the angle from the crown towards the port longeron, in degrees.
function hull(u:number,t:number,offset=0):P {
  const a = t*PI/180, w=at(loft,u,1), shoulder=at(loft,u,3)
  const h = (Math.cos(a)>=0 ? at(loft,u,4)-shoulder : shoulder-at(loft,u,2))
  const fill = Math.min(1,u/8)
  const curve = (v:number,p:number)=>Math.sign(v) * Math.abs(v)**p
  const f = 1-fill*(Math.cos(a)>=0 ? 0.14 : 0.45)
  const cabin = Math.cos(a)<0 ? 0 : Math.max(0,Math.min(1,(u-4)/1.21,(8.43-u)/1.23))
  return [(w+offset)*curve(Math.sin(a),f+0.14*cabin),
    shoulder+(h+offset)*curve(Math.cos(a),f+0.46*cabin),-u]
}

function fuselage(body:Assembly, shield:Assembly,front:Assembly,crew:Assembly) {
  const segment=(g:Assembly, name:string, start:number, end:number, a:number,b:number, shade:string)=>{
    const stations=[start,...loft.map(s=>s[0]).filter(y=>y>start && y<end),end]
    skin(g,name,stations,range(a,b,Math.ceil((b-a)/5)),hull,shade)
  }
  segment(shield,'RCC-nose-cap',0,0.65,-180,180,rcc)
  shield.tube('RCC-tip',0.015,0.001,[0,2.016,-0.0005],Z,rcc,0.015,true,12)
  segment(front,'RCS-blankets',0.65,3.33,-180,180,'#414145')
  segment(crew,'forward-deck',3.33,8.62,-90,90,white)
  segment(body,'aft-fairing',27.18,32.42,-90,90,white)
  segment(shield,'belly-tiles',3.33,32.42,124,236,tiles)
  for (const sign of sides) {
    const wall = (u:number,t:number)=>hull(u,t*sign)
    const us = loft.map(s=>s[0]).filter(v=>v>3.33 && v<6.5)
    skin(shield,'chin-tiles',[3.33,...us,6.5],range(90,124,7),wall,tiles)
    skin(body,'mid-body-sidewall',loft.map(s=>s[0]).filter(y=>y>=6.5),range(90,124,7),wall,white)
    skin(shield,'RCS-side-tile',range(3.33,6.5,16),range(0,1,5),
      (u,t)=>hull(u,sign*(80+(u-3.33)*5.4+t*12),0.016),tiles)
    skin(front,'RCS-side-insulation',[2.22,2.5,3,3.33],range(0,1,11),
      (u,t)=>hull(u,sign*(22+(48+(u-2.22)*11)*t),0.022),white)
    const chevrons:P[][]=[]
    for(const u of [1,1.5,2,2.5,3,4,5,6,7,8,9,11,13,15,17,19,21,23,25,27,29,31]){
      const begin=u<3.3?0:u<6.5?98:124
      const pts=range(begin,180,Math.ceil((180-begin)/3))
      for(let k=1;k<pts.length;k++) {
        const patch=(ax:number,az:number)=>hull(ax,az*sign,0.011)
        chevrons.push([patch(u,pts[k-1]),patch(u+0.019,pts[k-1]),patch(u+0.019,pts[k]),patch(u,pts[k])])
      }
    }
    shield.patches('TPS-sample-seams',chevrons,'#535458')
    for(const u of [8.62,27.18,32.42]){
      const vertices=range(0,180,36).map(t=>hull(u,t*sign))
      const wallGroup=u===8.62?crew:body
      wallGroup.patches('bulkhead',vertices.slice(1).map((v,k)=>[[0,3.27,-u],vertices[k],v]),u===32.42?tiles:white)
    }
  }
  // Retracted gear covers. Characters, mission patches and tile serial numbers omitted.
  for(const s of sides){
    const outline=(u:number,x:number):P=>hull(u,s*(180-x),0.024)
    const edges:P[][]=[]
    for(const x of [0,10]) for(const z of range(1.55,4.11,12).slice(1)) {
      edges.push([outline(z-0.214,x),outline(z,x),outline(z,x+0.62),outline(z-0.214,x+0.62)])
    }
    shield.patches('nose-gear-edge',edges,carbon)
  }
}

function flightDeck(crew:Assembly) {
  // Six forward windscreens. Boundaries follow the curved pressure shell,
  // parameterised by station and polar angle, rather than flat window decals.
  const windscreen = [
    [[5.12,6],[5.35,22],[5.96,21],[5.79,7]],
    [[5.40,25],[5.82,44],[6.34,35],[5.95,23]],
    [[5.97,46],[6.88,51],[6.94,37],[6.38,33]],
  ]
  function fields(name:string,s:number,c:number[][],delta:number,margin:number,tone:string) {
    const mix=(a:number,b:number,q:number)=>a+(b-a)*q
    skin(crew,name,range(margin,1-margin,6),range(margin,1-margin,8),(i,j)=>{
      const b=(k:number)=>mix(mix(c[0][k],c[1][k],i),mix(c[3][k],c[2][k],i),j)
      return hull(b(0),s*b(1),delta)
    },tone)
  }
  for(const s of sides){
    fields('forehead-tile',s,[[5.01,0],[5.53,26],[6.15,22],[6.25,0]],0.029,0,tiles)
    for(const [i,p] of windscreen.entries()){
      fields('windscreen-frame',s,p,0.046,-0.052,carbon)
      fields('windscreen-seal',s,p,0.059,0.025,trim)
      fields('windscreen-'+i,s,p,0.072,0.084,glass)
    }
    const overhead=[[7.68,2],[7.68,13],[8.37,12],[8.37,1.85]]
    fields('overhead-surround',s,overhead,0.024,0,tiles)
    fields('overhead-port',s,overhead,0.036,0.092,glass)
    crew.box('aft-window-gasket',[0.61,0.63,0.035],[0.42*s,5.37,-8.634],tiles)
    crew.box('aft-window',[0.50,0.51,0.037],[0.42*s,5.37,-8.645],glass)
  }
  // Port side hatch below the flight deck. Its rim encloses the small pane.
  const axis:P=[1,-0.12,0.08]
  crew.tube('crew-hatch',0.79,0.20,[2.516,2.71,-7.12],axis,iron)
  crew.tube('hatch-tiles',0.709,0.15,[2.56,2.71,-7.12],axis,tiles)
  crew.tube('hatch-rim',0.311,0.18,[2.567,2.71,-7.12],axis,silver)
  crew.tube('hatch-window',0.224,0.201,[2.569,2.71,-7.12],axis,glass)
  // Flight deck, middeck and equipment bay after the HAER sections, sheet 10.
  crew.box('flight-floor',[3.34,0.13,3.18],[0,4.22,-6.97],iron,false)
  crew.box('middeck-floor',[3.87,0.13,4.36],[0,1.64,-6.3],alloy,false)
  crew.box('flight-panel',[2.88,0.49,0.44],[0,4.66,-5.59],iron,false).rotation.x=0.33
  crew.box('aft-station',[2.55,0.43,0.3],[0,4.55,-8.33],alloy,false)
  for(let i=-4;i<=4;i++)crew.box('MFD',[0.24,0.19,0.05],[i*0.30,4.76,-5.83],glass,false)
  for(const side of sides){
    for(let j=0;j<3;j++)crew.box('middeck-lockers',[0.73,1.82,0.74],
      [side*1.56,2.65,-4.97-j*0.92],j%2?alloy:silver,false)
    for(const [x,z] of [[0.66,6.44],[1.03,7.57]]) {
      crew.box('flight-seat',[0.54,0.13,0.58],[side*x,4.64,-z],trim,false)
      crew.box('seat-back',[0.53,0.92,0.12],[side*x,5.01,-z-0.28],iron,false).rotation.x=-0.1
      crew.box('seat-foot',[0.28,0.42,0.35],[side*x,4.43,-z],alloy,false)
    }
  }
  for(let i=0;i<5;i++)crew.box('equipment-bay',[0.52,0.61,1.36],[(i-2)*0.61,1.21,-6.51],alloy,false)
  crew.strut('interdeck-ladder',[-0.53,1.73,-7.63],[-1.10,4.21,-7.63],0.042,alloy,false)
  crew.strut('interdeck-ladder',[-0.53,1.73,-8.12],[-1.10,4.21,-8.12],0.042,alloy,false)
  for(let i=1;i<8;i++)crew.box('ladder-step',[0.10,0.05,0.57],[-0.53-0.071*i,1.73+0.31*i,-7.87],alloy,false)
}

// Semi-span, leading station, lower and upper envelopes (HAER sheets 5/7).
const plan = [
  [2.34,7.14,0.05,2.05],[2.8,7.93,0.10,2.02],[3.30,10.99,0.19,1.96],
  [4,15.27,0.34,1.88],[4.5,18.25,0.41,1.86],[5,19.73,0.46,1.84],
  [5.5,20.60,0.51,1.82],[6,21.25,0.55,1.80],[7,22.26,0.64,1.76],
  [8,23.26,0.74,1.72],[9,24.26,0.84,1.68],[10,25.27,0.94,1.64],
  [11,26.28,1.03,1.61],[11.26,26.6,1.05,1.60],[11.55,27.44,1.08,1.56],
  [11.75,28.28,1.10,1.54],[11.87,28.83,1.11,1.53],[11.9,29.06,1.14,1.50],
]
function wing(frame:Assembly, shield:Assembly, side:number) {
  const leading=(x:number)=>at(plan,x,1), hinge=(x:number)=>28.78+0.043*(x-3.8)
  const trailing=(x:number)=>32.075-0.174*(x-4)
  const first=(x:number)=>Math.min(leading(x)+Math.min(0.86, 0.1+Math.max(0,x-4.32)),leading(x)+(hinge(x)-leading(x))*0.45)
  const span = plan.map(p=>p[0])
  // Rounded nose and gently convex surfaces. Intermediate profiles are
  // interpolations, not wind-tunnel data or control-surface trim angles.
  function surface(x:number, u:number, s:number, lift=0):P {
    const lo=at(plan,x,2), hi=at(plan,x,3)
    const t=(u-leading(x))/(hinge(x)-leading(x))
    const chord=(hi-lo)/2
    const h=t<0.41 ? Math.sqrt(Math.max(0,1-(t/0.41-1)**2)) : 1-0.57*((t-0.41)/0.59)**1.55
    return [side*x,(hi+lo)/2+s*(h*chord+lift),-u]
  }
  for(const s of sides) {
    const cut = (x:number,t:number)=>surface(x,first(x)+(hinge(x)-first(x))*t,s)
    skin(s>0?frame:shield,s>0?'wing-skin':'wing-tile-field',span,range(0,1,20),cut,s>0?white:tiles)
    skin(shield,'leading-glove',span.slice(0,5),[0,0.02,0.06,0.18,0.36,0.6,1],
      (x,t)=>surface(x,leading(x)+(first(x)-leading(x))*t,s),tiles)
    skin(shield,'wing-leading-edge',span.slice(4),[0,0.015,0.06,0.16,0.3,0.53,0.77,1],
      (x,t)=>surface(x,leading(x)+(first(x)-leading(x))*t,s),rcc)
    skin(shield,'leading-edge-border',span,[0,0.03],(x,t)=>
      surface(x,first(x)+Math.min(0.175,(hinge(x)-first(x))*0.48)*t/0.03,s,0.014),tiles)
  }
  // Twenty-two RCC panels per wing. Spacing follows approximate edge
  // distance; panel-specific profiles, T-seals and fasteners are omitted.
  const seams:P[][]=[]
  const ribX = [...range(4.5,5.5,4),...range(5.5,11.25,15).slice(1),11.55,11.76,11.9]
  for(const x of ribX) for(const s of sides) for(let j=0;j<5;j++){
    const point=(xx:number,q:number)=>surface(xx,leading(xx)+(first(xx)-leading(xx))*(q/5)**2,s,0.012)
    seams.push([point(x-0.012,j),point(x,j),point(x,j+1),point(x-0.012,j+1)])
  }
  shield.patches('RCC-22-panel-divisions',seams,tiles)
  // Tip closure and rear spar.
  skin(frame,'tip-cap',range(0,1,10),[-1,1],(t,s)=>surface(11.90,
    leading(11.90)+(hinge(11.90)-leading(11.90))*(0.005+t*0.995),s),tiles)
  skin(frame,'wing-rear-spar',span,[-1,1],(x,s)=>surface(x,hinge(x),s),tiles)
  for(const [a,b] of [[3.6,7.78],[7.95,11.90]]) {
    const point=(x:number,k:number,s:number,lift=0):P=>{
      const lo=at(plan,x,2), hi=at(plan,x,3)
      return [side*x, (lo+hi)*0.5-0.08*k+s*((1-k)*0.24*(hi-lo)+0.052*k+lift),
        -hinge(x)-0.02-(trailing(x)-hinge(x)-0.02)*k]
    }
    const span=range(a,b,10)
    for(const s of sides) {
      skin(s>0?frame:shield,s>0?'elevon':'elevon-belly',span,[0,1],(x,t)=>point(x,t,s),s>0?white:tiles)
    }
    for(const x of [a,b])skin(frame,'elevon-end',[0,1],[-1,1],(k,s)=>point(x,k,s),tiles)
    for(const t of [0,1])skin(frame,'elevon-spar',span,[-1,1],(x,s)=>point(x,t,s),tiles)
    for(const [start,end] of [[0,0.23],[0.89,1]])skin(shield,'elevon-edge-tiles',span,[start,end],(x,k)=>point(x,k,1,0.012),tiles)
    const hinges:P[][]=[], shutters:P[][]=[]
    for(const x of range(a+0.018,b,7)){
      hinges.push([point(x-0.018,0,1,0.02),point(x,0,1,0.02),point(x,0.23,1,0.02),point(x-0.018,0.23,1,0.02)])
      const k=x+(b-a-0.018)/7
      if(k<=b+1e-6)shutters.push([point(x,0.013,1,0.029),point(k-0.043,0.013,1,0.029),
        point(k-0.043,0.178,1,0.029),point(x,0.178,1,0.029)])
    }
    frame.patches('elevon-hinge-covers',hinges,trim)
    frame.patches('elevon-insulation',shutters,white)
  }
  // Spar and ribs become legible in the internal view.
  for(const x of [3.45,4.3,5.25,6.4,7.5,8.6,9.7,10.8]){
    frame.strut('wing-rib',surface(x,leading(x)+0.34,0),surface(x,hinge(x),0),0.061,alloy,false,6)
  }
  frame.strut('wing-spar',surface(2.52,27.8,0),surface(11.72,28.65,0),0.083,iron,false)
}

function tail(frame:Assembly,shield:Assembly) {
  // y, swept leading edge, rudder hinge, trailing edge, half thickness
  const fin=[
    [5.94,27.09,31.5,32.05,0.73],[6.54,27.36,31.88,32.69,0.69],
    [7.44,27.86,32.2,32.69,0.66],[7.92,28.27,32.49,34.23,0.63],
    [8.22,28.57,32.15,34.35,0.62],[10.52,30.88,33.63,35.50,0.5],
    [13.12,33.49,35.34,36.83,0.38],[13.64,34.05,35.49,37.04,0.35],
    [13.88,34.46,35.61,36.98,0.34],[14.08,35.07,35.87,36.87,0.32],
  ]
  const edge=(y:number)=>at(fin,y,1), seam=(y:number)=>at(fin,y,2), trailing=(y:number)=>at(fin,y,3)
  function tip(y:number,k:number,sign:number,off=0):P {
    const a=edge(y), b=trailing(y)
    const t=(k-a)/(b-a)
    return [sign*(at(fin,y,4)*(0.08+0.92*Math.max(0,Math.sin(PI*t))**0.59)+off),y,-k]
  }
  const rows=fin.map(p=>p[0])
  for(const s of sides){
    const face=(y:number,t:number)=>tip(y,edge(y)+(seam(y)-edge(y))*t,s)
    skin(frame,'vertical-fin',rows,[0,0.026,0.06,0.12,0.22,0.37,0.56,0.8,1],face,white)
    skin(shield,'fin-edge-tiles',rows,[0,0.026,0.06,0.1],(y,t)=>
      tip(y,edge(y)+(seam(y)-edge(y))*t,s,0.012),rcc)
    for(const ys of [rows.slice(0,4),[7.92,8.22,10.51],[10.55,13.12,13.46], [13.46,...rows.slice(7)]]){
      const aft=(y:number,t:number,o=0)=>tip(y,seam(y)+(trailing(y)-seam(y))*t,s,o)
      const blade=ys.length===3
      skin(frame,blade?'rudder-speed-brake':'fin-cap',ys,[0,0.2,0.5,0.8,0.97,1],
        (y,t)=>aft(y,t),blade?white:tiles)
      if(blade){
        skin(shield,'rudder-hinge-line',ys,[0,0.09],(y,t)=>aft(y,t,0.017),tiles)
        skin(shield,'rudder-edge',ys,[0.86,0.97,1],(y,t)=>aft(y,t,0.022),tiles)
      }
    }
    skin(frame,'fin-top',range(0,1,15),[0,1],(k,t)=>
      tip(14.08,edge(14.08)+(trailing(14.08)-edge(14.08))*k,s*t),rcc)
  }
  for(const along of [edge,trailing])skin(frame,'fin-strip',rows,[-1,1],(y,t)=>tip(y,along(y),t),tiles)
  skin(frame,'rudder-hinge',rows,[-1,1],(y,t)=>tip(y,seam(y),t),tiles)
  frame.strut('fin-spar',[0,4.55,-28.82],[0,13.89,-35.61],0.16,iron,false)
  // The flap is a separate tile-faced component under the SSME cluster.
  shield.box('body-flap',[5.73,0.29,2.18],[0,0.23,-33.38],tiles).rotation.x=-0.31
  shield.strut('flap-pivot',[2.85,0.58,-32.42],[-2.85,0.58,-32.42],0.18,iron)
}

function propulsion(engines:Assembly, oms:Assembly,front:Assembly) {
  // HAER SSME sheet 2. Bell outer diameter 2.29 m, installed assembly
  // envelope 4.27 m. Separate feed hardware and turbopumps inside the skirt.
  for(const s of [0,-1,1]){
    const exit:P = s?[1.51*s,2.76,-35.26]:[0,5.73,-34.48]
    const axis = vec([0.035*s, s?-0.17:-0.28,-1]).normalize()
    const p=(h:number):P=>vec(exit).addScaledVector(axis,-h).toArray()
    engines.tube('SSME-gimbal-shroud',1.02,0.70,
      [1.51*s,s?2.99:5.37,-32.34],[0,0,-1],iron,1.28,true,32)
    nozzle(engines,'space-shuttle-main-engine',exit,axis.toArray(),1.145,2.53,'#62656d',40,7)
    engines.tube('SSME-hot-gas-manifold',0.41,0.73,p(2.93),axis.toArray(),iron,0.32,false)
    engines.tube('SSME-gimbal',0.22,0.82,p(3.86),axis.toArray(),alloy,0.28,false)
    for(const i of sides){
      const q=vec(p(3.2)).add(vec([0.59*i,0.11*i,0])).toArray()
      engines.tube('SSME-turbopump',0.255,0.82,q,axis.toArray(),i>0?alloy:'#8e7564',0.28,false)
      engines.strut('SSME-propellant-line',q,p(2.64),0.096,silver,false)
    }
  }
  // HAER OV-103 sheet 12. Aperture count and grouped directions describe
  // the layout, not measured thrust vectors, exhaust trajectories or commands.
  function jet(at:P,normal:P,small=false) {
    const group=at[2]>-5?front:oms
    const r=small?0.078:0.126
    const axis=vec(normal).normalize()
    group.tube(small?'RCS-vernier':'RCS-primary',r*0.70,0.16,at,axis.toArray(),carbon,r,true,12)
    group.ring('RCS-aperture',r*0.82,r*1.06,vec(at).addScaledVector(axis,0.083).toArray(),axis.toArray(),trim)
  }
  for(const j of [-1,0,1]){
    jet(hull(1.74,15*j),[0,0.39,1])
    jet(hull(2.92,11*j),[0,1,0.06])
  }
  for(const s of sides){
    for(const t of [81,97])jet(hull(3.08,t*s),[s,0,0.04])
    for(const u of [2.37,2.72])jet(hull(u,106*s),[s*0.48,-1,0.36])
    jet(hull(2.05,109*s),[s*0.47,-1,0.34],true)
    front.sphere('forward-RCS-tank',0.54,[s*0.69,2.01,-2.81],s>0?trim:alloy)
    // Offset pods have tilted, unequal cross-sections and squared-off rear
    // thrust blocks. Hardware clears the central SSME at the nozzle exits.
    const pod=[
      [27.08,1.89,4.95,0.51,0.86],[27.30,1.98,5.10,0.86,1.18],
      [27.96,2.02,5.29,1.38,1.47],[29.2,2.09,5.47,1.61,1.57],
      [30.43,2.11,5.53,1.73,1.65],[32.34,2.12,5.56,1.76,1.71],
    ]
    function podPoint(u:number,k:number):P {
      const c=Math.sign(Math.cos(k))*Math.abs(Math.cos(k))**0.74
      const t=Math.sign(Math.sin(k))*Math.abs(Math.sin(k))**0.93
      return [s*(at(pod,u,1)+at(pod,u,3)*c),at(pod,u,2)+at(pod,u,4)*t-0.24*c,-u]
    }
    const angles=range(0,2*PI,32)
    skin(oms,'OMS-RCS-pod',pod.map(p=>p[0]),angles,podPoint,white)
    for(const u of [27.08,32.34]){
      const rim=angles.map(k=>podPoint(u,k))
      oms.patches('OMS-bulkhead',rim.slice(1).map((p,k)=>[[at(pod,u,1)*s,at(pod,u,2),-u],rim[k],p]),u<30?white:tiles)
    }
    const root:P=[s*2.20,5.73,-32.33]
    const end:P=[s*2.31,6.29,-33.99]
    const axis=vec(end).sub(vec(root)).normalize().toArray()
    oms.tube('OMS-pivot',0.56,0.44,root,axis,iron)
    nozzle(oms,'OMS-engine',end,axis,0.61,1.54,'#818187',28,2)
    oms.box('aft-RCS-block',[0.96,1.12,1.59],[s*3.31,5.05,-32.97],tiles)
    oms.box('aft-RCS-jacket',[0.99,0.46,1.63],[s*3.31,5.05,-32.97],white)
    for(let j=0;j<4;j++)jet([s*3.78,5.05,-32.50-j*0.335],[s,0,0])
    for(let j=0;j<3;j++){
      jet([s*3.59,5.61,-32.63-j*0.416],[0.08*s,1,0])
      jet([s*3.40,4.49,-32.63-j*0.416],[0.08*s,-1,0])
    }
    for(const x of [3.17,3.52])jet([s*x,5.10,-33.77],[0,0,-1])
    jet([s*3.69,4.49,-33.54],[0,-1,0],true)
    jet([s*3.8,4.72,-33.38],[s,-0.12,0],true)
    for(const x of [1.49,2.76]){
      oms.tube('OMS-tank',0.58,2.64,[s*x,5.59,-29.97],Z,x<2?alloy:iron,0.58,false)
      for(const z of [28.65,31.29])oms.sphere('OMS-tank-end',0.58,[s*x,5.59,-z],silver)
    }
  }
}

export function buildShuttle(c:Context) {
  const part=(name:string,offset:P)=>section(c,ORBITER_SCALE,name,offset)
  const frame=part('frame',[0.25,0,0])
  const crew=part('crew',[0,1.12,0.94])
  const bay=part('payload',[-1.25,1.5,-0.1])
  const main=part('engine',[0,-0.39,-1.8])
  const oms=part('propulsion',[1.41,0.67,-0.72])
  const shield=part('heatshield',[0,-1.48,0.09])
  const front=part('forward-rcs',[0.16,0,1.95])
  fuselage(frame,shield,front,crew)
  for(const s of sides)wing(frame,shield,s)
  tail(frame,shield)
  flightDeck(crew)
  propulsion(main,oms,front)
  loadBay(bay,frame)
  return true
}
