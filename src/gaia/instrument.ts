// FPRS viewed from the illuminated side. Horizontal +Yfpa follows the image,
// vertical +Xfpa points to row 7. Distances in this file are in mm.
export const BASIC_ANGLE = 106.5
export const FOCAL = 35_000
export const AL_SIZE = 4_500 * .010
export const AC_SIZE = 1_966 * .030
export const AF7_REFERENCE = (2_250 - 220) * .010
export const AC_PITCH = 60.43
export const AL_PITCH = 49.33
export const TDI_SECONDS = .0009828
export const TDI_SPEED = .010 / TDI_SECONDS
export const RAD = Math.PI / 180
export type View = 1 | 2
export type Instrument = 'SM' | 'AF' | 'BP' | 'RP' | 'RVS' | 'WFS' | 'BAM'
export type Chip = {
  name: string
  kind: Instrument
  strip: number
  row: number
  al: number
  ac: number
  turn: number
}

// Crowley et al. A&A 595 A6 Fig. 1. Fit relative positions from the calibrated
// map (public/repro/gaia_fpa.py). Anchor its AF7_4 at DPAC's issue-7 origin.
// Approximate centres, reliable to drawing scale only, not a calibration file.
function layout() {
  const chips: Chip[] = []
  function place(kind: Instrument, number: number, strip: number, row: number,
      al: number, ac=(row-4)*AC_PITCH, turn=0) {
    const name = kind + (number || '') + (kind === 'WFS'||kind === 'BAM'?'':'_'+row)
    chips.push({name, kind, strip, row, al, ac, turn})
  }
  place('BAM', 1, 1, 1, -444.2)
  place('BAM', 2, 1, 2, -444.2)
  place('WFS', 1, 1, 5, -451.2)
  for(let row=1;row<=7;row++){
    place('SM', 1, 2, row, -384.7)
    place('SM', 2, 3, row, -335.3)
    for(let n=1;n<=9;n++){
      if(n===9 && row===4) place('WFS', 2, 12, row, 136.4)
      else place('AF', n, n+3, row, AF7_REFERENCE + (n-7)*AL_PITCH)
    }
    place('BP', 0, 13, row, 191.35)
    place('RP', 0, 14, row, 299.25)
    // The spectrometer has a separate, slightly tilted grid.
    if(row<4) continue
    const t = -.706*RAD
    for(let n=1;n<=3;n++){
      const x=(n-2)*49.04, y=(row-5.5)*AC_PITCH
      place('RVS', n, n+14, row, 423.36 + x*Math.cos(t) - y*Math.sin(t),
        71.79 + x*Math.sin(t) + y*Math.cos(t), t)
    }
  }
  return chips
}
export const detectors = layout()
export const viewSign=(view:View)=>view===1 ? 1 : -1
export const fieldCentre=(view:View)=>-37.5*viewSign(view)
export function chipAt(al:number, ac:number) {
  return detectors.find(c=>{
    const [x,y]=[al-c.al, ac-c.ac]
    const u=x*Math.cos(c.turn)+y*Math.sin(c.turn), v=y*Math.cos(c.turn)-x*Math.sin(c.turn)
    return Math.abs(u)<AL_SIZE/2 && Math.abs(v)<AC_SIZE/2
  })
}

// First-order nominal mapping of an undispersed position, per Lindegren et al.
// (2012) §3.4. +eta and +zeta point towards decreasing Yfpa and Xfpa.
// No CCD tilt, colour, gate or time-dependent AGIS corrections here.
export function fieldAngles(view:View, al:number, ac:number) {
  const eta=-al/FOCAL, zeta=(fieldCentre(view)-ac)/FOCAL
  const phi=viewSign(view)*BASIC_ANGLE*RAD/2+eta
  return {eta,zeta,phi}
}
export function fieldPosition(view:View, eta:number, zeta:number) {
  return {al:-FOCAL*eta, ac:fieldCentre(view)-FOCAL*zeta}
}
