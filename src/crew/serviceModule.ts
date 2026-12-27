import { type Assembly, type P, vec, step, X, Y, Z } from '../modelAssembly'
import { alloy, carbon, iron, white, silver, skin, range, sides } from './structure'

// SNA-8-D-027 III, §2. Dimensions below are the original Apollo stations
// in inches. The right-handed display frame is (YA, XA-1000, -ZA).
export const inch = 0.0254
export const deg = Math.PI/180
export const height = (xa:number)=>(xa-1000)*inch
export const station=(xa:number,ya=0,za=0):P=>[ya*inch,height(xa),-za*inch]
export const axis=(theta:number):P=>[Math.sin(theta*deg),0,Math.cos(theta*deg)]
export const radial=(xa:number,r:number,theta:number):P=>step(station(xa),axis(theta),inch*r)
const shell='#cacdd0', cladding='#a2a7ad', linen='#eee8da', copper='#b97c50'

function serviceShell(sm:Assembly) {
  const beams = [12.75,62.75,132.75,192.75,242.75,312.75,372.75]
  const joints:P[][]=[]
  // AOH fig. 1-28 and data-book fig. 2-6, view looking aft.
  for(const [j,a] of beams.slice(0,-1).entries()){
    const b=beams[j+1]
    skin(sm,'SM-sector-'+(j+1),[838,992.72],range(a,b,(b-a)/2),
      (x,t)=>radial(x,77,t),j%2?shell:'#c2c5c9')
    const radialBeam=sm.box('radial-beam',[0.021,154.72*inch,54*inch],radial(915.36,49,a),alloy,false)
    radialBeam.rotation.y=a*deg
    sm.strut('sector-joint',radial(838,77,a),radial(993,77,a),0.012,iron,true,6)
    for(const xa of range(841,991,29))for(const k of sides){
      const t=a+0.91*k
      joints.push([radial(xa,77.15,t-0.21),radial(xa,77.15,t+0.21),
        radial(xa+0.61,77.15,t+0.21),radial(xa+0.61,77.15,t-0.21)])
    }
    sm.strut('CM-mount-strut',radial(991,70,a),radial(1012,67,a),0.046,iron,false)
    sm.strut('CM-truss',radial(991,52,a),radial(1012,67,a),0.039,alloy,false)
  }
  sm.patches('panel-fastener-fields',joints,iron)
  // The aft domes reach XA 832.11/832.33. A flat plate across XA 838
  // would cut the tanks. Use only the curved aft shield at this end.
  sm.ring('annular-bulkhead',inch*22,inch*77,station(992.72),Y,alloy,false)
  sm.lathe('central-tunnel',[[0.5588,height(840)],[0.5588,height(990)]],station(1000),Y,iron,false)
  sm.lathe('SM-aft-shield',[[0.58,height(830)],[1.24,height(828)],[1.64,height(830)],
    [1.92,height(838)]],station(1000),Y,iron)
  sm.lathe('SM-aft-retainer',[[1.9,height(837.5)],[1.962,height(837.8)],[1.962,height(839.8)]],station(1000),Y,alloy)

  // 16 fairing panels, alternating eight electrical radiators with access
  // panels. Each EPS radiator carries three separate cooling tubes.
  const bars:P[][]=[]
  for(let i=0;i<16;i++){
    const a=i*22.5-11.25
    skin(sm,i%2?'EPS-radiator':'fairing-panel',[992.72,1014.72],range(a,a+22.5,10),
      (x,t)=>radial(x,77,t),i%2?white:cladding)
    sm.strut('fairing-joint',radial(992.72,77,a),radial(1014.72,77,a),0.013,iron,true,6)
    if(i%2)for(const x of [997.4,1003.72,1010.04]){
      for(let j=0;j<8;j++){
        const t=a+1.25+j*2.5
        bars.push([radial(x,77.2,t),radial(x,77.2,t+2.5),radial(x+1.16,77.2,t+2.5),radial(x+1.16,77.2,t)])
      }
    }
  }
  sm.patches('EPS-tube-rows',bars,'#828587')
  for(const x of [992.72,1014.72])sm.lathe('module-joint',
    [[77.19*inch,height(x-0.46)],[77.19*inch,height(x+0.46)]],station(1000),Y,iron,true,64)
  for(const a of [132.75,312.75]){
    // Each panel covers parts of two adjacent sectors (2/3 or 5/6).
    // 60 degrees x 54 inches is about 30 square feet on the 77-inch shell.
    const ts=range(a-30,a+30,36)
    skin(sm,'ECS-radiator',[842,896],ts,(x,t)=>radial(x,77.4,t),'#89959f')
    const lines:P[][]=[]
    for(const x of range(844,893,8))for(let k=1;k<ts.length;k++) {
      const left=ts[k-1],right=ts[k]
      lines.push([radial(x,77.59,left),radial(x,77.59,right),radial(x+0.81,77.59,right),radial(x+0.81,77.59,left)])
    }
    sm.patches('ECS-tube-rows',lines,'#b5bfc4')
    sm.strut('ECS-manifold',radial(842,77.73,a+29.40),radial(896,77.73,a+29.40),0.023,alloy)
    const ribs:P[][]=[]
    for(const t of range(a-29,a+29,16))ribs.push([
      radial(842,77.73,t),radial(842,77.73,t+0.4),radial(896,77.73,t+0.4),radial(896,77.73,t)])
    sm.patches('ECS-strips',ribs,'#606d78')
    for(const s of sides){
      const center=a+s*3.58
      skin(sm,'ECS-closeout',[843,895],range(center-2.50,center+2.50,5),
        (x,t)=>radial(x,77.93,t),silver)
      skin(sm,'ECS-recess',[860,878],range(center-1.03,center+1.03,3),(x,t)=>radial(x,78.02,t),iron)
    }
    skin(sm,'SM-mid-panel',[921,943],range(a-1.65,a+1.65,4),(x,t)=>radial(x,77.33,t),alloy)
    sm.strut('SM-panel-fixture',radial(922,77.58,a),radial(936,77.58,a),0.029,iron)
    for(const x of [842,896])skin(sm,'ECS-flange',[x-0.44,x+0.44],ts,(u,t)=>radial(u,77.85,t),iron)
  }
  for(const a of [34,199]){
    skin(sm,'service-cover',[861,890],range(a-10,a+10,8),(x,t)=>radial(x,77.3,t),alloy)
    skin(sm,'access-panel',[862,889],range(a-9,a+9,8),(x,t)=>radial(x,77.55,t),shell)
    for(const k of [-6,6])sm.strut('access-latch',radial(864,77.8,a+k),radial(868,77.8,a+k),0.022,iron)
  }
  sm.box('CM-SM-umbilical',[0.50,0.99,0.189],station(1004,0,79.3),iron)
  sm.box('umbilical-trough',[0.44,0.87,0.175],station(1004,0,80.65),silver)
  sm.strut('umbilical-hinge',station(990,-10.6,83.4),station(990,10.6,83.4),0.062,alloy)
  sm.box('umbilical-cover',[0.43,0.56,0.18],station(1028,0,76.2),iron).rotation.x=0.49
}

// A domed tank aligned with XA, with radial and axial dimensions in inches.
// Flat end lands keep the two poles finite in the exported triangulation.
function tank(g:Assembly,name:string,ya:number,za:number,start:number,end:number,r:number,color:string) {
  const profile:[number,number][]=[[0.035*r*inch,height(start)]]
  for(const t of range(-75,0,5)) profile.push([r*inch*Math.cos(t*deg),height(start+r+r*Math.sin(t*deg))])
  for(const t of range(0,75,5)) profile.push([r*inch*Math.cos(t*deg),height(end-r+r*Math.sin(t*deg))])
  profile.push([0.035*r*inch,height(end)])
  const p=station(1000,ya,za)
  g.lathe(name,profile,p,Y,color,false,24)
  for(const x of [start+r,end-r]){
    g.lathe('tank-band',[[inch*(r+0.16),height(x-0.62)],[inch*(r+0.16),height(x+0.62)]],p,Y,iron,false,24)
  }
}

function inventory(g:Assembly) {
  // Figure 2-8 (diameters/axial limits) and table 4.1-1 (transverse
  // coordinates of each propellant column, common to both propellants).
  for(const s of sides){
    const fluid=s>0?'oxidizer':'fuel'
    const color=s>0?'#b1ac99':'#b28362'
    tank(g,fluid+'-storage',s*14.8,s*47.8,832.33,986.88,22.50,color)
    tank(g,fluid+'-sump',s*48.3,s*6.6,832.11,985.99,25.50,color)
    g.strut('SPS-feedline',station(838,48.3*s,6.6*s),station(843,14.1*s,0),0.052,alloy,false)
    g.strut('transfer-line',station(836,14.8*s,47.8*s),station(836,48.3*s,6.6*s),0.041,iron,false)
  }
  for(const x of [918,960])g.sphere('SPS-helium',20*inch,station(x),silver)
  // Sector 4. Three fuel cells above a pair of oxygen vessels and a
  // vertically stacked pair of hydrogen vessels. Detailed mounts omitted.
  const north=217.75
  for(const [r,t] of [[35,north],[60,north+12],[60,north-12]]) {
    g.tube('fuel-cell',11*inch,44*inch,radial(964,r,t),Y,linen,11*inch,false)
    for(const x of [946,981])g.tube('fuel-cell-band',11.3*inch,0.04,radial(x,r,t),Y,iron,11.3*inch,false)
  }
  for(const sign of sides)g.sphere('cryogenic-oxygen',13.08*inch,radial(923,62.1,north+12.26*sign),alloy)
  for(const x of [860,893])g.sphere('cryogenic-hydrogen',15.7*inch,radial(x,48,north),silver)
  g.box('fuel-cell-support',[0.72,0.06,0.91],radial(940,49,north),iron,false).rotation.y=north*deg
}

function mainEngine(g:Assembly) {
  // Data book figs. 2-9/10. Reference null of the thrust vector.
  // F projects toward +YA and +ZA. The physical nozzle extends oppositely.
  const thrust=vec([Math.tan(0.95*deg),1,Math.tan(-2.15*deg)]).normalize().toArray()
  const pivot=station(833.2)
  const m=(xa:number):P=>step(pivot,thrust,(xa-833.2)*inch/thrust[1])
  const profile:[number,number][]=[[42,721.3],[40,734],[37.4,748],[34.12,764],[31.4,776],
    [27.5,791],[23.8,803],[19.8,815],[15,826],[12,833.2]]
  const p:[number,number][]=profile.map(([r,x])=>[r*inch,(x-833.2)*inch/thrust[1]])
  g.lathe('SPS-nozzle',p,pivot,thrust,'#727177',true,48)
  g.lathe('SPS-hot-wall',p.map(([r,y])=>[r-0.021,y]),pivot,thrust,'#393336',true,48)
  for(const [r,x] of [[42,721.3],[37.4,748],[27.5,791],[15,826]]){
    g.lathe('SPS-flange',[[r*inch-0.023,0],[r*inch+0.033,0],[r*inch+0.028,0.031],
      [r*inch-0.014,0.031]],m(x),thrust,'#b4aba0',true,48)
  }
  g.tube('SPS-gimbal-ring',0.495,0.163,pivot,thrust,alloy)
  g.tube('SPS-chamber',0.272,0.926,m(852.6),thrust,iron,0.263,false)
  for(const s of sides){
    g.tube('SPS-valve',0.10,0.41,station(860,14*s,0),Y,alloy,0.12,false)
    g.strut('SPS-actuator',station(843,16.3*s,0),m(865),0.054,copper,false)
  }
}

function serviceJets(g:Assembly) {
  // Four clusters on XA 958.97. Reference axes appear rotated 7°15′
  // from the CSM cardinal axes (SNA-8-D-027 III, figs. 2-5 and 2-6).
  const xa=958.97
  for(let j=0;j<4;j++){
    const t=90*j-7.25
    const n=axis(t), side=axis(t+90), p=radial(xa,83,t)
    skin(g,'SM-RCS-panel',[898,992.5],range(t-10.8,t+10.8,12),(x,a)=>radial(x,77.28,a),white)
    for(const s of sides)g.strut('SM-RCS-panel-edge',radial(898,77.39,t+10.8*s),
      radial(992.50,77.39,t+10.8*s),0.011,iron,true,6)
    g.strut('SM-RCS-access',radial(911,77.56,t),radial(921,77.56,t),0.026,alloy)
    const support=g.box('SM-RCS-quad',[0.29,0.345,0.203],radial(xa,80.92,t),linen)
    support.rotation.y=t*deg
    for(const k of sides) for(const axial of [true,false]){
      const base=step(p,axial?Y:side,0.114*k)
      // 10° outward cant. Preserve the distinct roll and axial jets.
      const dir=vec(axial?Y:side).multiplyScalar(k*Math.cos(10*deg))
        .addScaledVector(vec(n),Math.sin(10*deg)).toArray()
      const end=step(base,dir,13.4*inch)
      g.tube('SM-RCS-chamber',0.042,0.197,step(base,dir,0.086),dir,iron,0.041,true,12)
      g.lathe('SM-RCS-nozzle',[[0.023,-0.186],[0.036,-0.143],[0.055,-0.082],[inch*2.8,0]],end,dir,carbon,true,16)
      g.ring('SM-RCS-lip',0.065,0.074,end,dir,alloy)
    }
    // Three of the four propellant vessels per quad lie along XA. End
    // fittings and the secondary transverse fuel vessel are simplified.
    const sign=j<2?1:-1
    const [ya,za]=j%2?[64.665,-24.300]:[7.346,-68.688]
    for(const [i,[x1,x2]] of [[952.82,976.64],[923.72,952.28],[898.59,918.50]].entries()){
      tank(g,i?'RCS-oxidizer':'RCS-primary-fuel',ya*sign,za*sign,x1,x2,6.31,i?alloy:copper)
    }
    const [y3,z3,y7,z7]=j%2?[67.171,-19.123,69.805,-1.995]:[1.708,-69.818,-15.535,-68.083]
    const a=station(985.14,sign*y3,sign*z3), b=station(985.14,sign*y7,sign*z7)
    const dir=vec(b).sub(vec(a)).normalize().toArray()
    const secondary=vec(a).lerp(vec(b),0.5).toArray()
    g.tube('RCS-secondary-fuel',6.31*inch,17.33*inch,secondary,dir,copper,6.31*inch,false,16)
    const [x,,z]=step(b,dir,6.54*inch)
    g.sphere('RCS-helium',6.18*inch,radial(985.84,70.25,Math.atan2(x,z)/deg),iron)
  }
}

function communications(g:Assembly) {
  // HGA location checked against AS11-37-5445. Antenna pointing and boom
  // length are illustrative. The four 31-inch dishes are not solar cells.
  const base=radial(830,67,222)
  const pivot=radial(819.4,124,222)
  g.tube('HGA-base',0.169,0.36,base,Y,iron)
  for(const s of sides)g.strut('HGA-boom',radial(830,67,222+s*3.5),step(pivot,axis(312),0.046*s),0.036,alloy)
  const housing=g.joint('HGA-cradle',pivot)
  housing.root.quaternion.setFromUnitVectors(vec(Z),vec([-0.31,0.86,0.18]).normalize())
  housing.tube('HGA-gimbal',0.14,0.306,[0,0,0],X,alloy)
  housing.box('HGA-drive',[0.234,0.26,0.226],[0,0,0.135],iron)
  housing.box('wide-beam-horn',[inch*11,inch*11,0.263],[0,0,0.328],silver)
  housing.box('wide-beam-mouth',[inch*9.6,inch*9.6,0.019],[0,0,0.459],carbon)
  const r=15.5*inch
  for(const sx of sides)for(const sy of sides){
    const p:P=[sx*17*inch,sy*16.5*inch,0.165]
    housing.strut('HGA-brace',[0,0,0.093],p,0.029,alloy)
    const curve:[number,number][]=range(0.022,r,9).map(d=>[d,0.096*(d/r)**2])
    housing.lathe('S-band-dish',curve,p,Z,'#3e4c57',true,40)
    housing.lathe('S-band-rim',[[r-0.009,0.092],[r+0.002,0.097],[r+0.002,0.105]],p,Z,silver,true,40)
    const arms:P[][]=[]
    for(let k=0;k<8;k++){
      const theta=(k+0.5)*Math.PI/4
      const point=(a:number,d:number):P=>[p[0]+d*Math.cos(a),p[1]+d*Math.sin(a),p[2]+0.096*(d/r)**2+0.004]
      for(let q=1;q<8;q++){
        const d=q*r/8
        arms.push([point(theta-0.067,d),point(theta+0.067,d),point(theta+0.067,d+r/8),point(theta-0.067,d+r/8)])
      }
    }
    housing.patches('HGA-spokes',arms,silver)
    housing.tube('HGA-center',0.056,0.055,p,Z,alloy)
    housing.strut('S-band-feed',p,step(p,Z,0.282),0.022,silver)
    housing.tube('feed-cover',0.045,0.064,step(p,Z,0.281),Z,iron)
  }
  for(const side of sides){
    const a=side>0?26:206
    g.strut('scimitar-mount',radial(927,76,a),radial(927,82,a),0.028,silver)
    g.strut('scimitar',radial(927,82,a),radial(911,84,a),0.036,iron)
  }
}

export function buildServiceModule(sm:Assembly,sps:Assembly,rcs:Assembly,equipment:Assembly,hga:Assembly){
  serviceShell(sm)
  inventory(equipment)
  mainEngine(sps)
  serviceJets(rcs)
  communications(hga)
}
