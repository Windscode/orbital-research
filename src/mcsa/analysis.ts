// Independent of UI, GLB loader and document fetches. Flight table values
// are rounded in the report. Keep them separate from recomputations.
export const dates=['1996-06-20','1996-12-19','1997-11-20','1998-12-01'] as const
export type TestDate=typeof dates[number]
export const bases=['bus','all','sun','orbit'] as const
export type Basis=typeof bases[number]
export const limit=12 // Paper's comparison criterion, not a statistical test.
export const busV=28.5
export const currentTolerance=1.5
export const rtdTolerance=3.5
export const reports={
  flight:'https://ntrs.nasa.gov/api/citations/19990062670/downloads/19990062670.pdf',
  hardware:'https://ntrs.nasa.gov/api/citations/19970025215/downloads/19970025215.pdf',
}
export interface Trial {
  date:TestDate
  altitudeKm:number
  periodMin:number
  sunMin:number
  eclipseMin:number
  betaDeg:number
  insolation:number
  pointingDeg:number
  ppmKW:number
  baseKW:number
  busKW:number
  reportedKW:number
  rmsPct:(number|null)[]
  reportedMeanPct:number
}
export type Pixel=[number,number]
export type Axes=[Pixel,Pixel,Pixel,Pixel,Pixel]
type Plot='fig4'|'fig6'|'fig8'
export interface Raw {
  schema:number
  busV:number
  panelCounts:number[]
  firstConnected:number[]
  tests:Trial[]
  sources:Record<'hardware'|'flight',{url:string;sha256:string}>
  axes:Record<Plot,Axes>
  pixels:Record<Plot|'fig8Manual',Pixel[]>
}
export type Point={t:number;value:number;px:Pixel;manual:boolean}
export type Reading=Point & {wh:number;repeat:Point|null}
export type Group={
  id:number
  start:number
  end:number
  ppm:number
  wired:boolean
  rms:number|null
}
export interface Result extends Trial {
  groups:Group[]
  ppm:number
  values:Record<Basis,number>
  harnessKW:number
  downstreamKW:number
  effectiveA:number
  computedMean:number
}
export type Study={
  table:Result[]
  current:Reading[]
  temperature:Point[]
  gap:{min:number;amps:number}
  annual:number
}

function check(condition:boolean,msg:string):asserts condition {
  if(!condition)throw new Error('MCSA · '+msg)
}

export function generatorLayout(panelCounts:number[],firstConnected:number[],test:Trial) {
  let panel=0
  return panelCounts.map((count,i):Group=>{
    const start=panel+1
    panel+=count
    const wired=test.date!==dates[0]||firstConnected.includes(i+1)
    const rms=test.rmsPct[i]
    check(rms===null||(Number.isFinite(rms)&&rms>=0&&wired),'接线与分组偏差不符')
    return {id:i+1,start,end:panel,ppm:2*count,wired,rms}
  })
}

export function reduceTrial(test:Trial,groups:Group[]):Result {
  const ppm=groups.reduce((sum,g)=>sum+(g.wired?g.ppm:0),0)
  const values=groups.flatMap(g=>g.rms===null?[]:[g.rms])
  check([ppm,test.periodMin,test.sunMin,test.eclipseMin,test.insolation,test.busKW].every(
    a=>Number.isFinite(a)&&a>0),'无效的轨道参数或功率')
  check(Number.isFinite(test.ppmKW)&&test.ppmKW>=test.baseKW&&test.baseKW>=test.busKW&&
    Math.abs(test.sunMin+test.eclipseMin-test.periodMin)<.001,'重查日照时间和功率端点')
  check(values.length>0&&Number.isFinite(test.reportedMeanPct),'分组偏差缺失')
  const bus=test.busKW
  const all=bus*84/ppm
  const sun=all/test.insolation
  const orbit=bus*test.sunMin/60
  check(Math.abs(sun-test.reportedKW)<.005,'折算值超出表格舍入范围')
  return {...test,groups,ppm,values:{bus,all,sun,orbit},effectiveA:bus*1000/busV,
    harnessKW:test.ppmKW-test.baseKW,downstreamKW:test.baseKW-bus,
    computedMean:values.reduce((s,v)=>s+v,0)/values.length}
}

// Three tick intersections define a two-dimensional affine calibration.
// Off-diagonal terms matter on the sloping scans. Coordinates start at
// the upper-left pixel of the embedded 2544 x 3300 bitonal page.
export function calibrate(axes:Axes,px:Pixel,manual=false):Point{
  const [[cx,cy],[ux,uy],[vx,vy],[a,b],[lo,hi]]=axes
  const x=px[0]-cx,y=px[1]-cy
  const s=ux-cx,u=uy-cy,r=vx-cx,v=vy-cy
  const det=s*v-u*r
  check(Number.isFinite(det)&&Math.abs(det)>.01,'扫描图坐标轴退化')
  const t=a+(x*v-y*r)/det*(b-a)
  const value=lo+(s*y-u*x)/det*(hi-lo)
  check(t>=a&&t<=b&&value>=lo&&value<=hi,'读图点越界')
  return {t,value,px,manual}
}

export function measureTrace(raw:Raw){
  const {axes,pixels}=raw
  check(pixels.fig4.length===38&&pixels.fig6.length===37&&
    pixels.fig8.length===26&&pixels.fig8Manual.length===10,'读图点数量不符')
  const primary=pixels.fig4.map(p=>calibrate(axes.fig4,p))
  const repeat=pixels.fig6.map(p=>calibrate(axes.fig6,p))
  const gap={min:0,amps:0}
  let wh=0
  const current=primary.map((p,i):Reading=>{
    const prev=primary[i-1]
    const checkPoint=i===0?null:repeat[i-1]
    if(checkPoint){
      const dt=p.t-prev.t
      check(dt>1.2&&dt<1.6,'电流采样点不连续')
      wh+=dt*(p.value+prev.value)/2*busV/60
      gap.min=Math.max(gap.min,Math.abs(checkPoint.t-p.t))
      gap.amps=Math.max(gap.amps,Math.abs(checkPoint.value-p.value))
    }
    return {...p,wh,repeat:checkPoint}
  })
  check(gap.min<.16&&gap.amps<.08,'同一组电流的两次绘图不符')
  const temperature=[
    ...pixels.fig8.map(p=>calibrate(axes.fig8,p)),
    ...pixels.fig8Manual.map(p=>calibrate(axes.fig8,p,true)),
  ].sort((a,b)=>a.t-b.t)
  return {current,temperature,gap}
}

// The offset is a uniform sensitivity case. It is never applied to the
// original readings or treated as an independent error at each time step.
export function windowEnergy(series:Reading[],end:number,bias:number){
  check(Number.isInteger(end)&&end>=0&&end<series.length&&
    Number.isFinite(bias)&&Math.abs(bias)<=currentTolerance,'积分区间或偏移量无效')
  const dt=series[end].t-series[0].t
  const change=dt*bias*busV/60
  return {dt,raw:series[end].wh,change,wh:series[end].wh+change}
}

export function decodeFlight(raw:Raw):Study{
  check(raw.schema===1&&raw.busV===busV&&raw.sources.flight.url===reports.flight&&
    raw.sources.hardware.url===reports.hardware,'数据版本不符')
  check(raw.tests.length===4&&raw.panelCounts.length===12&&raw.firstConnected.length===6&&
    raw.panelCounts.every(n=>n===3||n===4)&&raw.panelCounts.reduce<number>((a,b)=>a+b,0)===42,
    '翼段映射不符')
  const table=raw.tests.map((test,i)=>{
    check(test.date===dates[i]&&test.rmsPct.length===12&&
      [test.altitudeKm,test.betaDeg,test.pointingDeg].every(Number.isFinite),'试验编号不符')
    const groups=generatorLayout(raw.panelCounts,raw.firstConnected,test)
    const result=reduceTrial(test,groups)
    check(result.ppm===(i?84:38),'接线数量不符')
    return result
  })
  // Match the authors' rounded endpoints and nominal interval. A linear
  // percentage-point rate differs from compound annual depreciation.
  const annual=(1-table[3].reportedKW/table[0].reportedKW)*100/2.5
  return {table,annual,...measureTrace(raw)}
}
