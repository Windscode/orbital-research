import {useDeferredValue,useEffect,useMemo,useState} from 'react'
import {ArrowUpRight,Check,ChevronDown,Copy,Download,RotateCcw} from 'lucide-react'
import {assetUrl} from '../assetUrl'
import {cachedResource} from '../cachedResource'
import {onAddress} from '../research/routes'
import {usePublicData} from '../usePublicData'
import {address,compare,csv,equatorial,kernel,limit,match,minutes,names,native,reading as actual,select,state,unpack} from './beams'
import type {Comparison,Dataset,Field,Meta,Selected,State} from './beams'
import {Plates,Profile,Scatter} from './Maps'
import {hfi857} from './rimo.json'
import './submm.css'

const path=(field:Field,ext:string)=>assetUrl('/data/submm/'+field+'.'+ext)
const resource=(field:Field)=>cachedResource<Dataset>(async()=>{
  const read=async(ext:string)=>{
    const r=await fetch(path(field,ext))
    if(!r.ok)throw new Error(String(r.status))
    return r
  }
  const [meta,binary]=await Promise.all([
    read('json').then(x=>x.json() as Promise<Meta>),read('bin').then(x=>x.arrayBuffer())])
  if(field!==meta.field)throw new Error('天区和图像不符')
  return unpack(meta,binary)
})
const resources={aquila:resource('aquila'),polaris:resource('polaris')}
const signed=(n:number,k=2)=>actual(n,k,true)
const links={
  hgbs:'https://irsa.ipac.caltech.edu/data/Herschel/HGBS/overview.html',
  hgbsArticle:'https://irsa.ipac.caltech.edu/data/Herschel/HGBS/docs/aa14666-10.pdf',
  aquila:'https://orca.cardiff.ac.uk/id/eprint/85180/1/MG5Konyves_et_al_2015.pdf#page=5',
  planck:'https://irsa.ipac.caltech.edu/data/Planck/release_3/all-sky-maps/',
  hfi:'https://irsa.ipac.caltech.edu/data/Planck/release_3/ancillary-data/HFI_RIMO_R3.00.fits',
  comparison:'https://arxiv.org/pdf/1509.01784',
  spire:'https://irsa.ipac.caltech.edu/data/Herschel/HGBS/images/polaris/polaris-350.fits',
}
type Controls={current:State;change:(s:Partial<State>)=>void}
type Stats={tile:Dataset;sample:Comparison;here:Selected;offset:number}

function BeamControl({current,change}:Controls) {
  const {target,offset,field}=current
  const width=actual(target,1)+'″'
  return <section className="sm-controls">
    <div className="sm-fields" aria-label="天区选择">
      {(['aquila','polaris'] as const).map(f=>
        <button key={f} aria-pressed={field===f} onClick={()=>change({field:f,id:0,offset:f==='aquila'})}>
          {names[f]}</button>)}
    </div>
    <div className="sm-slider">
      <label>赫歇尔目标半高全宽 <output>{width}　/　{minutes(target)}′</output>
        <input type="range" min={native} max={limit} value={target} step={.1} aria-valuetext={width}
          onChange={e=>change({target:Number(e.target.value)})}/>
      </label>
      <div>
        <button onClick={()=>change({target:native})} aria-pressed={target===native}>原始 24.9″</button>
        <button onClick={()=>change({target:match})} aria-pressed={target===match}>匹配 4.64′</button>
        <button onClick={()=>change({target:limit})} aria-pressed={target===limit}>展至 6′</button>
      </div>
    </div>
    <div className="sm-zero">
      {field==='aquila'?<label>
        <input type="checkbox" checked={offset} onChange={e=>change({offset:e.target.checked})}/>
        加回背景
        <span>+94.4 MJy/sr</span>
      </label>:<p>文件未给 POFFSET，保留原图零点。</p>}
      <button title="恢复本天区默认读数" aria-label="恢复本天区默认读数"
        onClick={()=>change({offset:field==='aquila',target:match,id:0})}><RotateCcw size={17}/></button>
    </div>
  </section>
}

function Point({tile,sample,here,offset}:Stats){
  const {ra,dec}=equatorial(tile.meta,here)
  const delta=here.value+offset-here.intensity
  return <section className="sm-point">
    <div>
      <small>普朗克　NESTED / 2048</small>
      <b>#{here.id}</b>
      <p>命中 {here.hits} 次 · √II_COV 为 {actual(Math.sqrt(here.variance),3)} MJy/sr</p>
    </div>
    <div>
      <small>FK5　/　J2000</small>
      <b>{actual(ra,5)}°　{signed(dec,5)}°</b>
      <p>赤经与赤纬，取普朗克像元中心</p>
    </div>
    <div>
      <small>同点差值　/　MJy/sr</small>
      <b>{signed(delta)}</b>
      <p>赫歇尔 {actual(sample.target,1)}″ 减普朗克</p>
    </div>
  </section>
}

function BeamDefinition({change,sample,here,offset,tile}:Stats&Pick<Controls,'change'>){
  const sameArea=Math.sqrt(4*Math.LN2*hfi857.OMEGA_F/Math.PI)
  const options=[
    ['等立体角',hfi857.FWHM],['高斯拟合',hfi857.FWHMGAUS],
  ] as const
  return <div className="sm-definition">
    <h3>为什么同一个波段有两种宽度？</h3>
    <p>普朗克 <a href={links.hfi}>857 GHz 仪器参数表</a>给出波束立体角 {hfi857.OMEGA_F} 平方角分。
      令同峰值圆高斯的积分相等，由 Ω = πθ² / (4 ln 2) 得到 θ ≈ {actual(sameArea,3)}′。
      直接对波束形状拟合高斯则为 {actual(hfi857.FWHMGAUS,3)}′。任选一项，用它展宽赫歇尔图。</p>
    <div className="sm-models">
      {options.map(([name,value])=>{
        const target=Math.round(value*600)/10
        return <button key={name} aria-pressed={sample.target===target}
          onClick={()=>change({target})}>{name} {actual(value,3)}′</button>
      })}
    </div>
    <p>按 0.1″ 步长计算。当前 {actual(sample.target,1)}″，所选位置的差值为 {signed(here.value+offset-here.intensity)} MJy/sr。
      普朗克图始终保持原始采样，圆圈沿用论文的 4.64′ 标尺。
      {tile.meta.field==='polaris'?'在北极星这块天区，改用拟合值后，相关系数与去均值差的均方根都会升高。相关系数对两图之间的正比例缩放不敏感。':
        '这里用两种宽度比较结果对近似方法的敏感程度，不能靠最大相关系数确定真实波束。'}</p>
  </div>
}

function Statistics(props:Stats&Pick<Controls,'change'>){
  const {sample,tile,offset}=props
  const {meta:{field}}=tile
  // Compare like with like. The independent FITS values in metrics are
  // calculated before compression and are retained in Methods for QA.
  const baseline=useMemo(()=>compare(tile,native),[tile])
  const improved=sample.correlation-baseline.correlation
  return <section className="sm-stats">
    <header><h2>放大波束后，哪些差异还在？</h2>
      <small>{sample.rows.length.toLocaleString('zh-CN')} 个像元中心　·　等权重</small></header>
    <dl>
      <div><dt>空间相关系数 r</dt><dd>{actual(sample.correlation,5)}</dd>
        <p>原图 {actual(baseline.correlation,5)}　变化 {signed(improved,5)}</p></div>
      <div><dt>平均差　MJy/sr</dt><dd>{signed(sample.bias+offset,3)}</dd>
        <p>{field==='aquila'?'仅改变背景，平均差会同步平移。':'保留两幅图各自的原始亮度零点。'}</p></div>
      <div><dt>去均值差的均方根　MJy/sr</dt><dd>{actual(sample.scatter,3)}</dd>
        <p>原图 {actual(baseline.scatter,3)}　只计差值的起伏</p></div>
    </dl>
    <p>{field==='aquila'?
      <>试着切换“加回背景”。POFFSET 来自已有的天空背景估计，文件注明尚未加回。它会改变绝对读数，相关系数和去均值后的差异保持不变。</>:
      <>北极星附近的云丝比天鹰座暗。负值反映地图采用的零点和噪声。这里保留全部像元，图中暗部也参与比较。</>}
      {' '}把半高全宽从 4.64′ 调到 6′，观察亮结继续变平时，相关程度如何变化。</p>
    <BeamDefinition {...props}/>
  </section>
}

function exportRows(meta:Meta,sample:Comparison,offset:number){
  const a=document.createElement('a')
  const url=URL.createObjectURL(new Blob([csv(meta,sample,offset)],{type:'text/csv;charset=utf-8'}))
  a.href=url
  a.download=meta.field+'-hfi857-spire350-'+sample.target+'arcsec-'+offset+'.csv'
  a.click()
  window.setTimeout(()=>URL.revokeObjectURL(url),3000)
}

function Methods({tile,sample,offset,pending}:Stats&{pending:boolean}){
  const m=tile.meta
  return <section className="sm-methods">
    <h2>同一波段，两种观测尺度</h2>
    <p>赫歇尔用 3.5 m 主镜和较小的次镜形成约 3.28 m 有效入瞳。普朗克的离轴双反射望远镜使用 1.5 m 设计投影口径。
      SPIRE 的 350 μm 名义上对应 856.55 GHz，与 HFI 的 857 GHz 接近。探测器响应、波段形状与扫描处理也影响最终波束，只凭镜径比无法求出这里的分辨率差。</p>
    <div className="sm-models">
      <a href="#/vehicles?model=herschel&part=secondary">赫歇尔的次镜光阑 <ArrowUpRight/></a>
      <a href="#/vehicles?model=planck&part=focal-plane">普朗克的高频喇叭 <ArrowUpRight/></a>
    </div>
    <details>
      <summary>坐标、卷积与可复现范围 <ChevronDown/></summary>
      <div>
        <p><b>坐标。</b>从 <a href={links.hgbs}>赫歇尔古尔德带巡天</a> 的 350 μm 图取约 1° × 1°，观测编号 {m.spire.obs.join('、')}。
          图像采用 FK5 J2000 正切投影，每格约 10″，方向遵循原图轴，在北天极附近格线会明显偏离经纬方向。普朗克图保留银道坐标 HEALPix 的 NESTED 编号。
          将每个 10″ 栅格中心归入对应天球像元着色。统计时反过来，把天球像元中心投回赫歇尔图上做双线性插值。边界只显示一部分且中心在图外的格子不计。</p>
        <p><b>展宽。</b>按 <a href={links.spire}>北极星图 FITS 的 HISTORY</a>，用 24.9″ 代表两个 350 μm 图的原始半高全宽。
          按 <a href={links.hfi}>PR3 的 HFI_RIMO_R3.00</a> 中 MAP_PARAMS 表，取四舍五入后的 4.64′ 为 857 GHz 等立体角圆高斯近似。
          将两宽度统一为角秒，卷积核 σ 为 √(目标² − 24.9²) / √(8 ln 2)，再除以每格 10″ 得 <b>{actual(kernel(sample.target).sigma,3)} 格</b>。
          横纵两次卷积各保留到 4σ 向上取整，权重和归一。边缘使用额外的 64 格实测天区，最窄卷积会受 10″ 采样间距限制。</p>
        <p><b>单位与偏差。</b><a href={links.planck}>HFI PR3</a> 强度列 I_STOKES 采用 νFν 恒定的光谱约定。MJy/sr 是每球面度百万央斯基。
          √II_COV 只反映 HFI 文件给出的该格强度方差。相邻格有相关性，这些点没有提供同等数量的独立测量。
          本实验计算 Pearson 相关与差值起伏，未拟合背景，未做色修正、局部非圆波束和旁瓣改正。<a href={links.aquila}>天鹰座零点</a>还用到普朗克与 IRAS 数据。
          结果仅用于认识结构和尺度，不能直接解释为绝对定标偏差、尘埃温度或单源总通量。</p>
        <p><b>交叉检查。</b>区块内赫歇尔强度以带符号反双曲正弦量化。含边缘的还原均方根误差为 {actual(m.rmsError,6)} MJy/sr，最大误差为 {actual(m.maxError,5)} MJy/sr。
          使用原始浮点图和 SciPy 独立计算，在 4.64′ 时 r = {actual(m.metrics[1].correlation,7)}。
          选区参考 <a href={links.comparison}>Bertincourt 等的交叉定标研究</a>，这里取更小窗口并使用不同版本地图，未复现论文中的全场增益。</p>
        <p>SPIRE 署名 ESA, Philippe André。Herschel Gould Belt Survey 参见 <a href={links.hgbsArticle}>André 等，2010</a>、
          <a href={links.aquila}>Könyves 等，2015</a> 与 <a href="https://doi.org/10.26131/IRSA72">数据集 DOI 10.26131/IRSA72</a>。
          HFI 署名 ESA, Planck Collaboration。数据由 NASA/IPAC IRSA 提供，本站按
          {' '}<a href="https://www.cosmos.esa.int/web/esdc/terms-and-conditions">ESA 科学档案条款</a>与
          {' '}<a href="https://creativecommons.org/licenses/by-nc/3.0/igo/">CC BY-NC 3.0 IGO</a> 用于非商业教学，裁窗、配色及差值由本站制作。</p>
        <footer>
          <a href={m.spire.url}>HGBS FITS <ArrowUpRight/></a>
          <a href={m.hfi.url}>HFI 全天 FITS · 604 MB <ArrowUpRight/></a>
          <a href={path(m.field,'bin')} download>本站裁片 <Download/></a>
          <a href={path(m.field,'json')} download>校验点与索引 <Download/></a>
          <a href={assetUrl('/repro/submm_beams.py')} download>Python 复算 <Download/></a>
          <a href={assetUrl('/repro/planck_rimo.py')} download>RIMO 参数提取 <Download/></a>
        </footer>
      </div>
    </details>
    <footer><button disabled={pending} onClick={()=>exportRows(m,sample,offset)}><Download/>{pending?'计算中…':'当前同点数据 CSV'}</button>
      <a href={links.comparison}>交叉定标论文 <ArrowUpRight/></a>
      <a href={links.planck}>PR3 星图档案 <ArrowUpRight/></a>
    </footer>
  </section>
}

function Reader({current,change,tile}:Controls&{tile:Dataset}){
  const target=useDeferredValue(current.target)
  const pending=target!==current.target
  const sample=useMemo(()=>compare(tile,target),[tile,target])
  const {rows}=sample
  const {meta:m}=tile
  const offset=current.offset?(m.spire.offset??0):0
  const bright=rows.find(p=>p.id===m.checks[0][0])!
  const here=rows.find(p=>p.id===current.id)??bright
  const pick=(p:Selected)=>change({id:p.id})
  const display={comparison:sample,here,offset,d:tile,pick}
  const stats={tile,sample,here,offset}
  return <>
    <section className="sm-observe">
      <header>
        <div>
          <small role="status">{pending?'计算中…　仍显示 '+actual(target,1)+'″':'观测窗口　/　约 1° × 1°'}</small>
          <h2>{names[m.field]}</h2>
        </div>
        <div className="sm-picks">
          <button onClick={()=>pick(bright)} aria-pressed={here.id===bright.id}>普朗克最亮格</button>
          <button onClick={()=>pick(select(rows,tile,m.sourcePeak[0],m.sourcePeak[1]))}>赫歇尔峰值附近</button>
          <button onClick={()=>pick(rows.find(p=>p.id===m.checks[1][0])!)}>暗区</button>
        </div>
      </header>
      <div aria-busy={pending}>
        <Plates {...display}/>
        <Point {...stats}/>
      </div>
      <p>点选星图或用方向键换点，回车跳到图心附近。三图的十字对准同一天球像元中心，白圈直径表示各图半高全宽。
        {m.field==='aquila'&&offset?' 两幅赫歇尔图均已加回背景。':''}</p>
    </section>
    <div aria-busy={pending}>
      <Statistics {...stats} change={change}/>
      <div className="sm-charts"><Profile {...display}/><Scatter {...display}/></div>
      <Methods {...stats} pending={pending}/>
    </div>
  </>
}

function FieldData(props:Controls){
  const {data,error,retry}=usePublicData(resources[props.current.field])
  if(data&&data.meta.field===props.current.field)return <Reader {...props} tile={data}/>
  return <p className="sm-loading" role="status">{error?<>星图暂时未能读取。<button onClick={retry}>重试</button></>:'读取 350 μm 与 857 GHz 实测星图…'}</p>
}

export default function SubmillimetreStudy(){
  const [current,set]=useState(()=>state(location.hash))
  const [copied,status]=useState('')
  const active=()=>new URLSearchParams(location.hash.split('?')[1]).get('view')==='submm'
  useEffect(()=>onAddress(()=>{if(active()){set(state(location.hash));status('')}}),[])
  const change=(p:Partial<State>)=>{
    if(!active())return
    const next={...current,...p}
    const q=new URLSearchParams(address(next).split('?')[1])
    for(const [k,v] of new URLSearchParams(location.hash.split('?')[1]))
      if(!['field','hp','offset','fwhm','view'].includes(k))q.set(k,v)
    history.replaceState(history.state,'','#/research?'+q)
    status('');set(next)
  }
  const link=new URL(address(current),location.href).href
  const copy=async()=>{
    try{await navigator.clipboard.writeText(link);status('ok')}
    catch{status('select')}
  }
  return <article className="sm-page">
    <header className="sm-intro">
      <div><small>HERSCHEL × PLANCK　/　亚毫米波</small>
        <h1>同一片云，能看清多少细节？</h1>
        <p>把赫歇尔 350 μm 星图逐步展宽，在同一天球位置与普朗克 857 GHz 实测图比较。</p></div>
      <button onClick={copy}>{copied==='ok'?<><Check/>已复制</>:<><Copy/>复制视图</>}</button>
    </header>
    {copied==='select'&&<input className="sm-copy" aria-label="复制视图网址" readOnly value={link}
      onFocus={e=>e.currentTarget.select()}/>}
    <BeamControl current={current} change={change}/>
    <FieldData key={current.field} current={current} change={change}/>
  </article>
}
