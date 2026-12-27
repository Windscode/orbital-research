import { Y, Z, type Assembly, type Context, type P } from '../modelAssembly'
import { alloy, carbon, glass, iron, sides, silver } from './structure'
import { darkGold, edge, graphite, ivory, lunarPart, panels, pewter, station as p } from './lunarStructure'

function forward(a:Assembly) {
  // 92 in by 42 in pressure cylinder. The outer faceted blankets stand
  // off the pressure shell. The central nose projects over the hatch.
  a.lathe('front-cabin-pressure-wall',[[46,32],[46,74]],p(0,250,0),Z,'#9baaaa',true,48)
  const contour=(z:number):P[]=>[
    [-19,200],[-35,211],[-49,230],[-52,260],[-44,279],[-28,294],[-13,302],
    [13,302],[28,294],[44,279],[52,260],[49,230],[35,211],[19,200]
  ].map(([x,y])=>p(x,y,z))
  panels(a,'cabin-shield',[contour(31),contour(76)],[iron,pewter,graphite,'#494a4e',ivory,pewter,alloy,ivory,pewter,graphite,graphite,'#868686',iron,graphite])
  const face=contour(76)
  a.patches('flight-deck-brow',[[face[6],face[7],p(12,292,94),p(-12,292,94)]],pewter)
  for(const s of sides){
    const v=(x:number,y:number,z:number)=>p(x*s,y,z)
    const [base,hip,waist,shoulder,brow,crown,top]=s===1?face.slice(7).reverse():face.slice(0,7)
    const lo=v(19,200,82), hi=v(19,244,83), bridge=v(12,292,94)
    const inner=v(13.2,280,92),outer=v(37,276,80),point=v(22,250,82)
    a.patches('nose-lower-shield',[[lo,base,hip],[lo,hip,waist,hi],[hi,waist,point]],'#bab4a6')
    a.patches('window-surround',[[point,waist,shoulder,outer],[outer,shoulder,brow],
      [point,hi,inner],[hi,bridge,inner]],'#242427')
    a.patches('window-visor',[[outer,brow,crown],[inner,outer,crown,bridge],[crown,top,bridge]],ivory)
    a.patches('triangular-forward-window',[[inner,outer,point]],'#315369')
    edge(a,'forward-window-seal',[inner,outer,point],.64,'#b1aca2')
    a.strut('nose-side-rail',lo,hi,.81,darkGold)
    a.strut('nose-side-rail',hi,bridge,.73,ivory)
    a.strut('forward-section-brace',v(26,202,26),v(17,201,80),1.2,pewter)
    a.strut('forward-section-brace',v(18,203,80),v(59,252,61),1.04,alloy)
    a.strut('porch-handrail',v(18.2,204,84),v(18.2,238,85),.7,silver)
    for(const y of [204,238])a.strut('porch-grip',v(18.2,y,82),v(18.2,y,85),.66,pewter)
    for(const y of [204,241])a.sphere('hatch-latch',.98,v(15,y,83.45),iron,true)
  }
  a.patches('nose-panel',[[p(-19,244,83),p(-12,292,94),p(12,292,94),p(19,244,83)]],graphite)
  a.patches('hatch-sill',[[p(-19,200,82),p(19,200,82),face[13],face[0]]],iron)
  a.box('hatch-recess',[38,44,6],p(0,222,79.6),iron)
  a.box('forward-EVA-hatch',[32,32,1.6],p(0,223,83.4),'#dbd4c4')
  a.tube('cabin-relief-valve',3.4,.67,p(9.7,223,84.66),Z,'#80503b')
  a.tube('hatch-handle-pivot',1.24,2.7,p(-9,223,85.33),Z,carbon)
  a.strut('hatch-handle',p(-9,223,86.4),p(-2,223,86.4),.81,pewter)
  a.strut('hatch-seam',p(-16,239.28,83.45),p(16,239.28,83.45),.51,silver)
  const normal:P=[0,-11,48]
  a.tube('tracking-light-rim',5.8,1.2,p(0,261,87.43),normal,ivory)
  a.tube('tracking-light',4.43,1.33,p(0,261,87.82),normal,'#524b44')
  for(const s of sides) a.tube('front-docking-light',1.3,.93,p(s*10,265,88.03),normal,silver)
}

function fairings(a:Assembly){
  // The oxidizer and fuel spheres were at different lateral offsets to
  // balance their unequal masses. Preserve both the bulge and the flat side.
  for(const [x,r] of [[-44.5,26.6],[71.3,26.6]]){
    const ring=(y:number,k:number):P[]=>[
      [-.49,1],[.49,1],[1,.49],[1,-.49],[.49,-1],[-.49,-1],[-1,-.49],[-1,.49]
    ].map(([u,v])=>p(x+u*r*k,y,v*r*k))
    const bands=[ring(200,.47),ring(213,.90),ring(228,1),ring(243,.90),ring(256,.47)]
    panels(a,'ascent-tank-shield',bands,x>0?[graphite,'#47484b','#343538','#565656']:
      [graphite,iron,'#9b9c99','#777974'],iron)
    edge(a,'tank-shield-seam',bands[2],.36,pewter)
    for(const s of sides){
      a.strut('tank-mount',p(x,219,s*24.25),p(Math.sign(x)*27,206,s*27),.89,alloy,false)
      a.strut('tank-shield-stay',p(x,223,s*25.34),p(42*Math.sign(x),256,s*27.9),.55,pewter)
    }
  }
  // Midsection and high aft rack. Two side covers enclose the RCS tanks.
  const mid=(h:number,x:number,z:number):P[]=>[[-x,z],[x,z],[x,-z],[-x,-z]].map(([u,v])=>p(u,h,v))
  const cabin=[mid(200,26,31.5),mid(213,23,31.5),mid(228,18,31.5),
    mid(252,27,31.5),mid(279,24,31.5),mid(294,17.15,31.5),mid(307,17.15,31.5)]
  // Three sides only. Leave the passage to the forward cockpit clear.
  for(const k of [1,2,3]) a.patches('cabin-midsection',cabin.slice(1).map((ring,i)=>
    [ring[k],ring[(k+1)%4],cabin[i][(k+1)%4],cabin[i][k]]),k===2?graphite:pewter)
  a.box('passage-lintel',[48,12,2],p(0,301,31),ivory)
  for(const s of sides){
    const shield=(h:number,lo:number,hi:number,z:number):P[]=>[
      [lo,z],[hi-9,z],[hi,z-8],[hi,-z+8],[hi-9,-z],[lo,-z]
    ].map(([x,t])=>p(x*s,h,t))
    panels(a,'cheek-shield',[shield(254,26.8,51,29),shield(263,25.9,56,32),shield(279,24,56,32),
      shield(294,17.15,55,32),shield(304.5,17.15,51,31),shield(310.4,20.5,48,31)],
      [pewter,iron,ivory,'#8c8f8c',graphite,alloy],ivory)
    a.sphere('ascent-water',7.155,p(s*25,301.75,-13.7*s),silver)
    a.sphere('APS-helium',9.3,p(s*35,270,-43),pewter)
    a.box('ascent-battery',[16.5,17,13.5],p(12*s,241,-68),alloy,false)
    a.box('aft-equipment-shelf',[28,1.33,20],p(15*s,251,-62),silver,false)
    for(let i=0;i<3;i++) a.box('aft-electronics',[8,21,16],p((5+i*10)*s,264,-63),i%2?iron:pewter,false)
    a.strut('aft-bay-stay',p(s*26,201,-27),p(s*33,236,-66),1.13,silver)
    a.strut('aft-bay-stay',p(s*33,236,-66),p(s*34,260,-23),1.0,pewter)
    a.strut('aft-bay-brace',p(s*27,201,-27),p(s*65,254,-66),1.18,alloy)
    a.strut('aft-bay-brace',p(s*39,230,-68),p(s*65,254,-66),.66,pewter)
    a.patches('aft-side-blanket',[[p(s*35,231,-76),p(s*63,248,-61),
      p(s*49,266,-46),p(s*39,262,-74)]],graphite)
  }
  const aft=(y:number,w:number,z:number):P[]=>[
    [-w,-30.75],[w,-30.75],[w,-z+12],[w-10,-z],[-w+10,-z],[-w,-z+12]
  ].map(([x,t])=>p(x,y,t))
  panels(a,'aft-bay',[aft(207,24,50),aft(231,43,77),aft(276,47,79),aft(300,39,68)],
    [iron,graphite,'#6e7175','#b5b6af',pewter,carbon],graphite)
  a.strut('aft-equipment-seam',p(0,231,-77.5),p(0,276,-79.5),.69,ivory)
  for(const s of sides) a.strut('aft-equipment-seam',p(s*33,231,-77.5),p(s*37,276,-79.5),.76,silver)
  a.strut('aft-equipment-seam',p(0,276,-79.5),p(0,300,-68.5),.65,silver)
  for(const [y,z,w] of [[251,-78.4,35],[276,-79.5,37]])a.strut('aft-panel-seam',p(-w,y,z),p(w,y,z),.56,ivory)
  a.patches('aft-service-panel',[[p(-10,231,-77.45),p(10,231,-77.45),
    p(10,250,-78.4),p(-10,250,-78.4)]],'#777a78')
}

function cockpit(g:Assembly){
  // The two crew members stood at 44 in centre spacing. Provide each
  // station with paired armrests and separate hand controllers, not seats.
  g.box('cabin-floor',[53,1.36,41],p(0,213.8,53),iron,false)
  for(const s of sides){
    g.box('mid-floor',[8,1.46,63],p(s*17,213.8,0),pewter,false)
    g.box('mid-floor',[26,1.46,18.5],p(0,213.8,22.25*s),pewter,false)
  }
  // Cross frames and support ribs for the display panel and side consoles.
  g.box('panel-beam',[75,2.3,2.3],p(0,253,77),iron,false)
  g.box('PLSS-rack',[37,29,3.2],p(0,255,-28),iron,false)
  g.box('AOT-seat',[8,6,23],p(0,281,63),alloy,false)
  g.tube('ascent-engine-cover',13,23,p(0,226,0),Y,'#a4a5a0',13,false)
  g.tube('engine-cover-plate',13.3,1.6,p(0,238,0),Y,ivory,13.3,false)
  for(const s of sides){
    const x=22*s
    g.box('standing-station',[8,.29,24],p(x,214.6,53),carbon,false)
    g.box('PLSS-stowage',[14,24,9],p(10*s,255,-23),ivory,false)
    g.strut('cabin-pillar',p(18*s,214,72),p(18*s,277,75),1.35,pewter,false)
    g.strut('console-brace',p(18*s,214,72),p(37*s,246,68),1.13,alloy,false)
    g.strut('console-brace',p(20*s,214,38),p(37*s,246,39),1.13,alloy,false)
    g.strut('rack-upright',p(15*s,214,-28),p(15*s,277,-28),1.1,pewter,false)
    g.strut('aft-pressure-frame',p(15*s,214,33),p(15*s,285,33),1.23,pewter,false)
    g.strut('cabin-stiffener',p(15*s,277,33),p(18*s,277,75),1.22,pewter,false)
    g.strut('cabin-stiffener',p(15*s,277,33),p(15*s,277,-28),1.22,pewter,false)
    g.strut('AOT-brace',p(15*s,277,65),p(0,280,65),1.05,iron,false)
    g.box('armrest-support',[24,3.1,5],p(22*s,242,67),iron,false)
    g.box('main-instrument-panel',[16,19.5,6],p(s*8.2,262,73),alloy,false)
    g.tube('flight-director-ball',3.67,1.3,p(s*8.6,265,69.46),Z,carbon,3.67,false)
    g.tube('flight-director-attitude',2.77,1.32,p(s*8.6,265,69.1),Z,'#548098',2.77,false)
    g.box('attitude-horizon',[5.2,.6,.73],p(s*8.6,265,68.32),ivory,false)
    g.box('panel-switch-row',[12,3.4,1.3],p(s*8,256,69.46),graphite,false)
    const side=g.box('side-console',[9,11,34],p(38*s,249,52),pewter,false)
    side.rotation.z=.21*s
    for(let j=0;j<4;j++){
      g.box('side-console-switches',[.85,7.1,6],p(33.6*s,249,40+j*8),iron,false).rotation.z=.21*s
      g.strut('panel-toggle',p((3+j*3.2)*s,256,69),p((3+j*3.2)*s,257.4,67.4),.37,ivory,false)
    }
    for(const t of sides){
      const armX=x+9*t
      g.box('adjustable-armrest',[3,2.3,14],p(armX,251,51),alloy,false)
      g.strut('armrest-brace',p(armX,250,46),p(armX,242,67),.92,iron,false)
      const base=p(armX,251,60)
      g.strut('controller',base,p(armX,254,62),1.0,pewter,false)
      g.box(t===-1?'attitude-controller':'translation-controller',[2.3,4.6,2.9],p(armX,256,62),carbon,false)
    }
  }
  g.box('DSKY',[10,11.5,4],p(0,246.6,73.9),graphite,false)
  g.box('DSKY-display',[8,4,1.08],p(0,249.3,71.8),'#476f66',false)
  for(const s of sides)g.box('DSKY-keypad',[3.7,4.5,1.07],p(2.08*s,244.4,71.8),silver,false)
  g.strut('alignment-optical-telescope',p(0,275,54),p(0,302,45),3.36,silver,false)
  g.tube('AOT-eyepiece',2.2,7,p(0,276,50),Z,carbon,2.2,false)
}

function tunnel(g:Assembly) {
  // Conical drogue installed in the transfer tunnel. The hatch below is
  // closed. The separate overhead viewing pane is on the commander's side.
  g.lathe('LM-transfer-tunnel',[[16,0],[16,16]],p(0,296.5,0),Y,'#818589')
  g.tube('overhead-hatch',15.98,1.2,p(0,296.15,0),Y,ivory)
  g.lathe('LM-drogue',[[2.2,0],[2.2,1.2],[15.3,12.75],[15.84,12.75]],p(0,299,0),Y,'#777982')
  g.ring('LM-docking-plane',16,20,p(0,312.5,0),Y,silver)
  g.lathe('LM-docking-ring',[[20,0],[20,-3],[21,-3.5],[21,-5.3]],p(0,312.5,0),Y,pewter)
  for(const s of sides){
    g.box('roof-panel',[41,.9,10.5],p(0,307,s*25.75),ivory)
  }
  const points=Array.from({length:48},(_,i)=>[Math.sin(i*Math.PI/24),Math.cos(i*Math.PI/24)])
  const rim=points.map(([x,z])=>p(x*20.0,307.45,z*20.0))
  const square=points.map(([x,z])=>{
    const d=20.5/Math.max(Math.abs(x),Math.abs(z))
    return p(x*d,307.45,z*d)
  })
  g.patches('roof-gusset',rim.map((v,i)=>[v,rim[(i+1)%48],square[(i+1)%48],square[i]]),ivory)
  g.box('docking-window-frame',[9.5,2.2,20],p(22,299.25,60),pewter).rotation.z=-.48
  g.box('docking-window',[7.5,1.11,17.8],p(22.86,300.72,60),glass).rotation.z=-.48
  g.tube('docking-target',6.7,1.67,p(41,306.1,-13),Y,graphite)
  g.tube('target-centre',4.74,1.04,p(41,307.12,-13),Y,ivory)
  g.strut('target-stem',p(41,307,-13),p(41,319,-13),.54,iron)
  for(let i=0;i<2;i++) g.box('docking-crosshair',[10.3,.68,.65],p(41,319,-13),carbon).rotation.y=i*Math.PI/2
}

export function buildAscent(c:Context){
  const a=lunarPart(c,'stage-2',[0,1.15,0])
  forward(a)
  fairings(a)
  cockpit(lunarPart(c,'crew',[1.2,.82,1.5]))
  tunnel(lunarPart(c,'docking',[0,2.27,0]))
}
