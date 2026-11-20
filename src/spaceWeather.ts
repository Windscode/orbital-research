export const weatherDays = ['2024-05-10','2024-05-11','2024-05-14'] as const;
export type WeatherDate = typeof weatherDays[number];
export const defaultMinutes: Record<WeatherDate,number> = {'2024-05-10':1260,'2024-05-11':0,'2024-05-14':1011};
export const weatherPage = '#/research?view=space-weather';
export const timeLabel = (minute:number) => [Math.floor(minute/60),minute%60].map(v=>String(v).padStart(2,'0')).join(':');

export function weatherSelection(hash:string) {
  const p = new URLSearchParams(hash.split('?')[1]);
  const date = weatherDays.find(x=>x===p.get('day')) ?? '2024-05-14';
  const raw = p.get('minute') ?? '';
  const minute = /^\d{1,4}$/.test(raw) && Number(raw)<1440 ? Number(raw) : defaultMinutes[date];
  return {date,minute};
}
export function weatherHref(date:WeatherDate,minute=defaultMinutes[date]) {
  return weatherPage+'&day='+date+'&minute='+minute;
}
export function kpLabel(value:number) {
  const thirds = Math.round(value*3);
  return Math.floor((thirds+1)/3)+['o','+','−'][thirds%3];
}
export interface XrsRow {minute:number;a:number;b:number;af:number;bf:number;an:number;bn:number;ax:number;bx:number}
export interface KpRecord {datetime:string[];Kp:number[];status:string[]}
export interface WeatherDay {date:WeatherDate;file:string;source:string;csv:string;paired:string;rows:number;usableB:number;fullMinutesB:number;peakMinute:number;peakB:number;sha256:string}
export interface WeatherManifest {days:WeatherDay[];geomagnetic:{source:string;file:string}}
export function readWeatherCsv(csv:string,date:WeatherDate) {
  const lines = csv.trimEnd().split(/\r?\n/);
  if(lines.shift()!=='utc_start,xrsa_flux,xrsb_flux,xrsa_flag,xrsb_flag,xrsa_num,xrsb_num,xrsa_flag_excluded,xrsb_flag_excluded' || lines.length!==1440)throw new Error('分钟表的字段或行数与文件说明不符。');
  return lines.map((line,minute):XrsRow=>{
    const [time,...fields]=line.split(',');
    const [a,b,af,bf,an,bn,ax,bx]=fields.map(Number);
    if(time!==date+'T'+timeLabel(minute)+':00Z'||fields.length!==8||fields.some(v=>v===''||!Number.isFinite(Number(v))))throw new Error('分钟表内的时间或读数未通过检查。');
    return {minute,a,b,af,bf,an,bn,ax,bx};
  });
}
export function fluxAt(row:XrsRow,band:'a'|'b') {
  const value=row[band],flag=band==='a'?row.af:row.bf,count=band==='a'?row.an:row.bn;
  return flag===0 && count>0 && count<=60 && value>=1e-9 && value<=(band==='a'?0.003:0.2)?value:null;
}
export function dayKp(record:KpRecord,date:WeatherDate) {
  return Array.from({length:8},(_,bin)=>{
    const at=date+'T'+timeLabel(bin*180)+':00Z',i=record.datetime.indexOf(at);
    if(i<0||record.status[i]!=='def'||!Number.isFinite(record.Kp[i])||record.Kp[i]<0||record.Kp[i]>9)return null;
    return record.Kp[i];
  });
}
