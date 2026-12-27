import { AL_PITCH, BASIC_ANGLE, TDI_SECONDS, TDI_SPEED, detectors, type View } from './instrument'

// Decimal identifiers and absolute nanosecond stamps must never pass through
// a JS Number. Only integer differences < 2^53 are converted for display.
export type Transit = [
  id: string, smNs: string, dtNs: number[], mu: number[], gates: number[],
  flags: number[], usedBits: number, acRate: number
]
export type Star = {
  dr3: string
  dr4: string
  mag: number
  mas: number
  dg: number
  rejected: {id:string;mas:number;dg:number}[]
  passes: Transit[]
}
export type Dataset = {solution:string;cross:string;epochs:string;stars:Star[]}
export type Rule = 'nominal'|'flight'|'aligned'
export type Position = {transit:string;pass:0|1;slot:number;rule:Rule}
export const spin = 59.9605
export const gateLines = [4500,2,4,8,16,32,64,128,256,512,1024,2048,2900] as const
export const viewName = (v:View)=>v===1?'前视':'后视'
const byChip = new Map(detectors.map(d=>[d.name,d]))
export const first:Position = {transit:'70940329940620716',pass:0,slot:3,rule:'flight'}

export function decode(id:string) {
  const n=BigInt(id)
  const view=1+Number(n>>15n&3n), row=Number(n>>12n&7n)
  if((view!==1&&view!==2)||row===0) throw new Error('无法识别的视场或 CCD 行号')
  return {view:view as View,row,pixel:Number(n&4095n),obmt:204800n*(n>>17n&0x3ffffffffffn)}
}
export function stamp(t:Transit,slot=1){
  return BigInt(t[1])+BigInt(t[2][slot])
}
export function calendar(nanoseconds:bigint,full=false) {
  // J2010.0 = JD 2455197.5. Use only the Gregorian calendar routines of Date.
  // No UTC conversion. The returned calendar represents TCB throughout.
  const d=new Date(Date.UTC(2010,0,1)+Number(nanoseconds/1000000n))
  return d.toISOString().slice(0,full?23:16).replace('T',' ')
}
export const lastSlot=(t:Transit)=>decode(t[0]).row===4?8:9

// The three alternatives are reference calculations, never fits to this sample.
export function estimate(view:View, rule:Rule){
  const degrees=view===1?BASIC_ANGLE:360-BASIC_ANGLE
  const delta=rule==='aligned'?(view===1?1.3:-1.3):0
  return (degrees*3600+delta)/(rule==='nominal'?60:spin)
}
export function compare(a:Transit,b?:Transit) {
  if(!b)return undefined
  const {view}=decode(a[0])
  if(view===decode(b[0]).view) return undefined
  const elapsedNs=stamp(b)-stamp(a)
  if(elapsedNs<=0n || elapsedNs>16000000000000n)return undefined
  const seconds=Number(elapsedNs)/1e9
  if(Math.abs(seconds-estimate(view,'nominal'))>60) return undefined
  return {a,b,view,seconds}
}
export type Pair=NonNullable<ReturnType<typeof compare>>
export function pairs(star:Star) {
  return star.passes.map((p,i)=>compare(p,star.passes[i+1])).filter((p):p is Pair=>!!p)
}
export function median(values:number[]) {
  const list=[...values].sort((a,b)=>a-b)
  const i=Math.floor(list.length/2)
  return list.length%2?list[i]:(list[i-1]+list[i])/2
}
export function sample(data:Dataset){
  const groups=data.stars.flatMap(pairs)
  const intervals:number[]=[]
  let total=0,ipd=0,used=0,fourth=0
  for(const s of data.stars)for(const t of s.passes){
    total++
    if(lastSlot(t)===8) fourth++
    for(let j=0;j<=lastSlot(t);j++){
      if(!(t[5][j]&15)) ipd++
      if(t[6] & (1<<j)) used++
      if(j>=2 && (t[6]&(3<<(j-1)))===(3<<(j-1)) && t[4][j]===t[4][j-1])
        intervals.push((t[2][j]-t[2][j-1])/1e9)
    }
  }
  return {groups,total,ipd,used,fourth,commonCount:intervals.length,commonMedian:median(intervals)}
}

export function crossings(t:Transit){
  const {view,row}=decode(t[0])
  return t[2].slice(0,lastSlot(t)+1).map((deltaNs,j)=>{
    const name=(j===0?'SM'+view:'AF'+j)+'_'+row
    const chip=byChip.get(name)!
    const status=t[5][j]&15
    const gate=t[4][j]&15
    const lines=gateLines[gate]
    const mu=t[3][j]
    const valid=status===0 && mu>=13.5 && mu<=1979.5
    return {
      name,chip,slot:j,gate,lines,valid,status,mu,flags:t[5][j],
      tcb:stamp(t,j), seconds:deltaNs/1e9, exposure:lines*TDI_SECONDS,
      used:!!(t[6] & (1<<j)),
      // A schematic placing of the window at mid-exposure. The AC coordinate
      // is an integer window centre in DR4, and the AL position only reflects
      // nominal gate timing. Neither is the fitted astrometric centroid.
      ac:chip.ac-(mu-996.5)*.030,
      al:chip.al+(4500-lines)*.010/2,
    }
  })
}
export type Crossing=ReturnType<typeof crossings>[number]
export function interval(a:Crossing,b:Crossing){
  if(!a.valid||!b.valid||a.slot<1||b.slot!==a.slot+1) return undefined
  const seconds=Number(b.tcb-a.tcb)/1e9
  const shift=(a.lines-b.lines)*TDI_SECONDS/2
  return {seconds,shift,centre:seconds-shift,approximation:AL_PITCH/TDI_SPEED+shift}
}

export function selection(data:Dataset,p:Position){
  const star=data.stars.find(s=>s.passes.some(t=>t[0]===p.transit))
    ??data.stars.find(s=>s.passes.some(t=>t[0]===first.transit))??data.stars[0]
  let index=star.passes.findIndex(t=>t[0]===p.transit)
  if(index<0)index=Math.max(0,star.passes.findIndex(t=>t[0]===first.transit))
  const a=star.passes[index],pair=compare(a,star.passes[index+1])
  const side=p.pass===1&&pair?1:0
  const t=pair&&side===1?pair.b:a
  const events=crossings(t)
  const slot=Math.max(0,Math.min(p.slot,lastSlot(t)))
  const state:Position={...p,transit:a[0],pass:side,slot}
  return {star,index,a,pair,t,state,info:decode(t[0]),events,focus:events[slot]}
}
export type Current=ReturnType<typeof selection>
export function readAddress(data:Dataset,hash:string):Position {
  const q=new URLSearchParams(hash.split('?')[1])
  const id=q.get('transit')||''
  const slot=q.get('ccd')||''
  const rule=q.get('rate')
  return selection(data,{
    transit:/^\d{16,19}$/.test(id)?id:first.transit,
    pass:q.get('pass')==='2'?1:0,
    slot:/^[0-9]$/.test(slot)?Number(slot):first.slot,
    rule:rule==='nominal'||rule==='aligned'?rule:'flight'
  }).state
}
export function address(s:Position,hash='') {
  const params=new URLSearchParams(hash.split('?')[1])
  params.set('view','gaia')
  params.set('transit',s.transit)
  params.set('pass',String(s.pass+1))
  params.set('ccd',String(s.slot))
  params.set('rate',s.rule)
  return '#/research?'+params
}
