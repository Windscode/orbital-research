// Source coordinates, in PDF points for vector outlines and in native
// pixels for chart readings. The station scene and this reader can load
// independently. Only the list of channel names is shared conceptually.
export const order=['4B','2A','3A','1B','2B','4A','1A','3B'] as const
export type Channel=typeof order[number]
export const modes=['all','replace','remain'] as const
export type Display=typeof modes[number]
export const batches:Channel[][]=[['2B','4B'],['3A','4A'],['1A','1B']]
export const member=['P6','P4','S4','S6']
export const papers={
  spw24:'https://ntrs.nasa.gov/citations/20240004278',
  slides:'https://spw.aerospace.org/files/2024/07/4_MPE_S.-Korn_Presentation.pdf#page=13',
  spw25:'https://ntrs.nasa.gov/api/citations/20250003637/downloads/SPW-2025-Revisiting_String_Failures.pdf',
  station:'https://ntrs.nasa.gov/api/citations/20170001359/downloads/20170001359.pdf#page=5',
  mission:'https://www.nasa.gov/blogs/stationreport/2022/12/05/iss-daily-summary-report-12-05-2022/',
  install:'https://www.nasa.gov/blogs/spacestation/2023/06/15/nasa-spacewalkers-finish-installing-roll-out-solar-array/',
  final:'https://www.nasa.gov/blogs/spacestation/2026/11/05/spacewalkers-install-final-roll-out-solar-array/',
} as const
export type Point=[number,number]
export type Quad=[Point,Point,Point,Point]
type Four=[number,number,number,number]
export const plots=['after','unplug','damage'] as const
type Plot=typeof plots[number]
type Source={id:string;filename:string;url:string;sha256:string}
interface Wiring {right:number[];damage:number[];isolated:number[];rerouted:number[]}
export interface Raw {
  schema:number
  sources:{spw24:Source;spw25:Source}
  axes:Record<Plot,Four>
  early:Quad[]
  legacy:Quad[]
  masks:Quad[]
  years:Four[]
  current:Record<Plot,Four[]>
  rows:Wiring
}

export type Mark={id:number;shape:Quad;changed:boolean}
export type Wing={
  id:Channel
  beam:string
  retrofit:number|null
  mask?:Quad
  marks:Mark[]
  count:number
  changed:number
  remaining:number
}
export type Year={year:number;count:number;remaining:number;changed:number}
export type Pair={left:number;right:number;pixels:Four;key:Plot}
export type Sample=Pair&{checks:Pair[]}
export type State='normal'|'prior'|'damage'|'isolated'|'rerouted'
export type Row={row:number;right:State;left:State}
export interface Study {
  wings:Wing[]
  legacy:number
  historical:number
  changed:number
  remaining:number
  annual:Year[]
  current:Sample[]
  maxGap:number
  rows:Row[][]
  currentSource:string
}

function check(ok:boolean,msg:string):asserts ok {
  if(!ok)throw new Error('ISS · '+msg)
}

export function channelFor(q:Quad):Channel{
  const x=q.reduce((a,p)=>a+p[0]/4,0),y=q.reduce((a,p)=>a+p[1]/4,0)
  check(x>170&&x<767&&y>100&&y<487,'标记不在原图范围内')
  const col=x<246?0:x<470?1:x<687?2:3
  return order[col+(y>307?4:0)]
}

// Project onto the normal of every edge. Any non-overlapping pair of
// intervals gives a separating axis. Mere edge contact is excluded.
export function intersects(a:Quad,b:Quad){
  for(const rect of [a,b])for(let i=0;i<4;i++){
    const p=rect[i],q=rect[(i+1)%4]
    const project=([x,y]:Point)=>(q[0]-p[0])*y-(q[1]-p[1])*x
    const u=a.map(project),v=b.map(project)
    if(Math.max(...u)<=Math.min(...v)||Math.max(...v)<=Math.min(...u))return false
  }
  return true
}

function wingMap(raw:Raw){
  check(raw.early.length===22&&raw.legacy.length===45&&raw.masks.length===6,'图上标记数量不符')
  for(const set of [raw.early,raw.legacy,raw.masks]){
    check(new Set(set.map(rect=>JSON.stringify(rect))).size===set.length,'图上有重复标记')
  }
  for(const quad of [...raw.early,...raw.legacy,...raw.masks]){
    check(quad.length===4&&quad.every(p=>p.length===2&&p.every(Number.isFinite)),'无效四边形')
    channelFor(quad)
    const areas=quad.map(([x,y],i)=>{
      const [u,v]=quad[(i+1)%4],[s,t]=quad[(i+2)%4]
      return (u-x)*(t-y)-(v-y)*(s-x)
    })
    check(areas.every(s=>s>1)||areas.every(s=>s< -1),'无效标记轮廓')
  }
  const wings=order.map((id,index):Wing=>{
    const batch=batches.findIndex(group=>group.includes(id))
    const mask=raw.masks.find(m=>channelFor(m)===id)
    check(Boolean(mask)===(batch>=0),'改接区域与安装记录不符')
    const marks:Mark[]=[]
    for(const [i,shape] of raw.legacy.entries()){
      if(channelFor(shape)!==id)continue
      const hit=raw.masks.find(m=>intersects(m,shape))
      check(!hit||hit===mask,'跨通道相交')
      marks.push({id:i+1,shape,changed:Boolean(hit)})
    }
    const changed=marks.filter(m=>m.changed).length
    return {id,beam:member[index%4],mask,marks,changed,count:marks.length,remaining:marks.length-changed,
      retrofit:batch===-1?null:batch+2021}
  })
  const changed=wings.reduce((n,w)=>n+w.changed,0)
  check(changed===23,'复查第 14 页图形')
  return {wings,legacy:raw.legacy.length,historical:raw.early.length,changed,remaining:raw.legacy.length-changed}
}

export function yearCount(pixel:number){
  const result=(445-pixel)*50/432
  const count=Math.round(result)
  check(count>=0&&count<=50&&Math.abs(result-count)<.2,'年末读数偏离整数')
  return count===0?0:count
}

function history(raw:Raw,wings:Wing[]):Year[]{
  check(raw.years.length===25,'年末点不完整')
  let previous=0
  return raw.years.map((row,index)=>{
    check(row.length===4&&row.every(Number.isFinite),'年末读数不完整')
    const [year,x,y,z]=row
    check(year===2000+index&&Math.abs(x-43-index*1040/24)<.51,'年份坐标错位')
    const count=yearCount(y),remaining=yearCount(z)
    check(count>=previous,'旧翼累计数不应回落')
    previous=count
    const changed=wings.filter(w=>w.retrofit!==null&&w.retrofit<=year).reduce((n,w)=>n+w.changed,0)
    check(count-remaining===changed,'图上改接计数与年末曲线不符')
    return {year,count,remaining,changed}
  })
}

function currentPairs(raw:Raw){
  function chart(key:Plot){
    const axis=raw.axes[key]
    const [upper,lower,min,max]=axis
    check(axis.length===4&&axis.every(Number.isFinite)&&upper<lower&&
      min===(key==='damage'?80:50)&&max===(key==='damage'?112:120),'检查电流坐标轴')
    const read=(y:number)=>{
      check(y>=upper&&y<=lower,'电流点超出图框')
      return max-(y-upper)*(max-min)/(lower-upper)
    }
    return raw.current[key].map((pixels,i):Pair=>{
      check(pixels.length===4&&pixels.every(Number.isFinite),'无效的分流电流点')
      const [x,y,u,v]=pixels
      check(!i||x>raw.current[key][i-1][0],'电流观测次序不符')
      check(x>700&&x<875&&Math.abs(x-u)<1,'左右毯读数错位')
      return {key,pixels,left:read(y),right:read(v)}
    })
  }
  const primary=chart('after'),unplug=chart('unplug'),damage=chart('damage')
  check(primary.length===5&&unplug.length===4&&damage.length===2,'分流电流点数量不符')
  let maxGap=0
  const current=primary.map((p,i):Sample=>{
    const checks:Pair[]=[]
    if(i<4)checks.push(unplug[i])
    if(i<2)checks.push(damage[i])
    for(const q of checks)maxGap=Math.max(maxGap,Math.abs(p.left-q.left),Math.abs(p.right-q.right))
    return {...p,checks}
  })
  check(maxGap<.25,'相同读数在两份报告中不一致')
  return {current,maxGap}
}

function sequence(map:Wiring,wing:Wing):Row[][]{
  const keys=['right','damage','isolated','rerouted'] as const
  keys.forEach((k,i)=>{
    const rows=map[k]
    check(rows.length===[2,12,8,12][i]&&new Set(rows).size===rows.length&&
      rows.every(n=>Number.isInteger(n)&&n>0&&n<=41),'1B 行号异常')
  })
  check(map.damage.every(n=>!map.isolated.includes(n))&&
    map.rerouted.every(n=>map.damage.includes(n)||map.isolated.includes(n)),'改接与旧串状态不符')
  const steps=Array.from({length:5},(_,s)=>Array.from({length:41},(_,i):Row=>{
    // Both 2022 middle measurements use the same row mask. The left
    // side gains 8 isolated rows at EVA, then 12 rows change routing.
    const row=41-i
    const right=map.right.includes(row)?'prior':'normal'
    const left=s===4&&map.rerouted.includes(row)?'rerouted':
      s>=3&&map.isolated.includes(row)?'isolated':
      s>=1&&map.damage.includes(row)?'damage':'normal'
    return {row,left,right}
  }))
  const end=steps[4]
  const legacy=end.filter(r=>r.left!=='normal').length+end.filter(r=>r.right!=='normal').length
  check(legacy===wing.count&&end.filter(r=>r.left==='rerouted').length===wing.changed,'1B 两种图读数不符')
  return steps
}

export function decode(raw:Raw):Study{
  const a=raw.sources.spw24,b=raw.sources.spw25
  check(raw.schema===1&&b.url===papers.spw25&&a.id==='20240004278'&&
    a.url==='https://ntrs.nasa.gov/api/citations/20240004278/downloads/SPW-2024-IROSA_story-Final.pptx',
    '来源或数据版本不符')
  const map=wingMap(raw),annual=history(raw,map.wings)
  const final=annual.at(-1)!
  check(final.count===map.legacy&&final.remaining===map.remaining,'年末与分组汇总不符')
  const rows=sequence(raw.rows,map.wings.find(w=>w.id==='1B')!)
  return {...map,annual,...currentPairs(raw),rows,currentSource:a.url}
}
