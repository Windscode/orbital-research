import { type Launcher, around, tau, white, silver, steel, graphite, carbon, hydrogen, bronze, ice } from './geometry'

/** Apollo Saturn V. SNA-8-D-027(III), revision 2, Fig 2-3. The Anglo-American
 * reference is STA -115.36 at nozzle exit. The dossier rounds the 110.646 m tip. */
export function saturnV(b: Launcher) {
  const first=b.get('stage-1'), second=b.get('stage-2'), third=b.get('stage-3')
  const tanks=b.get('tank'), iu=b.get('avionics'), apollo=b.get('payload')
  const sta = (inches: number) => (inches + 115.36)*.0254
  const r=5.03, topR=260*.0254/2, serviceR=154*.0254/2, paint='#e8e7df'
  const s1=sta(1541), s2=sta(2519), taper=sta(2746.5), s3=sta(3222.555), adapter=sta(3258.555)
  const service=sta(3594.555), command=sta(3756.555), escape=sta(3890.055)
  const engines=b.get('engine'), gimbal=sta(100)

  // A separate shroud flares out above each outboard engine and carries a fin.
  const mount=4.53, tip=63*.3048/2
  b.stack(first,r,sta(48.5),[[12.17,paint],[15.35,silver],[34.68,paint],[s1,'#e0dfd8']])
  b.deck(first,r,gimbal+.2,.2,steel)
  b.cluster(engines,5,144*.0254/2,0,gimbal,mount,[0,0],0,'f1')
  b.ribs(first,r,12.32,15.21,56,.044,'#d7dad8')
  b.ribs(first,r,34.87,41.82,64,.036,'#b1b6b4')
  b.collar(first,r,15.39,.18,steel)
  b.collar(first,r,34.74,.21,steel)
  b.pair(tanks,4.747,6.91,15.98,40.62,bronze,ice)
  for (let i=0;i<4;i++) {
    const a=tau*i/4
    b.shroud(first,a,r,mount,[[1.926,4.04],[1.85,5.06],[1.316,8.14],[.99,10.51],[.491,13.04]],paint)
    b.prism(first,'aerodynamic-strake',[
      around(a,5.76,4.51),around(a,tip,4.88),around(a,tip,6.16),around(a,5.24,10.81)
    ],[-.16*Math.sin(a),0,.16*Math.cos(a)],silver)
    const mid = Math.PI/2-a
    b.profile(first,'roll-pattern-sector',[[r+.019,4.2],[r+.019,12.16]],carbon,[0,0],true,10,mid+.36,.82)
    b.profile(first,'roll-pattern-sector',[[r,34.87],[r+.047,34.88],[r+.047,41.94],[r,41.95]],carbon,[0,0],true,10,mid-.37,.74)
  }
  for (const a of [Math.PI/4,5*Math.PI/4]) b.raceway(first,a,r,15.73,34.43,.083,silver)

  // The second-plane separation at STA 1760 is above the five J-2 gimbals.
  b.stack(second,r,s1,[[sta(1760),paint],[48.61,silver],[63.66,white],[s2,carbon]])
  b.collar(second,r,s1,.21,steel)
  b.collar(second,r,sta(1760),.22,carbon)
  b.ribs(second,r,s1+.15,sta(1760)-.17,60,.042,silver)
  b.ribs(second,r,63.73,s2-.17,56,.034,graphite)
  for (let i=0;i<4;i++) {
    b.profile(second,'roll-pattern-sector',[[r+.046,s1+.12],[r+.046,sta(1760)-.16]],
      carbon,[0,0],true,10,tau*i/4-.37,.74)
  }
  const j2=sta(1664)
  b.deck(second,r,j2+.17,.17,steel)
  b.cluster(second,5,1.012,42.27,j2,2.977,[0,0],Math.PI/4,'vacuum')
  b.pair(tanks,4.76,46.14,51.32,65.87,ice,hydrogen)
  b.raceway(second,Math.PI/2,r,48.73,63.42,.101)
  b.tube(third,r,s2,taper,paint,[0,0],topR)
  b.stack(third,topR,taper,[[75.08,graphite],[82.39,white],[s3,paint]])
  b.collar(third,r,s2,.163,silver)
  b.collar(third,topR,taper,.17,steel)
  b.ribs(third,topR,taper+.16,74.97,48,.033,steel)
  b.ribs(third,topR,82.48,s3-.11,40,.029,silver)
  const single=sta(2645.853)
  const localR = r-(r-topR)*(single-s2)/(taper-s2)
  b.deck(third,localR,single+.124,.124,steel)
  b.bell(third,1.012,67.16,single,[0,0],'vacuum')
  b.pair(tanks,3.12,72.87,76.41,84.57,ice,hydrogen,[0,0],topR)
  b.tube(iu,topR,s3,adapter,graphite)
  b.avionics(iu,3.15,s3+.25,topR)

  // Spacecraft/LM adapter, service module, command module and launch escape tower.
  b.tube(apollo,topR,adapter,sta(3340.045),paint)
  b.tube(apollo,topR,sta(3340.045),service,white,[0,0],serviceR)
  b.collar(apollo,topR,sta(3340.045),.098,silver)
  b.tube(apollo,serviceR,service,command,'#a9b2ba')
  b.collar(apollo,serviceR,service,.109,steel)
  b.collar(apollo,serviceR,command,.124,graphite)
  b.tube(apollo,serviceR,command,escape,paint,[0,0],.476)
  b.tube(apollo,.45,105.44,109.73,white)
  b.profile(apollo,'escape-nose',[[.45,109.73],[.362,110.18],[.086,110.37],[0,110.6]],white,[0,0],true,32)
  b.collar(apollo,.45,105.67,.126,steel)
  for (let i=0;i<4;i++) {
    const a=tau*i/4
    b.slab(apollo,[.234,.303,.43],around(a,serviceR+.07,command-.68),graphite,'service-thruster-block',true,-a)
    const foot=around(a,.512,escape-.14), mid=around(a,.449,103.75), crown=around(a,.398,105.53)
    b.rods(apollo,[[foot,crown],[foot,around(a+Math.PI/2,.449,103.75)],
      [mid,around(a+Math.PI/2,.398,105.53)]],.046,steel,'escape-tower-truss')
    b.rods(apollo,[[around(a,.304,105.95),around(a,.673,105.32)]],.112,graphite,'escape-motor-port')
  }
}

/** NASA SLS Reference Guide (2022), pp.7–9, 54–57. Stack at launch, with the
 * RL10B-2 extension stowed inside the LVSA. No later EUS or cargo fairing. */
export function sls(b: Launcher) {
  const first=b.get('stage-1'), upper=b.get('stage-2'), sides=b.get('boosters')
  const tanks=b.get('tank'), orion=b.get('payload')
  const r=4.2, foam='#c28247', orange='#bb7135', copper='#ae642b'
  b.stack(first,r,3.72,[[5.61,'#c79a62'],[9.57,orange],[44.35,foam],[49.94,orange],
    [61.96,foam],[64.6,'#c6874c']])
  b.deck(first,r,3.95,.23,graphite)
  b.cluster(b.get('engine'),4,1.185,0,3.72,2.336,[0,0],Math.PI/4)
  b.tank(tanks,3.9,8.62,45.21,hydrogen)
  b.tank(tanks,3.86,48.97,63.46,ice)
  b.ribs(first,r,44.5,49.82,48,.052,'#db9b5c')
  b.ribs(first,r,5.82,9.41,32,.054,'#cd8c50')
  for (const y of [5.68,9.54,44.39,49.99,61.89,64.47]) b.collar(first,r,y,.171,copper)
  for (const a of [Math.PI*.365,Math.PI*.635]) b.raceway(first,a,r,6.49,47.19,.154,'#d8a26f')
  b.raceway(first,-Math.PI/2,r,5.69,62.49,.138,'#e1bc85')

  const br=1.85, radial=6.42
  for (const sign of [-1,1]) {
    const axis: [number,number]=[radial*sign,0], angle=sign===1 ? 0 : Math.PI
    b.tube(sides,br+.07,2.31,4.06,'#dddcd5',axis,br)
    b.deck(sides,br+.07,2.51,.2,graphite,axis)
    b.bell(sides,1.44,0,2.31,axis,'solid')
    b.tube(sides,br,4.06,46.94,white,axis)
    for (let i=0;i<5;i++) {
      const base = 5.64+7.652*i
      b.tank(sides,1.66,base+.02,base+7.632,'#a99583',axis,br).name='solid-segment'
      b.collar(sides,br,base,.161,i%2 ? '#898f93' : graphite,axis,'segment-joint')
    }
    b.collar(sides,br,43.9,.196,graphite,axis,'segment-joint')
    b.collar(sides,br,4.2,.23,silver,axis)
    b.collar(sides,br,46.84,.15,steel,axis)
    b.boosterNose(sides,axis,br,46.94,54,white)
    b.raceway(sides,Math.PI/2,br,4.56,46.24,.074,'#dad9cd',axis)
    b.attach(sides,angle,r,radial,br,5.88,1.28)
    b.attach(sides,angle,r,radial,br,46.36,1.12)
  }

  // The adapter partially encloses the lower ICPS tank and nozzle. The published
  // 13.7 m for the stage is not its exposed length above the 8.4 m adapter.
  b.tube(upper,r,64.6,73,foam,[0,0],2.5).userData.launcherRole='lvsa'
  b.collar(upper,r,64.6,.148,copper)
  b.collar(upper,2.51,72.93,.168,graphite)
  b.deck(upper,1.72,69.44,.16,steel)
  b.bell(upper,1.061,66.11,69.28,[0,0],'vacuum')
  b.tank(tanks,1.64,69.44,72.44,ice,[0,0],0)
  b.tank(tanks,2.4,72.65,77.36,hydrogen,[0,0],2.55)
  for (let i=0;i<8;i++) {
    const a=tau*i/8
    b.rods(upper,[[around(a,1.685,69.39),around(a+.25,2.52,73.23)]],.064,
      steel,'icps-support',false)
  }
  b.stack(upper,2.55,73,[[73.49,silver],[76.92,'#e3dec9'],[77.65,steel]])
  b.profile(upper,'lvsa-flange',[[2.5,73],[2.55,73]],steel,[0,0],true,64)
  b.profile(upper,'osa-flange',[[2.55,77.65],[2.75,77.65]],steel,[0,0],true,64)
  b.tube(upper,2.75,77.65,79.15,'#aeb4b8').userData.launcherRole='osa'
  b.collar(upper,2.75,77.79,.17,graphite)
  b.collar(upper,2.75,79.02,.17,graphite)

  // The service module aft bay sits inside the adapter. The ogive surrounds the CM.
  b.profile(orion,'service-aft-envelope',[[.81,77.9],[1.69,79.17]],steel,[0,0],false)
  b.deck(orion,2.75,79.15,.08,graphite)
  b.tube(orion,2.75,79.15,79.92,white,[0,0],2.6)
  b.tube(orion,2.6,79.92,83.1,white)
  b.collar(orion,2.6,83.01,.17,graphite)
  b.profile(orion,'launch-abort-ogive',[[2.6,83.1],[2.596,84.65],[2.43,85.44],
    [1.99,86.36],[1.422,87.48],[.67,88.39],[.413,88.68]],white,[0,0],true,64)
  b.tube(orion,.413,88.68,96.79,'#e3e2db')
  b.profile(orion,'abort-nose',[[.413,96.79],[.387,97.31],[.269,97.9],[.093,98.21],[0,98.3]],
    white,[0,0],true,32)
  for (const y of [88.72,91.93,96.53]) b.collar(orion,.413,y,.1,steel)
  for (let i=0;i<4;i++) {
    const a=tau*i/4
    b.rods(orion,[[around(a,.34,92.23),around(a,1.01,91.47)]],.155,steel,'abort-motor-port')
  }
}
