import type {Data, Sensor, Star, Vec} from './archive'

/** Table 2-3 of the MAST Kepler Archive Manual. Bits are numbered from 1. */
export const FIRE = 1048576, MAYBE = 524288, DUMP = 32, GAP = 65536
/** lightkurve 2.6.0, utils.KeplerQualityFlags.OPTIONS. This only emulates
 * the two readers for these C05 long-cadence products. No input is removed. */
export const readerMasks = {none:0, default:1130799, hard:1664431, hardest:2096639}
export type ReaderMask = keyof typeof readerMasks
export function readerAudit(d:Data, star:Channel, mask:ReaderMask) {
  const bitmask=readerMasks[mask]
  const flags=d.stars[star].quality
  const gaps:number[]=[]
  let pixel=0, curve=0, fire=0, possible=0, unload=0
  for (let i=0;i<flags.length;i++) {
    const q=flags[i]
    if (q&bitmask) continue
    pixel++
    // Coincident missing stamps were checked in both stars and both product types.
    if (Number.isFinite(d.time[i])) curve++
    else gaps.push(d.meta.first+i)
    if(q&FIRE) fire++
    if(q&MAYBE) possible++
    if(q&DUMP) unload++
  }
  return {pixel,curve,fire,possible,unload,gaps}
}
export const RAD = Math.PI / 180
export const ARC = 3600 / RAD
export const masks = ['sap','core','wide','all'] as const
export const groups = ['group','raw','dump'] as const
export type Mask = typeof masks[number]
export type Group = typeof groups[number]
export type Channel = 0|1
export const maskNames = {sap:'任务孔径', core:'中心 3 × 3', wide:'扩到 7 × 7', all:'全部采集格'}
export const groupNames = {group:'连续窗口合并', raw:'逐个标记窗口', dump:'只看飞轮卸载'}
export const code = (q:number) => q & DUMP ? '飞轮卸载' : q & FIRE ? '确定喷气' :
  q & MAYBE ? '可能喷气' : q & GAP ? '未采集' : q ? '另有质量标志' : '无标志'
export const lcStamp = (d:Data, n:number) => d.time[n] - d.corr[n] + 54832.5
export const index = (d:Data, frame:number) => frame + d.meta.start - d.meta.first
export const frames = (d:Data) => d.meta.stop - d.meta.start + 1
export const quality = (d:Data, frame:number) => d.stars[0].quality[index(d,frame)]
export const isClear = (d:Data, frame:number) => d.stars.every(s => s.quality[index(d,frame)] === 0)
const finite = Number.isFinite
const list = <T>(n:number, fn:(i:number)=>T) => Array.from({length:n}, (_,i)=>fn(i))
const sum = (a:number[]) => a.reduce((s,v)=>s+v,0)
const avg = (a:number[]) => a.length ? sum(a)/a.length : NaN
const sq = (x:number)=>x*x
export function median(values:number[]) {
  const a = values.filter(finite).sort((x,y)=>x-y)
  const n = a.length
  return n ? (a[n>>1] + a[(n-1)>>1])/2 : NaN
}
export function correlation(x:number[], y:number[]) {
  const ok = x.map((v,i)=>finite(v) && finite(y[i]))
  const u = x.filter((_,i)=>ok[i]), v = y.filter((_,i)=>ok[i])
  const a = avg(u), b = avg(v)
  return sum(u.map((n,i)=>(n-a)*(v[i]-b))) /
    Math.sqrt(sum(u.map(n=>sq(n-a)))*sum(v.map(n=>sq(n-b))))
}

export function intervals(quality:ArrayLike<number>, mode:Group) {
  const flag = mode === 'dump' ? DUMP : FIRE
  const slots:number[] = []
  const spans:{first:number; last:number; step:number}[] = []
  const counts = new Map<number,number>()
  let lastGap = -1, omitted = 0
  for (let i = 0; i < quality.length; ++i) {
    if (quality[i] & GAP) lastGap = i
    if (!(quality[i] & flag) || (mode === 'group' && i > 0 && quality[i-1] & flag)) continue
    const prev = slots[slots.length-1]
    if (prev !== undefined) {
      if (prev <= lastGap) ++omitted
      else {
        const step = i-prev
        spans.push({first:prev,last:i,step})
        counts.set(step,(counts.get(step) ?? 0)+1)
      }
    }
    slots.push(i)
  }
  return {slots, spans, omitted, bins:[...counts.entries()].sort((a,b)=>a[0]-b[0])}
}
export function shortFlags(d:Data, i:number) {
  const offset = 30*i
  const known:number[] = [], possible:number[] = []
  for (let k = 0; k < 30; ++k) {
    const q = d.scQuality[offset+k]
    if (q & FIRE) known.push(k)
    if (q & MAYBE) possible.push(k)
  }
  return {known,possible}
}
export function wheelJump(d:Data, i:number) {
  // Last telemetry sample in previous LC and first in next LC. No
  // extrapolation if either exposure has no telemetry.
  const a = d.wheelStart[i]-1, b = d.wheelStart[i+1]
  if (i <= 0 || b >= d.wheelTime.length || a < d.wheelStart[i-1] || b >= d.wheelStart[i+2]) return null
  const before:Vec = [d.wheel1[a],d.wheel3[a]], after:Vec = [d.wheel1[b],d.wheel3[b]]
  const delta:Vec = [after[0]-before[0], after[1]-before[1]]
  return {before,after,delta,a,b,seconds:(d.wheelTime[b]-d.wheelTime[a])*86400}
}
export function season(d:Data) {
  const q = d.stars[0].quality
  const raw = intervals(q,'raw'), group = intervals(q,'group'), dump = intervals(q,'dump')
  const possible = list(q.length,i=>i).filter(i=>q[i]&MAYBE)
  const confirmed = raw.slots.filter(i=>shortFlags(d,i).known.length>0)
  const uncertain = raw.slots.filter(i=>{
    const f = shortFlags(d,i)
    return !f.known.length && f.possible.length>0
  })
  const jumps = dump.slots.map(i=>wheelJump(d,i)).filter(j=>j!==null)
  const medianJump = [0,1].map(k=>median(jumps.map(s=>s.delta[k])))
  const medianDuration = (mode:ReturnType<typeof intervals>) =>
    median(mode.spans.map(s=>(lcStamp(d,s.last) - lcStamp(d,s.first))*24))
  return {raw,group,dump,possible,confirmed,uncertain,medianJump,dumpHours:medianDuration(dump)}
}

/** The focal plane WCS is local to the star. The derivative of a rotated
 * sky unit vector at the field centre is not a shift of the whole image. */
export function projection(bore:Vec, m:Star) {
  const [a,b] = bore.map(x=>x*RAD), [r,h] = m.sky.map(x=>x*RAD)
  const c = Math.cos, s = Math.sin, da = r-a
  const radius = Math.acos(Math.max(-1,Math.min(1, s(b)*s(h)+c(b)*c(h)*c(da))))/RAD
  // (boresight × star) in the east and north tangent basis.
  const east = s(b)*c(h)-c(b)*s(h)*c(da)
  const north = c(b)*s(da)
  const [u,v,w,x] = m.pc.map((p,i)=>p*m.cdelt[i>>1]*3600)
  const det = u*x-v*w
  const factor:Vec = [(x*east - v*north)/det, (u*north - w*east)/det]
  return {radius,factor}
}
export function rollData(d:Data) {
  const mean = list(frames(d), i=>{
    const a = d.rollStart[i], b = d.rollStart[i+1]
    let total = 0
    for (let k = a; k < b; ++k) total += d.roll[k]
    return b > a ? total * ARC/(b-a) : NaN
  })
  const clean = mean.map((v,i)=>isClear(d,i) && finite(v))
  return {mean,clean}
}
export type RollData = ReturnType<typeof rollData>
export function againstRoll(roll:RollData, values:ArrayLike<number>, slope:number) {
  const ok = roll.clean.map((c,i)=>c && finite(values[i]))
  const keep = (v:number[]) => v.filter((_,i)=>ok[i])
  const y = Array.from(values)
  const zero = avg(keep(roll.mean)), offset = avg(keep(y))
  const index = roll.mean.map(x=>x-zero)
  const observed = y.map(v=>v-offset)
  const predicted = index.map(x=>x*slope)
  const residual = observed.map((v,i)=>v-predicted[i])
  const fit = sum(keep(observed.map((v,i)=>v*index[i])))/sum(keep(index).map(sq))
  return {ok, n:ok.filter(Boolean).length, zero, offset, index, observed, predicted, residual, fit,
    rms:Math.sqrt(avg(keep(residual).map(sq))), r:correlation(keep(index),keep(observed))}
}

export function aperture(m:Star, mask:Mask) {
  const [x,y] = m.center.map(Math.round)
  const r = mask === 'core' ? 1 : 3
  return m.mask.map((bits,i)=>{
    if (!(bits&1)) return false
    if (mask === 'sap') return (bits&2)!==0
    if (mask === 'all') return true
    return Math.abs(i%m.width-x)<=r && Math.abs(Math.floor(i/m.width)-y)<=r
  })
}
export function measure(s:Sensor, frame:number, mask:boolean[]) {
  const {meta:m,pixels} = s
  const invalid = {flux:NaN,x:NaN,y:NaN}
  if (!Number.isInteger(frame) || frame<0 || frame>=s.col.length || mask.length!==m.mask.length) return invalid
  const start = frame*mask.length
  let flux=0, sx=0, sy=0
  for (let j=0;j<mask.length;++j) if(mask[j]){
    const value=pixels[start+j]
    if (!finite(value) || !(m.mask[j]&1)) return invalid
    flux+=value
    sx+=value*(j%m.width)
    sy+=value*Math.floor(j/m.width)
  }
  return flux>0 ? {flux,x:sx/flux,y:sy/flux} : invalid
}
export type Sample = ReturnType<typeof measure>
export function photometry(d:Data, star:Channel, key:Mask) {
  const sensor=d.stars[star], mask=aperture(sensor.meta,key), n=frames(d)
  const series=list(n,i=>measure(sensor,i,mask))
  const clean=series.map((p,i)=>finite(p.flux) && isClear(d,i))
  const keep=(a:number[])=>a.filter((_,j)=>clean[j])
  const flux=series.map(p=>p.flux)
  const normalized=(a:number[])=>{
    const ref=median(keep(a))
    return a.map(v=>1000*(v/ref-1))
  }
  const variation=normalized(flux)
  const sap=normalized(Array.from(sensor.sap))
  const pdc=normalized(Array.from(sensor.pdc))
  const x=series.map(p=>p.x), y=series.map(p=>p.y)
  const mid:Vec=[median(keep(x)),median(keep(y))]
  const track=[x,y].map((a,j)=>a.map(v=>v-mid[j]))
  const rms=(a:number[])=>Math.sqrt(avg(keep(a).filter(finite).map(sq)))
  return {mask, series, sensor, variation, sap, pdc, clean, mid, track, x, y, n:mask.filter(Boolean).length,
    ref:median(keep(flux)), rms:rms(variation), sapRms:rms(sap), pdcRms:rms(pdc),
    r:correlation(keep(x),keep(variation))}
}
export type Light = ReturnType<typeof photometry>
export function commonShift(a:Light,b:Light,j:Channel) {
  const u=a.track[j],v=b.track[j]
  const keep=(w:number[])=>w.filter((_,i)=>a.clean[i] && b.clean[i])
  return {r:correlation(keep(u),keep(v)), rms:Math.sqrt(avg(keep(u.map((x,i)=>sq(x-v[i])))))}
}
export function crossing(l:Light,i:number) {
  const a = l.series[i-1], b = l.series[i+1]
  if (!a || !b || !finite(a.flux) || !finite(b.flux)) return null
  return {x:b.x-a.x, y:b.y-a.y, change:1000*(b.flux/a.flux-1)}
}
export function toCSV(d:Data, a:Light, b:Light, key:Mask) {
  const columns=['time_bkjd_tdb','quality','flux_e_s','centroid_col','centroid_row','pos_corr1','pos_corr2',
    'sap_e_s','pdcsap_e_s']
  const header=['long_cadence','cadence_mjd','mask','adatterrx_mean_arcsec',
    ...d.stars.flatMap(s=>columns.map(k=>'EPIC'+s.meta.epic+'_'+k))]
  const {mean}=rollData(d)
  const rows=list(frames(d),i=>{
    const n=index(d,i)
    const values=[d.meta.start+i,lcStamp(d,n),key,mean[i],...[a,b].flatMap((l,k)=>{
      const {meta:m,quality:q,col,row,sap,pdc}=l.sensor,v=l.series[i]
      return [k?d.timeB[i]:d.time[n],q[n],v.flux,v.x+m.origin[0],v.y+m.origin[1],col[i],row[i],sap[i],pdc[i]]
    })]
    return values.map(v=>typeof v==='number'&&!finite(v)?'':String(v)).join(',')
  })
  return [header.join(','),...rows].join('\r\n')+'\r\n'
}

// KSCI-19150-001 Eq. 2. The integer part is the engineering file's
// assigned SC. It is not the measured ignition time.
export function shortAxis(mjd:number) {
  return (mjd-56728.01285243)*1468.17023059 + 2611480 + .0333
}
export function zoom(d:Data, i:number) {
  const n=index(d,i), start=d.meta.shortFirst+n*30
  const lo=d.rollStart[i], hi=d.rollStart[i+1]
  const known=shortFlags(d,n)
  const ticks=list(30,j=>({
    q:d.scQuality[n*30+j], time:d.scTime[i*30+j], sap:d.scSAP[i*30+j],
    samples:[] as number[],
  }))
  const axis:number[]=[], roll:number[]=[]
  let outside=0
  for(let k=lo;k<hi;++k) {
    const t=shortAxis(d.rollTime[k])-start
    if(t<0||t>=30) { ++outside;continue }
    const x=d.roll[k]*ARC
    ticks[Math.floor(t)].samples.push(x)
    // Keep gaps visible if two received attitude points are more than
    // one and a half nominal intervals apart.
    if(k>lo && (d.rollTime[k]-d.rollTime[k-1])*86400>6) {
      axis.push(NaN);roll.push(NaN)
    }
    axis.push(t);roll.push(x)
  }
  const joined=roll.filter(finite)
  return {ticks, start, known, outside, axis, roll, size:hi-lo,
    min:Math.min(...joined),max:Math.max(...joined),wheel:wheelJump(d,n)}
}
