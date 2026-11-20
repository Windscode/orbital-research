export type BoardChannel = {
  id:string; label:string; group:string; key:string; unit:string; method:'point'|'cumulative'; originS?:string;
};
export type BoardFrame = {
  sequence:number; timeS:string; values:string[]; intervalStartS:string|null; increments:Record<string,string>;
};
type Probe = {binding:string;body:string;material:string;positionM:string[];locationSource:string};
export type BoardArchive = {
  id:string; label:string; revision:string; runId:string; streamSha256:string; streamBytes:number; indexSha256:string;
  timeBasis:string|null; probeTable:{sha256:string;bytes:number;frame:string;points:Record<string,Probe>}|null;
  frames:BoardFrame[];
};
export type BoardData = {domainSha256:string;channels:BoardChannel[];archives:BoardArchive[]};
type Reading = {value:number;unit:string;quality?:'invalid';start?:number;increment?:number};
type DeviceFrame = {sequence:number;time:number;channels:Record<string,Reading>};
export type DeviceFixtures = {runs:Record<string,DeviceFrame[]>};

const quantities:Record<string,{base:string;scale:number;offset:number}>={
  K:{base:'K',scale:1,offset:0}, degC:{base:'K',scale:1,offset:273.15},
  V:{base:'V',scale:1,offset:0}, mV:{base:'V',scale:.001,offset:0}, J:{base:'J',scale:1,offset:0},
};

function baseValue(reading:Reading, referenceUnit:string) {
  if (reading.unit===referenceUnit) return reading.value;
  const source=quantities[reading.unit],target=quantities[referenceUnit];
  if (!source || !target || source.base!==target.base) return null;
  return (reading.value*source.scale+source.offset-target.offset)/target.scale;
}

// The published fixtures share a measurement method, time basis and accumulation origin for each channel.
// Join by recorded time, including a frame that has no value for the requested channel.
export function compareDeviceFixtures(left:DeviceFrame[],right:DeviceFrame[],channel:string) {
  const byTime=(frames:DeviceFrame[])=>new Map(frames.map(frame=>[frame.time,frame.channels[channel]]));
  const first=byTime(left),second=byTime(right);
  const times=[...new Set([...first.keys(),...second.keys()])].sort((a,b)=>a-b);
  let compared=0,differences=0,converted=0,invalid=0,missingLeft=0,missingRight=0,maximum=0;
  const rows=times.map(time=>{
    const a=first.get(time),b=second.get(time);
    const row={time,a,b,detail:'同值',different:false};
    if (!a || !b) {
      if (!a) missingLeft++;
      if (!b) missingRight++;
      row.different=Boolean(a || b);
      row.detail=a?'候选缺读数':b?'参考缺读数':'两侧均无本通道';
    } else if (a.quality==='invalid' || b.quality==='invalid') {
      invalid++;
      row.different=a.quality!==b.quality;
      row.detail='质量无效';
    } else {
      const value=baseValue(b,a.unit);
      if (value===null) {
        row.different=true;
        row.detail='量纲不兼容';
      } else {
        compared++;
        if (a.unit!==b.unit) converted++;
        maximum=Math.max(maximum,Math.abs(a.value-value));
        row.different=a.value!==value || a.start!==b.start || a.increment!==b.increment;
        if (a.value!==value) row.detail='读数差 '+Number(Math.abs(a.value-value).toPrecision(8))+' '+a.unit;
        else if (a.start!==b.start) row.detail='覆盖区间不同';
        else if (a.increment!==b.increment) row.detail='原始增量方向不同';
        else if (a.unit!==b.unit) row.detail='换算后同值';
      }
    }
    if (row.different) differences++;
    return row;
  });
  return {rows,compared,differences,converted,invalid,missingLeft,missingRight,maximum,
    firstDifference:rows.find(r=>r.different)?.time};
}

// Units, measurement methods and accumulation origins are common to all three
// excerpts and stored once in their channel dictionary.
export function boardComparison(reference:BoardArchive,candidate:BoardArchive,channel:BoardChannel,index:number) {
  const left=reference.probeTable?.points[channel.id],right=candidate.probeTable?.points[channel.id];
  if (Boolean(left)!==Boolean(right) || (left && right && (
    left.binding!==right.binding || left.material!==right.material || left.body!==right.body ||
    left.locationSource!==right.locationSource || reference.probeTable?.frame!==candidate.probeTable?.frame ||
    left.positionM.some((v,i)=>Number(v)!==Number(right.positionM[i]))
  ))) return {comparable:false,compared:0,different:0,label:right?'测点定义不同':'候选缺测点表',explanation:'两个时刻都有点温。测点表才能核对器件、材料、板坐标和位置来源。两份定义不全或指向不同位置时，设备比较器会在计算温差前停下。'};
  const frames=new Map(candidate.frames.map(f=>[Number(f.timeS),f]));
  let compared=0,different=0;
  for (const a of reference.frames) {
    const t=Number(a.timeS),b=frames.get(t);
    frames.delete(t);
    if (!b || reference.timeBasis!==candidate.timeBasis) {different++;continue;}
    compared++;
    if (Number(a.values[index])!==Number(b.values[index])) {different++;continue;}
    const ai=a.increments[channel.id],bi=b.increments[channel.id];
    if ((ai===undefined)!==(bi===undefined) || (ai!==undefined && (
      Number(ai)!==Number(bi) || Number(a.intervalStartS)!==Number(b.intervalStartS)
    ))) different++;
  }
  different+=frames.size;
  if (reference.timeBasis!==candidate.timeBasis) return {comparable:false,compared,different,label:'采样时基不同',explanation:'屏幕上的秒数相同。参考帧注明按求解器经过时间采样，候选帧没有填写时基；这两个时刻都会被记作差异。'};
  return {comparable:true,compared,different,label:'已对齐 '+compared+' 对端点 · '+different+' 处差异',explanation:channel.method==='point'
    ?'两份归档可按各自记录的采样时刻直接对齐。这里读取端点值，两个时刻之间的信号没有采样。'
    :'两份归档的累计原点和每个区间的起止时刻相同，可以分别比较端点累计量与该窗保存的有符号增量。'};
}

// Sum the original binary64 joules before a single round back to binary64. In
// particular, keep the signed terms together when coarse and fine nearly cancel.
export function sumRecordedJoules(values:number[]) {
  const bits=new DataView(new ArrayBuffer(8));
  const hiddenBit=1n<<52n;
  let total=0n;
  for (const value of values) {
    if (!Number.isFinite(value)) throw new RangeError('Expected a finite energy sample.');
    bits.setFloat64(0,value);
    const raw=bits.getBigUint64(0);
    const exponent=Number((raw>>52n)&2047n),fraction=raw&(hiddenBit-1n);
    const magnitude=exponent===0?fraction:(hiddenBit+fraction)<<BigInt(exponent-1);
    total+=value<0?-magnitude:magnitude;
  }
  if (total===0n) return 0;
  const magnitude=total<0n?-total:total;
  const shift=Math.max(0,magnitude.toString(2).length-53);
  let coefficient=magnitude>>BigInt(shift);
  if (shift>0) {
    const remainder=magnitude-(coefficient<<BigInt(shift)),half=1n<<BigInt(shift-1);
    if (remainder>half || (remainder===half && (coefficient&1n)===1n)) coefficient++;
  }
  return (total<0n?-1:1)*Number(coefficient)*2**(shift-1074);
}
