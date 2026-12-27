import { useEffect, useState } from 'react'
import { ArrowDownToLine, Box, Check, Copy } from 'lucide-react'
import { assetUrl } from '../assetUrl'
import { cachedResource } from '../cachedResource'
import { usePublicData } from '../usePublicData'
import { onAddress } from '../research/routes'
import { decodeFlight, reports, type Raw, type Study } from './analysis'
import { defaults, fromAddress, mcsaAddress, type View } from './view'
import { Comparison, Delivery } from './Comparison'
import { Plots } from './Plots'
import { Methods } from './Methods'
import './mcsa.css'

const source=cachedResource<Study>(async()=>{
  const response=await fetch(assetUrl('/data/mcsa/flight.json'))
  if(!response.ok)throw new Error(String(response.status))
  return decodeFlight(await response.json() as Raw)
})

const active=()=>new URLSearchParams(location.hash.split('?')[1]).get('view')==='mcsa'

function Exercise({study,view,change}:{study:Study;view:View;change:(v:Partial<View>)=>void}){
  const selected=study.table.find(row=>row.date===view.date)!
  function showTest(date:View['date'],group:number){
    change({date,group})
    const target=document.getElementById('mc-observations')
    target?.focus({preventScroll:true})
    target?.scrollIntoView({block:'start'})
  }
  return <>
    <Comparison study={study} row={selected} view={view} change={change}/>
    <Delivery study={study} row={selected}/>
    <Plots study={study} view={view} change={change} showTest={showTest}/>
    <Methods study={study}/>
  </>
}

export default function McsaStudy(){
  const [view,setView]=useState(()=>fromAddress(location.hash))
  const [copied,showCopied]=useState('')
  const {data,error,retry}=usePublicData(source)
  useEffect(()=>onAddress(()=>{
    if(active()){
      setView(fromAddress(location.hash))
      showCopied('')
    }
  }),[])
  const change=(update:Partial<View>)=>{
    if(!active())return
    const next={...view,...update}
    history.replaceState(history.state,'',mcsaAddress(next,location.hash))
    setView(next)
    showCopied('')
  }
  const link=new URL(mcsaAddress(view),location.href).href
  async function copy(){
    try{
      await navigator.clipboard.writeText(link)
      showCopied('copied')
    }catch{showCopied('manual')}
  }
  return <article className="mcsa-study">
    <header className="mc-intro">
      <div>
        <small>和平号空间站　/　美俄合作太阳翼 MCSA</small>
        <h1>从 38 块接到 84 块，发电量怎么比？</h1>
        <p>1996 年 6 月到 12 月，母线功率翻了一倍多。把接线数量和日照强度调到同一标准，结果会怎样？</p>
      </div>
      <div className="mc-actions">
        <a href="#/vehicles?model=mir&part=mcsa&assembly=handover"
          title="查看 1996 年 8 月的合作翼安装位置"><Box/>看站上位置</a>
        <button onClick={copy}>{copied==='copied'?<><Check/>已复制</>:<><Copy/>复制视图</>}</button>
      </div>
    </header>
    {copied==='manual'&&<input className="mc-copy" readOnly aria-label="手动复制当前视图地址"
      value={link} onFocus={e=>e.currentTarget.select()}/>}
    {data?<Exercise study={data} view={view} change={change}/>:<div className="mc-wait" role="status">
      {error?<><p>试验表暂时不可用。可重新读取或核对
        <a href={reports.flight+'#page=6'} target="_blank" rel="noreferrer">NASA 原表</a>。</p>
        <button onClick={retry}>重试</button></>:<p>正在读取四次在轨试验的表格和图点…</p>}
    </div>}
    <footer className="mc-footer">
      <a href={assetUrl('/repro/mcsa.py')} download><ArrowDownToLine/>Python 复算</a>
      <a href={assetUrl('/data/mcsa/flight.json')} download><ArrowDownToLine/>表格与坐标 JSON</a>
      <a href={assetUrl('/data/mcsa/power.csv')} download><ArrowDownToLine/>四次试验 CSV</a>
      <a href={assetUrl('/data/mcsa/gs6.csv')} download><ArrowDownToLine/>电流 CSV</a>
      <a href={assetUrl('/data/mcsa/rtd.csv')} download><ArrowDownToLine/>温度 CSV</a>
      <button onClick={()=>change(defaults)}>恢复默认视图</button>
    </footer>
  </article>
}
