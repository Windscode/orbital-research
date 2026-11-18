import {useState} from 'react';
import {ArrowRight,ArrowUpRight,BookOpen,Box,Database,Expand,Layers3,Search} from 'lucide-react';
import {assetUrl} from './assetUrl';
import {mediaItems} from './media';
import {useMediaViewer} from './VisualMedia';

const scene=assetUrl('/data/landsat7-delta/'), landsat='#/research?view=data&case=landsat7';
const exhibits=[
  {id:'east',name:'东侧条带',missing:'39.82%',position:'114.264° E · 22.754° N'},
  {id:'center',name:'近中线',missing:'0.03%',position:'113.432° E · 22.769° N'}
];
const paths=[
  {title:'知识与方法',description:'按问题找笔记，或沿知识图谱阅读',href:'#/knowledge',Icon:BookOpen},
  {title:'工程工具',description:'查询输入、输出和使用实例',href:'#/resources',Icon:Layers3},
  {title:'飞行器档案',description:'查构型，拆解三维部件',href:'#/vehicles',Icon:Box},
  {title:'情报来源',description:'任务机构、研究论文与数据发布',href:'#/intelligence?view=sources',Icon:Database}
];

function FeaturedScene(){
  const [selected,setSelected]=useState(0),sample=exhibits[selected];
  return <section className="journal17-cover">
    <div className="journal17-intro"><span className="journal17-label">轨研 ORBITAL · 个人研究站</span>
      <h1>航天工程<br/><em>与仿真研究</em></h1>
      <p>记录 AerospaceSimUE 的开发，研究飞行器的设计，也动手读任务留下的观测文件。</p>
      <div className="journal17-main-links"><a href="#/project">个人项目 <ArrowUpRight size={17}/></a><a href="#/research">研究专题 <ArrowRight size={16}/></a></div>
      <div className="journal17-new"><small>最新工程记录</small><a href="#/project?section=thermal-memory">七件材料的温度场，内存用在了哪里？<ArrowUpRight size={16}/></a><p>同一份网格，六次运行。从分配失败到写出 584 万个温度自由度的初值。</p></div>
    </div>
    <div className="journal17-feature"><header><span>本期观察</span><span>LANDSAT 7 / ETM+</span></header>
      <div className="journal17-plates">
        <figure className="journal17-locator"><div><img src={scene+'scene.webp'} alt="珠江三角洲的 Landsat 全景与当前窗口的位置" width="775" height="702"/><i style={{left:((sample.id==='east'?6250:3400)/7751*100)+'%',top:(4600/7021*100)+'%'}}/></div><figcaption>整景定位 · WRS 122 / 044</figcaption></figure>
        <figure className="journal17-detail"><div><img src={scene+sample.id+'.webp'} alt={sample.name+'的真实三波段合成；黑带处缺少扫描数据'} width="384" height="384" fetchPriority="high"/><span>缺测 {sample.missing}</span></div><figcaption>{sample.position}</figcaption></figure>
      </div>
      <div className="journal17-story"><div className="journal17-switch" role="group" aria-label="对比珠江三角洲的两个窗口">{exhibits.map((v,i)=><button key={v.id} aria-pressed={i===selected} onClick={()=>setSelected(i)}>{v.name}</button>)}</div>
        <h2><a href={landsat+'&window='+sample.id}>这幅卫星影像，为什么有黑带？</a></h2><p>同一天拍摄，相同的取样面积。切换两个窗口，再到原文件中检查每个像元。</p>
        <a className="journal17-story-link" href={landsat+'&window='+sample.id}>打开影像阅片台 <ArrowUpRight size={17}/></a></div>
      <footer><span>USGS / Landsat · 2006.12.20</span><span>地表反射率合成</span></footer>
    </div>
  </section>;
}

export default function HomePage({briefings,onSearch}:{briefings:{id:string;date:string;title:string}[];onSearch:()=>void}){
  const openMedia=useMediaViewer();
  const gallery=['clipper-array-deployed','euclid-modules-2022','viking-lander-components'].map(id=>mediaItems.find(m=>m.id===id)).filter(m=>!!m);
  return <div className="home-v16 journal17"><FeaturedScene/>
    <nav className="home16-paths" aria-label="选择研究入口">{paths.map(({title,description,href,Icon})=><a href={href} key={href}><Icon size={22} strokeWidth={1.4}/><div><strong>{title}</strong><span>{description}</span></div><ArrowUpRight size={15}/></a>)}</nav>
    <section className="journal17-desk"><header><h2>工程手记与观测档案</h2><button onClick={onSearch}><Search size={16}/>站内检索</button></header>
      <div className="journal17-spreads">
        <article className="journal17-hubble"><a href="#/vehicles?read=vehicle%2Fhubble"><div className="journal17-hubble-image"><img src={assetUrl('/images/archive/hubble-m100-wfpc-1993.jpg')} alt="两次观测同一片 M100 星系核，维修后的图像可分辨星团与尘埃带" loading="lazy"/><small>M100 · NASA / STScI</small></div><div><small>型号档案 · Hubble</small><h3>维修怎样改变了哈勃的光路</h3><p>从相机舱和轴向仪器舱的两条更换记录，回到同一天体维修前后的观测图像。</p><b>阅读档案与维修对照 <ArrowUpRight size={14}/></b></div></a></article>
        <article><small>数据档案 · Swift XRT</small><h3><a href="#/intelligence?read=briefing%2Fswift-science-mission-end-2026">近 16 小时的余辉观测，实际曝光多久？</a></h3><p>用 GRB 050315 的两份 FITS 比较整视场事件与源区光变，查看曝光空档和修正后的计数率。</p><a className="journal17-text-link" href="#/intelligence?read=briefing%2Fswift-science-mission-end-2026">查看真实观测包 <ArrowUpRight size={15}/></a></article>
        <article><small>系统设计 · Europa Clipper</small><h3><a href="#/research?view=mission">探测木卫二，为什么要绕木星飞？</a></h3><p>按科学问题选择仪器，在装配照片上看太阳翼的展开与收拢，核对辐射环境对任务设计的影响。</p><a className="journal17-text-link" href="#/research?view=mission">阅读任务专题 <ArrowUpRight size={15}/></a></article>
      </div></section>
    <div className="journal17-lower"><section><header><h2>研究情报</h2><a href="#/intelligence">全部情报 <ArrowRight size={14}/></a></header>
      {briefings.map(b=><a className="journal17-row" key={b.id} href={'#/intelligence?read=briefing%2F'+b.id}><time>{b.date.replaceAll('-','.')}</time><strong>{b.title}</strong><ArrowUpRight size={15}/></a>)}</section>
      <section><header><h2>数据与实验</h2><a href="#/research">研究索引 <ArrowRight size={14}/></a></header>
        {[['原始观测','Galileo 木星大气的压力与温度','#/research?view=data&case=galileo-asi'],['轨道实验','比较轨道与地面轨迹','#/lab'],['模型检验','检查数值积分的位置误差','#/lab?experiment=numerical']].map(([tag,title,href])=><a className="journal17-row" key={href} href={href}><span>{tag}</span><strong>{title}</strong><ArrowUpRight size={15}/></a>)}</section></div>
    <section className="home16-images"><header className="home16-section-heading"><div><h2>装配现场与仪器图</h2></div><a href="#/images">影像图鉴<ArrowUpRight size={16}/></a></header><div>{gallery.map(m=><button key={m.id} onClick={()=>openMedia(m,gallery)}><div><img src={m.src} alt={m.alt} loading="lazy"/></div><h3>{m.title}<Expand size={15}/></h3><p>{m.credit} · {m.kind}</p></button>)}</div></section>
  </div>;
}
