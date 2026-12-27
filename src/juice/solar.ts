import type { ModelBuilderContext, Point3 as P } from '../modelTypes'
import { Detail, Part, signs } from '../modelDetail'
import { alloy, amber, arrayZ, carbon, copper, dark, slate } from './geometry'

// Reference dimensions in metres. The two explicit spans constrain the
// outer panel contours, not the last photovoltaic cell or the drive shaft.
export const wing = {
  tip: 27.7 / 2, across: 7.7, long: 3.447, short: 2.48, honeycomb: .022,
  // The deployed longitudinal hinge gap is an illustrative allocation.
  gap: .084,
} as const
const { tip, across, long, short, gap, honeycomb } = wing
export const panelRoot = tip - 3*long - 2*gap
export const sideStep = (across-short)/2
const h = honeycomb/2
const rows = [41,42,41]

// One instance of the cell faces per substrate, reusing the same geometry.
// The 124 strings per panel are a balanced allocation of the flight total,
// not a claim about the electrical layout of each individual flight panel.
function photovoltaicSkin() {
  const cells = new Detail('cells','#1f4067',false)
  for (let band=0; band<3; band++) {
    const count = rows[band]
    for (let j=0; j<count; j++) {
      const x = (j-(count-1)/2)*.081 + (j>=count/2 ? .003 : -.003)
      for (let i=-9; i<=9; i++) {
        const z = .81*(band-1)+i*.041
        const y = h + .00038
        cells.face([x-.04,y,z-.02],[x-.04,y,z+.02],[x+.04,y,z+.02],[x+.04,y,z-.02])
      }
    }
  }
  return cells.geometry()
}

export function solarWings(c:ModelBuilderContext) {
  const p = new Part('solar',[.27,1.25,-.3])
  const boards = p.add('honeycomb','#8399a7')
  const back = p.add('conductive-backs','#53493e')
  const rim = p.add('perimeter',alloy)
  const straps = p.add('collector-lines','#97abc1')
  const foil = p.add('contact-pads',amber)
  const wiring = p.add('return-harness','#b28c52')
  const beams = p.add('yoke',carbon)
  const feet = p.add('wing-root',slate)
  const barrel = p.add('rotary-joints',copper)
  const pins = p.add('hinge-pins',alloy)
  const latches = p.add('locking-fittings',dark)
  const centers:P[]=[]
  function panel(x:number,z:number) {
    centers.push([x,0,z])
    boards.box([x,0,z],[long,honeycomb,short])
    back.box([x,-h-.0006,z],[long-.022,.0012,short-.022])
    for(const s of signs) {
      const end = x+s*(long/2-.007)
      rim.box([end,0,z],[.014,.035,short])
      rim.box([x,0,z+s*(short/2-.007)],[long-.028,.035,.014])
      // Four embedded bus corridors mark the boundaries of the string banks.
      for (const edge of [.405,1.213]) {
        straps.box([x,h+.0006,z+s*edge],[long-.087,.0012,.008])
        for (const k of signs) {
          foil.box([x+k*1.579,h+.0017,z+s*edge],[.16,.0022,.017])
          foil.box([x+k*1.666,h+.002,z+s*edge],[.017,.003,.029])
        }
      }
      for (const t of signs) {
        // Discrete corner hardware never changes the quoted tip-to-tip span.
        const corner:P=[x+s*(long/2-.055),.019,z+t*(short/2-.041)]
        latches.box(corner,[.098,.015,.058])
        pins.tube(corner,[corner[0],.034,corner[2]],.015,.015,10)
      }
      // Representative rear return paths, not a full flight wiring drawing.
      for (const u of [.38,1.105]) {
        wiring.box([x,-.016,z+s*u],[long-.18,.009,.018])
        feet.box([x,-.022,z+s*u],[.145,.027,.084])
      }
      beams.box([x+s*1.14,-.019,z],[.026,.014,short-.06])
    }
    wiring.box([x,-.02,z],[.014,.012,short-.087])
  }
  for(const s of signs) {
    const on=(x:number,y=0,z=0):P=>[s*x,y,arrayZ+z]
    const middle=panelRoot+1.5*long+gap
    for(let i=0;i<3;i++) panel(s*(panelRoot+long/2+i*(long+gap)),arrayZ)
    for(const k of signs) panel(s*middle,arrayZ+k*sideStep)

    // Trussed yoke with a rotary output and two separate panel hard points.
    feet.tube(on(1.005),on(1.329),.236,.193,24)
    barrel.tube(on(1.329),on(1.474),.167,.167,24)
    pins.tube(on(1.38),on(1.436),.176,.176,24)
    feet.tube(on(1.474),on(1.64),.153,.11,18)
    beams.tube(on(1.62),on(2.05),.101,.061,12)
    beams.tube(on(panelRoot-.054,0,-.975),on(panelRoot-.054,0,.975),.041)
    for(const t of signs) {
      beams.tube(on(1.57,0,t*.058),on(panelRoot-.054,0,t*.925),.044,.033)
      beams.tube(on(2.02),on(panelRoot-.052,0,t*.425),.025)
      feet.tube(on(2.493,0,t*.505),on(panelRoot-.054),.018)
      foil.cable([on(1.61,.065,t*.049),on(2.13,.042,t*.296),on(panelRoot-.063,.032,t*.891)],.011)
      for(const x of [panelRoot-.062,panelRoot+long+gap/2,panelRoot+2*long+1.5*gap]){
        const z=t*.88, pivot=on(x,-.023,z)
        latches.box(pivot,[.183,.052,.127])
        pins.tube(on(x,.009,z-.107),on(x,.009,z+.107),.029)
        barrel.tube(on(x,.009,z-.044),on(x,.009,z+.044),.037)
      }
      const z=t*sideStep/2
      for(const a of signs) {
        const x=middle+a*1.265
        latches.box(on(x,-.02,z),[.146,.063,.24])
        pins.tube(on(x-.125,.01,z),on(x+.125,.01,z),.03)
        barrel.tube(on(x-.043,.01,z),on(x+.043,.01,z),.038)
      }
    }
  }
  const g=p.finish(c,1)
  const skin=photovoltaicSkin()
  centers.forEach((at,i)=>{
    const m=c.mesh(g,skin,i%5===1?'#213f65':'#223e62',at,true)
    m.name='solar-cells-'+(i+1)
  })
}
