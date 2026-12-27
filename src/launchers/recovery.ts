import { type Axis, type Launcher, around, offset, tau, bronze, carbon, graphite, ice, silver, steel, white, hydrogen } from './geometry'

/** Standard 13.2 m fairing. Separation and tank stations are estimates from Fig. 2-1
 * of SpaceX's May 2025 guide. Heavy follows the three returning cores of Arabsat-6A. */
export function falcon(b: Launcher, heavy: boolean) {
  const first = b.get('stage-1'), upper = b.get('stage-2'), engines = b.get('engine'), tanks = b.get('tank')
  // Include the side cores' outside joint bands in the quoted total width.
  const r = 1.83, sidePitch = 12.2/2 - r*1.018
  const legGroup = heavy ? first : b.get('legs')

  function core(axis: Axis, side: boolean) {
    const g = side ? b.get('boosters') : first
    b.stack(g,r,1.12,[[1.34,steel],[2.33,graphite],[40.6,white]],axis)
    b.deck(g,r,1.23,.11,graphite,axis,'octaweb-plane')
    b.cluster(engines,9,.441,0,1.12,1.26,axis)
    b.collar(g,r,2.34,.095,silver,axis)
    b.collar(g,r,20.12,.083,silver,axis)
    b.collar(g,r,40.56,.12,graphite,axis)
    b.pair(tanks,1.74,2.53,20.13,40.28,bronze,ice,axis,r)
    b.raceway(g,Math.PI/2,r,2.4,40.24,.078,silver,axis)
    b.raceway(g,-Math.PI/2,r,2.4,40.24,.045,steel,axis)
    // Fold the lattice into the side of each barrel. The legs stop at the aft skirt.
    for (let i=0;i<4;i++) {
      const a = tau*(i+.5)/4
      b.grid(g,a,r,39.97,1.53,1.138,axis)
      b.leg(side ? g : legGroup,a,r,1.42,11.06,axis,carbon)
    }
    if (side) {
      b.tube(g,r,40.6,41.37,white,axis)
      b.boosterNose(g,axis,r,41.37,45.95,white)
      const angle = axis[0]>0 ? 0 : Math.PI
      for (const y of [2.14,39.54]) b.attach(g,angle,r,sidePitch,r,y,.92)
    } else {
      b.tube(g,r,40.6,47.32,carbon)
      b.collar(g,r,47.29,.085,steel)
    }
  }

  core([0,0],false)
  if (heavy) for (const sign of [-1,1]) core([sign*sidePitch,0],true)

  b.stack(upper,r,47.32,[[47.79,silver],[56.36,white],[56.8,'#d6dbe0']])
  b.deck(upper,r,47.55,.15,steel)
  b.bell(upper,1.46,41.74,47.4,[0,0],'vacuum')
  b.pair(tanks,1.72,47.79,52.08,56.11,bronze,ice,[0,0],r)
  b.raceway(upper,Math.PI/2,r,47.87,56.17,.044)
  b.collar(upper,r,56.38,.075,silver)
  if (!heavy) b.avionics(b.get('avionics'),1.76,56.31,r)
  b.fairing(b.get('fairing'),2.6,56.8,64.54,70,white,[0,0],r,1.09)
}

/** Rocket Lab V8 pp.12–14, standard shroud, three upper-stage power packs and Curie. */
export function electron(b: Launcher) {
  const first = b.get('stage-1'), upper = b.get('stage-2'), kick = b.get('stage-3'), tanks = b.get('tank')
  const r = .6
  b.stack(first,r,.41,[[.57,graphite],[1.76,carbon],[1.91,silver],[10.76,'#242831'],[12.49,carbon]])
  b.deck(first,r,.46,.05,graphite,[0,0],'power-pack-base')
  b.cluster(b.get('engine'),9,.133,0,.41,.409)
  b.collar(first,r,1.91,.047,white)
  b.collar(first,r,10.76,.037,steel)
  for (const a of [0,Math.PI]) b.raceway(first,a,r,1.96,10.71,.009,steel)
  b.pair(tanks,.559,1.99,5.69,10.61,bronze,ice)

  b.stack(upper,r,12.49,[[12.78,silver],[15.22,carbon],[15.5,silver]])
  b.deck(upper,r,12.59,.052,steel)
  b.bell(upper,.341,11.14,12.538,[0,0],'vacuum')
  for (let i=0;i<3;i++) {
    const a = tau*i/3
    b.slab(upper,[.18,.34,.27],around(a,.419,12.368),'#94a7b6','upper-battery-pack',false,-a)
  }
  b.pair(tanks,.55,12.73,13.68,15.08,bronze,ice)
  b.deck(upper,r,15.18,.06,silver)
  b.collar(upper,r,15.25,.05,steel)

  // Kick Stage and the payload plate are inside the fairing, not added to the 18 m envelope.
  b.deck(kick,.508,15.74,.079,graphite)
  b.bell(kick,.119,15.31,15.661,[0,0],'vacuum')
  b.profile(kick,'kick-stage-adapter',[[.48,15.18],[.45,15.661]],steel,[0,0],false,32)
  for (const x of [-.224,.224]) b.tank(kick,.153,15.74,16.032,bronze,[x,0],0)
  b.deck(kick,.53,16.103,.071,silver,[0,0],'payload-plate')
  b.ribs(kick,.469,15.74,16.033,6,.014,steel)
  b.fairing(b.get('fairing'),r,15.5,16.37,18,carbon)
}

/** New Glenn 7×2. Shape the pair of fixed aft strakes independently of the four
 * upper actuated fins. The 2018 concept station heights are not flight measurements. */
export function newGlenn(b: Launcher) {
  const first = b.get('stage-1'), upper = b.get('stage-2'), tanks = b.get('tank'), gear = b.get('legs')
  const r=3.5, navy='#254469', blue='#356695'
  b.stack(first,r,2.91,[[3.49,graphite],[14.88,navy],[16.34,blue],[52.6,white],[57.75,'#d9e0e7']])
  b.deck(first,r,3.12,.21,graphite)
  b.cluster(b.get('engine'),7,1.01,0,2.91,2.22)
  b.pair(tanks,3.29,6.07,26.8,51.77,bronze,ice)
  for (const y of [3.62,14.91,26.78,52.54,57.63]) b.collar(first,r,y,.14,steel)
  for (const a of [-Math.PI/2,Math.PI/2]) b.raceway(first,a,r,14.92,52.5,.094)
  for (let i=0;i<6;i++) b.leg(gear,tau*(i+.5)/6,r,3.71,14.72,[0,0],navy)

  // Structural roots meet the cylindrical surface, including the upper fin pivots.
  for (const sign of [-1,1]) {
    b.prism(first,'aerodynamic-strake',[
      [sign*(r-.06),4.16,0],[sign*(r+2.64),4.9,0],
      [sign*(r+2.32),11,0],[sign*(r-.06),24.88,0]
    ],[0,0,.32],navy)
    b.rods(first,[[[sign*(r+2.32),11,0],[sign*(r-.06),24.88,0]]],.091,silver,'strake-leading-edge')
  }
  for (let i=0;i<4;i++) {
    const a=tau*(i+.5)/4, c=Math.cos(a), s=Math.sin(a)
    const p=(dr: number,y: number) => around(a,r+dr,y)
    b.prism(first,'actuated-aerodynamic-fin',[
      p(-.04,48.61),p(2.5,49.22),p(2.5,53.5),p(-.04,54.68)
    ],[-s*.19,0,c*.19],white)
    b.rods(first,[[p(.02,48.32),p(.02,54.96)]],.17,steel,'aerodynamic-pivot')
  }

  b.stack(upper,r,57.75,[[58.46,steel],[75.88,'#e1e4e8'],[76.79,white]])
  b.deck(upper,r,58.42,.19,steel)
  for (const x of [-1.64,1.64]) b.bell(upper,1.417,53.16,58.23,[x,0],'vacuum')
  b.pair(tanks,3.29,58.89,64.31,75.96,ice,hydrogen)
  b.collar(upper,r,64.35,.16,silver)
  b.raceway(upper,-Math.PI/2,r,58.75,75.81,.11)
  b.fairing(b.get('fairing'),r,76.79,89.52,98,white)
}
