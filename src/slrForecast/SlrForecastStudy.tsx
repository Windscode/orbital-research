import {useEffect,useState} from 'react'
import {ArrowDownToLine,Check,Copy,RadioTower} from 'lucide-react'
import {assetUrl} from '../assetUrl'
import {cachedResource} from '../cachedResource'
import {usePublicData} from '../usePublicData'
import {onAddress} from '../research/routes'
import {readStudy,type Raw} from './analysis'
import {address,decodeAddress,initial,observationAddress,type Change} from './view'
import {Stations,Compare,Events} from './PassChart'
import {Shots} from './Shots'
import {Budget} from './Budget'
import {Headers,Verification} from './Verification'
import './slr-forecast.css'

const input='/data/slr-forecast/forecast.json'
const resource=cachedResource(async()=>{
  const response=await fetch(assetUrl(input))
  if(!response.ok)throw new Error(String(response.status))
  return readStudy(await response.json() as Raw)
})
const current=()=>new URLSearchParams(location.hash.split('?')[1]).get('view')==='slr-forecast'

export default function SlrForecastStudy(){
  const {data,error,retry}=usePublicData(resource)
  const [view,setView]=useState(()=>decodeAddress(location.hash))
  const [copied,setCopied]=useState('')
  const link=new URL(address(view),location.href).href
  useEffect(()=>onAddress(()=>{
    if(current()){
      setView(decodeAddress(location.hash))
      setCopied('')
    }
  }),[])
  const change:Change=update=>{
    if(!current())return
    const next={...view,...update}
    history.replaceState(history.state,'',address(next,location.hash))
    setView(next)
    setCopied('')
  }
  async function copy(){
    try{
      await navigator.clipboard.writeText(link)
      setCopied(link)
    }catch{setCopied('manual')}
  }
  const pass=data?.passes.find(p=>p.id===view.station)
  return <article className="slr-forecast">
    <header className="sfp-intro">
      <div>
        <small>LAGEOS-1　/　2026 年 12 月 1 日</small>
        <h1>同一批激光回波，预报能差多少？</h1>
        <p>把测站报告的往返光时换成距离，再用两份预报计算光走过的路线。选择一个标准点，查看差值从哪里来。</p>
      </div>
      <div className="sfp-actions">
        <a href={observationAddress(view)}><RadioTower/>读回波原件</a>
        <button onClick={copy}>{copied===link?<><Check/>已复制</>:<><Copy/>复制视图</>}</button>
      </div>
    </header>
    {copied==='manual'&&<input className="sfp-copy" aria-label="手动复制当前视图地址" readOnly value={link}
      onFocus={e=>e.currentTarget.select()}/>}
    {data&&pass?<>
      <Stations study={data} view={view} change={change}/>
      <Compare pass={pass} point={view.point} change={change}/>
      <Events pass={pass} point={view.point} change={change}/>
      {pass.bins&&<Shots bins={pass.bins} view={view} change={change}/>}
      <Budget pass={pass} view={view} change={change}/>
      <Headers pass={pass} raw={data.raw}/>
      <Verification pass={pass} raw={data.raw} point={view.point}/>
    </>:<div className="sfp-wait" role="status">
      {error?<><p>预报与测站数据暂时无法核对。可先查看
        <a href="https://edc.dgfi.tum.de/en/data/npt2/1186419/" target="_blank" rel="noreferrer">下里站观测原件</a>。</p>
        <button onClick={retry}>重新读取</button></>:<p>正在核对 22 个标准点与 89 条单发记录…</p>}
    </div>}
    <footer className="sfp-actions">
      <a href={assetUrl('/repro/slr_forecast.py')} download><ArrowDownToLine/>Python 复算</a>
      <a href={assetUrl(input)} download><ArrowDownToLine/>输入数据 JSON</a>
      <a href={assetUrl('/data/slr-forecast/events.csv')} download><ArrowDownToLine/>逐事件 CSV</a>
      <button onClick={()=>change(initial)}>重置视图</button>
    </footer>
  </article>
}
