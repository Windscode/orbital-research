import {useEffect,useMemo,useState} from 'react'
import {ArrowUpRight,Check,Copy,Download,RotateCcw} from 'lucide-react'
import {assetUrl} from '../assetUrl'
import {cachedResource} from '../cachedResource'
import {onAddress} from '../research/routes'
import {publicData,usePublicData} from '../usePublicData'
import {inflate} from './archive'
import type {Data,Manifest} from './archive'
import {DUMP,photometry,readerAudit,readerMasks} from './analysis'
import type {ReaderMask} from './analysis'
import {address,defaultState,readState} from './controls'
import type {State} from './controls'
import {Workbench} from './Workbench'
import type {Pair} from './Workbench'
import {Season,Telemetry} from './Telemetry'
import {Projection} from './Projection'
import './k2.css'

const base='/data/k2/'
const archive=publicData<Manifest>(base+'c05.json')
const product=cachedResource(async()=>{
  const [manifest,response]=await Promise.all([archive.load(),fetch(assetUrl(base+'c05.bin'))])
  if(!response.ok)throw new Error(String(response.status))
  return inflate(manifest,await response.arrayBuffer())
})
const handbook='https://archive.stsci.edu/k2/manuals/k2_handbook.pdf', aed='https://archive.stsci.edu/files/live/sites/mast/files/home/missions-and-data/kepler/_documents/KSCI-19150-001.pdf'
function ReaderAudit({d,lc}:{d:Data;lc:number}) {
  const [mask,setMask]=useState<ReaderMask>('default')
  const results=useMemo(()=>([0,1] as const).map(i=>readerAudit(d,i,mask)),[d,mask])
  return <details className="kd-audit">
    <summary>Lightkurve 读入后，为什么 37 个卸载窗口全消失了？</summary>
    <p>下面按 Lightkurve 2.6.0 的规则重算两颗星的整季长采样。切换质量掩码只改变这张表，重放仍取原始编号。</p>
    <div className="kd-mask-ctl">
      <label>quality_bitmask
        <select value={mask} onChange={e=>setMask(e.target.value as ReaderMask)}>
          {Object.entries(readerMasks).map(([k,v])=><option key={k} value={k}>{k} · {v}</option>)}
        </select>
      </label>
      <code>(QUALITY &amp; {readerMasks[mask]}) == 0</code>
    </div>
    <div aria-live="polite" aria-atomic="true">
      <table>
        <caption>每颗星原有 {d.time.length} 行，标记可重叠</caption>
        <thead><tr><th scope="col">保留项</th><th scope="col">星 A</th><th scope="col">星 B</th></tr></thead>
        <tbody>
          {([['pixel','目标像元行'],['curve','光变行'],['fire','确定喷气'],['possible','可能喷气'],['unload','飞轮卸载']] as const)
            .map(([k,title])=><tr key={k}><th scope="row">{title}</th>
              {results.map((v,i)=><td key={i}>{v[k]}</td>)}</tr>)}
          <tr><th scope="row">当前 LC {lc}</th>{d.stars.map(s=><td key={s.meta.epic}>
            {s.quality[lc-d.meta.first]&readerMasks[mask]?'筛掉':'保留'}</td>)}</tr>
        </tbody>
      </table>
      <p>{results[0].gaps.length?<>像元文件多出 {results[0].gaps.length} 行。它们的原始 TIME 为空，编号为 {results[0].gaps.join('、')}。</>:
        mask==='default'?'默认规则剔除所有确定喷气和卸载标记，却留下首尾两个可能喷气窗口。选 none 找回带标记的行。':
        '严格掩码也去掉了可能喷气的窗口。两颗星另有不同的质量标记，保留行数随之分开。'}</p>
    </div>
    <p>查工程事件时先用 <code>quality_bitmask="none"</code>。在这两颗星上，<a href="https://lightkurve.github.io/lightkurve/reference/api/lightkurve.KeplerTargetPixelFile.html">像元读取器</a>把六个空时刻显示成 BKJD 0，
      光变读取器则直接跳过这些行。请用原始 FITS 表的 CADENCENO 对齐，按 TIME 检查缺测。</p>
    <p>在已安装 <a href="https://pypi.org/project/lightkurve/2.6.0/">Lightkurve 2.6.0</a> 的环境运行 <code>python k2_drift.py --lightkurve</code>，脚本会读取五份科学原件，按四种掩码逐行核对。另见<a href="#/resources?read=resource%2Flightkurve">工具档案与 TESS 背景处理</a>。</p>
  </details>
}
function Evidence({d,lc}:{d:Data;lc:number}) {
  return <section className="kd-section kd-notes">
    <header><small>04　/　观测依据</small><h2>按产品编号重算</h2></header>
    <p>Kepler 任务采集，STScI 的 MAST 归档。
      <a href="https://doi.org/10.17909/t9-6zdf-eh42">K2 第 5 季</a> 两颗星均取第 {d.meta.release} 版数据，
      模块 6、通道 {d.meta.channel}。<a href="https://doi.org/10.17909/t9-pr3a-mf61">工程遥测</a>只截取所需的 FITS 行。
      包内保留完整质量整数、196 帧的像元及两星光变、主星的同期短采样、86,505 条滚转读数和整季轮速。</p>
    <p><a href="https://keplergo.github.io/KeplerScienceWebsite/k2-data-release-notes.html">第 5 季数据公告</a>把星 B（211412252）列入短采样像元标定异常的 74 个目标。这里两颗星的测光和像移都用未受影响的长采样，追查喷气时刻只读取星 A 的短采样。</p>
    <div className="kd-downloads">
      <a href={assetUrl(base+'c05.bin')} download><Download size={15}/>观测包 · {Math.round(d.meta.bytes/1024)} KiB</a>
      <a href={assetUrl(base+'c05.json')} download><Download size={15}/>源文件与校验值</a>
      <a href={assetUrl('/repro/k2_drift.py')} download><Download size={15}/>Python 复算</a>
    </div>
    <ReaderAudit d={d} lc={lc}/>
    <details>
      <summary>查看五份科学产品和两份工程遥测的原始路径</summary>
      <ul>{d.meta.sources.map(s=><li key={s.name}>{s.range?
        <><a href="https://archive.stsci.edu/missions-and-data/k2/k2-bulk-downloads">MAST 工程文件目录</a> · {s.name}，仅需表头和字节 {s.range[0]} 至 {s.range[1]}。
          原件较大，复算脚本按范围读取。</>:
          <a href={s.url}>{s.name} <ArrowUpRight size={13}/></a>}</li>)}</ul>
      <p>只核查本站观测包，可将三个下载文件放在同一目录，执行 <code>python k2_drift.py --light --out .</code>。
        如需复取原件，安装 NumPy、Astropy，再运行 <code>python k2_drift.py --check --out .</code>。
        下载缓存保存在当前目录下的 k2-cache。</p>
    </details>
    <p>飞轮控制见 <a href="https://science.jpl.nasa.gov/projects/k2/">JPL 方案说明</a>。
      《K2 手册》的<a href={handbook+'#page=10'}>表 1、2</a>给出时段、编号和标称视轴，
      <a href={handbook+'#page=13'}>第 2.1.2 节</a>记录飞行判断周期，
      <a href={handbook+'#page=43'}>第 3.7.2 节与图 15–17</a>选用星 A 演示光变里的干扰。
      质量位和采样时刻见 <a href="https://archive.stsci.edu/files/live/sites/mast/files/home/missions-and-data/k2/_documents/MAST_Kepler_Archive_Manual_2020.pdf#page=18">MAST 档案手册表 2-3</a>、
      <a href="https://archive.stsci.edu/files/live/sites/mast/files/home/missions-and-data/k2/_documents/KSCI-19116-002.pdf#page=37">早期版本附录 A</a>和
      <a href="https://keplergo.github.io/KeplerScienceWebsite/k2-pipeline-release-notes.html">管线发布说明</a>。对照工程手册
      <a href={aed+'#page=12'}>式 1–2</a>、
      <a href={aed+'#page=19'}>图 2 的四天遥测</a>与<a href={aed+'#page=21'}>两只失效轮的记录</a>。</p>
  </section>
}

function Readout({data,view,change}:{data:Data;view:State;change:(s:Partial<State>)=>void}) {
  const pair=useMemo<Pair>(()=>[photometry(data,0,view.mask),photometry(data,1,view.mask)],[data,view.mask])
  const jump=(lc:number)=>{
    if(!Number.isInteger(lc)||lc<data.meta.start||lc>data.meta.stop||lc===view.lc)return
    change({lc,shot:null,...(data.stars[0].quality[lc-data.meta.first]&DUMP?{unload:lc}:{})})
  }
  const control={data,view,change,jump}
  return <>
    <Workbench {...control} pair={pair}/>
    <Telemetry {...control}/>
    <Projection {...control} pair={pair}/>
    <Season {...control}/>
    <Evidence d={data} lc={view.lc}/>
  </>
}
export default function K2DriftStudy() {
  const {data,error,retry}=usePublicData(product)
  const [view,set]=useState(()=>readState(location.hash))
  const [copyState,say]=useState('')
  const active=()=>new URLSearchParams(location.hash.split('?')[1]).get('view')==='k2-drift'
  useEffect(()=>onAddress(()=>{if(active()){set(readState(location.hash));say('')}}),[])
  const change=(s:Partial<State>)=>{
    if(!active())return
    const next={...view,...s}
    history.replaceState(history.state,'',address(next,location.hash))
    set(next);say('')
  }
  const link=new URL(address(view),location.href).href
  const copy=async()=>{
    try{await navigator.clipboard.writeText(link);say('ok')}
    catch{say('select')}
  }
  return <article className="kd-page">
    <header className="kd-title kd-line">
      <div><small>KEPLER　/　K2　·　CAMPAIGN 05</small>
        <h1>只剩两只飞轮，开普勒怎样稳住星像？</h1>
      </div>
      <div>
        <button type="button" onClick={()=>change(defaultState)}><RotateCcw size={15}/>复位</button>
        <button type="button" className="kd-copy" onClick={copy}>
          {copyState==='ok'?<><Check size={16}/>已复制</>:<><Copy size={16}/>复制重放</>}</button>
      </div>
    </header>
    {copyState==='select'&&<input className="kd-address" aria-label="重放地址" readOnly value={link} onFocus={e=>e.target.select()}/>}
    <p className="kd-intro">两只工作轮控制 Y、Z 轴。望远镜沿公转轨道面附近观测，让太阳光压尽量平衡。视轴 X 周围仍有残余力矩，星像会慢慢漂移，需要推力器修正。重放 2015 年 5 月 18 日起的四天，跟踪同一通道里的两颗星。</p>
    {data?<Readout data={data} view={view} change={change}/>:<p className="kd-loading" role="status">
      {error?<>观测包读取失败。<button type="button" onClick={retry}>重试</button></>:'正在读取像元、飞轮转速和滚转误差…'}
    </p>}
    <footer className="kd-end">
      <a href="#/knowledge?read=lesson%2Fwheel-authority">少一只轮，哪些力矩还能分配？ <ArrowUpRight size={15}/></a>
      <a href="#/vehicles?model=kepler&part=focal-plane">查看开普勒焦面 <ArrowUpRight size={15}/></a>
      <a href="#/research?view=tess">在 TESS 上逐格选孔径 <ArrowUpRight size={15}/></a>
    </footer>
  </article>
}
