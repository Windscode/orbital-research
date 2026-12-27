import { type Launcher, around, offset, tau, graphite, steel, silver, bronze, ice } from './geometry'

/** Public V3 design envelope. Large slots are actual openings in this illustrative
 * hot stage. No slot or tile count is intended as a fabrication measurement. */
export function starship(b: Launcher) {
  const booster=b.get('stage-1'), ship=b.get('stage-2'), engines=b.get('engine')
  const tanks=b.get('tank'), tps=b.get('heatshield'), payload=b.get('payload')
  const r=4.5, stainless='#adb9c0', shield='#29303a', methane='#b3d0cf'
  b.stack(booster,r,2.21,[[6.6,'#7d8993'],[66.21,stainless],[69.18,'#919da6']])
  b.deck(booster,r,2.46,.25,graphite)
  for (const [count,pitch,phase] of [[3,.69,0],[10,2.12,.15],[20,3.68,0]]) {
    b.cluster(engines,count,.519,0,2.21,pitch,[0,0],phase)
  }
  b.pair(tanks,4.24,5.48,43.07,68.12,ice,methane)
  for (let h=7.55;h<66;h+=3.12) b.collar(booster,r,h,.064,'#85939d')
  for (let i=0;i<3;i++) b.grid(booster,tau*i/3,r,63.04,4.48,3.16,[0,0],true)
  for (const a of [Math.PI/2,-Math.PI/2]) b.raceway(booster,a,r,5.61,60.91,.098,silver)
  b.profile(booster,'hot-stage-dome',[[r,66.94],[4.25,67.4],[3.43,68.46],[2.04,69.04],[0,69.27]],
    '#9da7a7',[0,0],false,64)
  b.collar(booster,r,69.09,.18,steel)
  for (let i=0;i<16;i++) {
    const start=tau*i/16
    b.profile(booster,'hot-stage-post',[[r,69.18],[r,71.57]],steel,[0,0],true,3,start,.114)
    for (const angle of [start,start+.114]) {
      const a=Math.PI/2-angle
      b.rods(booster,[[around(a,r-.03,69.13),around(a,r-.03,71.64)]],.065,stainless,'vent-edge')
    }
  }
  b.tube(booster,r,71.57,72,steel)
  b.collar(booster,r,71.86,.138,silver)

  // +Z faces the wind. Keep the hinge line on the actual tapered hull, where
  // a rectangular flap rooted at the barrel radius would visibly float free.
  const shoulder=111.06
  const nose=b.nose(r,shoulder,124,.72)
  b.stack(ship,r,72,[[75.77,'#8f9ca5'],[shoulder,stainless]])
  b.profile(ship,'ogive-fairing',nose,stainless,[0,0],true,64)
  b.deck(ship,r,76.23,.19,graphite)
  for (let i=0;i<3;i++) {
    const a=tau*i/3
    b.bell(ship,.66,73.29,76.04,offset(a,1.035))
    b.bell(ship,1.18,72.17,76.04,offset(a+Math.PI/3,2.774),'vacuum')
  }
  b.pair(tanks,4.149,76.67,92.41,103.1,ice,methane)
  const noseRadius = (y: number) => r*Math.pow(1-((y-shoulder)/(124-shoulder))**2,.72)
  b.tank(tanks,1.144,117.19,120.47,bronze,[0,0],noseRadius(118.83))
  for (let h=77;h<111;h+=2.65) b.collar(ship,r,h,.063,'#929ea8')

  b.profile(tps,'windward-tps-sector',[[r,72.05],[r+.051,72.05],[r+.051,shoulder]],shield,
    [0,0],true,40,-Math.PI/2,Math.PI)
  b.profile(tps,'windward-nose-tps',nose.map(([rad,y]) => [rad*(r+.051)/r,y]),shield,
    [0,0],true,40,-Math.PI/2,Math.PI)
  for (const sign of [-1,1]) {
    const aft=(x: number,y: number): [number,number,number] => [sign*x,y,-.36]
    b.prism(ship,'ship-body-flap',[aft(4.381,72.74),aft(9.035,74.04),aft(9.035,77.35),aft(4.381,88.46)],
      [0,0,.321],steel)
    b.prism(tps,'aft-flap-tps',[aft(4.525,73.01),aft(8.931,74.21),aft(8.931,77.19),aft(4.525,87.88)]
      .map(([x,y]) => [x,y,-.181]),[0,0,.048],shield)
    b.rods(ship,[[aft(4.487,72.69),aft(4.487,88.59)]],.214,silver,'aft-flap-hinge')
    const fore=(x: number,y: number): [number,number,number] => [sign*x,y,-1.67]
    const forward=[fore(4.045,108.66),fore(6.76,109.84),fore(6.71,112.69),fore(3.396,117.19)]
    b.prism(ship,'ship-body-flap',forward,[0,0,.23],steel)
    b.prism(tps,'forward-flap-tps',forward.map(([x,y]) => [x,y,-1.542]),[0,0,.04],shield)
    b.rods(ship,[[fore(4.18,108.61),fore(4.13,112.45)],[fore(4.13,112.45),fore(3.379,117.24)]],
      .149,silver,'forward-flap-hinge')
  }
  // Four leeward docking interfaces are described in the V3 update. Relative
  // stations and clearances are shown only to separate them from the thermal skin.
  for (const y of [85.29,99.38]) for (const a of [-1.89,-1.25]) {
    b.slab(ship,[.271,.59,.529],around(a,r+.083,y),graphite,'docking-interface',true,-a)
  }
  b.deck(payload,r,104.027,.248,steel,[0,0],'schematic-cargo-deck')
  b.avionics(b.get('avionics'),3.43,113.88,noseRadius(113.88))
}
