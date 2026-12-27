import * as THREE from 'three'
import {
  part, blanket, vec, step, panel, reflector, X, Y, Z,
  metal, white, gold, ochre, graphite, glass,
  type Assembly, type Context, type P,
} from './hardware'
import { OSIRIS_SCALE, orxReference, orxBaseplate, sampleArm, spreadGimbals } from './osirisFrames'

const silver = ['#a39f97','#c3c1b9','#bebbb2','#999993']
const black = '#161f28'
const sideSigns = [-1, 1] as const
const origin: P = [0,0,0]

function support(g: Assembly) {
  // The centred SRC and three OCAMS reference points occupy different parts
  // of the +Z deck. A cutout on −X leaves space for the shoulder and its yoke.
  g.box('payload-deck', [2.06,2.43,0.072], [0,0,-0.036], '#a5a497')
  g.box('deck-forward-lip', [0.185,1.68,0.072], [1.1225,0,-0.036], graphite)
  const cover = ['#a5a49d','#b8b8b2','#c2c1ba','#959897']
  for (const x of [-1.021,0.012]) for (const y of [-1.201,0.012]) {
    blanket(g,[x,y,0.001],[1.009,0,0],[0,1.189,0],cover)
  }
  g.box('OCAMS-bench', [1.468,0.416,0.061], [-0.284,0.935,0.03], '#98866c')
  g.box('navigation-bench', [0.527,0.49,0.06], [-0.514,-0.83,0.029], '#858b90')
  g.box('OLA-bench', [0.562,0.388,0.055], [0.229,-1.002,0.026], '#9c907c')
  for (const sign of sideSigns) {
    g.box('instrument-radiator', [0.41,0.419,0.049], [0.779,sign*0.893,0.031], '#e4e4dc')
    g.box('instrument-panel-rail', [0.02,0.42,0.019], [0.584,sign*0.893,0.063], graphite)
    g.strut('deck-conduit', [0.518,sign*0.37,0.028],[0.518,sign*1.142,0.028],0.013,ochre)
    g.strut('deck-conduit', [0.35,sign*0.18,0.028],[0.518,sign*0.37,0.028],0.013,ochre)
    for (const x of [-0.87,-0.214,0.39,0.918]) {
      g.tube('deck-fastener',0.032,0.025,[x,sign*1.16,0.016],Z,ochre,0.026,true,8)
    }
  }
  for (const y of [-0.606,-0.403]) {
    const axis: P = [-0.643,0,0.766]
    const p: P = [-1.124,y,0.034]
    g.tube('star-tracker-base',0.083,0.171,p,axis,metal)
    g.tube('star-tracker-shade',0.074,0.154,step(p,axis,0.159),axis,graphite,0.083)
    g.tube('star-tracker-window',0.056,0.011,step(p,axis,0.236),axis,glass)
  }
  for (const sign of sideSigns) {
    g.box('deck-recess', [0.185,1.015,0.072], [-1.1225,sign*0.7075,-0.036], metal)
    g.box('deck-rail', [2.05,0.024,0.05], [0,sign*1.212,-0.045], ochre)
    g.box('aft-rail', [2.11,0.04,0.05], [0,sign*1.105,-1.66], metal, false)
    g.box('avionics-shelf', [1.96,0.59,0.035], [0,sign*0.798,-0.862], '#9f9a85', false)
    for (const x of [-0.6,0,0.6]) {
      g.box('equipment-bay', [0.48,0.22,0.42], [x,sign*0.94,-0.62], '#848d91', false)
      g.box('bay-connector', [0.39,0.05,0.12], [x,sign*1.056,-0.63], graphite, false)
    }
    for (const x of [-1.02,1.02]) {
      g.box('load-post', [0.085,0.07,1.63], [x,sign*1.075,-0.866], '#919696', false)
    }
    g.strut('side-brace', [-1.02,sign*1.08,-1.61], [1.02,sign*1.08,-0.1], 0.023, metal, false)
  }
  g.box('propulsion-deck', [2.125,2.238,0.062], [0,0,-1.665], graphite)
  // A central hydrazine tank and a helium pressurant tank are documented.
  // Their cross section and the support frame are schematic.
  g.sphere('hydrazine-vessel', 0.72, [0,0,-1.02], '#9a8a69')
  g.tube('tank-band',0.729,0.048,[0,0,-1.02],Z,metal,0.729,false,36)
  g.sphere('helium-vessel', 0.224, [-0.76,-0.59,-0.359], metal)
  g.tube('aft-closeout', 0.695,0.21,[0,0,-1.802],Z,'#90856a',0.76)
  g.tube('launch-ring',0.702,0.062,[0,0,-1.92],Z,metal,0.702,false,48)
  g.sphere('aft-tank-blanket',0.635,[0,0,-1.864],'#c8c6b8',true).scale.z = 0.65
  // Four main engines, 2×2 on the aft side. Small attitude and trajectory
  // thruster manifolds are omitted where no reliable installation was found.
  for (const x of sideSigns) for (const y of sideSigns) {
    const ax = x*0.535, ay = y*0.535
    g.tube('main-engine-mount',0.117,0.24,[ax,ay,-1.807],Z,metal,0.135,false)
    g.lathe('200N-main-engine', [[0.049,0.14],[0.045,0.075],[0.087,-0.067],
      [0.114,-0.097],[0.104,-0.097],[0.039,0.072]], [ax,ay,-2.05], Z, '#766f62', false, 24)
  }
  // Individual side faces, including two large radiator plates.
  for (const sign of sideSigns) {
    g.box('side-closeout', [2.12,0.033,1.57], [0,sign*1.137,-0.85], '#a6a5a0')
    blanket(g, [sign*1.055,sign*1.155,-1.62], [-2.11*sign,0,0], [0,0,1.534], silver)
    g.box('radiator-frame', [0.94,0.029,1.09], [0.297,sign*1.194,-0.86], '#686f75')
    for (let i=0; i<4; i++) {
      g.box('radiator-strip', [0.213,0.018,1.04], [-0.044+i*0.227,sign*1.211,-0.858], '#e1dfd6')
    }
    for (let i=0; i<2; i++) {
      g.box('bus-interface', [0.394,0.04,0.25], [-0.724,sign*1.193,-0.62-0.31*i], graphite)
    }
    g.box('end-closeout', [0.028,2.232,1.557], [sign*1.079,0,-0.855], '#aaa795')
    blanket(g, [sign*1.094,-sign*1.109,-1.627],[0,2.218*sign,0],[0,0,1.548],silver)
  }
  // Covers around the shoulder, split apart to keep the joint visible.
  for (const sign of sideSigns) {
    g.box('shoulder-latch-cover', [0.102,0.415,1.254], [-1.166,0.437*sign,-0.78], '#ada99c')
    g.box('hinge-base', [0.088,0.36,0.264], [-1.197,0.437*sign,-0.35], white)
  }
}

function arrays(g: Assembly) {
  for (const side of ['py', 'ny'] as const) {
    const sign = side === 'py' ? 1 : -1
    const pivot = orxReference[side]
    g.box('wing-drive-base', [0.177,0.19,0.178], [1.015,sign*1.157,-1.612], '#a19780')
    g.strut('wing-drive-shaft', [1.065,sign*1.08,-1.625], pivot, 0.057, graphite)
    const base = g.joint('orx-' + side + '-base', pivot)
    base.root.quaternion.copy(orxBaseplate(side))
    base.tube('inner-drive',0.084,0.156,origin,Y,metal,0.084,false)
    const inner = base.joint('orx-' + side + '-inner')
    inner.root.rotation.y = THREE.MathUtils.degToRad(spreadGimbals[0])
    inner.tube('outer-drive',0.063,0.183,origin,X,ochre,0.063,false)
    const outer = inner.joint('orx-' + side + '-outer')
    const cells = outer.joint('orx-' + side + '-cells')
    if (side === 'py') cells.root.rotation.y = Math.PI
    // The drive is beside the lower inboard CORNER, not at mid-span of
    // the inboard edge. In the Y pose the long edge rotates aft (−Zsc).
    const width = 1.735
    const height = 8.5 / (2 * width)
    const edge = 3.1 - Math.abs(pivot[1]) - width
    panel(cells,'articulated-solar-wing',width,height,[-edge-width/2,-sign*(height/2+0.01),0])
    // Cable runs, junction boxes and rear cover fields are indicative.
    const cx = -edge-width/2, cy = -sign*(height/2+0.01)
    for (const n of sideSigns) {
      cells.box('array-rear-cover', [width*0.458,height*0.954,0.004],
        [cx+n*width*0.242,cy,-0.021], '#b4b1a5')
      cells.box('array-edge-trim', [0.015,height-0.007,0.018],
        [cx+n*(width/2-0.012),cy,-0.027], graphite)
      cells.box('array-edge-trim', [width-0.007,0.015,0.018],
        [cx,cy+n*(height/2-0.012),-0.027], graphite)
    }
    cells.box('array-junction', [0.184,0.109,0.028], [cx,-sign*0.208,-0.037], '#657277')
    cells.strut('array-harness', [cx,-sign*0.202,-0.044],
      [-edge-0.097,-sign*0.14,-0.044], 0.009, ochre)
    cells.strut('array-harness', [cx,-sign*0.208,-0.037],
      [cx,-sign*(height-0.07),-0.037],0.008,graphite)
    cells.strut('hinge-yoke',origin,[-edge-0.245,-sign*0.032,-0.028],0.025,metal)
    cells.strut('hinge-yoke',origin,[-edge-0.035,-sign*0.263,-0.028],0.023,metal)
  }
}

function samplingArm(arm: Assembly, head: Assembly) {
  const { shoulder, elbow, wrist, contactPlane } = sampleArm()
  const upper: P = [Math.SQRT1_2, 0, Math.SQRT1_2]
  arm.box('TAGSAM-mount', [0.211,0.354,0.15], [-1.123,0,-0.065], graphite)
  arm.strut('tagsam-upper-boom',shoulder,elbow,0.043,'#acb3b7',false,16)
  arm.strut('tagsam-forearm',elbow,wrist,0.037,'#aaa28e',false,16)
  for (const [joint,center,r] of [
    ['shoulder',shoulder,0.091], ['elbow',elbow,0.074], ['wrist',wrist,0.043],
  ] as const) {
    arm.tube('tagsam-'+joint, r, r*2.1, center, Y, graphite, r, false)
    for (const sign of sideSigns) {
      arm.tube('bearing-cap', r*0.81,r*0.26,step(center,Y,sign*r*1.07),Y,metal)
      arm.tube('axle',r*0.35,r*0.285,step(center,Y,sign*r*1.125),Y,ochre)
    }
  }
  arm.tube('upper-blanket',0.061,1.13,step(shoulder,upper,0.721),upper,'#bba16b',0.061,true,8)
  arm.tube('forearm-sleeve',0.054,0.63,step(elbow,Z,0.46),Z,'#e1ddcb',0.055,true,8)
  arm.strut('nitrogen-line',step(elbow,Y,-0.041),step(wrist,Y,-0.041),0.006,ochre)
  for (const t of [0.23,1.22]) {
    arm.tube('boom-band',0.064,0.042,step(shoulder,upper,t),upper,graphite)
  }
  const bottleStation = step(elbow,Z,1.002)
  arm.box('N2-mount', [0.191,0.166,0.304], bottleStation, '#bab8af')
  for (let i=0; i<3; i++) {
    const p: P = [bottleStation[0]+(i-1)*0.064,0.052,bottleStation[2]]
    arm.tube('N2-bottle',0.028,0.251,p,Z,metal,0.028,false,14)
    arm.tube('N2-valve',0.013,0.037,step(p,Z,0.138),Z,ochre,0.013,false,12)
  }
  arm.tube('wrist-neck',0.023,0.121,step(wrist,Z,0.059),Z,metal,0.023,false)
  const collector = head.joint('tagsam-contact-plane', contactPlane)
  // Walsh et al. 2022, Fig. 1. Base plate OD 32 cm, opening 21 cm,
  // head ~7 cm. Pins and pad locations only indicate the arrangement.
  collector.lathe('sample-collector-annulus', [[0.105,0],[0.16,0],[0.16,-0.007],
    [0.105,-0.007],[0.105,0]], origin, Z, '#d9d5c8', true, 72)
  collector.lathe('TAGSAM-side-screen', [[0.156,-0.007],[0.156,-0.064],
    [0.092,-0.064],[0.086,-0.07],[0.016,-0.07]], origin, Z, metal, true, 48)
  collector.lathe('sample-retainer', [[0.145,-0.01],[0.145,-0.06],[0.021,-0.06]],
    origin, Z, graphite, false)
  collector.lathe('gas-deflector', [[0.128,-0.055],[0.062,-0.019],[0.021,-0.019]],
    origin, Z, '#958977', false)
  collector.tube('gas-inlet',0.021,0.061,[0,0,-0.046],Z,ochre,0.021,false)
  for (let i=0;i<24;i++) {
    const t = Math.PI*i/12
    collector.tube('contact-pad',0.0087,0.001,[0.143*Math.cos(t),0.143*Math.sin(t),0.0005],
      Z,black,0.0087,true,12)
  }
}

function capsule(g: Assembly) {
  // The SRC lid faces +Zsc. With its hinge on +Xsc, the FK's +Zsrc
  // (hinge to centre) points towards −Xsc. This is the closed, attached SRC.
  g.tube('return-capsule-mount',0.236,0.052,[0,0,0.026],Z,graphite,0.236,false)
  g.ring('capsule-bench',0.233,0.29,[0,0,0.034],Z,metal)
  g.tube('return-capsule-backshell',0.405,0.302,[0,0,0.203],[0,0,-1],'#b87339',0.228,true,48)
  for (const z of [0.131,0.235,0.326]) {
    const r = 0.228+(z-0.052)*0.177/0.302
    g.tube('backshell-band',r+0.003,0.012,[0,0,z],Z,'#84512f',r+0.009,true,48)
  }
  g.lathe('return-capsule-heatshield',[[0.405,0.354],[0.405,0.372],[0.392,0.389],
    [0.323,0.436],[0.187,0.515],[0.092,0.545],[0.003,0.552]], origin, Z, white, true, 48)
  g.tube('heatshield-crown',0.004,0.001,[0,0,0.5515],Z,white)
  g.box('SRC-hinge', [0.085,0.155,0.15], [0.358,0,0.281], ochre)
  g.tube('lid-pivot',0.022,0.18,[0.397,0,0.345],Y,graphite,0.022,false)
  g.tube('parachute-housing',0.151,0.091,[0,0,0.1],Z,'#847568',0.151,false)
  g.tube('canister-deck',0.279,0.023,[0,0,0.174],Z,metal,0.279,false,36)
  g.lathe('sample-canister-schematic', [[0.002,0.19],[0.182,0.19],[0.182,0.351],
    [0.172,0.351],[0.172,0.2],[0.002,0.2]], origin,Z,metal,false)
  g.ring('sample-head-capture',0.165,0.209,[0,0,0.351],Z,'#4c766a',false)
  for(let i=0;i<6;i++) {
    const t = i*Math.PI/3
    g.tube('canister-latch',0.014,0.166,[0.2*Math.cos(t),0.2*Math.sin(t),0.267],
      Z,'#b37f36',0.014,false,10)
    g.tube('capsule-fastener',0.014,0.018,[0.267*Math.cos(t),0.267*Math.sin(t),0.037],
      Z,gold,0.014,true,10)
  }
}

function science(body: Assembly, optics: Assembly) {
  // SPK v04 structure points and FK v14 + the two fixed alignment CKs,
  // referred to the payload deck. Enclosure lengths are schematic.
  for (const [name, dir, r, length] of [
    ['PolyCam', [-0.000210,0.001260,0.999999], 0.117,0.54],
    ['MapCam', [0.002817,0.001489,0.999995], 0.055,0.236],
    ['SamCam', [0.001967,-0.161305,0.986903],0.046,0.115],
  ] as const) {
    const [x,y,z] = orxReference[name]
    optics.box(name+'-housing', [r*1.89,r*1.91,z+0.041], [x,y,(z+0.041)*0.5],
      name === 'PolyCam' ? ochre : graphite)
    const camera = optics.joint(name+'-axis', [x,y,z])
    camera.root.quaternion.setFromUnitVectors(vec(Z),new THREE.Vector3(...dir).normalize())
    camera.lathe(name,[[r,0],[r*0.98,length*0.61],[r*1.09,length],
      [r*0.96,length],[r*0.9,length*0.61],[r*0.9,0]],origin,Z,black,true,32)
    camera.tube('camera-base',r*1.026,length*0.22,[0,0,length*0.11],Z,metal)
    camera.tube(name+'-optics',name==='PolyCam' ? 0.1 : r*0.8,0.011,
      [0,0,length*0.34],Z,glass,undefined,false)
    camera.ring('entrance-baffle',r*0.89,r*1.09,[0,0,length],Z,graphite)
    if (name==='PolyCam') {
      camera.lathe('telescope-baffle',[[r*1.027,0.218],[r*1.027,0.288]],origin,Z,'#ab8f57')
      for (let i=0;i<3;i++) {
        const t = 2*Math.PI*i/3
        camera.strut('secondary-support',[0,0,0.422],[0.113*Math.cos(t),0.113*Math.sin(t),0.422],
          0.0035,metal,false,6)
      }
      camera.tube('secondary-mirror',0.036,0.022,[0,0,0.422],Z,graphite,0.036,false)
    }
  }
  // These additional deck packages remain part of the platform group.
  for (const [name, x,y,z,w,h] of [
    ['NavCam-1',-0.485,-0.752,0.185,0.103,0.128], ['NavCam-2',-0.495,-0.875,0.189,0.103,0.128],
    ['OLA',0.2177,-1.0509,0.0324,0.296,0.289], ['OTES',-0.967,0.638,0.042,0.249,0.225],
    ['REXIS',0.203,1.048,0.145,0.296,0.248],
  ] as const) {
    const height = Math.max(z, h)
    body.box(name + '-package',[w,w,height],[x,y,height/2], name==='REXIS' ? white : '#939a9a')
    body.box(name + '-rim',[w*1.035,w*1.035,0.018],[x,y,height-0.012], '#716956')
    if (name!=='REXIS') {
      body.tube(name+'-collar',w*0.292,0.052,[x,y,height+0.024],Z,graphite)
      body.tube(name+'-window',w*0.215,0.004,[x,y,height+0.052],Z,glass)
    }
  }
  body.box('OVIRS-mount',[0.112,0.29,0.481],[-1.261,0.55,-0.524],metal)
  body.tube('OVIRS-science-tube',0.072,0.425,[-1.304,0.55,-0.302],Z,'#c2a062')
  body.tube('OVIRS-window',0.06,0.011,[-1.304,0.55,-0.087],Z,glass)
}

export function osiris(c: Context) {
  const add = (name: string, direction: P) => part(c,OSIRIS_SCALE,name,direction)
  const body = add('body',[0,-0.67,0.45])
  support(body)
  arrays(add('solar',[1.32,-0.13,0.31]))
  samplingArm(add('tagsam-arm',[0,-0.7,-1.39]),add('tagsam-head',[0,-0.7,-1.91]))
  capsule(add('src',[0.14,0.39,-1.18]))
  science(body,add('ocams',[1.09,0,-0.94]))
  const hga = add('hga',[0,1.33,0.04])
  hga.tube('HGA-base',0.155,0.346,[1.263,0,-0.343],X,metal,0.216,false)
  reflector(hga,orxReference.hga,[0.999997,0.000873,0.002077],1,0.242,0.574,'#e8dfc8')
}
