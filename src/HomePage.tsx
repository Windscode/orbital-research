import {useState} from 'react';
import {ArrowRight,ArrowUpRight,BookOpen,Box,Database,Expand,Layers3,Search} from 'lucide-react';
import './edition.css';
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

function FlightCover(){
 const [alarm,setAlarm]=useState(0);
 const times=['102:38:22','102:39:02','102:42:18','102:42:43','102:42:58'];
 const codes=[1202,1202,1201,1202,1202];
 const captions=['第一次 1202。指令长在 8 秒后向地面读出代码。','第二次 1202。休斯敦随后接过高度差的监视。','一次 1201。机组报出代码，地面确认可以继续。','第四次告警。报告分列了两次相邻的 1202。','最后一次 1202。通话稿和任务报告各留下一行记录。'];
 const href='#/research?view=apollo11&alarm='+(alarm+1);
 return <section className="edition-cover">
  <div className="edition-title"><span>轨研 ORBITAL <i/> 个人研究站</span><h1>航天仿真<br/>研究手记</h1><p>在这里读任务文件、拆看航天器构型，也记录我在 AerospaceSimUE 里遇到的工程问题。</p><div><a href="#/project">个人项目 <ArrowUpRight size={15}/></a><a href="#/research">研究索引 <ArrowRight size={15}/></a></div></div>
  <article className="edition-flight"><img className="edition-eagle" src={assetUrl('/images/archive/apollo11-eagle-orbit.webp')} alt="从哥伦比亚号拍下的鹰号登月舱，着陆架已经展开" width="1560" height="1554" fetchPriority="high"/><div className="edition-flight-top"><span>飞行档案 / APOLLO 11</span><span>1969.07.20</span></div><div className="edition-flight-text"><h2><a href={href}>鹰号下降时的<br/>五次告警</a></h2><p aria-live="polite">{captions[alarm]}</p><a className="edition-read" href={href}>对照原始记录 <ArrowUpRight size={16}/></a></div>
   <div className="edition-reel" role="group" aria-label="选择飞行告警">{times.map((time,i)=><button key={time} aria-label={'第 '+(i+1)+' 次告警，'+time} aria-pressed={i===alarm} onClick={()=>setAlarm(i)}><span>{String(i+1).padStart(2,'0')} / {codes[i]}</span><time>{time}</time></button>)}</div><small className="edition-img-credit">NASA · GPN-2000-001210</small></article>
 </section>;
}

function ReadingDesk(){
 const [selected,setSelected]=useState(0),sample=exhibits[selected];
 return <div className="edition-desk-grid"><article className="edition-comet"><a href="#/vehicles?read=vehicle%2Frosetta"><img src={assetUrl('/images/archive/rosetta-agilkia-navcam.webp')} loading="lazy" alt="罗塞塔导航相机拍摄的双叶彗核全貌"/><div><small>彗星观测 · Rosetta / Philae</small><h3>在彗核的阴影里找菲莱</h3><p>从整颗彗星的导航相机拼图，读到窄角相机里一只着陆器的支腿。</p><b>进入原幅与局部读图 <ArrowUpRight size={14}/></b></div></a><footer>ESA/Rosetta/NAVCAM · 首页展示局部 <a href="https://creativecommons.org/licenses/by-sa/3.0/igo/" target="_blank" rel="noreferrer">CC BY-SA 3.0 IGO</a></footer></article>
 <article className="edition-log"><small>AerospaceSimUE · 板级热仿真</small><h3><a href="#/project?section=board-probes">板上温度对得上，接触热量差多少？</a></h3><p>沿 11 个模拟测点查看两帧记录，再回到接触面的热量收支。同一次检验里，两类量得出了不同的结果。</p><a href="#/project?section=board-probes">查看测点与对照表 <ArrowUpRight size={14}/></a><hr/><small>工程工具 · 月面测绘</small><h3><a href="#/resources?task=lunar-frames">月面反射器落在哪个像元？</a></h3><p>从论文中的五组坐标出发，用 SPICE 和 PROJ 定位到 LOLA 地形栅格。</p><a href="#/resources?task=lunar-frames">开始坐标复查 <ArrowUpRight size={14}/></a></article>
 <article className="edition-earth"><small>地球观测 · Landsat 7</small><div className="edition-sample"><img loading="lazy" src={scene+sample.id+'.webp'} alt={sample.name+'的真实地表反射率合成'}/><strong>缺测 {sample.missing}</strong></div><div className="journal17-switch" role="group" aria-label="对比珠江三角洲的两个窗口">{exhibits.map((v,i)=><button key={v.id} aria-pressed={i===selected} onClick={()=>setSelected(i)}>{v.name}</button>)}</div><h3><a href={landsat+'&window='+sample.id}>同一景影像，哪里漏扫了？</a></h3><a href={landsat+'&window='+sample.id}>检查原像元 <ArrowUpRight size={14}/></a></article></div>;
}

export default function HomePage({briefings,onSearch}:{briefings:{id:string;date:string;title:string}[];onSearch:()=>void}){
  const openMedia=useMediaViewer();
  const gallery=['clipper-array-deployed','euclid-modules-2022','viking-lander-components'].map(id=>mediaItems.find(m=>m.id===id)).filter(m=>!!m);
  return <div className="home-v16 journal17"><FlightCover/>
    <nav className="home16-paths" aria-label="选择研究入口">{paths.map(({title,description,href,Icon})=><a href={href} key={href}><Icon size={22} strokeWidth={1.4}/><div><strong>{title}</strong><span>{description}</span></div><ArrowUpRight size={15}/></a>)}</nav>
    <section className="journal17-desk"><header><h2>工程手记与观测档案</h2><button onClick={onSearch}><Search size={16}/>站内检索</button></header>
      <ReadingDesk/>
</section>
    <div className="journal17-lower"><section><header><h2>研究情报</h2><a href="#/intelligence">全部情报 <ArrowRight size={14}/></a></header>
      {briefings.map(b=><a className="journal17-row" key={b.id} href={'#/intelligence?read=briefing%2F'+b.id}><time>{b.date.replaceAll('-','.')}</time><strong>{b.title}</strong><ArrowUpRight size={15}/></a>)}</section>
      <section><header><h2>数据与实验</h2><a href="#/research">研究索引 <ArrowRight size={14}/></a></header>
        {[['光行时间','旅行者 1 号与一光日的距离','#/lab?experiment=light-time'],['任务档案','哈勃维修前后的光路与成像','#/vehicles?read=vehicle%2Fhubble'],['原始观测','Galileo 木星大气的压力与温度','#/research?view=data&case=galileo-asi'],['轨道实验','比较轨道与地面轨迹','#/lab'],['模型检验','检查数值积分的位置误差','#/lab?experiment=numerical']].map(([tag,title,href])=><a className="journal17-row" key={href} href={href}><span>{tag}</span><strong>{title}</strong><ArrowUpRight size={15}/></a>)}</section></div>
    <section className="home16-images"><header className="home16-section-heading"><div><h2>装配现场与仪器图</h2></div><a href="#/images">影像图鉴<ArrowUpRight size={16}/></a></header><div>{gallery.map(m=><button key={m.id} onClick={()=>openMedia(m,gallery)}><div><img src={m.src} alt={m.alt} loading="lazy"/></div><h3>{m.title}<Expand size={15}/></h3><p>{m.credit} · {m.kind}</p></button>)}</div></section>
  </div>;
}
