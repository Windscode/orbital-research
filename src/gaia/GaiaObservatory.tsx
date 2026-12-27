import {useEffect, useMemo, useState} from 'react'
import {ArrowUpRight, Check, ChevronDown, ChevronRight, Copy, Download, RotateCcw} from 'lucide-react'
import {onAddress} from '../research/routes'
import {publicData, usePublicData} from '../usePublicData'
import {assetUrl} from '../assetUrl'
import {Clock, SensorMap, Sequence, type Inspect} from './Sensors'
import {
  address, calendar, compare, decode, estimate, first, median, pairs, readAddress, sample, selection,
  stamp, viewName, type Current, type Dataset, type Pair, type Position, type Rule,
} from './transits'
import type {View} from './instrument'
import './gaia.css'

const path='/data/gaia/transits.json'
const resource=publicData<Dataset>(path)
const mission='https://arxiv.org/pdf/1609.04153'
const dpac='https://gea.esac.esa.int/archive/documentation/GDR4/'
const epoch=dpac+'Gaia_archive/chap_datamodel/sec_dm_astrometry/ssec_dm_epoch_astrometry.html'
const match=dpac+'Catalogue_consolidation/chap_cu9dr3xm/sec_cu9dr3xm_table_generation/'
const plate='https://www.pure.ed.ac.uk/ws/portalfiles/portal/29477280/aa28990_16.pdf#page=3'
const refs='https://dms.cosmos.esa.int/COSMOS/doc_fetch.php?id=358698#page=50'
const pluto='#/research?view=pluto&tool=stars'
const subject='#/vehicles?read=vehicle%2Fgaia'
const vehicle='#/vehicles?model=gaia&part=focal-plane'
const active=()=>new URLSearchParams(location.hash.split('?')[1]).get('view')==='gaia'
const seconds=(value:number,digits=3)=>value.toLocaleString('en-US',{
  maximumFractionDigits:digits,minimumFractionDigits:digits,
})
const signed=(v:number)=>String(v>=0?'+':'−')+seconds(Math.abs(v))
const phase=(view:View)=>view===1?'前视 → 后视':'后视 → 前视'
const turn=(view:View)=>view===1?106.5:253.5
const rules:Record<Rule,string>={nominal:'整 6 小时',flight:'在轨转速',aligned:'加调试期角差'}
const explanation:Record<Rule,string>={
  nominal:'按一圈 21,600 秒、每秒 60 角秒匀速扫过。',
  flight:'采用任务论文的飞行自旋速率 59.9605″/s，保持 106.5° 基本角。',
  aligned:'在飞行速率上采用调试期测得的 +1.3″ 基本角差，后视转回前视的弧长相应减小。',
}
type Study=Inspect & {data:Dataset;summary:ReturnType<typeof sample>}

// Polar schematic of one star carried by the spacecraft spin from the
// preceding to the following direction (or vice versa). No inertial attitude.
function SightLines({current}:Pick<Inspect,'current'>){
  const {info,a,pair}=current
  const from=decode(a[0]).view
  const x=80*Math.sin(53.25*Math.PI/180),y=-80*Math.cos(53.25*Math.PI/180)
  const firstHalf=from===1
  return <svg className="go-view" viewBox="-142 -112 284 212" role="img"
    aria-label={'标称基本角 106.5 度，当前 '+viewName(info.view)}>
    <circle r="80" fill="none" stroke="#3c5566" strokeDasharray="2 4"/>
    {Array.from({length:36},(_,j)=>
      <line key={j} x1="0" x2="0" y1="-84" y2={j%3?-88:-92}
        transform={'rotate('+j*10+')'} stroke={j%3?'#425869':'#688597'}/>)}
    {pair&&<path d={firstHalf?`M${-x},${y}A80 80 0 0 1 ${x},${y}`:`M${x},${y}A80 80 0 1 1 ${-x},${y}`}
      fill="none" stroke="#f3af69" strokeWidth="2.4"/>}
    {pair&&<path d="M-6 -85 6 -80 -6 -75Z" transform={'rotate('+(firstHalf?0:180)+')'} fill="#f3af69"/>}
    {[1,2].map(i=>{
      const side=i===1?-1:1,X=x*side,colour=i===info.view?'#ffb579':'#8fb9c9'
      return <g key={i} fill={colour}>
        <path d={`M0 0L${X} ${y}`} stroke={colour} strokeWidth="2"/>
        <circle cx={X} cy={y} r={i===info.view?6:4}/>
        <text x={side*105} y={y+4} textAnchor="middle" fontSize="14">{i===1?'前视':'后视'}</text>
      </g>
    })}
    <circle r="18" fill="#233e4d" stroke="#a7c4d0"/>
    <path d="M-11 -5H11M-11 5H11M-5 -11V11M5 -11V11" stroke="#bdd0d6" strokeWidth="2"/>
    <text y="-38" textAnchor="middle" fontSize="15" fill="#f2eee1">106.5°</text>
    <text y="49" textAnchor="middle" fontSize="15" fill="#bdd0d6">253.5°</text>
  </svg>
}

function Selector({current,change,data}:Study) {
  const {star,a,index}=current
  const selectStar=(dr4:string)=>{
    const s=data.stars.find(x=>x.dr4===dr4)!
    const preview=pairs(s).find(p=>p.view===1)
    change({transit:(preview?.a||s.passes[0])[0],pass:0})
  }
  function quick(view:View) {
    const options=pairs(star).filter(p=>p.view===view)
    const match=options.find(p=>stamp(p.a)>=stamp(a))||options[0]
    if(match)change({transit:match.a[0],pass:0})
  }
  return <section className="go-selector">
    <label>参考星 · DR3
      <span><select value={star.dr4} onChange={e=>selectStar(e.target.value)}>
        {data.stars.map((s,i)=><option value={s.dr4} key={s.dr4}>
          {i+1}　G {s.mag.toFixed(2)}　·　{s.dr3}
        </option>)}
      </select><ChevronDown/></span>
    </label>
    <label>起始过境 · AF1 时刻（TCB）
      <span><select value={a[0]} onChange={e=>change({transit:e.target.value,pass:0})}>
        {star.passes.map((t,i)=>{
          const pair=compare(t,star.passes[i+1]),v=decode(t[0]).view
          return <option value={t[0]} key={t[0]}>{calendar(stamp(t))}　{pair?phase(v):viewName(v)+'单次'}</option>
        })}
      </select><ChevronDown/></span>
    </label>
    <div className="go-shortcuts">
      <span>第 {index+1} / {star.passes.length} 次</span>
      <div>
        <button onClick={()=>quick(1)}>找短弧</button>
        <button onClick={()=>quick(2)}>找长弧</button>
        <button onClick={()=>change(first)} aria-label="恢复初始算例" title="恢复初始算例"><RotateCcw/></button>
      </div>
    </div>
  </section>
}

function Passes({current,change}:Inspect) {
  const {a,pair,state}=current
  return <aside className="go-passes">
    <header><span>01　/　视场切换</span><b>{pair?phase(pair.view):'单次过境'}</b></header>
    <div className="go-orbit">
      <SightLines current={current}/>
      <div>
        {pair?<><span>两次 AF1 实测相隔</span>
          <strong>{seconds(pair.seconds)} <small>s</small></strong>
          <p>{seconds(pair.seconds/60,4)} 分钟</p></>:<p>相邻记录中未找到符合间隔条件的另一视场。可在上方寻找短弧或长弧。</p>}
      </div>
    </div>
    <div className="go-toggle" role="group" aria-label="选择要在焦面上重放的过境">
      {(pair?[a,pair.b]:[a]).map((t,i)=>{
        const {view,row}=decode(t[0])
        return <button key={t[0]} onClick={()=>change({pass:i===0?0:1})} aria-pressed={state.pass===i}>
          <span>{viewName(view)} · 第 {row} 行</span>
          <time>{calendar(stamp(t),true)} TCB</time>
          <ChevronRight/>
        </button>
      })}
    </div>
    <p className="go-hint">时刻取 AF1 的曝光中心。切换过境，查看同一颗星如何经过不同的器件。</p>
  </aside>
}

function Reference({current,change,summary}:Study){
  const {state,pair}=current
  const view=decode(current.a[0]).view
  const group=summary.groups.filter(g=>g.view===view)
  const middle=median(group.map(p=>p.seconds))
  const baseline=estimate(view,state.rule)
  const error=(pair?.seconds??middle)-baseline
  return <section className="go-compare">
    <div className="go-strip">
      <div><small>03　/　跨视场校验</small><h2>自旋一圈恰好是六小时吗？</h2></div>
      <div className="go-rules" role="group" aria-label="比较自旋速率和基本角">
        {(Object.keys(rules) as Rule[]).map(key=><button key={key} aria-pressed={state.rule===key}
          onClick={()=>change({rule:key})}>{rules[key]}</button>)}
      </div>
    </div>
    <div className="go-compare-body">
      <div>
        <p>{explanation[state.rule]}</p>
        <div className="go-formula">
          <div><span>{turn(view)}° 弧段估计值</span><strong>{seconds(baseline)} <small>s</small></strong></div>
          <div><span>{pair?'所选实测':'样本中位数'}减估计</span><strong>{signed(error)} <small>s</small></strong></div>
        </div>
        <p>样本中 {phase(view)} 的 {group.length} 对记录，中位数为 <b>{seconds(middle)} s</b>。只换转速就能解释整六小时估算的大部分偏差。加入调试期角差不保证更接近单次观测。</p>
      </div>
      <Distribution group={group} current={pair} centre={middle} estimate={baseline}/>
    </div>
  </section>
}

function Distribution({group,current,centre,estimate}:{group:Pair[];current?:Pair;centre:number;estimate:number}){
  const low=Math.min(...group.map(p=>p.seconds)),high=Math.max(...group.map(p=>p.seconds))
  const lower=Math.floor(low*5)/5, upper=Math.ceil(high*5)/5
  const bins=Array.from({length:37},()=>0)
  const unit=(t:number)=>(t-lower)/(upper-lower)
  group.forEach(p=>{bins[Math.min(36,Math.floor(unit(p.seconds)*37))]++})
  const top=Math.max(...bins),x=(value:number)=>18+unit(value)*470
  const missing=estimate<lower||estimate>upper
  const line=missing?18:x(estimate)
  return <div className="go-dist">
    <header><b>相邻过境的间隔分布</b><span>{group.length} 对 · 秒</span></header>
    <svg viewBox="0 0 506 151" role="img"
      aria-label={`间隔范围 ${low.toFixed(3)} 到 ${high.toFixed(3)} 秒，中位数 ${centre.toFixed(3)} 秒`}>
      <path d="M18 114H488" stroke="#b8c5c8"/>
      {bins.map((n,i)=>{
        const h=n/top*88
        return <rect key={i} x={19+i*470/37} y={114-h} width={470/37-1.5} height={h} fill="#6096a2">
          <title>{(lower+(upper-lower)*i/37).toFixed(3)} s 起，共 {n} 对</title>
        </rect>
      })}
      <path d={`M${x(centre)} 20V114`} stroke="#133448" strokeWidth="1.8" strokeDasharray="4 3"/>
      {current&&<path d={`M${x(current.seconds)} 14V114`} stroke="#bc4d1b" strokeWidth="3"/>}
      <path d={`M${line-6} 7h12l-6 10Z`} fill="#20374a"/>
      {missing&&<text x="32" y="17" fontSize="15" fill="#20374a">← 估计值在图外</text>}
      <g fontSize="16" fill="#415968">
        <text x="18" y="137">{seconds(lower,1)}</text>
        <text x="488" y="137" textAnchor="end">{seconds(upper,1)}</text>
        <text x="253" y="137" textAnchor="middle">{seconds((lower+upper)/2,1)}</text>
      </g>
    </svg>
    <div>{current&&<span><i/>本组实测</span>}<span>┊ 中位数</span><span>▼ 估计值</span></div>
  </div>
}

function SourceNotes({current,data,summary}:Study) {
  const {star,t,info,focus}=current
  return <section className="go-notes">
    <header className="go-strip">
      <div><small>04　/　数据来路</small><h2>在冥王星旁边找到这颗星</h2></div>
      <a href={pluto}>回到 LORRI 照片 <ArrowUpRight/></a>
    </header>
    <div className="go-notes-grid">
      <div>
        <p>九颗参考星来自新视野号 LORRI 的 72P 照片。照片核验用 DR3，这里按 ESA 邻域表重新查找 DR4 对应源。</p>
        <dl className="go-ids">
          <div><dt>DR3</dt><dd>{star.dr3}</dd></div>
          <div><dt>DR4</dt><dd>{star.dr4}</dd></div>
        </dl>
        <p>自行传播后角距 <b>{star.mas.toFixed(4)} mas</b>，ΔG = {signed(star.dg)} mag。
        {star.rejected.length?<>本星的编号已变。另一个候选源 {star.rejected[0].id} 距原位置 {star.rejected[0].mas.toFixed(2)} mas，未通过匹配。</>:<>这颗星跨版编号相同，仍按位置和星等核对。</>}</p>
      </div>
      <div>
        <p>从当前 64 位过境编号解出第 {info.view} 视场和第 {info.row} 行。AF1 参考采集像元为 {info.pixel}，它和逐片的窗口中心采用不同定义。</p>
        <dl className="go-ids">
          <div><dt>transit_id</dt><dd>{t[0]}</dd></div>
          <div><dt>TCB / ns</dt><dd>{focus.valid?String(focus.tcb):'此槽未采用'}</dd></div>
        </dl>
        <p>表中时标为 {focus.name} 相对 J2010.0 的纳秒数。运算先用整数相减，再换算为秒。日历保留 TCB，未加光行时改正。</p>
      </div>
    </div>
    <details>
      <summary>复核筛选条件与测量边界 <ChevronDown/></summary>
      <div className="go-reading">
        <p><b>样本选择。</b>按 <a href={match}>ESA 跨版匹配规则</a>，传播后距离须小于 60 mas，DR4 减 DR3 的 G 星等差在 −0.25 到 +0.35 之间。九颗星均只有一个 probable_match 标记为真的候选。每颗星按 AF1 时刻排序，得到 {summary.total} 次过境。只比较同星的相邻记录，要求视场不同，且与 6 小时近似的预期间隔相差不超过 60 秒。搜索窗是本站的筛选条件，不能由此推断天空覆盖率。</p>
        <p><b>逐片时标。</b><a href={epoch}>DR4 历元天体测量表</a>提供 SM 和 AF1–AF9 的曝光中心时间。第四行没有 AF9，文档将该槽记为空。下载的 CSV 中 {summary.fourth} 次第四行过境的第十槽均有数值，但处理码低四位为 6，沿扫描解未采用。这里按器件布局剔除该槽，再按 ccd_proc_flags 的低四位等于 0 筛出 {summary.ipd} 次成功拟合。其中 {summary.used} 次用于沿扫描测角解。相邻 AF 同门中位数只比较同一次过境中两片都被沿扫描解采用的 {summary.commonCount} 对记录。</p>
        <p><b>焦面位置。</b><a href={plate}>Crowley 等图 1</a> 提供器件的相对位置。按 <a href={refs}>DPAC 第 7 版焦面坐标</a> 将原点放在 AF7 第四行的第 220 与 221 线之间。沿扫描标点按门控的有效行数估算，跨扫描位置按 μ 距中点 996.5 的差乘 30 μm。μ 是整像元窗口中心。图上连线只指示过境顺序，不代表测得的连续星迹。点位表不含 BP、RP 与 RVS 的曝光记录。</p>
        <p><b>转速与误差。</b><a href={mission+'#page=6'}>任务论文 §3.1</a> 给出标称和飞行转速，另有调试期的基本角测量。实测用两次 AF1 的 obs_time_tcb 之差，包含门控和焦面位置影响。固定角速率近似省略了自旋轴进动、光学标定、姿态与基本角的时间变化，单对过境不能反演精密自旋速率。</p>
        <p>数据来自 ESA Gaia 与 DPAC，解编号 {data.solution}。<a href="https://www.cosmos.esa.int/web/gaia/dpac/consortium">DPAC 任务团队</a> · <a href={subject}>盖亚任务档案</a> · <a href="#/resources?bench=gaia-archive">星表查询</a></p>
      </div>
    </details>
    <footer>
      <a href={data.cross}>跨版邻域表 <ArrowUpRight/></a>
      <a href={data.epochs}>ESA 原始 CSV <ArrowUpRight/></a>
      <a download href={assetUrl(path)}>本站快照 <Download/></a>
      <a download href={assetUrl('/repro/gaia_transits.py')}>时序复算 <Download/></a>
      <a download href={assetUrl('/repro/gaia_fpa.py')}>焦面复核 <Download/></a>
    </footer>
  </section>
}

function Reader({data}:{data:Dataset}) {
  const [position,set]=useState(()=>readAddress(data,location.hash))
  const [copied,status]=useState('')
  const summary=useMemo(()=>sample(data),[data])
  const current=selection(data,position)
  const {state,info,focus,t}=current
  useEffect(()=>onAddress(()=>{
    if(active()){set(readAddress(data,location.hash));status('')}
  }),[data])
  function change(patch:Partial<Position>) {
    if(!active())return
    const p=selection(data,{...state,...patch}).state
    history.replaceState(history.state,'',address(p,location.hash))
    status('')
    set(p)
  }
  const link=new URL(address(state),location.href).href
  async function copy(){
    try{await navigator.clipboard.writeText(link);status('ok')}
    catch{status('select')}
  }
  const context={data,current,change,summary}
  return <>
    <header className="go-title">
      <div><small>GAIA / DR4　·　双视场测量</small>
      <h1>一颗星，两次过境</h1>
      <p>从冥王星照片里的九颗参考星出发，在 {summary.total} 次真实过境中追踪同一束星光。</p></div>
      <div>
        <a href={vehicle}>三维焦面 <ArrowUpRight/></a>
        <button onClick={copy}>{copied==='ok'?<><Check/>已复制</>:<><Copy/>复制视图</>}</button>
      </div>
    </header>
    {copied==='select'&&<input className="go-copy" aria-label="复制当前视图链接" value={link} readOnly onFocus={e=>e.currentTarget.select()}/>}
    <Selector {...context}/>
    <div className="go-work">
      <Passes {...context}/>
      <section className="go-mosaic">
        <header><span>02　/　共用焦面 · 106 CCD</span>
          <b>{focus.name}　{focus.valid?'+'+focus.seconds.toFixed(3)+' s':'未定位'}</b>
        </header>
        <SensorMap current={current}/>
      </section>
      <Sequence key={t[0]} {...context}/>
    </div>
    <Clock {...context} medianTime={summary.commonMedian}/>
    <Reference {...context}/>
    <SourceNotes {...context}/>
  </>
}
export default function GaiaObservatory(){
  const {data,error,retry}=usePublicData(resource)
  return <article className="go-page">
    {data?<Reader data={data}/>:<p role="status" className="go-wait">
      {error?<>暂时无法读取盖亚观测数据。<button onClick={retry}>重试</button></>:'读取盖亚逐片时标…'}
    </p>}
  </article>
}
