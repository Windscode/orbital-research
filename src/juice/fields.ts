import * as THREE from 'three'
import type { ModelBuilderContext, Point3 as P } from '../modelTypes'
import { Part, X, Y, Z, cross, move, signs, span, unit, zero } from '../modelDetail'
import {
  alloy, along, amber, axes, boom, bronze, carbon, ceramic, copper, dark, foil,
  jacsX, jacsY, magOrigin, magSites, magU, magV, magW, probes,
  rad, radio, sc, searchCoil, sensor, slate,
} from './geometry'

function calibration(c:ModelBuilderContext) {
  const p=new Part('jacs',[-.85,.69,.33])
  const clip=p.add('corner-blocks',slate),wires=p.add('terminals',amber)
  for(const [path,normal,id] of [[jacsX,Y,'X'],[jacsY,[-1,0,0] as P,'Y']] as const) {
    const loop=p.add(id+'-perimeter',copper)
    for(let i=0;i<path.length;i++) {
      const a=path[i],b=path[(i+1)%path.length]
      loop.tube(a,b,.009,.009,10)
      clip.tube(move(a,normal,-.067),move(a,normal,-.001),.019,.023)
      wires.tube(move(a,normal,-.001),move(a,normal,.011),.017)
      // One attachment midway down each long run.
      if(Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])>1.2) {
        const m=span(a,b,.5)
        clip.tube(move(m,normal,-.061),m,.016)
      }
    }
  }
  p.finish(c,1)
}

export function magneticBoom(c:ModelBuilderContext) {
  const p=new Part('mag-boom',[-.2,-.92,-1.1])
  const tube=p.add('cfrp','#46515a')
  const socket=p.add('hinge-pairs',alloy),harness=p.add('loom',bronze)
  const band=p.add('retainers',amber),anchor=p.add('fittings',carbon)
  // Outer tube diameter from Arce & Rodriguez. The subdivisions are
  // illustrative. The entire deployed structure, not the last fluxgate,
  // is set out from the hinge at 10.6 m.
  const stations=[0,3.52,7.02,10.6]
  anchor.box([-.8574,-1.274,.183],[.24,.23,.254])
  anchor.tube(magOrigin,along(.155),.076,.061)
  for(let i=0;i<3;i++) {
    const a=stations[i],b=stations[i+1]
    tube.tube(along(a),along(b),.04,.04,18)
    socket.tube(boom(a,-.097,0),boom(a,.097,0),.059,.059,18)
    socket.tube(along(a+.082),along(a+.157),.054)
    for(const s of signs)band.tube(boom(a,.096*s,0),boom(a,.105*s,0),.034,.034)
    for(const t of [a+.2,b-.192]) anchor.tube(along(t),along(t+.053),.045)
    for(let j=1;j<=5;j++) {
      const k=a+(b-a)*j/6
      band.tube(along(k-.012),along(k+.012),.046,.046,14)
    }
    harness.cable([boom(a,0,-.062),boom(a+.175,0,-.044),boom(b-.23,0,-.044),boom(b,0,-.062)],.008)
  }
  band.tube(along(10.576),along(10.6),.044)
  p.finish(c,1)

  const mag=new Part('jmag',[-1,-.39,.27])
  const stem=mag.add('sensor-brackets',carbon),cap=mag.add('trim',alloy)
  const leads=mag.add('flex',bronze)
  for(const key of ['MAGIBS','MAGOBS','MAGSCA'] as const) {
    const [t,v,w]=magSites[key]
    const site=boom(t,v,w)
    const base=along(t)
    const offset=unit(base,site)
    stem.tube(along(t-.051),along(t+.051),.05)
    stem.tube(base,site,.031)
    const sensorBody=mag.add(key,key==='MAGSCA'?ceramic:amber)
    if(key==='MAGSCA') {
      sensorBody.tube(move(site,magU,-.088),move(site,magU,.088),.059,.059,24)
      for(const s of signs)cap.tube(move(site,magU,s*.061),move(site,magU,s*.074),.063,.063,24)
    } else {
      sensorBody.block(site,[.156,.104,.104],magU,offset)
      for(const s of signs)cap.block(move(site,magU,s*.052),[.013,.108,.108],magU,offset)
    }
    leads.cable([boom(t-.214,0,-.038),move(site,magU,-.135),move(site,magU,-.056)],.008)
  }
  mag.finish(c,1)
  calibration(c)
}

export function wavePackage(c:ModelBuilderContext) {
  const p=new Part('rpwi',[-.95,.28,-.58])
  const bracket=p.add('boom-interface',slate)
  const join=p.add('shielded-electronics',foil)
  const collar=p.add('rwi-root',amber)
  const coil=sensor('SCM')
  // The assembly centre sits on the boom. Two cores straddle the shaft,
  // the third runs parallel to it. Their offsets and lengths are schematic.
  bracket.tube(move(coil,magU,-.091),move(coil,magU,.091),.061,.061,20)
  join.block(coil,[.135,.137,.139],magU,magV)
  for(let i=0;i<3;i++) {
    const d=searchCoil[i]
    const o=i===2 ? move(coil,searchCoil[1],.091) :
      move(move(coil,magU,i===0?.041:-.041),searchCoil[1-i],-.071)
    const rod=p.add('scm-'+axes[i],carbon)
    rod.tube(move(o,d,-.12),move(o,d,.12),.016,.016,16)
    for(const s of signs)collar.tube(move(o,d,.103*s),move(o,d,.116*s),.0175)
  }

  // The RWI table identifies a reference hole, not a dipole phase centre.
  // Model a small offset to the deployment mechanism so no element passes
  // through the CFRP tube. All three 2.5 m spans use the tabulated axes.
  const hole=sensor('RWI')
  const hub=move(move(hole,magV,.05),magW,.011)
  bracket.tube(along(8.732),hole,.04)
  bracket.tube(along(8.692),along(8.771),.052)
  join.block(hub,[.112,.116,.114],magU,magV)
  const datum=p.add('rwi-reference',dark)
  datum.tube(move(hole,magV,-.013),move(hole,magV,.013),.007)
  for(let i=0;i<3;i++) {
    const dipole=p.add('rwi-'+axes[i],i===2?'#caa995':alloy)
    const d=radio[i]
    for(const s of signs) {
      collar.tube(move(hub,d,s*.043),move(hub,d,s*.088),.017,.011)
      dipole.tube(hub,move(hub,d,s*1.25),.005,.005,8)
    }
  }
  p.finish(c,1)
}

export function plasmaProbes(c:ModelBuilderContext) {
  const p=new Part('langmuir',[1.08,-.22,.56])
  const clamp=p.add('roots',slate),joint=p.add('central-hinges',amber)
  const cable=p.add('preamp-connectors',bronze),stub=p.add('insulating-stubs',alloy)
  // The four *endpoints* are fixed first. Hinge positions are reconstructed
  // with the FK nominal directions and a 3 m root-to-centre illustration.
  const azimuth=[58,-90,-90,132]
  probes.forEach((k,i)=>{
    const tip=sensor(k),a=azimuth[i]*rad
    const d=unit(zero,sc(Math.cos(a),Math.sin(a),i===2?-1:1))
    const root=move(tip,d,-3)
    const lateral=unit(zero,sc(-Math.sin(a),Math.cos(a),0))
    const base:P=[
      Math.sign(root[0])*1.028,Math.sign(root[1])*1.152,
      Math.max(.284,Math.min(root[2],3.14)),
    ]
    clamp.box(base,[.105,.152,.157])
    clamp.tube(base,root,.061,.045)
    cable.tube(move(root,d,.066),move(root,d,.15),.03,.025)
    const arms=p.add('links-'+k,carbon)
    const mid=move(root,d,1.432)
    arms.tube(root,mid,.021,.018,12)
    arms.tube(mid,move(tip,d,-.139),.017,.013,12)
    stub.tube(move(tip,d,-.15),tip,.0075,.0075)
    for(const point of [root,mid]) {
      joint.tube(move(point,lateral,-.039),move(point,lateral,.039),.033,.033,16)
      for(const s of signs)cable.tube(move(point,lateral,.037*s),move(point,lateral,.046*s),.017)
    }
    // Keep each sphere as an individually measurable mesh at the exact datum.
    p.add(k,'#aeafaa').put(new THREE.SphereGeometry(.05,24,16),tip)
  })
  p.finish(c,1)
}

export function radar(c:ModelBuilderContext) {
  const p=new Part('rime',[.64,0,1])
  const bracket=p.add('mounts',carbon),base=p.add('insulators',amber)
  const hinges=p.add('flexures',slate),stripe=p.add('silver-strip',alloy)
  const pole=(t:number):P=>[.892,t,3.65]
  base.box(pole(0),[.123,.118,.088])
  for(const s of signs) {
    const contact=s*.841
    bracket.box([.89,contact,3.37],[.244,.203,.051])
    for(const k of signs)bracket.tube([.89+k*.097,contact,3.38],pole(contact),.019)
    base.tube(pole(contact-.042),pole(contact+.042),.045)
    // A fixed root tube plus three released segments per monopole.
    // The fixed length and spacing of the flexible zones are illustrative.
    const t=[0,1.28,3.52,5.76,8]
    const rod=p.add(s===1?'minus-X':'plus-X','#5e6971')
    for(let i=0;i<4;i++) {
      const a=pole(s*t[i]),b=pole(s*t[i+1])
      rod.tube(a,b,.02,.02,14)
      stripe.tube(move(a,X,.019),move(b,X,.019),.0018,.0018,5)
      if(i) {
        const side=cross(Y,Z)
        for(const r of signs) {
          const at=(dt:number,h:number)=>move(pole(s*t[i]+dt),side,r*h)
          hinges.cable([at(-.064,.019),at(-.03,.025),at(.03,.025),at(.064,.019)],.004)
        }
      }
    }
  }
  p.finish(c,1)
}
