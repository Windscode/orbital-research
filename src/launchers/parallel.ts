import { type Launcher, type Axis, around, offset, tau, white, silver, graphite, steel, bronze, hydrogen, ice } from './geometry'

/** VA267, 20 m fairing, four P120C motors. The long fairing extends the same core. */
export function ariane64(b: Launcher) {
  const first=b.get('stage-1'), upper=b.get('stage-2'), tanks=b.get('tank'), sides=b.get('boosters')
  const r=2.7, paint='#e2e2df'
  b.stack(first,r,2.31,[[3.51,paint],[19.56,'#d8d5c9'],[20.73,silver],[28.77,paint],[32,white]])
  b.deck(first,r,2.49,.18,graphite)
  b.bell(b.get('engine'),1.12,0,2.31)
  b.ribs(first,r,2.56,3.43,32,.032,silver)
  b.collar(first,r,3.49,.19,steel)
  b.collar(first,r,28.81,.16,silver)
  b.raceway(first,Math.PI/2,r,3.58,28.51,.105,steel)
  b.raceway(first,-Math.PI/2,r,3.58,19.21,.072,silver)
  b.pair(tanks,2.52,3.71,19.92,28.65,hydrogen,ice)

  // The VA267 drawing gives 9 m for the upper stage, the ULPM description 12 m.
  // Illustrate 3 m inside the interstage. The exact interface is not dimensioned.
  b.stack(upper,r,32,[[32.85,silver],[39.97,paint],[41,silver]])
  b.tube(upper,r,41,42,white).userData.launcherRole='lva'
  b.deck(upper,r,32.86,.11,steel)
  b.bell(upper,1.04,29,32.75,[0,0],'vacuum')
  b.pair(tanks,2.46,33.09,37.44,40.73,hydrogen,ice)
  for (const h of [32.13,37.53,40.76,41.17]) b.collar(upper,r,h,.075,steel)
  b.ribs(upper,r,40.01,40.99,32,.027,silver)
  b.fairing(b.get('fairing'),r,42,53.18,62,white)

  const br=1.7, radial=4.54
  for (let i=0;i<4;i++) {
    const a=tau*(i+.5)/4, axis=offset(a,radial)
    b.stack(sides,br,1.19,[[2.76,silver],[14.57,paint],[15.06,white]],axis)
    b.deck(sides,br,1.29,.1,graphite,axis)
    b.bell(sides,1.095,0,1.19,axis,'solid')
    b.boosterNose(sides,axis,br,15.06,22,white,1.026)
    b.collar(sides,br,1.31,.12,steel,axis)
    b.collar(sides,br,2.76,.16,steel,axis)
    b.collar(sides,br,14.61,.14,silver,axis)
    // One monolithic motor per booster. No SLS-style field joints.
    b.tank(sides,1.49,1.38,14.88,'#a69580',axis,br)
    b.raceway(sides,a,br,2.9,14.43,.044,silver,axis)
    for (const y of [3.14,14.13]) b.attach(sides,a,r,radial,br,y,.87)
  }
}

/** CZ-5 baseline published by CASC. The booster nozzles are paired tangentially,
 * with their exact clocking, lengths and nose angle treated as illustrative. */
export function longMarch5(b: Launcher) {
  const first=b.get('stage-1'), upper=b.get('stage-2'), tanks=b.get('tank'), sides=b.get('boosters')
  const r=2.5, blue='#35618d', pale='#829db8'
  b.stack(first,r,2.39,[[3.58,blue],[4.13,pale],[20.16,white],[21.06,'#d5dbe0'],[31.08,white]])
  b.deck(first,r,2.51,.12,steel)
  b.cluster(b.get('engine'),2,.935,0,2.39,1.169)
  b.collar(first,r,4.19,.09,steel)
  b.collar(first,r,20.17,.16,silver)
  b.ribs(first,r,28.24,30.81,28,.035,silver)
  b.raceway(first,Math.PI/2,r,4.32,27.93,.094)
  b.raceway(first,-Math.PI/2,r,4.32,27.93,.062,steel)
  b.pair(tanks,2.33,4.29,20.56,27.91,hydrogen,ice)

  b.stack(upper,r,31.08,[[31.96,silver],[43.94,white],[44.77,'#dce0e4']])
  b.deck(upper,r,31.96,.15,steel)
  b.cluster(upper,2,.824,28.62,31.81,1.064,[0,0],0,'vacuum')
  b.pair(tanks,2.31,32.23,40.1,44.07,hydrogen,ice)
  b.collar(upper,r,40.14,.1,silver)
  b.raceway(upper,Math.PI/2,r,32.18,43.76,.06)
  b.fairing(b.get('fairing'),2.6,44.77,50.65,56.97,white,[0,0],r,.31)

  const br=1.675, radial=4.34
  for (let i=0;i<4;i++) {
    const a=tau*(i+.5)/4, axis=offset(a,radial)
    b.stack(sides,br,1.57,[[3.56,blue],[4.12,pale],[12.49,white],[12.99,silver],[22.14,white]],axis)
    b.deck(sides,br,1.69,.12,steel,axis)
    b.cluster(sides,2,.616,0,1.57,.727,axis,a+Math.PI/2)
    b.boosterNose(sides,axis,br,22.14,26.93,white,.63)
    b.pair(tanks,1.524,3.68,12.69,21.99,bronze,ice,axis,br)
    b.collar(sides,br,1.74,.15,graphite,axis)
    b.collar(sides,br,22.12,.105,steel,axis)
    b.raceway(sides,a,br,4.25,21.85,.051,silver,axis)
    for (const y of [4.89,21.48]) b.attach(sides,a,r,radial,br,y,.85)
  }
}

/** H3-24L family drawing. Neither the 22S photo nor the 24W flight sets the fairing. */
export function h3(b: Launcher) {
  const first=b.get('stage-1'), upper=b.get('stage-2'), tanks=b.get('tank'), sides=b.get('boosters')
  const r=2.6, foam='#c9a35e', olive='#989366', sand='#e1d1a3'
  b.stack(first,r,2.42,[[3.22,olive],[4.35,'#b4aa75'],[26.71,foam],
    [29.13,olive],[35.63,sand],[37,'#b7bbac']])
  b.deck(first,r,2.58,.16,graphite)
  b.cluster(b.get('engine'),2,1.036,0,2.42,1.217)
  b.ribs(first,r,2.59,4.07,32,.038,silver)
  b.collar(first,r,4.36,.14,steel)
  for (const y of [26.79,29.12,35.71]) b.collar(first,r,y,.159,olive)
  for (const a of [Math.PI/4,5*Math.PI/4]) b.raceway(first,a,r,3.76,36.53,.082,sand)
  b.pair(tanks,2.37,4.52,26.93,34.24,hydrogen,ice)

  // About 12 m from the LE-5B-3 exit to the base of the 16.4 m L fairing.
  b.stack(upper,r,37,[[37.81,silver],[44.96,'#b8b88b'],[46.6,'#e0dbbd']])
  b.deck(upper,r,37.82,.13,steel)
  b.bell(upper,1.093,34.6,37.69,[0,0],'vacuum')
  b.pair(tanks,2.35,38.02,41.09,45.89,ice,hydrogen)
  b.ribs(upper,r,37.11,37.72,28,.036,olive)
  b.ribs(upper,r,38.1,44.84,32,.026,sand)
  b.collar(upper,r,45.14,.18,olive)
  b.fairing(b.get('fairing'),r,46.6,56.85,63,white)

  // The JAXA bottom view puts one opposite pair on the LE-9 line, the other across it.
  const br=1.25, radial=4.068
  for (let i=0;i<4;i++) {
    const a=tau*i/4, axis: Axis=offset(a,radial)
    b.tube(sides,br+.047,1.31,2.5,'#d9dddf',axis,br)
    b.stack(sides,br,2.5,[[11.3,white],[11.76,'#dddfe0']],axis)
    b.deck(sides,br+.047,1.38,.07,steel,axis)
    b.bell(sides,.774,0,1.31,axis,'solid')
    b.boosterNose(sides,axis,br,11.76,14.6,white)
    b.tank(sides,1.053,1.56,11.57,'#ae9784',axis,br)
    b.collar(sides,br,11.42,.15,silver,axis)
    b.collar(sides,br,2.58,.094,steel,axis)
    b.raceway(sides,a,br,2.81,11.17,.042,silver,axis)
    b.attach(sides,a,r,radial,br,3.17,.64)
    b.attach(sides,a,r,radial,br,11.01,.64)
  }
}
