import {lazy, Suspense} from 'react';
import {ArrowUpRight} from 'lucide-react';
import type {Resource} from './types';
import {assetUrl} from './assetUrl';
import tasks from '../research/tool-tasks-v16.json';
import './tool-selection-guide.css';

const LunarFrameStudy=lazy(()=>import('./LunarFrameStudy'));
export const toolTasks=tasks;
export default function ToolSelectionGuide({selected,resources,onRead}:{selected:string;resources:Resource[];onRead:(r:Resource)=>void}) {
  const task=toolTasks.find(t=>t.id===selected);
  return <section className="tool-selection-guide">
    <header><div><h2>按研究任务找工具</h2><p>选择手头的工作，可查看所需文件、交接步骤和相关工具。</p></div></header>
    <nav className="tool-task-options" aria-label="工具目录研究任务">
      <a href="#/resources" aria-current={selected==='all'?'page':undefined}>全部任务</a>
      {toolTasks.map(t=><a key={t.id} href={'#/resources?task='+t.id} aria-current={t.id===selected?'page':undefined}>{t.title}</a>)}
    </nav>
    {task?.id==='lunar-frames'?<Suspense fallback={<p className="lunar-loading">正在加载月面地图…</p>}><LunarFrameStudy/></Suspense>:task?<div className="tool-task-detail">
      <h3>{task.question}</h3><div className="tool-task-contract">{[['输入',task.input],['输出',task.output],['交接',task.handoff]].map(([name,body])=><div key={name}><strong>{name}</strong><p>{body}</p></div>)}</div>
      <p>{task.choice}</p><p className="tool-task-limit">{task.missing}</p>
      <div className="tool-task-links">{task.tools.map(id=>{const r=resources.find(x=>x.id===id);return r&&<button key={r.id} onClick={()=>onRead(r)}>{r.title}<ArrowUpRight size={14}/></button>;})}</div>
    </div>:<a href="#/resources?task=lunar-frames" className="tool-feature">
      <img alt="" src={assetUrl('/data/lunar-frames/apollo11-counts.png')} width="96" height="96"/>
      <div><strong>把月面反射器标回地图</strong><p>对照阿波罗与月球车留下的五组坐标，在一手测高数据里找出参考系混用造成的位置差。</p></div><ArrowUpRight size={22} aria-hidden="true"/>
    </a>}
  </section>;
}
