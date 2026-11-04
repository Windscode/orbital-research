export type PressureRow={time:number;pressureMbar:number;sensorC:number};
export type TemperatureRow={time:number;temperatureK:number};
export type GalileoDataset={pressure:PressureRow[];temperature:TemperatureRow[]};
export type Channel='pressure'|'temperature';
export type Observation={row:number;time:number;value:number;sensorC?:number};
export type GalileoProvenance={archive:{retrievedOn:string};rawFiles:{name:string;sha256:string}[]};
export function validateGalileoProvenance(value:unknown):GalileoProvenance{
 const p=value as GalileoProvenance;
 if(!p?.archive||!/^\d{4}-\d{2}-\d{2}$/.test(p.archive.retrievedOn)||!Array.isArray(p.rawFiles))throw Error('来源清单无效');
 for(const name of ['d04p1.tab','d04p1.lbl','d05t1.tab','d05t1.lbl']){
  const files=p.rawFiles.filter(f=>f?.name===name);
  if(files.length!==1||!/^[a-f0-9]{64}$/.test(files[0].sha256))throw Error('原文件摘要缺失或不唯一');
 }
 return p;
}
export function validateGalileo(value:unknown):GalileoDataset{
 const d=value as GalileoDataset;
 if(!d||!Array.isArray(d.pressure)||!Array.isArray(d.temperature)||d.pressure.length!==8||d.temperature.length!==821)throw Error('观测文件行数与冻结快照不符');
 for(const rows of [d.pressure,d.temperature]){
  let previous=-Infinity;
  for(const r of rows){if(!r||!Number.isFinite(r.time)||r.time<=previous)throw Error('相对采样时间无效或没有严格递增');previous=r.time;}
 }
 for(const r of d.pressure)if(!Number.isFinite(r.pressureMbar)||r.pressureMbar<=0||!Number.isFinite(r.sensorC))throw Error('压力字段无效');
 for(const r of d.temperature)if(!Number.isFinite(r.temperatureK)||r.temperatureK<=0)throw Error('温度字段无效');
 return d;
}
export function observations(d:GalileoDataset,channel:Channel,si=true):Observation[]{return channel==='pressure'?d.pressure.map((r,i)=>({row:i+1,time:r.time,value:r.pressureMbar*(si?100:1),sensorC:r.sensorC})):d.temperature.map((r,i)=>({row:i+1,time:r.time,value:r.temperatureK-(si?0:273.15)}));}
export function summarizeObservations(rows:Observation[]){
 if(rows.length<2||rows.some((r,i)=>!Number.isFinite(r.time+r.value)||(i>0&&r.time<=rows[i-1].time)))throw Error('需要至少两个按时间排序的有限样本');
 const first=rows[0],last=rows.at(-1)!,intervals=rows.slice(1).map((r,i)=>r.time-rows[i].time),duration=last.time-first.time;
 // Trapezoidal time mean assumes a piecewise-linear signal between samples.
 const integral=rows.slice(1).reduce((sum,r,i)=>sum+(r.time-rows[i].time)*(r.value+rows[i].value)/2,0);
 const min=rows.reduce((a,r)=>Math.min(a,r.value),Infinity),max=rows.reduce((a,r)=>Math.max(a,r.value),-Infinity);
 return {count:rows.length,first,last,duration,delta:last.value-first.value,endpointRate:(last.value-first.value)/duration,timeMean:integral/duration,sampleMean:rows.reduce((sum,r)=>sum+r.value,0)/rows.length,min,max,minInterval:Math.min(...intervals),maxInterval:Math.max(...intervals)};
}
export function observationCSV(rows:Observation[],channel:Channel,si:boolean){return ['archive_row,time_relative_s,'+(channel==='pressure'?(si?'pressure_Pa':'pressure_mbar')+',sensor_temperature_C':si?'atmosphere_temperature_K':'atmosphere_temperature_C'),...rows.map(r=>[r.row,r.time,r.value,...(channel==='pressure'?[r.sensorC]:[])].join(','))].join('\n');}
