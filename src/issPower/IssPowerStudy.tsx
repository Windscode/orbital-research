import { useEffect, useState } from 'react'
import { ArrowDownToLine, Box, Check, Copy } from 'lucide-react'
import { assetUrl } from '../assetUrl'
import { cachedResource } from '../cachedResource'
import { usePublicData } from '../usePublicData'
import { onAddress } from '../research/routes'
import { decode, papers, type Raw } from './analysis'
import { address, decodeAddress, initial, type Change } from './view'
import { ChannelMap } from './ChannelMap'
import { Trend } from './Trend'
import { Shunt } from './Shunt'
import { Sources } from './Sources'
import './iss-power.css'

const root='/data/iss-power/'
const dataSource=cachedResource(async()=>{
  const r=await fetch(assetUrl(root+'strings.json'))
  if(!r.ok)throw new Error(String(r.status))
  return decode(await r.json() as Raw)
})

const tableLinks=[
  ['strings.json','图点与行号 JSON'],['markers.csv','失效标记 CSV'],['annual.csv','年末读数 CSV'],
  ['wiring.csv','1B 接线 CSV'],['shunt.csv','分流电流 CSV'],
]

function onPage(){
  return new URLSearchParams(location.hash.split('?')[1]).get('view')==='iss-power'
}

export default function IssPowerStudy(){
  const {data,error,retry}=usePublicData(dataSource)
  const [view,setView]=useState(()=>decodeAddress(location.hash))
  const [copied,setCopy]=useState('')
  const link=new URL(address(view),location.href).href
  useEffect(()=>onAddress(()=>{
    if(onPage()){
      setView(decodeAddress(location.hash))
      setCopy('')
    }
  }),[])
  const change:Change=update=>{
    if(!onPage())return
    const next={...view,...update}
    history.replaceState(history.state,'',address(next,location.hash))
    setView(next)
    setCopy('')
  }
  async function copy(){
    try{
      await navigator.clipboard.writeText(link)
      setCopy(link)
    }catch{setCopy('manual')}
  }
  function visit(id:string){
    const el=document.getElementById(id)
    el?.focus({preventScroll:true})
    el?.scrollIntoView({block:'start'})
  }
  return <article className="iss-power">
    <header className="ip-intro">
      <div>
        <small>国际空间站　/　太阳翼供电系统</small>
        <h1>旧翼失效 45 串，为什么只算 22 串？</h1>
        <p>到 2024 年底，六组卷展翼接入了原有线路。沿着八条供电通道，找出哪些旧电池串的工作已由新翼接替。</p>
      </div>
      <div className="ip-actions">
        <a href="#/vehicles?model=iss&part=irosa-2023&assembly=power-2023&spot=wing-1b"><Box/>看 1B 特写</a>
        <button onClick={copy}>{copied===link?<><Check/>已复制</>:<><Copy/>复制视图</>}</button>
      </div>
    </header>
    {copied==='manual'&&<input readOnly className="ip-copy" value={link}
      aria-label="手动复制当前视图地址" onFocus={e=>e.currentTarget.select()}/>}
    {data?<div className="ip-work">
      <ChannelMap study={data} view={view} change={change} visit={visit}/>
      <Trend study={data} year={view.year} change={change}/>
      <Shunt study={data} sample={view.sample} change={change}/>
      <Sources study={data}/>
    </div>:<div className="ip-wait" role="status">
      {error?<><p>图点暂时无法载入。可先查看 <a href={papers.spw25+'#page=14'} target="_blank"
        rel="noreferrer">NASA 原图</a>。</p><button onClick={retry}>重试</button></>:
        <p>正在读取失效标记与分流电流图点…</p>}
    </div>}
    <footer className="ip-footer">
      <a href={assetUrl('/repro/iss_power.py')} download><ArrowDownToLine/>Python 复算</a>
      {tableLinks.map(([file,title])=><a href={assetUrl(root+file)} key={file} download><ArrowDownToLine/>{title}</a>)}
      <button onClick={()=>change(initial)}>恢复默认视图</button>
    </footer>
  </article>
}
