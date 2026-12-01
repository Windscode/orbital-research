import {lazy, Suspense} from 'react';
import {ArrowUpRight} from 'lucide-react';
import type {Resource} from './types';
import {assetUrl} from './assetUrl';
import {taskDirectoryHash} from './toolDirectoryRoute';
import {isApplicationEvidence} from './UsageEvidence';
import tasks from '../research/tool-tasks-v16.json';
import './tool-selection-guide.css';

const CtimTelemetryStudy=lazy(()=>import('./CtimTelemetryStudy'));
const LunarFrameStudy=lazy(()=>import('./LunarFrameStudy'));
const MarsSeisStudy=lazy(()=>import('./MarsSeisStudy'));
export const toolTasks=tasks;
const caseTools:Record<string,string[]>={mission:['ansys-stk','freeflyer'],od:['ansys-odtk','freeflyer'],ground:['yamcs','openmct'],software:['trick'],aero:['fun3d'],thermal:['thermal-desktop']};
export default function ToolSelectionGuide({selected,resources,onRead}:{selected:string;resources:Resource[];onRead:(r:Resource)=>void}) {
  const task=toolTasks.find(t=>t.id===selected);
  const applications=(caseTools[selected]??[]).flatMap(id=>{
    const r=resources.find(item=>item.id===id),e=r?.usageEvidence?.find(isApplicationEvidence);
    return r&&e?[{resource:r,entry:e}]:[];
  });
  return <section className="tool-selection-guide">
    <header><div><h2>按研究任务找工具</h2><p>选择手头的工作，可查看所需文件、交接步骤和相关工具。</p></div></header>
    <nav className="tool-task-options" aria-label="工具目录研究任务">
      <a href={taskDirectoryHash(location.hash,'all')} aria-current={selected==='all'?'page':undefined}>全部任务</a>
      {toolTasks.map(t=><a key={t.id} href={taskDirectoryHash(location.hash,t.id)} aria-current={t.id===selected?'page':undefined}>{t.title}</a>)}
    </nav>
    {task?.id==='telemetry-packets'?<Suspense fallback={<p className="lunar-loading">正在加载 CTIM 遥测工作台…</p>}><CtimTelemetryStudy/></Suspense>:task?.id==='mars-seis'?<Suspense fallback={<p className="lunar-loading">正在加载火震记录…</p>}><MarsSeisStudy/></Suspense>:task?.id==='lunar-frames'?<Suspense fallback={<p className="lunar-loading">正在加载月面地图…</p>}><LunarFrameStudy/></Suspense>:task?<div className="tool-task-detail">
      <h3>{task.question}</h3><div className="tool-task-contract">{[['输入',task.input],['输出',task.output],['交接',task.handoff]].map(([name,body])=><div key={name}><strong>{name}</strong><p>{body}</p></div>)}</div>
      <p>{task.choice}</p><p className="tool-task-limit">{task.missing}</p>
      <div className="tool-task-links">{task.tools.map(id=>{const r=resources.find(x=>x.id===id);return r&&<button key={r.id} onClick={()=>onRead(r)}>{r.title}<ArrowUpRight size={14}/></button>;})}</div>
      {applications.length>0&&<section className="tool-field-notes"><h4>工程记录</h4>{applications.map(({resource,entry})=><article key={resource.id}><strong>{resource.title}</strong><div><p>{entry.context}</p><a href={entry.sourceUrl} target="_blank" rel="noreferrer">{entry.organization}<ArrowUpRight size={13}/></a></div></article>)}{selected==='od'&&<a className="tool-case-compare" href="#/resources?task=od&compare=ansys-odtk,freeflyer&view=compare">并列查看 JWST 两套工具的输入与产物<ArrowUpRight size={14}/></a>}</section>}
    {selected==='ground'&&<a className="tool-worked-link" href="#/resources?task=telemetry-packets">打开 CTIM 字节流，核对遥测参数解码与显示的交接 <ArrowUpRight size={15}/></a>}
    </div>:<div className="tool-feature-pair"><a href="#/resources?task=telemetry-packets" className="tool-feature ctim-feature">
      <img alt="" src={assetUrl('/data/ctim-telemetry/radiometer.webp')} width="96" height="96"/>
      <div><strong>拆读 CTIM 的地面遥测测试包</strong><p>从完整字节流、数据字典查出原始计数，再读科学团队交付的太阳辐照度日表。</p></div><ArrowUpRight size={22} aria-hidden="true"/>
    </a><a href="#/resources?task=mars-seis" className="tool-feature seis-feature">
      <img alt="" src={assetUrl('/data/mars-seis/pia23177.webp')} width="96" height="96"/>
      <div><strong>读一场火震的三轴记录</strong><p>在 InSight 地震仪的原始计数上对齐 P、S 到时，按通道与时间窗口导出样本。</p></div><ArrowUpRight size={22} aria-hidden="true"/>
    </a><a href="#/resources?task=lunar-frames" className="tool-feature">
      <img alt="" src={assetUrl('/data/lunar-frames/apollo11-counts.png')} width="96" height="96"/>
      <div><strong>把月面反射器标回地图</strong><p>对照阿波罗与月球车留下的五组坐标，在一手测高数据里找出参考系混用造成的位置差。</p></div><ArrowUpRight size={22} aria-hidden="true"/>
    </a></div>}
  </section>;
}
