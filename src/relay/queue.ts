/** SI seconds, decimal MB; 1 Mbit/s = 0.125 MB/s. Rates are payload goodput.
 * Fluid store-and-forward with simultaneous input and output. At capacity,
 * discard new arrivals only. All changes occur on half-open intervals. */
export type Window={start:number;end:number;mbps:number}
export type RelayPlan={up:Window[];down:Window[];capacity:number;span:number}
export interface FlowPoint {
  t:number
  arrived:number
  sent:number
  lost:number
  queue:number
}
const epsilon=1e-8
export function rateAt(windows:Window[],time:number){
  return windows.reduce((n,w)=>w.start<=time&&time<w.end?n+w.mbps/8:n,0)
}
export function relayFlow({up,down,capacity,span}:RelayPlan){
  const windows=[...up,...down]
  if(![span,capacity].every(Number.isFinite)||capacity<0||span<=0||
    windows.some(w=>![w.start,w.end,w.mbps].every(Number.isFinite)||w.start<0||w.end<=w.start||w.end>span||w.mbps<0)){
    throw new RangeError('窗口需要落在实验时段内，速率和容量不能为负。')
  }
  const times=[...new Set([0,span,...windows.flatMap(w=>[w.start,w.end])])].sort((a,b)=>a-b)
  const points:FlowPoint[]=[{t:0,arrived:0,sent:0,lost:0,queue:0}]
  let peak=0,unconstrained=0,minimum=0,lastBit:number|null=null,overflow:number|null=null
  for(let i=1;i<times.length;i++){
    const start=times[i-1],end=times[i],incoming=rateAt(up,start),outgoing=rateAt(down,start)
    const delta=incoming-outgoing,q=points.at(-1)!.queue
    unconstrained=Math.max(0,unconstrained+delta*(end-start))
    minimum=Math.max(unconstrained,minimum)
    const cross=delta===0?Infinity:start+((delta>0?capacity:0)-q)/delta
    const steps=cross>start+epsilon&&cross<end-epsilon?[cross,end]:[end]
    for(const t of steps){
      const prev=points.at(-1)!,duration=t-prev.t,added=incoming*duration
      const available=prev.queue+added,delivered=Math.min(available,outgoing*duration)
      const remainder=Math.max(0,available-delivered)
      const discarded=Math.max(0,remainder-capacity)
      const queue=Math.min(remainder,capacity)
      peak=Math.max(peak,queue)
      if(delivered>epsilon)lastBit=t
      if(discarded>epsilon&&overflow===null)overflow=prev.t
      points.push({t,arrived:prev.arrived+added,sent:prev.sent+delivered,lost:prev.lost+discarded,queue})
    }
  }
  const final=points.at(-1)!
  const complete=final.queue<epsilon&&final.lost<epsilon&&final.arrived>epsilon
  return {points,final,minimum,peak,overflow,lastBit,complete}
}
export function sampleFlow(points:FlowPoint[],seconds:number):FlowPoint{
  if(seconds<=0)return points[0]
  const i=points.findIndex(p=>p.t>=seconds)
  if(i<1)return points.at(-1)!
  const a=points[i-1],b=points[i],k=(seconds-a.t)/(b.t-a.t)
  const mix=(field:keyof FlowPoint)=>a[field]+k*(b[field]-a[field])
  return {t:seconds,arrived:mix('arrived'),sent:mix('sent'),lost:mix('lost'),queue:mix('queue')}
}
export type PlanSettings={start:number;capacity:number;minutes:number;up:number;down:number;pause:boolean}
export const flowDefaults:PlanSettings={start:15,capacity:300,minutes:6,up:4,down:24,pause:false}
export function planFrom(s:PlanSettings):RelayPlan{
  const start=s.start*60,end=start+s.minutes*60,mid=(start+end)/2
  const down=s.pause?[{start,end:mid-30,mbps:s.down},{start:mid+30,end,mbps:s.down}]:[{start,end,mbps:s.down}]
  return {up:[{start:0,end:720,mbps:s.up}],down,capacity:s.capacity,span:Math.max(1560,end)}
}
export function lessonPlan(start=15,capacity=300){
  return {...planFrom({...flowDefaults,start,capacity}),span:1560}
}
export function relayCsv(plan:RelayPlan){
 const {points}=relayFlow(plan)
 const rows=['time_s,incoming_Mbit_s,outgoing_limit_Mbit_s,capacity_MB,arrived_MB,sent_MB,lost_MB,queue_MB']
 const times=new Set([...Array.from({length:plan.span+1},(_,i)=>i),...points.map(p=>p.t)])
 for(const t of [...times].sort((a,b)=>a-b)){
    const p=sampleFlow(points,t)
    rows.push([t,rateAt(plan.up,t)*8,rateAt(plan.down,t)*8,plan.capacity,...[p.arrived,p.sent,p.lost,p.queue].map(v=>+v.toFixed(8))].join(','))
 }
 return rows.join('\r\n')+'\r\n'
}
