import {useState} from 'react'
import {ArrowUpRight, ChevronsLeftRight} from 'lucide-react'
import {assetUrl} from '../assetUrl'
import './comparison.css'

export default function CoverComparison(){
 const [cut,update]=useState(()=>{
   const last=history.state?.orbitalComparison
   return Number.isInteger(last)&&last>=0&&last<=100?last:50
 })
 function set(value:number){
   update(value)
   history.replaceState({...history.state,orbitalComparison:value},'',location.href)
 }
 return <section className="mosif-compare">
    <h2>从同一个角度看罩内</h2>
    <p>沿着银色罩口看，分离前能看到 Mio 的八边形顶板。拖动分界线，分辨离开的是哪一件部件。</p>
    <figure>
     <div className="mosif-window">
       <img src={assetUrl('/images/plates/separated.webp')} alt="分离后，MPO 仍带着空的 MOSIF 罩体" width="1536" height="1024"/>
       <img src={assetUrl('/images/plates/capture.webp')} alt="分离前，遮阳罩内可见 Mio 和顶面天线" style={{clipPath:'inset(0 '+(100-cut)+'% 0 0)'}} width="1536" height="1024"/>
       <i style={{left:cut+'%'}}><ChevronsLeftRight size={20}/></i>
       <input type="range" aria-label="Mio 分离前与分离后图版的分界线" min="0" max="100" value={cut} onChange={e=>set(e.target.valueAsNumber)} aria-valuetext={cut===0?'只看分离后':cut===100?'只看分离前':'左侧 '+cut+'% 为分离前'}/>
     </div>
     <div className="mosif-choices" role="group" aria-label="构型对照方式">
       <button aria-pressed={cut===100} onClick={()=>set(100)}>分离前</button>
       <button aria-pressed={cut===50} onClick={()=>set(50)}>左右对照</button>
       <button aria-pressed={cut===0} onClick={()=>set(0)}>分离后</button>
     </div>
     <figcaption>本站三维重建，同视角、同比例。左右分别对应 11 月 21 日入轨后和 12 月 9 日 Mio 释放后的装配关系。统一显示巡航期翼面朝向。图版只用于辨认部件，实际分离证据见任务日志。</figcaption>
    </figure>
    <div className="mosif-links">
      <a href="#/vehicles?model=bepicolombo&assembly=capture">入轨组合体 <ArrowUpRight size={15}/></a>
      <a href="#/vehicles?model=bepicolombo&assembly=separated&part=heatshield">分离后的遮阳罩 <ArrowUpRight size={15}/></a>
    </div>
 </section>
}
