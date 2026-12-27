import {useMemo} from 'react'
import {clockText, groundHeight, observation, type Events, type Reference} from './geometry'
import {energyAt} from './systems'
import {orbit, type Player} from './PassPlayer'

export type Panel = 'sight'|'terrain'|'power'
export type Parameters = {offset:number;load:number;solar:number}
export type GraphProps = {player:Player;refData:Reference;events:Events;panel:Panel;params:Parameters}
const width=600, height=170
const abscissa=(t:number)=>t/orbit.span*width
const axisTimes=[0,1800,3600,5400,7200]
const color1='#ffa673',color2='#77d6e8'
const base=Array.from({length:721},(_,i)=>observation(orbit,i*10))

export default function PassGraph({player,refData,events,panel,params}:GraphProps){
  const {offset,load,solar}=params
  const p=player.point
  const chart=useMemo(()=>{
    let range:number[],series:number[][],names:string[],unit:string
    if(panel==='sight'){
      const states=offset?base.map(s=>observation(orbit,s.t,offset)):base
      range=[-60,-30,0,30,60,90,120]
      series=[states.map(v=>v.sunAngle),states.map(v=>v.earthAngle)]
      names=['日心角余量','地心角余量']
      unit='°'
    }else if(panel==='terrain'){
      range=[60,70,80,90,100,110,120]
      series=[base.map(v=>v.height),base.map(v=>v.height-groundHeight(refData,v.t))]
      names=['参考球高','径向离地高度']
      unit='km'
    }else{
      const values=base.map(v=>energyAt(v.t,events,load,solar))
      const min=Math.min(0,...values),max=Math.max(0,...values)
      const step=Math.max(100,Math.ceil((max-min)/500)*100)
      const low=Math.floor(min/step),high=Math.ceil(max/step)
      range=Array.from({length:high-low+1},(_,i)=>(i+low)*step)
      series=[values]
      names=['累计净电能']
      unit='Wh'
    }
    const y=(v:number)=>height*(1-(v-range[0])/(range[range.length-1]-range[0]))
    const paths=series.map(values=>values.map((v,i)=>(i?'L':'M')+(width*i/(values.length-1)).toFixed(2)+' '+y(v).toFixed(2)).join(''))
    return {paths,y,names,unit,range}
  },[panel,events,load,solar,offset,refData])
  const values=panel==='terrain'?[p.height,p.height-groundHeight(refData,p.t)]:panel==='power'?[energyAt(p.t,events,load,solar)]:[p.sunAngle,p.earthAngle]
  return <div className="pass-chart">
    <div className="pass-keys">
      {chart.names.map((name,i)=><span key={name}><i style={{background:i?color2:color1}}/>{name} <b>{Math.abs(values[i])<.005?'0.00':values[i].toFixed(2)} {chart.unit}</b></span>)}
    </div>
    <div className="pass-plot-area">
      {chart.range.map(t=><span className="pass-y" key={t} style={{top:(100*chart.y(t)/height)+'%'}}>{t}</span>)}
      {axisTimes.map(t=><span className="pass-x" key={t} style={{left:100*t/orbit.span+'%'}}>{clockText(orbit,t).slice(0,5)}</span>)}
      <svg viewBox={'0 0 '+width+' '+height} role="img" aria-label={chart.names.join('、')+'随 UTC 时刻变化，阴影表示太阳中心被遮挡'} preserveAspectRatio="none">
        <rect x={abscissa(events.sun.ingress)} y="0" height={height} width={abscissa(events.sun.duration)} fill="#2b394a"/>
        {chart.range.map(v=><path key={v} d={'M0 '+chart.y(v)+'h'+width} stroke={v===0?'#b8c4d0':'#475564'} strokeDasharray={v===0?'':'2 4'} vectorEffect="non-scaling-stroke"/>)}
        {chart.paths.map((d,i)=><path key={i} strokeWidth="1.6" fill="none" stroke={i?color2:color1} strokeDasharray={i&&panel==='sight'?'7 3':undefined} d={d} vectorEffect="non-scaling-stroke"/>)}
      </svg>
      <div className="pass-hair" aria-hidden="true" style={{left:100*p.t/orbit.span+'%'}}>
        {values.map((v,i)=><i key={i} style={{top:100*chart.y(v)/height+'%',background:i?color2:color1}}/>)}
      </div>
      <input type="range" aria-label="在曲线上选择时刻" min={0} max={orbit.span} step={.1} value={p.t}
        aria-valuetext={clockText(orbit,p.t,1)+' UTC'} onChange={e=>player.seek(e.currentTarget.valueAsNumber)}/>
    </div>
    <div className="pass-caption"><span/> 图中阴影为日心遮挡 <b>UTC</b></div>
  </div>
}
