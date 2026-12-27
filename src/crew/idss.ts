import { Y, type Assembly, type P } from '../modelAssembly'
import { alloy, carbon, glass, iron, range, silver } from './structure'
import { panel, polar, rad, turn } from './capsule'

/** Active approach configuration for ISS visitors. Metres relative to the
 * hard-capture mating plane. IDSS IDD E, Figs 3.1.1.1-1 to -3, 3.2.1-1,
 * 3.2.2.1-1 to -5. Hook-pair stations are shown schematically; the active
 * ring stroke is illustrative, not a reconstruction of flight actuators. */
export function dockingSystem(g:Assembly,y:number,clock=0,window=true) {
  const scs=y+.128
  g.lathe('IDSS-tunnel',[[.6275,-.146],[.6275,0],[.733,0],[.733,-.097],[.745,-.114]],
    [0,y,0],Y,alloy,true,72)
  g.ring('IDSS-face-seal',.635,.649,[0,y+.002,0],Y,carbon)
  g.ring('IDSS-hatch-frame',.400,.627,[0,y-.113,0],Y,iron)
  g.tube('IDSS-hatch',.398,.038,[0,y-.136,0],Y,'#afa79a')
  if(window){
    g.tube('IDSS-hatch-window',.114,.022,[0,y-.104,0],Y,glass)
    g.ring('IDSS-window-frame',.098,.138,[0,y-.092,0],Y,carbon)
  }
  for(let i=0;i<12;i++){
    const a=clock+(i+.5)*turn/12
    panel(g,'IDSS-hook',[.122,.026,.046],a,.696,y+.011,iron)
    panel(g,'IDSS-hook-tongue',[.053,.027,.043],a,.701,y+.023,silver)
  }
  g.lathe('IDSS-soft-ring',[[.58,-.061],[.58,-.021],[.601,0],[.61,0],[.625,-.015],[.625,-.052]],
    [0,scs,0],Y,silver,true,72)
  const v=(a:number,h:number)=>polar(a,.60-h,scs+h)
  for(let j=0;j<3;j++){
    const t=clock+j*turn/3
    const surface:P[][]=[]
    // The guide faces taper toward the 800 mm minimum passage. Their
    // edges are trimmed in plan; the working profile is 45 degrees.
    const us=range(-1,1,14)
    const face=(u:number,h:number)=>v(t+rad(30-20*h/.20)*u,h)
    for(let k=1;k<us.length;k++){
      const a=us[k-1],b=us[k]
      const heights=range(0,.20,4)
      for(let i=1;i<heights.length;i++){
        const p=heights[i-1],q=heights[i]
        surface.push([face(a,p),face(b,p),face(b,q),face(a,q)])
      }
    }
    g.patches('IDSS-guide-petal',surface,'#ccd1cc')
    g.strut('IDSS-petal-support',polar(t,.575,scs-.005),polar(t,.433,scs+.167),.018,iron)
    const latch=t+Math.PI/3
    g.strut('IDSS-latch-drive',polar(latch,.588,y-.083),polar(latch,.581,scs-.018),.018,alloy)
    panel(g,'IDSS-soft-latch',[.106,.047,.081],latch,.525,scs-.044,iron)
    g.tube('IDSS-guide-pin',.021,.062,polar(t+.52,.712,y+.03),Y,silver,.009)
    g.tube('IDSS-pin-socket',.025,.008,polar(latch+.52,.712,y+.002),Y,carbon)
    for(const s of [-1,1]){
      g.strut('IDSS-extension-link',polar(t+s*.546,.557,y-.073),polar(t+s*.39,.599,scs-.041),.019,alloy)
    }
  }
}
