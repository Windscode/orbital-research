import {lazy, Suspense, useState} from 'react'
import {ArrowRight, ArrowUpRight, Box, ChevronRight, Library, Network, Scan, Search, Wrench} from 'lucide-react'
import {assetUrl} from './assetUrl'
import LunarCover from './lunar/LunarCover'
import './front.css'

const ObservationArchive = lazy(()=>import('./ObservationArchive'))
type Props = { briefings:{id:string;date:string;title:string}[];onSearch:()=>void;archive:boolean }
type Feature = [href:string,photo:string,credit:string,tag:string,title:string,detail:string]
const collections: {title:string; items:Feature[]}[] = [
  {title:'本期',items:[
    ['project?section=lunar-eclipse&band=red','/images/observations-v28/eclipse.svg','轨研计算 · LROC / NAIF / LASP','BLUE GHOST  ·  08:55 UTC','在月球上看日食','露出 22.23% 的日面，能收到多少光？从危海着陆点看地球的边缘掠过太阳。'],
    ['research?view=momag&row=356','/images/observations-v28/momag.svg','轨研绘制 · 天问一号 / MAVEN','TW-1  ×  MAVEN','磁场转向的那一秒','火星两处同时观测，磁针却指向不同方向。用两台磁强计的时间戳重新配对。'],
    ['research?view=k2-drift&lc=108593','/images/observations-v28/k2.svg','轨研绘制 · NASA / Kepler / MAST','K2  ·  LC 108593','两颗星，两个测光孔径','换一圈像元，比较两颗星的像移方向。再读飞轮转速和相机姿态，查找漂移的来源。'],
  ]},
  {title:'任务观测',items:[
    ['home?edition=saturn','/images/saturn-v25/jewel.webp','NASA / JPL-Caltech / SSI / Cornell','CASSINI  ·  RSS','穿过土星环的电波','用两个频段的接收功率，辨认 B 环深处的噪声门限。'],
    ['home?edition=soho','/data/soho-recovery/42089368.webp','SOHO / ESA & NASA · EIT 304 Å','SOHO  ·  EIT','失联后的第一批太阳影像','比对五份极紫外曝光，找回日冕和相机留下的空白。'],
    ['home?edition=bennu','/images/bennu-v24/samcam-070.webp','NASA / Goddard / University of Arizona','OSIRIS-REx  ·  SAMCAM','贝努采样，触地前后','沿相机的曝光序列观察碎石移动，逐点读取标定像元。'],
  ]},
  {title:'计算实验',items:[
    ['research?view=data','/images/instruments/mro-groundtrack.webp','本站绘制 · Horizons / NAIF / USGS','MRO  ·  ORBIT','火星轨道能预报多远','从同一个初态开始积分，用 289 组星历逐项复核误差。'],
    ['research?view=data&case=naca0012','/images/instruments/su2-mach.webp','SU2 马赫数图版 · 实验使用 NASA TMR 压力数据','NACA 0012  ·  CFD','压力积分与气动力','沿翼面把压力还原成力，比较三个迎角下的积分结果。'],
    ['lab?experiment=light-time','/images/editorial-v23/goldstone-dss14.webp','NASA / JPL-Caltech','VOYAGER 1  ·  DSN','一光日的距离','从地心接收时刻回算起点，比较同刻距离与信号实际行程。'],
  ]},
  {title:'工程实践',items:[
    ['project?section=swing-inertia','/data/project-swing/experiment.webp','Gabl 等 / University of Edinburgh','AEROSPACESIMUE  ·  惯量','摆架的六次自由振荡','把模型的质量属性和公开试验的周期、惯量逐一配对。'],
    ['resources?bench=jpl-vicar','/data/software-v25/iss-iof.webp','NASA / JPL / PDS','VICAR  ·  标定','一张底片，两种读数','对照卡西尼的原始计数和标定后的辐亮度因子。'],
    ['vehicles?exhibit=scale','/images/bennu-v24/osiris-rex-array-test.webp','NASA / OSIRIS-REx','SOLAR ARRAY  ·  构型','太阳翼展开后有多宽？','从包装尺寸到展开跨度，先确定量的是哪两个端点。'],
  ]},
]
function FeatureShelf(){
  const [index,pick]=useState(0)
  return <section className="front-features" aria-labelledby="front-heading">
    <header>
      <h2 id="front-heading">研究精选</h2>
      <div role="group" aria-label="切换研究精选">
        {collections.map((c,i)=><button key={c.title} onClick={()=>pick(i)} aria-pressed={i===index}>{c.title}</button>)}
      </div>
      <a href="#/research">全部专题 <ArrowRight size={17}/></a>
    </header>
    <div className="front-film">
      {collections[index].items.map(([href,src,credit,tag,title,detail])=><a key={href} href={'#/'+href}>
        <figure><img src={assetUrl(src)} alt="" loading="lazy"/><figcaption>{credit}</figcaption></figure>
        <span>{tag}</span><h3>{title} <ArrowUpRight size={19}/></h3><p>{detail}</p>
      </a>)}
    </div>
  </section>
}

const atlasLinks = [
  {name:'知识图谱',detail:'按先修知识、学科耦合和验证方法浏览',href:'knowledge?view=graph',Icon:Network},
  {name:'飞行器档案',detail:'对照任务实拍、三维部件和公开尺寸',href:'vehicles',Icon:Box},
  {name:'工具与数据',detail:'从工程问题查找软件与原始文件',href:'resources',Icon:Wrench},
  {name:'影像图鉴',detail:'放大细节，查看拍摄条件与图像出处',href:'images',Icon:Scan},
  {name:'来源库',detail:'追踪机构发布、论文与数据产品',href:'intelligence?view=sources',Icon:Library},
]
export default function HomePage({archive,briefings,onSearch}:Props){
  if(archive) return <Suspense fallback={<p role="status" className="issue-loading">正在打开观测专刊…</p>}>
    <ObservationArchive briefings={briefings} onSearch={onSearch}/>
  </Suspense>
  return <div className="mission-home">
    <LunarCover/>
    <FeatureShelf/>
    <section className="front-engineering">
      <div className="front-project">
        <div>
          <small>个人工程项目 <i/> C++20 & UE5</small>
          <h2>AerospaceSimUE</h2>
          <p>采样了八次，地面为什么只收到七条？沿着装配、仿真时钟和回传记录，检查哪一步改变了试验结果。</p>
          <a href="#/project">查阅项目 <ArrowUpRight size={17}/></a>
        </div>
        <a href="#/project?section=reception" aria-label="在合成地形上对照两次接收"><img className="rs-scene" loading="lazy" width="900" height="430" alt="" src={assetUrl('/images/observations-v28/relay.svg')}/><span>地面接收 · 合成试验 <ArrowUpRight size={15}/></span></a>
      </div>
    </section>
    <div className="front-journal">
      <section><header><h2>研究情报</h2><a href="#/intelligence">全部情报 <ArrowRight size={17}/></a></header>
        {briefings.map(b=><a href={'#/intelligence?read=briefing%2F'+b.id} key={b.id}>
          <time dateTime={b.date}>{b.date.replaceAll('-','.')}</time><h3>{b.title}</h3><ArrowUpRight size={19}/>
        </a>)}
      </section>
      <section><header><h2>研究索引</h2><button onClick={onSearch}><Search size={16}/> 搜索全站</button></header>
        {atlasLinks.map(({name,detail,href,Icon})=><a href={'#/'+href} key={name}>
          <Icon size={20}/><strong>{name}</strong><span>{detail}</span><ChevronRight size={16}/>
        </a>)}
      </section>
    </div>
  </div>
}
