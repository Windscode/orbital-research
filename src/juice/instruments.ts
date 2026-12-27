import type { ModelBuilderContext, Point3 as P } from '../modelTypes'
import { Part, X, Z, move, signs, type Profile } from '../modelDetail'
import { alloy, amber, carbon, ceramic, dark, direction, foil, lens, rad, slate } from './geometry'

// The optical bench is on +Xsc (-Y in the display). Coordinates along it
// are illustrative. The lines of sight use +Zsc, with the scanning instruments
// shown centred, without attempting to model boresight calibration.
export const janus:P=[-.769,-1.219,3.459]
export const gala:P=[-.064,-1.229,3.469]
export const swi:P=[.433,-1.214,3.479]

export function optics(c:ModelBuilderContext) {
  const p=new Part('instruments',[.23,-1.14,.99])
  const bench=p.add('optical-bench',carbon)
  const modules=p.add('sensor-housings',foil)
  const frame=p.add('flanges',alloy)
  const cover=p.add('nadir-heads',ceramic)
  const tube=p.add('baffles',slate)
  const centre=p.add('aperture-stops',dark)
  const glass=p.add('imaging-windows',lens)
  const barrel=p.add('foreoptics',amber)
  bench.box([-.028,-1.217,3.025],[1.957,.422,.071])
  bench.box([-.028,-1.337,2.748],[1.937,.05,.564])
  for(let k=-3;k<=3;k++) {
    frame.box([k*.285,-1.296,2.732],[.023,.128,.491])
    for(let i=0;i<4;i++)frame.box([k*.285,-1.366,2.58+i*.106],[.238,.018,.018])
  }
  // JANUS and GALA are shown with their own open stops. The lip does
  // not enlarge the clear diameter of the 116 and 250 mm circular apertures.
  for(const [head,r,key] of [[janus,.058,'JANUS'],[gala,.125,'GALA']] as const) {
    const at=(h:number)=>move(head,Z,h)
    const w=2*r+.057
    modules.box(at(-.242),[w,w,.348])
    frame.box(at(-.062),[w+.013,w+.013,.026])
    tube.tube(at(-.05),at(.051),r+.022,r+.017,36,true)
    const rim=p.add(key,ceramic)
    rim.lathe([[r,.001],[r+.017,.001],[r+.017,.057],[r,.057],[r,.001]],head,Z,48)
    centre.tube(at(-.037),at(-.006),r+.014,r+.014,48)
    glass.tube(at(-.006),at(.002),r,r,48)
    if(key==='JANUS') {
      centre.tube(at(.002),at(.024),.026,.026,28)
      for(let i=0;i<3;i++) {
        const a=i*2*Math.PI/3
        centre.tube(at(.018),move(at(.018),[Math.cos(a),Math.sin(a),0],r),.0017)
      }
    } else {
      // Adjacent transmitter ports. The optical paths inside the instrument
      // and the redundancy-selection mechanism are deliberately not traced.
      for(const s of signs) {
        const a:P=[.152,head[1]+s*.073,head[2]-.035]
        modules.box(move(a,Z,-.15),[.101,.133,.317])
        barrel.tube(a,move(a,Z,.102),.04,.034,20)
        centre.tube(move(a,Z,.102),move(a,Z,.107),.028,.028,20)
      }
    }
  }

  // MAJIS, UVS and their covers have characteristic wide / narrow entrances.
  for(const [key,x,w,h] of [['MAJIS',-.467,.313,.111],['UVS',.746,.134,.041]] as const) {
    const y=-1.238,z=3.467
    modules.box([x,y,3.229],[w,.282,.349])
    cover.box([x,y,z-.057],[w+.018,.326,.046])
    tube.box([x,y,z-.004],[w-.014,.24,.075])
    centre.box([x,y,z+.035],[w-.029,h+.025,.009])
    p.add(key,lens).box([x,y,z+.042],[w-.056,h,.007])
    frame.box([x,y-.14,z+.057],[w,.031,.024])
    cover.box([x,y-.158,z+.103],[w,.017,.111],0,.23)
  }

  // SWI has a steerable off-axis telescope. The projected pupil is 29 cm.
  // Only the aperture outline and nominal direction are constrained here.
  modules.box(move(swi,Z,-.269),[.303,.251,.328])
  const bowl:Profile=Array.from({length:15},(_,i)=>[.145*i/14,.059*(i/14)**2])
  p.add('SWI',alloy).lathe(bowl,swi,Z,48)
  tube.tube(move(swi,Z,-.124),swi,.137,.082,32)
  for(const s of signs) {
    const a=move(swi,X,.121*s)
    bench.box(move(a,Z,-.093),[.027,.138,.143])
    barrel.tube(move(a,Z,-.044),move(a,Z,.059),.017)
  }
  const horn:P=[swi[0],swi[1]-.14,swi[2]+.146]
  tube.tube(move(swi,[0,-1,0],.124),horn,.012)
  barrel.tube(horn,move(horn,[0,.7071,-.7071],.075),.011,.028)

  // Two navigation cameras and three star tracker heads. Azimuth and
  // elevation use the nominal FK values rather than a fitted alignment CK.
  for(const s of signs) {
    const base:P=[s*.498,-.852,3.363]
    cover.box(move(base,Z,.074),[.158,.171,.155])
    tube.tube(move(base,Z,.15),move(base,Z,.297),.069,.076,22)
    glass.tube(move(base,Z,.297),move(base,Z,.301),.059,.059,22)
  }
  for (const [x,a,e] of [[-.631,-51.1,-40.2],[0,-15,5],[.631,58.2,-44.8]]) {
    const v=direction([Math.cos(a*rad)*Math.cos(e*rad),Math.sin(a*rad)*Math.cos(e*rad),Math.sin(e*rad)])
    const o:P=[x,-1.316,2.323]
    bench.box(o,[.231,.215,.214])
    cover.tube(o,move(o,v,.219),.122,.111,18)
    tube.tube(move(o,v,.217),move(o,v,.376),.115,.146,22)
    centre.tube(move(o,v,.376),move(o,v,.383),.128,.128,22)
    glass.tube(move(o,v,.383),move(o,v,.387),.085,.085,22)
  }
  p.finish(c,1)

  const deck=new Part('particles',[-.38,.12,1.35])
  const lid=deck.add('pep-electronics',foil),casework=deck.add('aperture-plates',slate)
  const flags=deck.add('entrance-slits',dark),radial=deck.add('pep-stacks',alloy)
  // PEP-NU and JENI are on +Zsc. Treat their assemblies as examples
  // of the external sensor envelope, not the angular response of each head.
  for(const [x,y] of [[-.583,.102],[.241,-.064]]) {
    const a:P=[x,y,3.383]
    lid.box(move(a,Z,.117),[.501,.47,.24])
    casework.box(move(a,Z,.246),[.531,.501,.027])
    flags.tube(move(a,Z,.25),move(a,Z,.401),.156,.156,24)
    for(let i=0;i<4;i++) {
      const m=move(a,Z,.26+i*.038)
      radial.tube(m,move(m,Z,.019),.151,.182,24)
    }
    casework.tube(move(a,Z,.392),move(a,Z,.439),.176,.083,24)
    radial.tube(move(a,Z,.439),move(a,Z,.45),.067,.067,20)
  }
  deck.finish(c,1)
}
