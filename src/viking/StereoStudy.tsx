import {useEffect,useMemo,useState} from 'react'
import {ArrowUpRight,Check,Copy,Download,RotateCcw} from 'lucide-react'
import {assetUrl} from '../assetUrl'
import {cachedResource} from '../cachedResource'
import {onAddress} from '../research/routes'
import {publicData,usePublicData} from '../usePublicData'
import {address,inflate,landmarks,names,range,selected,state} from './stereo'
import type {Catalog,Data,Key,Pair,State} from './stereo'
import {Scans} from './Scans'
import {RangePlot} from './RangePlot'
import {Surface} from './Surface'
import {PadInset} from './PadInset'
import './stereo.css'

const source='/data/viking/'
const manifest=publicData<Catalog>(source+'stereo.json')
const dataset=(name:Key)=>cachedResource(async()=>{
  const catalog=await manifest.load()
  const r=await fetch(assetUrl(source+name+'.bin'))
  if(!r.ok)throw new Error(String(r.status))
  return {catalog,data:await inflate(catalog[name],await r.arrayBuffer())}
})
const files={trenches:dataset('trenches'),survey:dataset('survey'),ridge:dataset('ridge')}
const root='https://pds-geosciences.wustl.edu/viking/vl1_vl2-m-lcs-2-edr-v1/vl_0001/'
const report='https://pubs.usgs.gov/pp/1389/report.pdf'
const modes=['trenches','survey','ridge'] as const
type Control={current:State;change:(s:Partial<State>)=>void}
function Evidence({data,id}:{data:Data;id:Key}){
  const meta=data.meta
  return <section className="vs-source">
    <h2>原始扫描和复算</h2>
    <p>Viking Lander Imaging Team 观测，E. A. Guinness（1997）归档于 NASA PDS。
      <a href="https://doi.org/10.17189/1520097"> VL1/VL2-M-LCS-2-EDR-V1.0</a> 以字节存放左对齐的六位读数，相邻量化级相差 4 DN。
      显示增强只改变对比度，放大窗保留原格。图上标尺表示方位角差。时间为 UTC，结束时刻是近似值。</p>
    <div className="vs-files">{meta.frames.map((f,i)=>
      <article key={f.file}>
        <strong>相机 {i+1}　{f.file}</strong>
        <p>{f.start.slice(0,10)}　{f.start.slice(11,19)} 至 {f.end.slice(11,19)}<br/>
          首列方位 {f.az}°，中心仰角 {f.el}°，间隔 {f.step}°<br/>
          原幅 {f.samples} × 512，增益档 {f.gain}，偏移档 {f.offset}<br/>
          取第 {f.origin[0]} 至 {f.origin[0]+meta.width-1} 列、第 {f.origin[1]} 至 {f.origin[1]+meta.height-1} 行
          {f.missing.length?'。缺失列均在窗口之外。':''}</p>
        <a href={f.url}>{f.file} 原件 <ArrowUpRight size={14}/></a>
      </article>
    )}</div>
    <p>几何换算取自 PDS 的 <a href={root+'geom/geominfo.htm'}>相机校准说明</a>、<a href={root+'document/volinfo.htm'}>扫描方式</a>及 Moore 等（1987）
      <a href={report+'#page=31'}> 图 5</a> 与 <a href={report+'#page=154'}>式 15 至 18</a>。
      采样沟另对照同一报告的<a href={report+'#page=194'}>图 103</a>和<a href={report+'#page=196'}>图 107</a>。
      这里用标称镜轴交点建模，未还原扫描镜旋轴偏置和窗口折射。不同火星日的光照和视角会影响特征识别。</p>
    <footer>
      <a href={assetUrl(source+id+'.bin')} download><Download size={15}/>当前影像对 · {Math.ceil(meta.bytes/1024)} KiB</a>
      <a href={assetUrl(source+'stereo.json')} download><Download size={15}/>校验点与来源</a>
      <a href={assetUrl('/repro/viking_stereo.py')} download><Download size={15}/>Python 复算</a>
      <a href="https://pds-geosciences.wustl.edu/missions/vlander/cumindex_vl1.html">全任务索引 <ArrowUpRight size={14}/></a>
    </footer>
  </section>
}
function Scene({current,change,catalog,data}:Control&{catalog:Catalog;data:Data}){
  const {key,contrast}=current,m=data.meta
  const pick=selected(m,current.pick)
  const result=useMemo(()=>range(m,pick),[m,pick])
  const select=(q:Pair)=>change({pick:q})
  const props={data,pick,select,contrast,result}
  const index=m.ties.findIndex(t=>t.pick.every((n,i)=>n===pick[i]))
  const desc={
    trenches:'两幅图在 1977 年 6 月 12 日先后拍摄，第一幅结束到第二幅开始相隔约 41 秒。试在相机 2 里找到同一条沟。',
    survey:'着陆当日的首幅全景来自相机 2。三个火星日后，相机 1 也扫过前方岩地。天际线上的岩块能量出多远？',
    ridge:'这两幅远焦图相隔七个火星日，覆盖全景中的同一段岩脊。观察岩脊上的三个峰，再对比坡前小石。',
  }[key]
  return <>
    <section className="vs-console">
      <header><p>{desc}</p>
        <label><input type="checkbox" checked={contrast}
          onChange={e=>change({contrast:e.target.checked})}/>增强对比</label></header>
      <div className="vs-landmarks" role="group" aria-label="预置测点">
        {landmarks[key].map((name,i)=><button type="button" key={name}
          aria-pressed={i===index} onClick={()=>select(m.ties[i].pick)}>{name}</button>)}
        <button type="button" title="恢复首个测点和默认对比度" onClick={()=>change({pick:null,contrast:true})}>
          <RotateCcw size={14}/>复位</button>
      </div>
      <Scans {...props}/>
    </section>
    <RangePlot {...props} catalog={catalog} index={index} state={current}/>
    {key==='trenches'?<><Surface {...props}/><PadInset/></>:<div className="vs-return">
      <button type="button" onClick={()=>{change({key:'trenches',pick:null})
        document.querySelector('.vs-console')?.scrollIntoView({block:'start'})}}>
        回到采样沟，查看三维点云 <ArrowUpRight size={15}/></button></div>}
    <Evidence data={data} id={key}/>
  </>
}
function Load(props:Control){
  const {data,error,retry}=usePublicData(files[props.current.key])
  if(data)return <Scene {...props} {...data}/>
  return <p className="vs-load" role="status">{error?<>无法读取扫描数据。<button type="button" onClick={retry}>重试</button></>:'正在读取两台相机的实测扫描…'}</p>
}
export default function StereoStudy(){
  const [current,set]=useState(()=>state(location.hash))
  const [copied,notify]=useState('')
  const active=()=>new URLSearchParams(location.hash.split('?')[1]).get('view')==='viking-stereo'
  useEffect(()=>onAddress(()=>{if(active()){set(state(location.hash));notify('')}}),[])
  const change=(s:Partial<State>)=>{
    if(!active())return
    const next={...current,...s}
    const q=new URLSearchParams(address(next).split('?')[1])
    for(const [k,v] of new URLSearchParams(location.hash.split('?')[1]))
      if(!['pair','points','contrast','view'].includes(k))q.set(k,v)
    history.replaceState(history.state,'','#/research?'+q)
    notify('');set(next)
  }
  const link=new URL(address(current),location.href).href
  const copy=async()=>{
    try{await navigator.clipboard.writeText(link);notify('ok')}
    catch{notify('select')}
  }
  return <article className="vs-page">
    <header className="vs-lead"><div>
      <small>VIKING 1　/　克律塞平原</small>
      <h1>两台相机相隔 82.2 厘米，能量多远？</h1>
      <p>在两幅火星实拍中找同一块岩石。视线指向相近的地方，夹角就能帮我们估计距离。</p>
    </div>
    <button type="button" className="vs-copy" onClick={copy}>
      {copied==='ok'?<><Check size={16}/>已复制</>:<><Copy size={16}/>复制测点</>}</button></header>
    {copied==='select'&&<input className="vs-address" aria-label="测点网址" readOnly value={link} onFocus={e=>e.target.select()}/>}
    <div className="vs-switch" role="group" aria-label="选择两台相机的扫描">
      {modes.map((name,i)=><button type="button" key={name} aria-pressed={name===current.key}
        onClick={()=>{if(name!==current.key)change({key:name,pick:null})}}>
        <span>{names[name]}</span><small>{['BB2 · 0.04°','SUR · 0.12°','BB4 · 0.04°'][i]}</small>
      </button>)}
    </div>
    <Load key={current.key} current={current} change={change}/>
    <footer className="vs-next">
      <a href="#/vehicles?read=vehicle%2Fviking-1-lander">着陆日的两幅原始扫描 <ArrowUpRight size={15}/></a>
      <a href="#/vehicles?model=viking-1-lander&part=cameras">查看着陆器的相机站位 <ArrowUpRight size={15}/></a>
    </footer>
  </article>
}
