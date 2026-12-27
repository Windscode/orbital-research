import {useEffect,useMemo,useRef,useState} from 'react'
import {ArrowUpRight,Box,Check,Download,ExternalLink,FileCode2,Link2,RotateCcw} from 'lucide-react'
import {assetUrl} from '../assetUrl'
import AssetDownload from '../AssetDownload'
import {usePublicData} from '../usePublicData'
import MoonViewer from './MoonViewer'
import PassGraph,{type Panel,type Parameters,type GraphProps} from './PassGraph'
import {nominal,orbit,PassPlayer,queryNumber,usePassPlayer} from './PassPlayer'
import {clockText,elapsed,groundHeight,observation,passage,residualAt,type Reference} from './geometry'
import {energyBudget,passCsv} from './systems'
import './workbench.css'

import {bookmarkSecond} from './replay'
import {controlData} from './reference'
const panels=[{id:'sight',label:'月缘遮挡'},{id:'terrain',label:'轨道高度'},{id:'power',label:'电能收支'}] as const
const defaults={offset:0,load:850,solar:1850}

function parameters(){
  const raw=new URLSearchParams(location.hash.split('?')[1]).get('plot')
  const panel:Panel=panels.find(p=>p.id===raw)?.id||'sight'
  return {panel,offset:Math.round(queryNumber('limb',0,-5,5)*10)/10,
    load:Math.round(queryNumber('load',defaults.load,100,2000)),
    solar:Math.round(queryNumber('solar',defaults.solar,500,2400))}
}
function Delta({value}:{value:number}){
  return <>{value>0?'+':''}{value.toFixed(1)}</>
}
const visibility=(angle:number)=>Math.abs(angle)<.0001?'月缘相切':angle>0?'可见':'被遮挡'
function Tags({player,events,refData,params,panel}:GraphProps) {
  const s=player.point
  const h=groundHeight(refData,player.time)
  const power=energyBudget(orbit.span,events,params.load,params.solar)
  const values=panel==='sight'?
    [['太阳中心',visibility(s.sunAngle)],['地球中心',visibility(s.earthAngle)],['恢复间隔',elapsed(events.delay)]]:
    panel==='terrain'?
    [['月固系速度',s.speed.toFixed(3)+' km/s'],['地形高程',(h*1000).toFixed(0)+' m'],['径向速度',(s.radial*1000).toFixed(1)+' m/s']]:
    [['当前供给',(s.sunAngle>=0?params.solar:0)+' W'],['阴影段用电',power.eclipse.toFixed(1)+' Wh'],['期末净电能',power.end.toFixed(1)+' Wh']]
  return <dl className="lro-tags">{values.map(([key,value])=><div key={key}><dt>{key}</dt><dd>{value}</dd></div>)}</dl>
}

function EventList({events,player,panel}:GraphProps) {
  const picks: [string,number][]=panel==='terrain'?
    [['近月点',events.perilune],['远月点',events.apolune]]:
    [['日心隐入',events.sun.ingress],['地心隐入',events.earth.ingress],['日心再现',events.sun.egress],['地心再现',events.earth.egress]]
  return <div className="pass-jump" role="group" aria-label="定位事件">
    {picks.map(([key,t])=><button key={key} type="button" onClick={()=>player.seek(t)} aria-pressed={Math.abs(t-player.time)<.05}>
      <span>{key}</span> <time>{clockText(orbit,t,1)}</time>
    </button>)}
  </div>
}

function Analysis({panel,params,events,refData,change,player}:GraphProps&{change:(p:Partial<Parameters>)=>void}){
  const budget=energyBudget(orbit.span,events,params.load,params.solar)
  const sample=player.point
  const {reference}=refData
  const maxDelta=Math.max(...(['earth','sun'] as const).flatMap(k=>
    [Math.abs(reference[k].center[0]-nominal[k].ingress),Math.abs(reference[k].center[1]-nominal[k].egress)]))
  if(panel==='power')return <section className="lro-analysis">
    <div>
      <small>电能平衡 · 假设工况</small>
      <h2>月背飞行要留多少电？</h2>
      <p>把太阳中心被挡的 {elapsed(events.sun.duration)} 视为完全断光，这段时间要从储能系统取得 <strong>{budget.eclipse.toFixed(1)} Wh</strong>。在两小时窗口内，若要使发电量与用电量相等，恒定负载应为 {budget.threshold.toFixed(1)} W。</p>
      <p>照明段按固定功率供电，阴影段发电为零。对净功率积分得到曲线。负值表示相对起点的电能缺口，不能据此断定电池耗尽。模型忽略阵列入射角、半影、充放电损耗、容量与限流。</p>
      <a href="#/knowledge?read=lesson%2Fpower-systems">读电源系统笔记 <ArrowUpRight size={16}/></a>
    </div>
    <div className="pass-adjust">
      <label>恒定负载 <output>{params.load} W</output>
        <input type="range" aria-label="假设恒定负载，瓦" min={100} max={2000} step={1} value={params.load} onChange={e=>change({load:e.currentTarget.valueAsNumber})}/>
      </label>
      <label>受光时的阵列输出 <output>{params.solar} W</output>
        <input type="range" aria-label="假设受光发电功率，瓦" min={500} max={2400} step={1} value={params.solar} onChange={e=>change({solar:e.currentTarget.valueAsNumber})}/>
      </label>
      <p>1,850 W 取自任务综述的寿命末期设计值。850 W 是本站假设。本页没有使用在轨功率遥测。</p>
      <button onClick={()=>change({solar:defaults.solar,load:defaults.load})}><RotateCcw size={15}/>恢复功率预设</button>
    </div>
  </section>
  if(panel==='terrain')return <section className="lro-analysis">
    <div>
      <small>LOLA · 每度 16 格</small>
      <h2>轨道高度和距地面高度</h2>
      <p>{clockText(orbit,sample.t,1)} UTC，探测器距月心的距离减去 1,737.4 km 得到 <strong>{sample.height.toFixed(3)} km</strong>。再减去正下方的地形高程，得到沿月心径向的离地高度 <strong>{(sample.height-groundHeight(refData,sample.t)).toFixed(3)} km</strong>。</p>
      <p>高地把地面推近，洼地则相反。这个差值沿月心径向量取，不能代替斜置激光束的测距或到附近山坡的最短距离。</p>
      <a href="#/knowledge?read=lesson%2Fframes-and-time">查看坐标与时间约定 <ArrowUpRight size={16}/></a>
    </div>
    <div className="pass-adjust">
      <h3>沿轨取样</h3>
      <p>将月固系位置转成月心纬度和东经，在 LOLA 全球栅格的四个相邻像元间做双线性插值。赤道格距约 1.9 km。网站每秒保留一次、取整至米的沿轨高程，图上每 10 秒画一点。</p>
      <p>参考球高度的极值来自径向速度变号。近月点 {observation(orbit,events.perilune).height.toFixed(2)} km，远月点 {observation(orbit,events.apolune).height.toFixed(2)} km。极值不必和离地高度的极值同时出现。</p>
    </div>
  </section>
  return <section className="lro-analysis">
    <div>
      <small>太阳与地球 · 几何通视</small>
      <h2>太阳中心先出现，地心晚了 {elapsed(events.delay)}</h2>
      <p>飞行器看到的太阳和地球分处不同方向。从探测器看，目标中心与月心的夹角减去月球视半径，就是图上的角余量。角余量变负，目标中心落到月缘后方。两条曲线的过零时刻不同。</p>
      <p>实际天体有宽度。按基准球计算，太阳边缘在 <strong>{clockText(orbit,reference.sun.full[1],1)}</strong> UTC 露出，直到 {clockText(orbit,reference.sun.any[1],1)} 才全部可见。地球中心露出时，某座地面站还可能位于背面。要判断链路可用性，还需站址、地球自转、天线指向和链路余量。</p>
      <a href="#/knowledge?read=lesson%2Flunar-limb">阅读遮挡计算笔记 <ArrowUpRight size={16}/></a>
      <a href="#/project?section=lunar-eclipse">移到月面观察地球掩日 <ArrowUpRight size={16}/></a>
    </div>
    <div className="pass-adjust">
      <label>月缘半径偏移 <output><Delta value={params.offset}/> km</output>
        <input type="range" min={-5} max={5} step={.1} aria-label="月缘半径偏移，千米" value={params.offset} onChange={e=>change({offset:e.currentTarget.valueAsNumber})}/>
      </label>
      <div className="pass-extents"><span>−5 km</span><span>+5 km</span></div>
      <p>把遮挡球半径改为 {(orbit.radii.moon[0]+params.offset).toFixed(1)} km，地心遮挡时长改变 <strong><Delta value={events.earth.duration-nominal.earth.duration}/> 秒</strong>。这是整体半径敏感性试验，月面高程只用于沿轨高度。</p>
      <p>零偏移时，前端的四个过零时刻与 SPICE 的最大差值为 {(maxDelta*1000).toFixed(3)} ms。两者使用相同星历，这只检验数值实现。</p>
      <button onClick={()=>change({offset:0})}><RotateCcw size={15}/>恢复参考球</button>
    </div>
  </section>
}

const sourceUrls=[
  ['NASA PDS · LRO 第 68 批发布','https://pds.nasa.gov/datasearch/subscription-service/SS-20261215.shtml'],
  ['NAIF · SPK 轨道文件与标签','https://naif.jpl.nasa.gov/pub/naif/pds/data/lro-l-spice-6-v1.0/lrosp_1000/data/spk/'],
  ['CSPICE · gfoclt 遮挡搜索','https://naif.jpl.nasa.gov/pub/naif/toolkit_docs/C/cspice/gfoclt_c.html'],
  ['NASA SVS · LROC 和 LOLA 表面数据','https://svs.gsfc.nasa.gov/4720/'],
  ['Chin 等 · LRO 系统设计，第 26–27 页','https://science.nasa.gov/wp-content/uploads/2024/01/lro-space-science-paper.pdf#page=26'],
]
function Sources({open,refData}:{open:boolean;refData:Reference}){
  const el=useRef<HTMLDetailsElement>(null)
  const check=refData.interpolation
  useEffect(()=>{if(open)el.current?.scrollIntoView({block:'start'})},[open])
  return <details className="lro-sources" ref={el} open={open}>
    <summary>星历、地形与复算方法</summary>
    <div>
      <article>
        <h3>从 PDS 轨道文件复算</h3>
        <p>脚本核验六个 SPICE 核和一个高程文件。使用 GSFC 的 lrorg_2026166_2026258_v01.bsp、DE421 和 MOON_ME_DE421 月固系。目标 −85，原点为月心，速度含坐标轴转动。取 2026 年 9 月 2 日 00:30:00 UTC 为起点，先转为星历时 ET，再每隔 30 个 TDB 秒取一组状态。</p>
        <p>浏览器以三次 Hermite 插值恢复探测器状态，对地心和日心位置线性插值。在本段星历的每个采样区间查找角余量变号，用二分法求时刻。SPICE 对照采用 gfoclt，月球为等半径椭球，目标分别取点和有大小的天体。两次计算均取几何位置，不计光行时和恒星像差。</p>
        {check&&<>
          <h3>为什么要检查区间中点之外的速度</h3>
          <p>复算脚本将发布的 30 秒状态表与 SPICE 逐秒对照。从起点后 {check.firstSecond} 至 {check.lastSecond.toLocaleString('en-US')} 秒，含首尾共 {check.count.toLocaleString('en-US')} 个时刻，其中 {check.knots} 个是插值节点。只看 240 个区间中点，速度差最大为 {check.velocityMmPerS.midpointPeak.toFixed(4)} mm/s。插值曲线求导后，速度差的峰值可能偏离中点。</p>
          <p>网页用两个峰值时刻的原始参考状态复算。位置差在 <strong>{check.positionMm.peakUtc.slice(11,19)} UTC</strong> 达到 {residualAt(orbit,check.positionMm).positionMm.toFixed(4)} mm，速度差在 <strong>{check.velocityMmPerS.peakUtc.slice(11,19)} UTC</strong> 达到 {residualAt(orbit,check.velocityMmPerS).velocityMmPerS.toFixed(4)} mm/s。这里比较同一组星历的插值与直接查询，峰值只覆盖整秒抽样，不能用来推断连续时间上界或定轨精度。</p>
        </>}
        <p>月面用参考球正投影，光照固定于 01:30 UTC。纹理由 NASA SVS 4720 的 2019 版色彩图与 LOLA 高程生成。明暗采用近似地形阴影并提亮暗部，以便辨认地貌。星空为示意。</p>
      </article>
      <aside>
        <h3>复算文件</h3>
        {[['/repro/lro_pass.py','Python 复算脚本'],['/data/lro/orbit.json','241 组状态向量 · JSON'],['/data/lro/control.json','事件、高程、检验点与原文件摘要']].map(([path,name])=>
          <AssetDownload href={assetUrl(path)} key={path}><FileCode2 size={15}/>{name}</AssetDownload>)}
        <h3>引用资料</h3>
        {sourceUrls.map(([name,url])=><a key={name} href={url} target="_blank" rel="noreferrer">{name} <ExternalLink size={14}/></a>)}
      </aside>
    </div>
  </details>
}

function Workbench({refData}:{refData:Reference}){
  const [settings,setSettings]=useState(parameters)
  const {panel,offset,load,solar}=settings
  const events=useMemo(()=>passage(orbit,offset),[offset])
  const player=usePassPlayer(offset)
  const [copied,setCopied]=useState<'none'|'ok'|'manual'>('none')
  const [manualUrl,setManualUrl]=useState('')
  const resetCopy=useRef<ReturnType<typeof setTimeout>|undefined>(undefined)
  useEffect(()=>{
    const reset=()=>setSettings(parameters())
    window.addEventListener('hashchange',reset)
    return ()=>{window.removeEventListener('hashchange',reset);clearTimeout(resetCopy.current)}
  },[])
  const params=new URLSearchParams(location.hash.split('?')[1])
  const sourceOpen=params.get('panel')==='sources'
  const href='#/lab?experiment=lro&t='+bookmarkSecond(player.time)+'&plot='+panel+'&limb='+offset+'&load='+load+'&solar='+solar
  useEffect(()=>{
    const [page,query]=location.hash.split('?')
    const here=new URLSearchParams(query)
    if(player.playing||page!=='#/lab'||here.has('read')||here.has('model')||here.get('experiment')!=='lro')return
    const address=sourceOpen?href+'&panel=sources':href
    if(location.hash!==address)history.replaceState(history.state,'',address)
  },[href,player.playing,sourceOpen])
  function change(values:Partial<typeof settings>){setSettings(old=>({...old,...values}))}
  async function share(){
    player.seek(player.time)
    const url=new URL(href,location.href).href
    clearTimeout(resetCopy.current)
    try{
      await navigator.clipboard.writeText(url)
      setCopied('ok')
      resetCopy.current=setTimeout(()=>setCopied('none'),2500)
    }catch{
      setManualUrl(url)
      setCopied('manual')
    }
  }
  function download(){
    const csv=passCsv(orbit,refData,offset,load,solar)
    const a=document.createElement('a')
    const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}))
    a.href=url;a.download='LRO-20260902-'+offset+'km-'+load+'W-'+solar+'W.csv';a.click()
    setTimeout(()=>URL.revokeObjectURL(url),3000)
  }
  const graph={player,params:settings,panel,events,refData}
  return <div className="pass-workbench" ref={player.panel}>
    <header>
      <div><small>LRO　/　2026.09.02　/　UTC</small><h2>环月轨道与地心通视</h2></div>
      <div className="pass-export">
        <a href={href+'&model=lro'}><Box size={16}/>构型</a>
        <button onClick={share}>{copied==='ok'?<Check size={16}/>:<Link2 size={16}/>}{copied==='ok'?'已复制':'复制实验链接'}</button>
        <button onClick={download}><Download size={16}/>导出 CSV</button>
      </div>
    </header>
    {copied==='manual'&&<input className="pass-manual" aria-label="实验地址，可手动复制" readOnly value={manualUrl} onFocus={e=>e.target.select()} autoFocus/>}
    <div className="pass-instrument">
      <MoonViewer player={player}/>
      <div className="pass-insights">
        <div role="group" aria-label="分析量" className="pass-panels">{panels.map(p=><button key={p.id} aria-pressed={panel===p.id} onClick={()=>change({panel:p.id})}>{p.label}</button>)}</div>
        <Tags {...graph}/>
        <PassGraph {...graph}/>
        <EventList {...graph}/>
      </div>
      <PassPlayer player={player} events={events}/>
    </div>
    {offset!==0&&<p role="status" className="pass-notice">遮挡球半径已偏移 <Delta value={offset}/> km。参考球高度和月面投影保持原定义。<button onClick={()=>change({offset:0})}>恢复基准</button></p>}
    <Analysis {...graph} change={change}/>
    <Sources open={sourceOpen} refData={refData}/>
  </div>
}

export default function LunarWorkbench(){
  const {data,error,retry}=usePublicData(controlData)
  if(!data) return <p role="status" className="lro-loading">{error?<>月面高程和检验数据加载失败。<button onClick={retry}>重新载入</button></>:'正在读取月面高程与星历检验点…'}</p>
  return <Workbench refData={data}/>
}
