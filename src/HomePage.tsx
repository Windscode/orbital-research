import {useState} from 'react';
import {ArrowRight,ArrowUpRight,BookOpen,Box,Database,Expand,Layers3,Search} from 'lucide-react';
import './observatory-home.css';
import {weatherHref} from './spaceWeather';
import {assetUrl} from './assetUrl';
import {mediaItems} from './media';
import {useMediaViewer} from './VisualMedia';

const paths=[
  {title:'知识与方法',description:'按问题找笔记，或沿知识图谱阅读',href:'#/knowledge',Icon:BookOpen},
  {title:'工程工具',description:'查询输入、输出和使用实例',href:'#/resources',Icon:Layers3},
  {title:'飞行器档案',description:'查构型，拆解三维部件',href:'#/vehicles',Icon:Box},
  {title:'情报来源',description:'任务机构、研究论文与数据发布',href:'#/intelligence?view=sources',Icon:Database}
];

const coverDays=[
  {day:'2024-05-14' as const,stamp:'05.14',label:'太阳耀斑',readout:'8.565 × 10⁻⁴ W/m²',note:'16:51 UTC，GOES-18 记录到全天最高的一分钟平均辐照度。'},
  {day:'2024-05-11' as const,stamp:'05.11',label:'地磁暴',readout:'Kp 9o',note:'00:00–03:00 UTC，地面台站给出行星地磁指数的最高一级。'}
];
function ObservationCover(){
 const [index,setIndex]=useState(0),entry=coverDays[index];
 return <section className="sun-cover"><div className="sun-feature">
   <div className="sun-disc"><img src={assetUrl('/data/space-weather/sdo-may14-flare.webp')} alt="NASA 太阳动力学天文台记录的整轮太阳，右缘亮起耀斑" width="1660" height="1660" fetchPriority="high"/></div>
   <div className="sun-cover-copy"><span className="sun-masthead">轨研 <i/> 航天仿真研究手记</span><h1>五月的耀斑<br/><em>与地磁暴</em></h1><p>2024 年 5 月，GOES-18 记录下日面的 X 射线突增。那一分钟，地球的磁场也在剧烈扰动吗？把两份观测调到同一时刻。</p><a className="sun-cover-cta" href={weatherHref(entry.day)}>打开观测日对照 <ArrowUpRight size={17}/></a></div>
   <a className="sun-credit" href="https://science.nasa.gov/blogs/solar-cycle-25/2024/05/14/strong-solar-flare-erupts-from-sun-15/" target="_blank" rel="noreferrer">NASA / SDO <span>2024.05.14 · 极紫外合成</span><ArrowUpRight size={12}/></a>
  </div><div className="sun-reader"><div className="sun-picks" role="group" aria-label="选择封面观测记录">{coverDays.map((item,i)=><button key={item.day} aria-pressed={i===index} onClick={()=>setIndex(i)}><b>{item.stamp}</b><span>{item.label}</span></button>)}</div><div className="sun-reading" aria-live="polite"><strong>{entry.readout}</strong><span>{entry.note}</span></div><a className="sun-entry-link" href={weatherHref(entry.day)} aria-label={'查看'+entry.label+'记录'}><ArrowRight size={20}/></a></div></section>;
}
const desk=[
 {href:'#/vehicles?read=vehicle%2Fviking-1-lander',label:'飞行器档案 / Viking 1',title:'维京一号着陆后的第一幅画面',body:'脚垫、碎石和最后一列缺数。从着陆器传回的两份相机记录里选一个像素，查看它的原始灰度。',image:'/images/archive/viking-12a001.png',alt:'维京一号刚着陆时拍到的火星近景与机身脚垫',credit:'NASA / Viking Lander Imaging Team',kind:'viking'},
 {href:'#/resources?task=mars-seis',label:'工程工具 / InSight SEIS',title:'在火星地震仪的三条波形上找 P 波和 S 波',body:'打开 S0173a 事件。把三轴原始计数与目录标注放在同一段时间里，读出两次到时之间的间隔。',image:'/data/mars-seis/pia23177.webp',alt:'InSight 机械臂部署在火星表面的地震仪防风隔热罩',credit:'NASA / JPL-Caltech · PIA23177',kind:'seis'},
 {href:'#/project?section=recording-comparison',label:'个人工程 / AerospaceSimUE',title:'同一块板卡的三代运行记录',body:'两帧、36 路读数，三个版本保存的端点数值全部相同。逐版打开记录，检查哪一版开始能回答区间传热的问题。',kind:'board'}
];
function ReadingDesk(){return <div className="home-fieldnotes">{desk.map(item=><article className={'fieldnote '+item.kind} key={item.href}><a href={item.href}>{item.image?<figure><img src={assetUrl(item.image)} alt={item.alt} loading="lazy"/><figcaption>{item.credit}</figcaption></figure>:<div className="board-record-preview"><span>AcubeSAT / H1</span><strong>−0.484836 <small>pJ</small></strong><span>第二个记录区间 · 板端热量</span></div>}<div className="fieldnote-copy"><small>{item.label}</small><h3>{item.title}</h3><p>{item.body}</p><ArrowUpRight size={18}/></div></a></article>)}</div>;}
export default function HomePage({briefings,onSearch}:{briefings:{id:string;date:string;title:string}[];onSearch:()=>void}){
  const openMedia=useMediaViewer();
  const gallery=['sdo-may14-flare','euclid-modules-2022','viking-lander-components'].map(id=>mediaItems.find(m=>m.id===id)).filter(m=>!!m);
  return <div className="home-v16 journal17 observatory-home"><ObservationCover/>
    <nav className="home16-paths" aria-label="选择研究入口">{paths.map(({title,description,href,Icon})=><a href={href} key={href}><Icon size={22} strokeWidth={1.4}/><div><strong>{title}</strong><span>{description}</span></div><ArrowUpRight size={15}/></a>)}</nav>
    <section className="journal17-desk"><header><h2>工程手记与任务档案</h2><button onClick={onSearch}><Search size={16}/>站内检索</button></header>
      <ReadingDesk/>
</section>
    <div className="journal17-lower"><section><header><h2>研究情报</h2><a href="#/intelligence">全部情报 <ArrowRight size={14}/></a></header>
      {briefings.map(b=><a className="journal17-row" key={b.id} href={'#/intelligence?read=briefing%2F'+b.id}><time>{b.date.replaceAll('-','.')}</time><strong>{b.title}</strong><ArrowUpRight size={15}/></a>)}</section>
      <section><header><h2>数据与实验</h2><a href="#/research">研究索引 <ArrowRight size={14}/></a></header>
        {[['任务档案','鹰号下降时的五次计算机告警','#/research?view=apollo11'],['彗星影像','在双叶彗核的阴影中寻找菲莱','#/vehicles?read=vehicle%2Frosetta'],['地球观测','珠江三角洲的一景漏扫影像','#/research?view=data&case=landsat7'],['光行时间','旅行者 1 号与一光日的距离','#/lab?experiment=light-time'],['任务档案','哈勃维修前后的光路与成像','#/vehicles?read=vehicle%2Fhubble'],['原始观测','Galileo 木星大气的压力与温度','#/research?view=data&case=galileo-asi'],['轨道实验','比较轨道与地面轨迹','#/lab'],['模型检验','检查数值积分的位置误差','#/lab?experiment=numerical']].map(([tag,title,href])=><a className="journal17-row" key={href} href={href}><span>{tag}</span><strong>{title}</strong><ArrowUpRight size={15}/></a>)}</section></div>
    <section className="home16-images"><header className="home16-section-heading"><div><h2>任务影像</h2></div><a href="#/images">影像图鉴<ArrowUpRight size={16}/></a></header><div>{gallery.map(m=><button key={m.id} onClick={()=>openMedia(m,gallery)}><div><img src={m.src} alt={m.alt} loading="lazy"/></div><h3>{m.title}<Expand size={15}/></h3><p>{m.credit} · {m.kind}</p></button>)}</div></section>
  </div>;
}
