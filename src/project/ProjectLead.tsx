import {useMemo,useState} from 'react'
import {ArrowRight,ArrowUpRight} from 'lucide-react'
import {baseline,groundPass,lastTick,reception} from '../relay/ground'
import TerrainScene from '../relay/TerrainScene'
import notes from '../../research/project-public-review-v26.json'
import './project.css'

export default function ProjectLead(){
 const [tick,seek]=useState(184)
 const profile=useMemo(()=>groundPass(baseline),[])
 const p=profile.frames[tick]
 return <>
   <section className="as-intro">
    <div className="as-hero-text">
      <small>个人研究工程　/　C++20　+　Unreal Engine 5</small>
      <h1>Aerospace<wbr/>SimUE</h1>
      <h2>从装配图到地面收到的最后一帧</h2>
      <p>修改一件设备，重新试飞，再沿着记录检查变化。这里整理我的仿真工程如何处理装配、物理计算和遥测，也保留每项验证的输入与边界。</p>
      <div><a href="#/project?section=architecture-study">读软件架构 <ArrowRight size={17}/></a><a href="#/project?section=reception">对照两次接收 <ArrowUpRight size={16}/></a></div>
    </div>
    <figure className="as-hero-profile">
      <TerrainScene site={baseline} p={p} labels={false}/>
      <div className="as-profile-label"><span>地面接收 · 合成剖面</span><b>{reception(p)}</b></div>
      <div className="as-profile-times"><b>{p.t.toFixed(1)} s</b>
       <input type="range" aria-label="预览地面接收时刻" aria-valuetext={p.t.toFixed(1)+' 秒'} min="0" max={lastTick} value={tick} onChange={e=>seek(e.currentTarget.valueAsNumber)}/>
       <span>收齐 {p.complete} / 8</span>
      </div>
      <figcaption>
       <button onClick={()=>seek(60)}>山脊遮挡</button>
       <button onClick={()=>seek(95)}>刚刚通视</button>
       <button onClick={()=>seek(184)}>传输中</button>
       <button onClick={()=>seek(327)}>窗口结束</button>
       <a href={'#/project?section=reception&show=a&step='+tick} aria-label="在当前时刻打开完整接收实验"><ArrowUpRight size={17}/></a>
      </figcaption>
    </figure>
   </section>
   <section className="as-topics">
     <header><h2>实现笔记</h2><span>{notes.reviewedOn} · 只读代码核对</span></header>
     <ol>{notes.stages.map((n,i)=><li key={n.id}><a href={'#/project?section=architecture-study&stage='+n.id}>
      <small>0{i+1}　/　{n.name}</small><strong>{n.topic}</strong><ArrowUpRight size={17}/>
     </a></li>)}</ol>
     <p>{notes.scope}</p>
   </section>
 </>
}
