import {useEffect,useState} from 'react'
import {ArrowUpRight,Download,ExternalLink,RotateCcw} from 'lucide-react'
import assembly from '../../research/bepi-assembly-v26.json'
import {assetUrl} from '../assetUrl'
import ShapePlate,{jsonFile} from './ShapePlate'
import Sunlight from './Sunlight'
import WingRuler from './WingRuler'
import type {Catalog} from './sections'
import './bepi.css'

function Evidence({catalog}:{catalog:Catalog}){
 const url='data:application/json;charset=utf-8,'+encodeURIComponent(JSON.stringify(assembly,null,2)+'\n')
 return <section className="bc-sources">
   <h2>复算与来源</h2>
   <div className="bc-downloads">
    <a href={assetUrl('/repro/bepi_geometry.py')} download><Download size={16}/>Python 脚本</a>
    <a href={assetUrl('/data/bepi/catalog.json')} download><Download size={16}/>形状清单与校验值</a>
    <a href={url} download="bepi-assembly.json"><Download size={16}/>结构点与姿态矩阵</a>
   </div>
   <ol>
    <li>取 ESA SPICE Service 的运行核清单 <a href={catalog.host+'mk/bc_ops_v434_20261226_002.tm'}>v434 · 2026-12-26 第 2 版</a>。程序核对每份输入的 SHA-256。安装 Python 3.11 以上版本、NumPy、SpiceyPy 和 Shapely 2.1 以上版本，运行 <code>python bepi_geometry.py --cache kernels --output dimensions</code>。</li>
    <li>用 <a href="https://naif.jpl.nasa.gov/pub/naif/toolkit_docs/C/cspice/dskv02_c.html">DSKV02</a> 读出以千米为单位的顶点，乘 1,000 转成米。将每个面片投到所选的两个局部轴，坐标按 0.01 mm 网格取整后求并集，重叠部分只算一次。显示位数用于重复计算，不能视作硬件公差。</li>
    <li>用 <a href="https://naif.jpl.nasa.gov/pub/naif/toolkit_docs/C/cspice/spkpvn_c.html">SPKPVN</a> 读取原生坐标，在 <time dateTime={assembly.utc}>2026 年 8 月 18 日 12:00 UTC</time> 用 <a href="https://naif.jpl.nasa.gov/pub/naif/toolkit_docs/C/cspice/pxform_c.html">PXFORM</a> 和 <a href="https://naif.jpl.nasa.gov/pub/naif/toolkit_docs/C/cspice/spkpos_c.html">SPKPOS</a> 交叉核对转换到 MPO 系的坐标。结构尺寸取同时几何位置，不作光行时改正。</li>
   </ol>
   <details>
    <summary>查看输入文件与 SHA-256 校验值（{Object.keys(catalog.files).length}）</summary>
    <ul>{Object.entries(catalog.files).map(([key,value])=><li key={key}><a href={catalog.host+key} target="_blank" rel="noreferrer">{key} <ExternalLink size={13}/></a><code>{value}</code></li>)}</ul>
   </details>
 </section>
}

function NegativeWing({catalog}:{catalog:Catalog}){
 const left=catalog.parts.find(s=>s.id==='minus')!
 return <section className="bc-check">
  <div>
   <h2>负向翼画在哪一边？</h2>
   <p>换到转移模块 MTM，可以看到另一种容易忽略的差异。按 <a href={catalog.host+'fk/bc_mtm_v12.tf'}>v12 坐标系定义</a>，两片翼的局部 X 正方向平行，负向翼应沿负 X 伸出。</p>
   <p>直接读取 v06 结构核，负向翼远端的局部 X 却为正。连同铰点平移和姿态变换一起计算，它仍落在组合体正 X 一侧。负向形状核的全部顶点则位于负 X 侧。这里保留两种记录，不根据单份文件判定在轨装反或资料错误。</p>
   <dl>
    <div><dt>−652124 · 结构点相对铰点</dt><dd>+{assembly.minus[3][1].toFixed(4)} m</dd></div>
    <div><dt>同一点转到 MPO 系</dt><dd>+{assembly.points['-652124'][0].toFixed(4)} m</dd></div>
    <div><dt>−652013 · 网格局部 X</dt><dd>{left.low[0]} 至 {left.high[0]} m</dd></div>
   </dl>
  </div>
  <figure>
   <img width="1536" height="1024" loading="lazy" src={assetUrl('/images/plates/cruise.webp')} alt="巡航组合体三维示意，转移模块的两片长翼分别向两侧伸出"/>
   <figcaption>本站对称示意取 2 × (1 + 14.0668) = 30.1336 m 的全展宽。两翼使用各自的转角。<a href="https://sci.esa.int/documents/34795/36289/1567260321185-ESA_BR-335_BepiColombo.pdf">BR-335 手册第 5 页</a>另载 30.4 m。</figcaption>
  </figure>
 </section>
}

export default function BepiStudy(){
 const [catalog,setCatalog]=useState<Catalog>()
 const [failed,fail]=useState(false)
 const [attempt,retry]=useState(0)
 useEffect(()=>{
   const req=new AbortController()
   jsonFile<Catalog>('catalog',req.signal).then(data=>{
     if(!req.signal.aborted)setCatalog(data)
   }).catch(()=>{if(!req.signal.aborted)fail(true)})
   return ()=>req.abort()
 },[attempt])
 return <article className="bc-study">
   <header>
     <span>BEPICOLOMBO　/　ESA SPICE　·　形状与结构</span>
     <h1>一片太阳翼有多长？</h1>
     <p>在贝皮科伦坡号的十份部件网格上量外廓，再从结构文件里寻找同一片翼的起点和终点。</p>
   </header>
   {catalog?<><ShapePlate catalog={catalog}/>
    <WingRuler mesh={catalog.parts.find(p=>p.id==='mpo-sa')!}/>
    <NegativeWing catalog={catalog}/>
    <Sunlight/>
    <Evidence catalog={catalog}/>
   </>:<div className="bc-load" role="status">{failed?<><span>部件清单暂时无法读取。</span><button onClick={()=>{fail(false);retry(n=>n+1)}}><RotateCcw size={16}/> 重试</button></>:'正在读取结构清单…'}</div>}
   <nav className="bc-related" aria-label="水星任务相关研究">
    <a href="#/vehicles?model=bepicolombo&assembly=separated">观察分离后的罩内空间 <ArrowUpRight size={17}/></a>
    <a href="#/intelligence?view=missions&mission=bepicolombo">核对入轨和分离时间线 <ArrowUpRight size={17}/></a>
    <a href="#/images?image=europe-bepi-mtm">查阅转移舱照片 <ArrowUpRight size={17}/></a>
    <a href="#/resources?bench=spiceypy">用 SpiceyPy 做几何计算 <ArrowUpRight size={17}/></a>
   </nav>
 </article>
}
