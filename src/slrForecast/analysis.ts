import {stations, rmsMm, snapshotFile, type StationId} from '../slrObservations'
import {solve, type Ephemeris, type Event, type Normal, type Session, type Solution, type Station} from './physics'

export const order=['simosato','tsukuba','greenbelt'] as const
export const counts={simosato:5,tsukuba:6,greenbelt:11}
export const profile=(id:StationId)=>stations.find(s=>s.id===id)!
export type Primary='hts'|'sgf'|'dgf'
type Source={url:string;sha256:string}
export type Raw={
  mjd:number
  sources:Record<string,Source>
  predictions:Record<Primary|'alternate',Ephemeris>
  stations:Record<StationId,Station&{primary:Primary}>
}

const tokens=(line:string)=>line.trim().split(/\s+/)
const two=(s:string)=>s.padStart(2,'0')
function check(pass:boolean):asserts pass{
  if(!pass)throw new Error('LAGEOS-1 预报、测站或观测字段不完整')
}

function epoch(parts:string[]){
  const [y,m,d,h,j,s]=parts.map(Number)
  const t=Date.UTC(y,m-1,d,h,j,s),date=new Date(t)
  check(y===2026&&m===date.getUTCMonth()+1&&d===date.getUTCDate()&&h===date.getUTCHours()&&
    j===date.getUTCMinutes()&&s===date.getUTCSeconds())
  return (t-Date.UTC(2026,11,1))/1000
}

function validateForecast(p:Ephemeris){
  const a=tokens(p.h1), b=tokens(p.h2)
  check(a.slice(0,3).join(' ')==='H1 CPF 2'&&b[0]==='H2'&&b[1]==='7603901'&&+b[3]===8820&&
    b.slice(18,23).join(' ')==='1 0 0 0 1'&&+b[16]===p.interval&&[60,300].includes(p.interval))
  check(p.xyz.length>=10&&p.xyz.every(([t,x,y,z,line],i)=>{
    const r=Math.hypot(x,y,z)
    return Number.isInteger(t)&&[x,y,z].every(Number.isFinite)&&Number.isInteger(line)&&r>12e6&&r<12.6e6&&
      (!i||(t-p.xyz[i-1][0]===p.interval&&line>p.xyz[i-1][4]))
  }))
  const claim=['1',b[4].slice(-2),b.slice(5,8).map(two).join(''),a[3],a[8].padStart(3,'0')+two(a[9])]
  const issued=epoch([...a.slice(4,8),'0','0']),start=epoch(b.slice(4,10)),end=epoch(b.slice(10,16))
  check(Number.isFinite(issued)&&start<end&&/^\d{5}$/.test(claim[4]))
  return {claim,issued,start,end,title:claim[3]+' '+claim[4],cpf:p}
}

export type Forecast=ReturnType<typeof validateForecast>
export const headerNames=['预报类型','年份','起点（月日时）','提供方','序号']

function validateSite(id:StationId,s:Station){
  const {code,pad}=profile(id)
  check(s.site===code&&s.id.startsWith(pad)&&s.reference==='15:001:00000'&&/^A\d{2}$/.test(s.solution))
  check([...s.xyz,...s.eccentricity,...s.velocity,s.biasMm,s.comMm].every(Number.isFinite)&&
    Math.abs(Math.hypot(...s.xyz)-6370000)<30000&&s.xyz.length===3&&s.sigmas.length===6&&
    s.sigmas.every(n=>Number.isFinite(n)&&n>0)&&Math.hypot(...s.eccentricity)<10&&s.eccentricity.length===3&&
    s.velocity.length===3&&Math.hypot(...s.velocity)<1&&Math.abs(s.biasMm)<100&&s.comMm>220&&s.comMm<270)
  check(s.np.file===snapshotFile(id)&&s.np.events.length===counts[id]&&s.np.event==='11'&&
    s.np.events.every(r=>Number.isInteger(r.count)&&r.count>0&&Number.isFinite(r.rmsPs)&&r.rmsPs>=0))
  if(id==='simosato')check(!!s.fr&&s.fr.file===snapshotFile('simosato-full')&&s.fr.events.length===89&&
    s.fr.event==='10'&&s.fr.h5===s.np.h5)
  else check(!s.fr)
}

function validateSession(s:Station,session:Session){
  const h2=tokens(session.h2),h4=tokens(session.h4)
  check(h2[1]===s.site&&h2[2]+two(h2[3])+two(h2[4])===s.id&&
    h4.slice(2,5).join('-')==='2026-12-1'&&h4[1]===(session.event==='11'?'1':'0')&&
    h4.slice(15,21).join(' ')==='0 0 0 1 0 2'&&session.wavelengthNm===532)
  check(session.met.length>0&&session.met.every(([t,p,T,h],i)=>
    [t,p,T,h].every(Number.isFinite)&&t>=0&&t<86400&&p>900&&p<1100&&T>230&&T<330&&h>=0&&h<=100&&(!i||t>session.met[i-1][0])))
  check(session.events.every((e,i)=>{
    const t=+e.utcS,flight=+e.tofS
    const [sun,moon]=e.bodies.map(v=>Math.hypot(...v))
    return e.bodies.length===2&&e.bodies.every(v=>v.length===3&&v.every(Number.isFinite))&&
      /^\d+\.\d+$/.test(e.utcS)&&/^0\.\d+$/.test(e.tofS)&&
      Number.isInteger(e.line)&&e.line>0&&t>=0&&t<86400&&flight>.03&&flight<.07&&
      sun>1.4e11&&sun<1.6e11&&moon>3.4e8&&moon<4.1e8&&(!i||t>+session.events[i-1].utcS)
  }))
}

export type Point<T extends Event=Normal>={event:T;t:number;main:Solution;alternate:Solution}
const average=(values:number[])=>values.reduce((a,b)=>a+b,0)/values.length
const rms=(values:number[])=>Math.sqrt(average(values.map(x=>x*x)))

function rawBin(p:Point,shots:Point<Event>[]){
  const start=Math.floor(p.t/120)*120
  const rows=shots.filter(r=>r.t>=start&&r.t<start+120)
  check(rows.length===p.event.count&&rows.some(r=>r.event.utcS===p.event.utcS))
  const epoch=average(rows.map(r=>r.t)),center=average(rows.map(r=>r.main.residual))
  const x=rows.map(r=>r.t-epoch),y=rows.map(r=>(r.main.residual-center)*1000)
  // No local line fit when it would exhaust both degrees of freedom.
  const slope=rows.length>2?average(x.map((dt,i)=>dt*y[i]))/average(x.map(dt=>dt*dt)):null
  const removed=slope===null?null:y.map((v,i)=>v-slope*x[i])
  return {start,rows,slope,center,epoch,removed,scatter:rms(y),detrended:removed&&rms(removed),
    reported:rmsMm(p.event.rmsPs)}
}
export type Bin=ReturnType<typeof rawBin>

export function decode(raw:Raw,id:StationId){
  const s=raw.stations[id]
  check(raw.mjd===61375&&Object.keys(raw.sources).length===13&&Object.values(raw.sources).every(source=>
    /^https:\/\/(edc\.dgfi\.tum\.de|ilrs\.gsfc\.nasa\.gov|datos-geodesia\.ign\.es)\//.test(source.url)&&
    /^[\da-f]{64}$/.test(source.sha256)))
  validateSite(id,s)
  const primary=validateForecast(raw.predictions[s.primary]),alternate=validateForecast(raw.predictions.alternate)
  check(primary.title===({simosato:'HTS 33301',tsukuba:'DGF 33402',greenbelt:'SGF 33401'})[id]&&
    alternate.title==='SGF 33501')
  function series<T extends Event>(session:Session<T>):Point<T>[]{
    validateSession(s,session)
    return session.events.map(event=>{
      const t=+event.utcS
      for(const f of [primary,alternate]){
        check(f.start<=t&&f.end>t&&f.issued<t&&!!raw.sources[f.cpf.file]&&!!raw.sources[session.file])
      }
      return {event,t,main:solve(s,session,event,primary.cpf),alternate:solve(s,session,event,alternate.cpf)}
    })
  }
  const header=tokens(s.np.h5)
  check(header[0].toUpperCase()==='H5'&&header.length===6&&header[1]==='1')
  const fields=headerNames.map((name,i)=>{
    const value=header[i+1],claimed=primary.claim[i]
    return {name,value,claimed,alternate:alternate.claim[i],match:value.toUpperCase()===claimed.toUpperCase()}
  })
  const matching=fields.filter(f=>f.match).length
  // Keep the station-specific narrative and the fixed 2026-12-01 archive
  // together. Unexpected metadata must not silently promote a candidate.
  check(fields.filter(f=>!f.match).map(f=>f.value+'-'+f.claimed).join()===
    ({simosato:'',tsukuba:'120112-113000',greenbelt:'08341-33401'})[id])
  const points=series(s.np),shots=s.fr&&series(s.fr)
  const bins=shots&&points.map(p=>rawBin(p,shots))
  check(!bins||bins.reduce((n,b)=>n+b.rows.length,0)===shots?.length)
  return {id,s,info:profile(id),fields,matching,confirmed:matching===5,primary,alternate,points,bins,
    mean:average(points.map(p=>p.main.residual)),otherMean:average(points.map(p=>p.alternate.residual))}
}

export type Pass=ReturnType<typeof decode>
export function readStudy(raw:Raw){
  return {raw, passes:order.map(id=>decode(raw,id))}
}
export type Study=ReturnType<typeof readStudy>

export const choices=['linear','eight','velocity','eccentricity','tide'] as const
export type ChangeKey=typeof choices[number]
export const alternatives:Record<ChangeKey,[string,string]>={
  linear:['仅取相邻两点','只在相邻的两条 XYZ 记录之间取直线。轨道有曲率，弦与弧的差可能远大于待测残差。'],
  eight:['改用 8 点','以相同的中间两个历元为界，改用 7 次多项式。两阶的差只能检验结果对插值点数的敏感性。'],
  velocity:['不外推站址','保留站址解在 2015 年元旦的位置，忽略近 12 年的线性速度。'],
  eccentricity:['忽略测站偏心','把地面标志当作望远镜光学参考点。两点之间的三维距离只沿视线投影一部分。'],
  tide:['不计固体潮','去掉日月引起的二、三阶同相弹性位移。该近似没有覆盖全部潮汐项。'],
}
export function testChange(pass:Pass,p:Point,k:ChangeKey){
  const order=k==='linear'?2:k==='eight'?8:10
  const omitted=k==='linear'||k==='eight'?undefined:k
  return solve(pass.s,pass.s.np,p.event,pass.primary.cpf,order,omitted).residual-p.main.residual
}
