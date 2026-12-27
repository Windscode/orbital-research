import { Y, step, vec, type Assembly, type Context, type P } from '../modelAssembly'
import { alloy, carbon, iron, nozzle, sides, silver } from './structure'
import { darkGold, gold, graphite, ivory, lunarPart, pewter, radial, station as p } from './lunarStructure'

const pad=167.57, pivot=116.01

/** MLI is drawn as individual blankets under tension between straight seams.
 * Folds depend only on the seam grid. No random displacement between builds. */
function blankets(a:Assembly) {
  const tones=['#9b5026','#bf6829','#df9146','#edb460','#cd7d33','#824423','#302f31','#43413f']
  const folds:P[][][]=tones.map(()=>[])
  const upper:P[][]=[], lower:P[][]=[], skirt:P[][]=[]
  const at=(j:number,i:number,r:number,h:number)=>radial(j,r,h,i*27)
  for(let j=0;j<4;j++) for(const bevel of [false,true]){
    const next=bevel?(j+1)%4:j
    const left=bevel?1:-1
    const point=(u:number,h:number,puff=0):P=>{
      const r=84.5+puff
      return vec(at(j,left,r,h)).lerp(vec(at(next,bevel?-1:1,r,h)),u).toArray()
    }
    const corners=(h:number,k:number)=>[point(0,h),point(1,h),point(1,k),point(0,k)]
    const inner=(i:number,h:number,r:number)=>at(i?next:j,(i?(bevel?-1:1):left)*r/84.5,r,h)
    upper.push([point(0,198),point(1,198),inner(1,198,18),inner(0,198,18)])
    // Cover the bays at the sides. Leave a recess for the four rounded
    // lower tank ends and the central gimbal and bell.
    if(bevel) lower.push([point(0,129.14),point(1,129.14),p(Math.sign(point(0,172)[0])*27,129.14,Math.sign(point(0,172)[2])*27)])
    skirt.push(corners(191,198))
    const cols=bevel?7:5
    const seam=(b:number,k:number)=>{
      const n=(j+2)*13+b*5+k*31
      const u=(b+(b===0||b===cols?0:.24*Math.sin(n*2)))/cols
      const h=191-10.31*(k+(k===0||k===6||b===0||b===cols?0:.27*Math.sin(n*7)))
      return point(u,h)
    }
    for(let k=0;k<6;k++)for(let b=0;b<cols;b++){
      const seed=3*j+11*k+19*b+2*k*b
      const ring=[seam(b,k+1),seam(b+1,k+1),seam(b+1,k),seam(b,k)]
      const u=(b+.5+.17*Math.cos(seed))/cols, h=191-(k+.5+.17*Math.sin(seed))*10.31
      const tip=point(u,h,.34+2.23*(.5+.5*Math.cos(seed*13)))
      const dark=(k===0&&bevel&&b!==0)||(b===cols-1&&k<3&&j===2)
      ring.forEach((v,i)=>{
        const rank=dark?6+(i+seed)%2:(seed%3===0?2:0)+(i+seed)%4
        folds[rank].push([v,ring[(i+1)%4],tip])
      })
    }
    a.strut('blanket-seam',point(0,129.14),point(0,198),0.58,'#f0bd73')
  }
  folds.forEach((t,i)=>a.patches('descent-blanket',t,tones[i]))
  a.patches('thermal-skirt',skirt,graphite)
  a.patches('descent-top-shield',upper,'#b48142')
  a.patches('descent-lower-shield',lower,darkGold)
  // Wrap the lower domes instead of cutting a flat deck through the tanks.
  const surrounds:P[][]=[],domes:P[][]=[]
  for(let i=0;i<4;i++) for(let k=0;k<24;k++){
    const rays=[k,k+1].map(n=>{
      const dr=Math.sin(n*Math.PI/12),dt=Math.cos(n*Math.PI/12)
      const r=Math.min((dr<0?-27:30.5)/dr,27/Math.abs(dt))
      const q=(d:number,y:number)=>radial(i,54+d*dr,y,d*dt)
      return [q(r,129.14),q(16,129.14),q(9,125.9)]
    })
    const [b,e]=rays
    surrounds.push([b[0],e[0],e[1],b[1]])
    domes.push([b[1],e[1],e[2],b[2]],[b[2],e[2],radial(i,54,124.23)])
    const plate=[k,k+1].map(n=>{
      const x=Math.sin(n*Math.PI/12),z=Math.cos(n*Math.PI/12)
      const edge=27/Math.max(Math.abs(x),Math.abs(z))
      return [p(edge*x,129.14,edge*z),p(24*x,129.14,24*z)]
    })
    if(!i) surrounds.push([plate[0][0],plate[1][0],plate[1][1],plate[0][1]])
  }
  a.patches('underside-shield',surrounds,'#65462d')
  a.patches('tank-end-cover',domes,'#b5864d')
}

function gear(a:Assembly) {
  // Deployed cantilever gear. Datum at a level surface through the pads,
  // with no reconstruction of individual strut strokes or soil penetration.
  for(let i=0;i<4;i++){
    const q=(r:number,h:number,t=0)=>radial(i,r,h,t)
    const foot=q(pad,72.85), ball=q(pad,78), top=q(pivot,185.71)
    const along=(s:number):P=>vec(top).lerp(vec(ball),s).toArray()
    a.lathe('footpad',[[2,0],[8,0],[12,1],[16.5,3.3],[18.5,5.4],[18.5,6],[17.7,6],[15.6,4.35],[10.2,2.5],[2,2.0]],foot,Y,'#d4ad69',true,48)
    a.tube('footpad-hub',3.7,3,q(pad,74.35),Y,pewter)
    a.sphere('foot-ball-joint',3.1,ball,silver,true)
    a.strut('primary-piston',along(.68),ball,2.2,silver)
    a.strut('primary-strut',top,along(.72),4.3,i?gold:graphite)
    a.strut('primary-wrap',along(.045),along(.23),4.53,i?darkGold:graphite)
    a.strut('primary-collar',along(.663),along(.722),4.61,graphite)
    a.strut('primary-gland',along(.722),along(.757),3.02,pewter)
    for(let k=0;k<4;k++) a.strut('strut-tape',along(.237+.102*k),along(.26+.102*k),4.47,k%2?darkGold:'#ddac59')
    a.sphere('outrigger-joint',4.7,top,alloy,true)
    const hinge=q(101.5,116), lug=along(.705)
    for(const s of sides){
      const base=q(83,129.14,27*s), tip=q(101.5,122,40*s)
      // The upper and lower outriggers support the primary pivot. A
      // separate deployment truss carries the secondary-strut latches.
      a.strut('outrigger-upper',q(83,196,27*s),top,1.65,pewter)
      a.strut('outrigger-lower',base,top,1.43,gold)
      a.strut('deployment-truss',base,tip,1.11,iron)
      a.strut('deployment-crossbar',hinge,tip,1.09,alloy)
      a.strut('deployment-link',q(83,146,27*s),tip,1.03,alloy)
      a.sphere('gear-downlock',2.8,tip,graphite,true)
      a.strut('secondary-strut',tip,lug,1.54,pewter)
      a.strut('secondary-sleeve',tip,vec(tip).lerp(vec(lug),.50).toArray(),2.09,darkGold)
      a.strut('deploy-spring',q(83,139,27*s),q(99,123,39*s),1.42,gold)
    }
    if(i){
      // LM-5 had three probes. Show their attachment and the nearby bent
      // stubs only. A straight 67.5 in probe would penetrate the surface.
      a.strut('probe-bracket',q(pad,76,-2),q(pad+2,78.6,-16.7),.63,pewter)
      a.strut('probe-collar',q(pad+2,78.6,-16.7),q(pad+2,74.1,-19),.74,graphite)
      a.strut('bent-contact-probe',q(pad+2,74.1,-19),q(pad-14,73.5,-28),.43,silver)
    }
  }
  a.box('eva-porch',[32,1.5,45],p(0,199.25,103.5),pewter)
  for(let i=0;i<20;i++) a.box('porch-tread',[31,.37,.73],p(0,200.15,83+2.17*i),silver)
  const along=(x:number,d:number):P=>step(p(x,182,126.35),vec([0,78-185.71,pad-pivot]).normalize().toArray(),d)
  for(const s of sides){
    a.strut('porch-knee',p(s*14,199,125),p(s*2,185.71,pivot),1.03,iron)
    a.strut('ladder-rail',along(s*10,0),along(s*10,86),.85,silver)
    a.strut('ladder-lug',p(0,185.71,pivot),along(s*10,1),1.15,alloy)
    a.strut('ladder-lug',p(0,122,146.5),along(s*10,67),1.15,alloy)
  }
  for(let i=0;i<9;i++)a.strut('ladder-rung',along(-10,2+9*i),along(10,2+9*i),.78,ivory)
}

// In-plane axes for a quadrant's diagonal equipment face.
function quad(i:number,d:number,xe:number,width=0){
  return radial(i,(d-width)*Math.SQRT1_2,xe,(d+width)*Math.SQRT1_2)
}

function equipment(a:Assembly, ex:Assembly){
  for(const s of sides) for(const t of [38,55]){
    a.box('descent-battery',[15,19,16],p(38*s,141,t),pewter,false)
    a.box('battery-terminals',[13,1.5,14],p(38*s,151,t),iron,false)
  }
  a.sphere('descent-water',14.2,p(43.2,168.6,-43.2),silver)
  a.sphere('DPS-helium',14.7,p(-44,150,-44),alloy)
  a.sphere('descent-oxygen',9.62,p(-40,179,-48),silver)
  a.tube('stowed-s-band',4,44,p(31.2,171,80.4),Y,'#c9a465')
  a.box('landing-radar-support',[20,7,23],p(42,125,-46),graphite)
  a.box('landing-radar',[23,4,25],p(42,119,-46),pewter).rotation.x=.13
  a.box('landing-radar-aperture',[21,1,23],p(42,116.35,-45.67),carbon).rotation.x=.13
  // LM-5 carried EASEP. No RTG cask, Apollo 12 ALSEP or later rover.
  for(const i of [1,3]){
    const mesa = i===3, name=mesa?'MESA':'SEQ'
    const face=(h:number,t:number,r:number)=>quad(i,r,h,t)
    const width=mesa?43:49, low=mesa?153:137,high=190, r=mesa?83:86
    const outline=(d:number)=>[face(low,-width/2,d),face(low,width/2,d),face(high,width/2,d),face(high,-width/2,d)]
    const front=outline(r), back=outline(77)
    ex.patches(name+'-frame',front.map((v,k)=>[v,front[(k+1)%4],back[(k+1)%4],back[k]]),graphite)
    ex.patches(name+'-closed',[front],mesa?'#af712c':'#34312d')
    front.forEach((v,k)=>ex.strut(name+'-rim',v,front[(k+1)%4],.89,k%2?gold:pewter))
    for(const s of sides){
      ex.strut(name+'-hinge',face(low,s*8,r+.6),face(low,s*18,r+.6),1.24,alloy)
      ex.strut(name+'-retainer',face(low+2,s*15,r+.7),face(high-1,s*15,r+.7),.64,'#dca24d')
    }
    ex.strut(name+'-handle',face(high-5,-6,r+1),face(high-5,6,r+1),.88,silver)
    if(mesa){
      ex.box('MESA-stowage',[33,30,8],face(171,0,72),silver,false).rotation.y=-Math.PI/4
      ex.strut('MESA-release',face(high-1,18,r+.61),p(-17,198,97),.38,'#d08e49')
    }else{
      for(const s of sides) ex.box(s===1?'EASEP-reflector-case':'EASEP-passive-seismic-case',
        [20,41,6],face(163,s*11.4,81.4),s===1?ivory:alloy,false).rotation.y=3*Math.PI/4
    }
  }
}

function deflector(a:Assembly,i:number){
  // Four curved, flared blast shields attached to the descent structure.
  // The upper edge tucks below the vertical jet. The lower lip fans out.
  const rims=[0,1].map(k=>Array.from({length:7},(_,j)=>{
    const u=j/3-1
    return quad(i,(k?87:99.5)-(k?2:4)*u*u,k?234:194+2*u*u,(k?5:19.8)*u)
  }))
  const [bottom,top]=rims
  a.patches('plume-deflector',top.slice(1).map((v,j)=>[bottom[j],bottom[j+1],v,top[j]]),'#706d67')
  for(const j of [0,6]){
    a.strut('deflector-edge',top[j],bottom[j],.42,silver)
    a.strut('deflector-brace',top[j],quad(i,77,197,(j-3)*4),.72,alloy)
    a.strut('deflector-base',bottom[j],quad(i,77,191,(j-3)*8),.68,alloy)
  }
}

function propulsion(a:Assembly) {
  // Upper and lower nozzles occupy separate volumes. Exit diameters and
  // whole-engine lengths are published; the throat stations are schematic.
  nozzle(a,'DPS-bell',p(0,91.33,0),[0,-1,0],31.5,63,'#706963',48)
  a.lathe('DPS-extension-lip',[[31.2,0],[31.66,.5],[31.44,1.38],[30.95,1.38]],p(0,91.33,0),Y,pewter)
  a.tube('DPS-chamber',9.5,25.7,p(0,173.48,0),Y,iron,9.5,false)
  a.tube('DPS-injector',10.8,5,p(0,183.83,0),Y,alloy,10.8,false)
  a.ring('DPS-gimbal',11,14,p(0,154,0),Y,silver,false)
  for(const s of sides){
    a.strut('DPS-trunnion',p(s*12.5,154,0),p(s*27,154,0),1.7,pewter,false)
    a.strut('DPS-support',p(s*13,154,0),p(s*27,183,0),1.4,alloy,false)
  }
  nozzle(a,'APS-bell',p(0,188,0),[0,-1,0],15.5,32,alloy,40)
  a.tube('APS-chamber',5.2,11.8,p(0,229.1,0),Y,iron,5.2,false)
  a.tube('APS-injector',6.1,3.2,p(0,233.4,0),Y,silver,6.1,false)
  // The LM-8 reference table supplies approximate tank stations, checked
  // against the LM-5 cutaway and not presented as Eagle survey values.
  const cap=Array.from({length:11},(_,i)=>i*Math.PI/20)
  const arc=cap.map(t=>[Math.max(.01,25.5*Math.cos(t)),25.5*Math.sin(t)+9.65] as [number,number])
  const profile:[number,number][]=[...arc.map(([r,h])=>[r,-h] as [number,number]).reverse(),...arc]
  for(let i=0;i<4;i++){
    a.lathe(i%2?'DPS-fuel-tank':'DPS-oxidizer-tank',profile,radial(i,54,160.23),Y,i%2?'#bd9772':alloy,false,32)
    a.strut('DPS-feed',radial(i,29.48,177),radial(i,9,182),1.09,pewter,false)
  }
  for(const x of [-44.5,71.3]){
    const fuel=x>0
    a.sphere(fuel?'APS-fuel-tank':'APS-oxidizer-tank',24.7,p(x,228.01,0),fuel?'#b69167':alloy)
    const bends=[p(x,203.31,0),p(x,201.75,0),p(Math.sign(x)*15,201.75,0),p(Math.sign(x)*5,232,0)]
    bends.slice(1).forEach((v,i)=>a.strut('APS-feed',bends[i],v,.83,pewter,false))
  }
}

export function buildDescent(c:Context){
  const a=lunarPart(c,'stage-1',[0,-1.12,0])
  const ex=lunarPart(c,'experiments',[1.6,-.3,-1.05])
  // ±27 in crossed beams carry four interstage fittings.
  for(const s of sides){
    a.box('descent-long-beam',[1.16,68.86,166],p(s*27,163.57,0),pewter,false)
    a.box('descent-cross-beam',[166,68.86,1.16],p(0,163.57,s*27),alloy,false)
    for(const t of sides) a.tube('interstage-fitting',3.14,5,p(s*27,199,t*27),Y,iron)
  }
  for(let i=0;i<4;i++) deflector(a,i)
  blankets(a)
  equipment(a,ex)
  gear(lunarPart(c,'legs',[0,-2.34,.58]))
  propulsion(lunarPart(c,'engine',[-1.63,-.76,.1]))
}
