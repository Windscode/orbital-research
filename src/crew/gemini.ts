import { Y, step, vec, type Assembly, type Context, type P } from '../modelAssembly'
import { alloy, carbon, glass, iron, range, section, sides, silver, skin } from './structure'
import { flushPort, panel, polar, rad, turn, vessel } from './capsule'
import { geminiAdapter, inch, station } from './geminiAdapter'

// Gemini VIII, approaching Agena 5003. +Y is forward, +Z is TY, +X is
// RX in McDonnell's station drawing. Front view has RX on the left.
const scale=1.23,dark='#232a33',grey='#646a70',seal='#302e2c',face='#acb1b1',rust='#a56842'
const rcsR=19.33*inch
const r=(z:number)=>(45-(z-103.44)*25.67/70.53)*inch
const p=(a:number,z:number,d=0)=>polar(a,r(z)+d,station(z))

function craft(g:Assembly){
  g.lathe('cabin-cone',[[45*inch,0],[rcsR,station(173.97)]],[0,0,0],Y,dark,true,112)
  const ridges:P[][]=[],frames:P[][]=[]
  for(let j=0;j<124;j++){
    const a=j*turn/124
    const v=(i:number,u:number)=>p(a+u*.009,i,u===0?.009:.002)
    for(const s of sides)ridges.push([v(104,0),v(104,s),v(173,s),v(173,0)])
    if(j%4===0)frames.push([p(a,104,.011),p(a+.016,104,.011),p(a+.016,173,.011),p(a,173,.011)])
  }
  g.patches('Rene41-beads',ridges,'#49505a')
  g.patches('cabin-frame-seams',frames,carbon)
  for(const z of [104,132.5,160.2,173.44]){
    g.lathe('blanket-ring',[[r(z)+.013,station(z)],[r(z+.53)+.013,station(z+.53)]],
      [0,0,0],Y,z===104?iron:carbon,true,112)
  }
  // Recessed pressure vessel, SEDR 300 II fig. 2-6. The bay wall shape
  // is estimated from the drawing; only the outer diameters are datums.
  const plan=[[-.12,-.765],[.13,-.765],[.69,-.384],[.746,-.04],[.691,.439],
    [.404,.734],[-.404,.734],[-.691,.439],[-.746,-.04],[-.69,-.384],[-.464,-.603],[-.12,-.765]]
  skin(g,'crew-pressure-wall',[105,123,151,166],range(0,plan.length-1,plan.length-1),
    (z,i)=>[plan[i][0]*r(z)/1.034,station(z),plan[i][1]*r(z)/1.034],alloy,false)
  g.tube('aft-bulkhead',1.006,.03,[0,.036,0],Y,silver,1.006,false,56)
  g.tube('forward-bulkhead',.446,.031,[0,station(167),0],Y,silver,.441,false)
  for(const s of sides){
    const a=s*.506
    const pane=(name:string,z0:number,z1:number,width:number,d:number,tone:string)=>{
      skin(g,name,range(z0,z1,7),range(-1,1,17),(z,u)=>{
        const arc=a+s*(.11*u+(z-z0)/(z1-z0)*.039)*.32
        return p(arc+u*width,z,d)
      },tone)
    }
    pane('hatch-sill',106,149.8,.373,.018,grey)
    pane('pilot-hatch',106.75,149.05,.353,.028,carbon)
    pane('hatch-panel',107.3,148.43,.341,.033,'#353e49')
    const beads:P[][]=[]
    for(const u of range(-.264,.264,11)){
      beads.push([p(a+u,108,.036),p(a+u+.009,108,.038),p(a+u+.009,136,.039),p(a+u,136,.036)])
    }
    g.patches('hatch-ribs',beads,iron)
    for(const z of [112,143]){
      g.strut('hatch-hinge',p(s*.889,z-2.5,.025),p(s*.889,z+2.5,.027),.024,alloy)
    }
    // The flat window faces forward. A long, low fairing blends the
    // raised rim into the corrugated heat-resistant shingles.
    const w=rad(s*32),z0=139.1
    const centre=p(w,z0,.123)
    const axis=vec(polar(w,.707,.707)).normalize().toArray()
    const radial=vec(polar(w,.707,-.707)),tangent=vec(polar(w,0,0,1))
    const outline=(u:number,f:number)=>{
      const c=vec(centre).addScaledVector(tangent,.184*Math.cos(u))
        .addScaledVector(radial,.171*Math.sin(u))
      const t=139.1-14.8*Math.sin(u)
      const end=p(w+.267*Math.cos(u),t,t>149?.014:.052)
      return c.lerp(vec(end),f).toArray()
    }
    skin(g,'window-fairing',range(0,turn,40),range(0,1,7),outline,'#434a53')
    const track=(f:number,u:number)=>p(w+.223*u*(1-f*.636),149.8+15.2*f,.017)
    skin(g,'window-channel',range(0,1,8),range(-1,1,12),track,'#202831')
    g.tube('window-collar',.179,.054,step(centre,axis,.009),axis,iron,.168)
    g.ring('window-gasket',.135,.164,step(centre,axis,.037),axis,rust)
    g.tube('window',.14,.013,step(centre,axis,.037),axis,'#324e63',.144)
    g.ring('window-mask',.123,.148,step(centre,axis,.044),axis,seal)
    for(const z of [112,127,146]){
      const az=rad(85*s)
      panel(g,'equipment-door',[.327,.299,.026],az,r(z)+.014,station(z),dark).rotateX(-rad(20))
      for(const t of sides)panel(g,'recessed-latch',[.049,.025,.009],az,r(z)+.033,station(z),grey,true,t*.113)
    }
  }
}

function shield(g:Assembly){
  const sphere=144*inch,rim=45*inch
  const shift=Math.sqrt(sphere**2-rim**2)
  const profile=range(.003,rim,20).map((r):[number,number]=>[r,shift-Math.sqrt(sphere**2-r*r)])
  g.lathe('Gemini-shield',profile,[0,0,0],Y,'#9a7459',true,80)
  g.tube('shield-centre',.005,.006,[0,shift-sphere+.0028,0],Y,rust)
  g.lathe('shield-attachment',[[rim-.067,-.011],[rim,-.007],[rim,.014],[rim-.023,.017]],[0,0,0],Y,iron,true,80)
}

function returnControl(g:Assembly){
  const y=station(173.97)
  g.lathe('RCS-barrel',[[rcsR,0],[rcsR,18*inch]],[0,y,0],Y,carbon,true,88)
  g.lathe('RCS-cylinder',[[.265,0],[.265,18*inch]],[0,y,0],Y,iron,false,56)
  for(let i=0;i<8;i++){
    const t=i*turn/8
    skin(g,'beryllium-shingle',[y+.003,y+18*inch-.005],range(t+.009,t+turn/8-.009,11),
      (h,a)=>polar(a,rcsR+.002,h),i%2===0?dark:'#313841')
    panel(g,'RCS-stringer',[.024,.434,.067],t,.449,y+.228,alloy,false)
  }
  // MSC-G-R-66-4, fig. 3.1-6, viewed from the nose. Rings A and B
  // contain eight chambers each, with separate supply and pressurization.
  const pairs=[[1,8],[2,3],[5,4],[6,7]]
  for(const ring of ['A','B']){
    const z=ring==='A'?181.35:187.78
    for(const [j,[pitch,yaw]] of pairs.entries()){
      const a=rad([45,-45,-135,135][j]),x=Math.sign(Math.sin(a)),top=Math.sign(Math.cos(a))
      for(const id of [pitch,yaw]){
        const t=a+x*top*(id===pitch?-.133:.133)
        const normal:P=id===pitch?[0,0,top]:[x,0,0]
        const exit=polar(t,.519,station(z))
        flushPort(g,'RCS-'+ring+id,exit,normal,.036,.099,alloy)
        g.tube('return-valve',.025,.055,step(exit,normal,-.125),normal,iron,.034,false)
      }
    }
    const a=ring==='A'?0:Math.PI
    for(const s of sides){
      vessel(g,'RCS-'+(s>0?'fuel':'oxidizer'),polar(a+s*.231,.368,y+.228),.069,.362,s>0?iron:alloy)
    }
    g.sphere('RCS-pressurant',.069,polar(a+Math.PI/2,.341,y+.214),'#b08c4f')
  }
  for(const d of [.006,18*inch-.016])g.ring('RCS-rim',.265,.497,[0,y+d,0],Y,iron)
}

function rendezvous(g:Assembly){
  const nose=station(233.97),m=station(201.47),start=station(191.97),top=16.15*inch
  g.lathe('R-and-R',[[rcsR,start],[rcsR,m],[top,nose]],[0,0,0],Y,dark,true,96)
  for(let i=0;i<8;i++){
    const a=i*turn/8
    g.strut('recovery-line',polar(a,rcsR,start),polar(a,rcsR,m),.009,iron)
    g.strut('nose-line',polar(a,rcsR,m),polar(a,top,nose-.002),.009,iron)
  }
  // Only the spacecraft's three receptacles are here. The docking
  // cone and hooks are on the separate target vehicle (SEDR 300 II §13).
  g.ring('docking-face',.272,top,[0,nose-.006,0],Y,alloy)
  g.ring('capture-rim',.376,top,[0,nose,0],Y,iron)
  g.tube('radar-base',.286,.032,[0,nose-.037,-.046],Y,'#b9b4a6')
  const loc=[[-.116,.011],[.116,.011],[-.116,-.165],[.116,-.165]]
  for(const [i,[x,z]] of loc.entries()){
    const pos:P=[x,nose-.012,z]
    g.tube(i===3?'radar-Tx':'radar-Rx',.083,.019,pos,Y,i===3?'#454957':'#78797a')
    g.ring('radar-ring',.071,.083,step(pos,Y,.011),Y,silver)
  }
  for(const s of sides){
    const a=s*.431
    panel(g,'recovery-bracket',[.21,.061,.173],a,.294,nose-.052,iron)
    g.tube(s===1?'drogue-chute-cap':'pilot-chute-cap',.095,.057,polar(a,.283,nose-.03),Y,silver)
    g.tube('parachute-tube',.098,.265,polar(a,.283,nose-.184),Y,alloy,.098,false)
    panel(g,'umbilical-pad',[.091,.098,.025],s*.795,.426,nose-.141,silver)
  }
  for(const a of [Math.PI,Math.PI/3,-Math.PI/3]){
    panel(g,'latch-receptacle',[.113,.12,.074],a,.387,nose-.06,iron)
    panel(g,'hook-seat',[.085,.033,.035],a,.417,nose-.041,carbon)
    panel(g,'latch-door',[.114,.161,.031],a,.435,nose-.176,alloy).rotateX(-.092)
    g.tube('lock-pin',.012,.11,polar(a,.446,nose-.033),polar(a,0,0,1),silver)
  }
  g.tube('main-chute',.375,.494,[0,station(203.03),0],Y,'#b69465',.357,false,48)
  for(const z of [196,209])g.tube('parachute-band',.378,.021,[0,station(z),0],Y,iron,.378,false)
  const y=station(218.85)
  g.tube('index-socket',.048,.336,[0,y,.319],[0,0,1],iron,.045)
  g.tube('docking-index-bar',.017,.554,[0,y,.747],[0,0,1],silver,.017)
  g.tube('index-tip',.021,.028,[0,y,1.025],[0,0,1],'#b36839')
  const base:P=[0,nose+.004,.136]
  g.tube('UHF-mount',.056,.04,base,Y,carbon)
  g.tube('UHF-stub',.019,.249,step(base,Y,.131),Y,alloy,.012)
}

function cockpit(g:Assembly,a:Assembly) {
  // Crew station as shown in the mission report, fig. 3.1-8.
  // Left command pilot, right pilot. Both eject through the dorsal hatches.
  for(const s of sides){
    const x=s*.323
    g.box('ejection-seat',[.435,.495,.116],[x,.477,-.216],carbon,false).rotation.x=.17
    g.box('seat-back',[.455,.116,.714],[x,.205,.063],iron,false).rotation.x=.213
    g.box('liner',[.377,.087,.614],[x,.289,.064],'#716b5d',false).rotation.x=.213
    g.box('headrest',[.286,.118,.207],[x,.167,.507],carbon,false)
    g.box('heel-support',[.365,.384,.071],[x,.848,-.232],alloy,false)
    for(const u of sides){
      const t=x+u*.184
      g.strut('seat-rail',[t,.213,-.376],[t,.075,.622],.019,silver,false)
      g.strut('lap-strap',[x+u*.151,.239,.342],[x+u*.085,.477,-.144],.027,'#c5b691',false)
      g.strut('ejection-guide',[t,.194,-.27],[t,.653,-.219],.021,alloy,false)
    }
    g.strut('hand-control',[x,.534,-.208],[x,.596,.003],.024,iron,false)
    g.tube('control-stick',.033,.103,[x,.613,.037],[0,.34,.942],carbon,.034,false)
    g.box('side-console',[.112,.493,.223],[s*.559,.608,.019],alloy,false)
    // The principal displays face aft toward the seats.
    g.box('instrument-panel',[.41,.117,.332],[s*.235,.905,.069],iron,false)
    for(const off of [-.138,0,.138]){
      const c:P=[s*.235+off,.834,.122]
      g.tube('gauge',.054,.026,c,Y,silver,.055,false)
      g.tube('gauge-dial',.044,.009,step(c,Y,-.017),Y,carbon,.044,false)
      g.strut('pointer',step(c,Y,-.026),[c[0]+.02,.808,.148],.004,face,false,6)
      g.box('breaker',[.084,.042,.055],[c[0],.83,-.022],alloy,false)
    }
    panel(a,'avionics-shelf',[.598,.592,.258],s*1.63,.884,.426,alloy,false).rotateX(-.349)
    for(let j=0;j<4;j++){
      panel(a,'electronics-bay',[.107,.464,.185],s*1.63,.867,.443,iron,false,j*.144-.228).rotateX(-.349)
    }
    const t=s*rad(128)
    panel(a,'scan-housing',[.183,.346,.073],t,r(114)+.025,station(114),iron).rotateX(-.349)
    a.tube('horizon-scanner',.069,.046,p(t,113,.089),polar(t,1,.348),carbon)
  }
  g.box('central-console',[.145,.465,.296],[0,.56,-.082],iron,false)
  for(let j=-2;j<=2;j++)g.box('mode-switch',[.078,.022,.053],[0,.611+j*.059,.063],silver,false)
  a.box('guidance-computer',[.453,.58,.146],[0,.603,-.837],iron,false).rotation.x=.349
  for(const s of sides)for(let j=0;j<4;j++){
    a.box('computer-module',[.192,.097,.151],[s*.106,.426+j*.123,-.90+j*.044],alloy,false).rotation.x=.349
  }
}

export function buildGeminiEight(c:Context){
  const part=(id:string,d:P)=>section(c,scale,id,d)
  craft(part('crew',[.14,.773,0]))
  cockpit(part('cabin',[.973,.4,1.063]),part('avionics',[-.612,.261,-1.016]))
  shield(part('heatshield',[-1.529,-.053,.607]))
  returnControl(part('rcs',[0,1.339,0]))
  rendezvous(part('docking',[0,2.518,0]))
  geminiAdapter(part('service',[0,-1.706,0]),part('retro',[0,-.705,0]),
    part('propulsion',[1.317,-1.026,.036]),part('oams-8',[-1.16,-1.74,-.69]),part('eva',[0,-2.689,.717]))
  return true
}
