import * as THREE from 'three'
import {
  part, blanket, panel, reflector, X, Y, Z, step, vec,
  graphite, ochre, metal, white, glass,
  type Context, type P, type Assembly,
} from './hardware'

// DAWN_SPACECRAFT. +Z from launch interface to science deck. These are
// centreline and envelope constraints, not manufacturing dimensions.
export const DAWN_SCALE = 0.4
const wings = { tip: 19.7/2, driveY: 0.635, driveZ: 1.0833, span: 8.3033, width: 2.3672 }
const deck = 1.77
const signs = [-1,1] as const
const darkFoil = ['#383a3a','#272e36','#363b43','#44423b']
const origin: P = [0,0,0]

function core(body: Assembly) {
  // JPL Fig. 1-11. The forward hydrazine tank is above an oblate xenon
  // vessel. Open sectors of the composite thrust tube leave both in view.
  body.sphere('xenon-vessel',0.43,[0,0,0.769],'#9d8972').scale.z = 0.69
  body.tube('xenon-equator',0.433,0.048,[0,0,0.769],Z,'#d0b579',0.433,false,36)
  body.sphere('hydrazine-vessel',0.24,[0,0,1.439],metal)
  body.tube('hydrazine-diaphragm-plane',0.244,0.021,[0,0,1.439],Z,ochre,0.244,false,36)
  const shell = [[0.464,0.38],[0.464,1.738],[0.471,1.738],[0.471,0.38]] as const
  for (let i=0;i<4;i++) {
    const arc = new THREE.LatheGeometry(shell.map(([r,z])=>
      new THREE.Vector2(r*DAWN_SCALE,z*DAWN_SCALE)),8,i*Math.PI/2+0.582,0.408)
    body.mesh('thrust-cylinder-sector',arc,origin,graphite,false).rotation.x = Math.PI/2
  }
  for (const z of [0.399,0.769,1.152,1.641,1.737]) {
    body.lathe('thrust-cylinder-hoop',[[0.449,-0.016],[0.479,-0.016],[0.479,0.016],
      [0.449,0.016],[0.449,-0.016]],[0,0,z],Z,'#6d665a',false)
  }
  for(const sign of signs) {
    body.strut('hydrazine-restraint',[0,sign*0.213,1.46],[0,sign*0.46,1.652],0.016,metal,false)
    body.strut('xenon-restraint',[0,sign*0.413,0.769],[0,sign*0.463,0.769],0.026,metal,false)
    body.box('power-processor',[0.421,0.088,0.56],[0.165,sign*0.535,0.84],'#9a8c6f',false)
    body.box('electronics-bay',[0.435,0.099,0.458],[-0.371,sign*0.527,1.298],metal,false)
    body.box('power-bay-rail',[1.15,0.12,0.035],[0,sign*0.539,0.55],graphite,false)
  }
  // Adapter tube around FT3. A true bore keeps the grid visible from aft.
  body.lathe('launch-adapter',[[0.445,0.383],[0.46,0.016],[0.483,0.016],[0.463,0.383]],
    origin,Z,'#b99555',false)
  body.lathe('interface-ring',[[0.439,0],[0.488,0],[0.488,0.032],[0.44,0.032],
    [0.439,0]],origin,Z,metal,false)
  body.tube('lower-bulkhead',0.46,0.044,[0,0,0.394],Z,'#8a8376',0.46,false)
}

function bus(g: Assembly) {
  core(g)
  g.box('science-deck',[1.27,1.27,0.05],[0,0,deck-0.025], '#7c7f7a')
  g.box('aft-deck',[1.27,1.27,0.048],[0,0,0.412], '#968e77',false)
  for(const s of signs) {
    g.box('thermal-wall',[1.224,0.023,1.293],[0,0.612*s,1.074],graphite)
    blanket(g,[0.607*s,s*0.624,0.441],[-1.215*s,0,0],[0,0,1.264],darkFoil)
    g.box('MLI-panel',[0.021,1.211,1.289],[0.614*s,0,1.073],graphite)
    blanket(g,[0.625*s,-0.602*s,0.439],[0,1.204*s,0],[0,0,1.26],darkFoil)
    // Thermal louvres and side access panels on the two array walls.
    g.box('thermal-louvre-panel',[1.045,0.049,0.365],[0,0.643*s,1.492], '#7a8389')
    for(let i=0;i<16;i++) {
      g.box('louvre-blade',[0.056,0.018,0.322],[-0.483+0.0644*i,s*0.675,1.491],white)
        .rotation.z = 0.17*s
    }
    g.box('thermal-rail',[1.02,0.015,0.021],[0,s*0.692,1.492],metal)
    g.box('side-access-panel',[0.41,0.029,0.321],[-0.294,s*0.647,0.704],'#a9aca5')
    g.box('service-hatch',[0.309,0.038,0.252],[0.349,s*0.646,0.834],'#b1aba1')
    for(const t of signs) {
      const x = t*0.61, y = s*0.61
      g.box('corner-post',[0.054,0.052,1.369],[x,y,1.078], '#a09d89',false)
      g.box('edge-rail',[0.018,0.065,1.317],[x+t*0.031,y,1.075],ochre)
      for (let n=0;n<6;n++) {
        g.box('blanket-strap',[0.043,0.055,0.03],[x+t*0.033,y,0.55+0.205*n],metal)
      }
      const anchor: P = [x*0.91,y*0.89,deck]
      const tip = step(anchor,[0.20*t,0.22*s,1],0.236)
      g.strut('sun-sensor-mast',anchor,tip,0.013,graphite)
      g.box('coarse-sun-sensor',[0.068,0.061,0.03],tip,'#70889d')
    }
  }
  for(const [name,sign,axis] of [
    ['ST1',1,[-0.86752835,0.49737956,-0.00285269]],
    ['ST2',-1,[-0.8639545,-0.50356775,-0.00146305]],
  ] as const) {
    const tracker = g.joint(name,[-0.451,sign*0.43,1.866])
    tracker.root.quaternion.setFromUnitVectors(vec(Z),new THREE.Vector3(...axis).normalize())
    tracker.box('tracker-base',[0.17,0.191,0.145],origin,metal)
    tracker.lathe('star-tracker-shade',[[0.057,0.068],[0.091,0.241],[0.083,0.241],
      [0.052,0.071]], origin,Z,'#a99463',true,24)
    tracker.tube('tracker-aperture',0.061,0.005,[0,0,0.157],Z,glass)
  }
  // Two of the four reaction wheels are on the science deck. These are
  // external envelopes, not an inferred orientation history.
  for(const y of [-0.162,0.124]) {
    g.box('RWA-base',[0.179,0.171,0.08],[0.407,y,1.81],graphite)
    g.tube('wheel-housing',0.108,0.087,[0.407,y,1.913],[0.671,0,0.741],metal)
  }
}

function arrays(g: Assembly) {
  // SPK gives 19.7358 m tip to tip. The public 19.7 m comparison keeps
  // panel length intact and removes 17.9 mm of yoke reach on each side.
  const gap = 0.016
  const length = (wings.span-4*gap)/5
  for (const side of signs) {
    const pivot: P = [0,side*wings.driveY,wings.driveZ]
    const wing = g.joint(side>0 ? 'DAWN-SA-PY' : 'DAWN-SA-NY',pivot)
    // At normal incidence +Zsa=+Xsc, +Ysa points from its drive to the tip.
    wing.root.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(
      new THREE.Vector3(0,0,-side), new THREE.Vector3(0,side,0), vec(X),
    ))
    const reach = wings.tip - wings.driveY - wings.span
    wing.tube('SA-drive',0.092,0.19,[0,0.044,0],Y,metal,0.092,false)
    wing.strut('SA-drive-axis',origin,[0,reach+0.016,0],0.049,graphite)
    for (const dir of signs) {
      wing.strut('SA-yoke',[dir*0.054,0.139,0],[dir*0.334,reach,0],0.022,metal)
    }
    for (let i=0;i<5;i++) {
      const y = reach+i*(length+gap)
      panel(wing,'dawn-array-panel',wings.width,length,[0,y+length/2,0])
      wing.box('array-panel-hinge',[0.714,0.053,0.052],[0,y-gap/2,0],metal)
      for(const dir of signs) {
        wing.box('panel-latch',[0.059,0.072,0.063],[dir*0.301,y-gap/2,0],ochre)
      }
    }
  }
}

function radio(g: Assembly) {
  const axis: P = [0.999999900,-0.000219079486,-0.000390547071]
  const tip: P = [1.2497,0,1.5545]
  const focal = 0.4699, radius = 1.524/2
  const start = step(tip,axis,-focal)
  // Approximate the SPK's outermost point by the feed tip, not the
  // reflector vertex. This is a centimetre-scale mechanical placement.
  g.tube('HGA-mount',0.187,0.173,[0.7,0,1.5545],X,metal,0.225,false)
  reflector(g,start,axis,radius,radius*radius/(4*focal),focal,'#3f4753',true)
  for(const [name,p,dir] of [
    ['LGA-pX',[0.665,0.528,0.508],X], ['LGA-pZ',[0.365,-0.445,1.802],Z],
    ['LGA-mZ',[0.533,0.516,0.365],[0,0,-1]],
  ] as [string,P,P][]) {
    g.tube(name,0.027,0.113,p,dir,metal,0.044)
    g.tube('LGA-aperture',0.034,0.005,step(p,dir,0.058),dir,graphite)
  }
}

function cameras(g: Assembly) {
  // FK v16 for FC1, CK v3 Ceres alignment for FC2. Baffles are shown open
  // for inspection; the two cameras need not have operated simultaneously.
  const axes: P[] = [
    [-0.00106824321,0.000276303725,0.999999391],
    [-0.00301061842,-0.00078601154,0.999995159],
  ]
  for(const [i,axis] of axes.entries()) {
    const cam = g.joint('FC'+(i+1)+'-axis',[-0.414,i ? 0.139 : -0.139,deck])
    cam.root.quaternion.setFromUnitVectors(vec(Z),vec(axis).normalize())
    cam.box('camera-elec-box',[0.223,0.181,0.089],[0,0,0.0445],'#8b846c',false)
    cam.box('camera-head',[0.214,0.179,0.083],[0,0,0.13], '#b19971')
    cam.box('camera-radiator',[0.014,0.177,0.332],[-0.117,0,0.172], '#818889')
    for(let k=0;k<5;k++) {
      cam.box('radiator-slat',[0.006,0.161,0.056],[-0.126,0,0.047+0.063*k], '#566067')
    }
    cam.tube('filter-wheel',0.071,0.011,[0,0,0.142],Z,graphite,0.071,false)
    for (let k=0;k<8;k++) {
      const a = k*Math.PI/4
      cam.tube('FC-filter-position',0.013,0.004,[0.047*Math.cos(a),0.047*Math.sin(a),0.15],
        Z,[white,'#667ead','#5a7b60','#97655a','#975d53','#7d566e','#524c73','#49547d'][k],
        0.013,false,14)
    }
    cam.box('FC-detector',[0.014336,0.014336,0.004],[0.047,0,0.13], '#857391',false)
    cam.tube('filter-wheel-drive',0.019,0.07,[-0.054,0.047,0.189],Z,'#497067')
    cam.tube('lens-barrel',0.044,0.116,[0.047,0,0.222],Z,metal,0.024,false)
    cam.tube('FC-pupil',0.01,0.004,[0.047,0,0.282],Z,glass,0.01,false)
    cam.lathe('framing-camera',[[0.035,0.263],[0.035,0.376],[0.03,0.376],[0.03,0.274]],
      [0.047,0,0],Z, '#c4c3b7',true,24)
    cam.ring('baffle-rim',0.028,0.035,[0.047,0,0.376],Z,graphite)
    cam.tube('cover-hinge',0.008,0.048,[0.083,0,0.373],Y,ochre)
    cam.tube('cover-door',0.034,0.005,[0.099,0,0.403],[0.882,0,-0.471],white)
    for (const s of signs) {
      cam.strut('FC-brace',[-0.08,0.068*s,0.151],[0.046,0.031*s,0.28],0.004,metal)
    }
  }
}

function spectrometer(g: Assembly) {
  // External VIR optics module on −X. Radiator facing outward; a single
  // aperture serves both channels, drawn with the scan mirror at zero.
  g.box('VIR-base',[0.048,0.491,0.495],[-0.662,0,1.422],'#898a81',false)
  g.box('VIR-electronics',[0.212,0.422,0.212],[-0.771,0,1.293],ochre,false)
  g.box('VIR-cold-box',[0.161,0.37,0.134],[-0.781,0,1.465],metal,false)
  g.box('VIR-thermal-cover',[0.291,0.464,0.424],[-0.827,0,1.425],'#a59879')
  g.box('VIR-radiator',[0.035,0.488,0.429],[-0.9875,0,1.425],white)
  for(const s of signs) {
    g.strut('VIR-strut',[-0.659,0.231*s,1.179],[-0.99,0.231*s,1.318],0.013,metal,false)
    g.strut('VIR-strut',[-0.659,0.231*s,1.645],[-0.99,0.231*s,1.515],0.013,metal,false)
  }
  g.tube('VIR-hood',0.072,0.105,[-0.853,0,1.676],Z,graphite)
  g.tube('VIR-aperture',0.051,0.004,[-0.853,0,1.73],Z,glass)
  g.box('VIR-scan-mirror',[0.091,0.091,0.008],[-0.853,0,1.561],'#7d8d9d',false).rotation.y = Math.PI/4
}

function gammaNeutronDetector(g: Assembly) {
  // GRaND, JPL Fig 1-16. The instrument has neither an optical aperture
  // nor a moving part. Scale anchors are the footprint and BGO dimensions.
  const sensor = g.joint('GRaND',[0.204,-0.394,deck])
  sensor.box('GRaND-radiator-bracket',[0.228,0.295,0.026],[0,0,0.013],graphite,false)
  sensor.box('GRaND-electronics',[0.18,0.257,0.048],[0,0,0.05],ochre,false)
  sensor.box('GRaND-sensor-head',[0.18,0.257,0.133],[0,0,0.1395],'#adb6ad')
  sensor.box('BGO-scintillator',[0.076,0.076,0.0508],[0,-0.036,0.105],'#b07869',false)
  sensor.tube('BGO-photomultiplier',0.025,0.11,[0,0.058,0.105],Y,'#a99057',0.025,false)
  for (let i=0;i<4;i++) for (let j=0;j<4;j++) {
    sensor.box('CdZnTe-crystal',[0.01,0.01,0.007],[(i-1.5)*0.011,-0.036+(j-1.5)*0.011,0.141],
      '#435979',false)
  }
  for (const s of signs) {
    sensor.box('neutron-slab',[0.021,0.208,0.091],[s*0.071,0,0.125],'#758c8c',false)
  }
  sensor.box('nadir-scintillator',[0.122,0.169,0.019],[0,0,0.176],'#70958b',false)
  sensor.box('instrument-blanket',[0.146,0.194,0.017],[0,0,0.211],'#c3beae')
}

function thrusters(g: Assembly) {
  // Nozzle/grid normals follow +Z of the three fixed FK frames. The side
  // units are canted 48° relative to FT3. No firing or gimbal time history.
  const s = Math.sin(48*Math.PI/180), z = -Math.cos(48*Math.PI/180)
  for (const [id, sign] of [['FT1',-1],['FT2',1],['FT3',0]] as const) {
    const axis: P = sign ? [sign*s,0,z] : [0,0,-1]
    const face: P = [sign*0.787,0,sign ? 0.243 : 0.031]
    const engine = g.joint(id,face)
    engine.root.quaternion.setFromUnitVectors(vec(Z),vec(axis))
    engine.tube('discharge-chamber',0.108,0.195,[0,0,-0.1425],Z,'#646460',0.165,false)
    engine.tube('ion-engine-case',0.18,0.151,[0,0,-0.0855],Z,'#959284',0.182)
    engine.lathe('engine-bezel',[[0.151,-0.013],[0.181,-0.013],[0.181,0.009],
      [0.151,0.009],[0.151,-0.013]],origin,Z,metal,false,48)
    engine.tube('ion-grid-face',0.15,0.009,[0,0,-0.0045],Z,'#526578',0.15,false,48)
    for(let i=1;i<=5;i++) {
      engine.ring('extraction-grid-detail',i*0.025,i*0.025+0.002,[0,0,0.0007],Z,'#81929e')
    }
    engine.tube('cathode',0.012,0.142,[0,0,-0.182],Z,ochre,0.012,false)
    engine.box('neutralizer-mount',[0.057,0.042,0.103],[0.184,0,-0.079],ochre)
    engine.tube('neutralizer',0.011,0.105,[0.193,0,-0.009],Z,metal,0.011,false,12)
    // Three pairs of support legs between a carrier and the rotating unit.
    engine.lathe('gimbal-carrier',[[0.082,-0.321],[0.197,-0.321],[0.197,-0.347],
      [0.082,-0.347],[0.082,-0.321]],origin,Z,'#a88754',false,24)
    for (let k=0;k<3;k++) {
      const a = k*2*Math.PI/3 + Math.PI/2
      for(const dir of signs) {
        const b = a+dir*0.654
        engine.strut('gimbal-leg',[0.163*Math.cos(a),0.163*Math.sin(a),-0.135],
          [0.177*Math.cos(b),0.177*Math.sin(b),-0.333],0.011,metal,false)
      }
    }
  }
}

export function dawn(c: Context) {
  const add = (id: string, v: P) => part(c,DAWN_SCALE,id,v)
  bus(add('body',[0,-0.42,-0.17]))
  arrays(add('solar',[1.49,0.31,0]))
  radio(add('hga',[0,1.06,0.02]))
  cameras(add('fc',[0.23,-0.53,-0.88]))
  spectrometer(add('vir',[0,-1.15,-0.12]))
  gammaNeutronDetector(add('grand',[-0.84,0.17,-0.79]))
  thrusters(add('ion-thrusters',[0,0.09,1.18]))
}
