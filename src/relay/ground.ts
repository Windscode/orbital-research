/**
 * Independent synthetic profile. Distances and heights in local metres.
 * The scalar section, parabolic path, timing and record sizes are made for
 * this website. There is no dependency on a simulator, binary or saved run.
 */
export type Site={mast:number;mask:number;rate:number;interrupt:boolean}
export const baseline:Site={mast:8,mask:6,rate:128,interrupt:false}
export const sampleSeconds=[1,5,9,13,17,21,25,29]
export const recordSize=48000,queueLimit=4*recordSize
export const lastTick=360,hz=10,readyTicks=6,acquireTicks=8
export const terrain:[number,number][]=[
 [0,0],[110,-7],[240,-48],[355,-31],[468,12],[564,29],[645,22],[721,47],
 [820,85],[908,132],[966,124],[1035,161],[1100,190],[1165,163],
 [1230,158],[1400,81],[1540,57],[1720,99],[1890,78],[2050,41],
 [2180,29],[2350,-12],[2510,18],[2680,51],[2800,55],[2940,34],
 [3180,8],[3340,66],[3480,53],[3650,91],[3740,151],[3880,194],
 [4010,142],[4220,87],[4360,112],[4500,77],[4730,115],[4870,119],
 [4980,81],[5130,92],[5400,41],[5650,18],[5810,44],[6020,17],[6250,32]
]

export function vehicleAt(t:number){
  return {range:5900-85*t,height:260+2.4*t*(36-t)}
}

export function profileAt(x:number){
  const i=terrain.findIndex(([r])=>r>=x)
  if(i<0||x<0)throw new RangeError('目标不在合成剖面内')
  if(i===0)return terrain[0][1]
  const [a,va]=terrain[i-1],[b,vb]=terrain[i]
  return va+(vb-va)*(x-a)/(b-a)
}

/** On a piecewise linear section each signed vertical gap is affine.
 * Check the breakpoints and both segment ends, including the end in a face. */
export function lineOfSight(site:Site,t:number){
  const {range,height}=vehicleAt(t)
  const slope=(height-site.mast)/range
  const elevation=Math.atan(slope)*180/Math.PI
  let clearance=site.mast,at=0
  for(const [r,z] of terrain){
    if(r>=range)break
    const gap=site.mast+r*slope-z
    if(gap<clearance){clearance=gap;at=r}
  }
  const targetGap=height-profileAt(range)
  if(targetGap<clearance){clearance=targetGap;at=range}
  const clear=clearance>0
  return {range,height,elevation,clearance,at,clear,visible:clear&&elevation>=site.mask}
}

export type Report={
  sample:number
  ready:number
  admitted:boolean
  dropped:boolean
  sent:number
  begin:number|null
  complete:number|null
}
type Snapshot=ReturnType<typeof lineOfSight>&{
  t:number;powered:boolean;linked:boolean;transfer:number
  queued:number;sent:number;partial:number;complete:number;pending:number;dropped:number;captured:number
  reports:Report[]
}
export function groundPass(site:Site){
  const bytes=site.rate*1000/(8*hz)
  if(!Number.isInteger(bytes)||bytes<=0||!Number.isFinite(site.mask)||!Number.isFinite(site.mast)||site.mast<=0)throw new RangeError('站点或净速率无效')
  const reports:Report[]=sampleSeconds.map(sample=>({
    sample,ready:(sample*hz+readyTicks)/hz,admitted:false,dropped:false,sent:0,begin:null,complete:null
  }))
  const frames:Snapshot[]=[]
  let stable=0,visible=0,link=0,transmitting=0
  for(let k=0;k<=lastTick;k++){
    const t=k/hz,point=lineOfSight(site,t)
    let queued=reports.reduce((sum,r)=>sum+(r.admitted?recordSize-r.sent:0),0)
    for(const r of reports){
      if(r.ready!==t)continue
      if(queued+recordSize<=queueLimit){r.admitted=true;queued+=recordSize}
      else r.dropped=true
    }
    const powered=!site.interrupt||t<16||t>=19
    const linked=point.visible&&powered&&stable>=acquireTicks
    const transfer=k===lastTick||!linked?0:Math.min(bytes,queued)
    const sent=reports.reduce((sum,r)=>sum+r.sent,0)
    const complete=reports.filter(r=>r.complete!==null).length
    const captured=reports.filter(r=>r.sample<=t).length
    const pending=reports.filter(r=>r.sample<=t&&r.ready>t).length
    const dropped=reports.filter(r=>r.dropped).length
    frames.push({...point,t,powered,linked,transfer,queued,sent,complete,partial:sent-complete*recordSize,pending,captured,dropped,reports:reports.map(r=>({...r}))})
    if(k===lastTick)break
    stable=point.visible&&powered?stable+1:0
    if(point.visible)visible++
    if(linked)link++
    if(transfer)transmitting++
    let remaining=transfer
    for(const r of reports){
      if(!remaining)break
      if(!r.admitted||r.complete!==null)continue
      if(r.begin===null)r.begin=t
      const n=Math.min(recordSize-r.sent,remaining)
      r.sent+=n;remaining-=n
      if(r.sent===recordSize)r.complete=(k+1)/hz
    }
  }
  return {site,frames,reports,final:frames.at(-1)!,visible:visible/hz,link:link/hz,transmitting:transmitting/hz}
}
export type Run=ReturnType<typeof groundPass>
export function recordState(r:Report,t:number){
  return t<r.sample?'待采样':t<r.ready?'写入中':r.dropped?'未入队':r.complete!==null?'已收齐':r.sent?'部分实收':'等待发送'
}
export function reception(frame:Snapshot){
  if(!frame.clear)return '山脊遮挡'
  if(!frame.visible)return '低于仰角门限'
  if(!frame.powered)return '发射机断电'
  if(!frame.linked)return '建立链路中'
  return frame.transfer?'正在传输':'链路空闲'
}

export function groundCsv(a:Run,b:Run){
  const rows=['case,time_s,mast_m,mask_deg,rate_kbit_s,outage_enabled,range_m,height_m,elevation_deg,clearance_m,limiting_range_m,visible,tx_power,linked,bytes_next_100ms,acquired,writing,queued_B,received_B,complete_records,partial_B,rejected_records']
  for(const [name,run] of [['A',a],['B',b]] as const){
    const {mast,mask,rate,interrupt}=run.site
    for(const p of run.frames){
      rows.push([name,p.t,mast,mask,rate,+interrupt,p.range,p.height.toFixed(4),p.elevation.toFixed(6),p.clearance.toFixed(5),p.at,+p.visible,+p.powered,+p.linked,p.transfer,p.captured,p.pending,p.queued,p.sent,p.complete,p.partial,p.dropped].join(','))
    }
  }
  return rows.join('\r\n')+'\r\n'
}
