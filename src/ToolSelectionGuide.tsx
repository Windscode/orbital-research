import {lazy, Suspense} from 'react';
import {ArrowUpRight} from 'lucide-react';
import type {ToolCard} from './directoryData';
import {isApplicationEvidence} from './UsageEvidence';
import tasks from '../research/tool-tasks-v16.json';
import './tool-selection-guide.css';
import {fieldHref} from './softwareFieldIndex';

const CtimTelemetryStudy=lazy(()=>import('./CtimTelemetryStudy'));
const LunarFrameStudy=lazy(()=>import('./LunarFrameStudy'));
const MarsSeisStudy=lazy(()=>import('./MarsSeisStudy'));
export const toolTasks=tasks;
const caseTools:Record<string,string[]>={'lro-terrain':['moon-data-cn'],'mars-ir':['jmars'],'relay-delivery':['nasa-ion','ansys-stk'],mission:['ansys-stk','freeflyer'],od:['ansys-odtk','freeflyer'],ground:['yamcs','openmct'],software:['trick'],aero:['fun3d'],thermal:['thermal-desktop']};
export default function ToolSelectionGuide({selected,resources,onRead}:{selected:string;resources:ToolCard[];onRead:(r:ToolCard)=>void}) {
  const task=toolTasks.find(t=>t.id===selected);
  const applications=(caseTools[selected]??[]).flatMap(id=>{
    const r=resources.find(item=>item.id===id),e=r?.usageEvidence?.find(isApplicationEvidence);
    return r&&e?[{resource:r,entry:e}]:[];
  });
  if(!task)return null;
  return <section className="tool-selection-guide sw-task-reader" aria-label={task.title}>
    {task?.id==='telemetry-packets'?<Suspense fallback={<p className="lunar-loading">正在加载 CTIM 遥测工作台…</p>}><CtimTelemetryStudy/></Suspense>:task?.id==='mars-seis'?<Suspense fallback={<p className="lunar-loading">正在加载火震记录…</p>}><MarsSeisStudy/></Suspense>:task?.id==='lunar-frames'?<Suspense fallback={<p className="lunar-loading">正在加载月面地图…</p>}><LunarFrameStudy/></Suspense>:task?<div className="tool-task-detail">
      <h3>{task.question}</h3>
      {task.stages&&task.study&&<nav className="task-route" aria-label="按步骤复查">
        {task.stages.map(([tool,action],i)=><a href={fieldHref(tool)} key={tool}><span>{String(i+1).padStart(2,'0')}　{resources.find(r=>r.id===tool)?.title}</span>
           <strong>{action}<ArrowUpRight size={15}/></strong></a>)}
        <a href={task.study[0]}><span>交互实验</span><strong>{task.study[1]}<ArrowUpRight size={15}/></strong></a>
      </nav>}<div className="tool-task-contract">{[['输入',task.input],['输出',task.output],['交接',task.handoff]].map(([name,body])=><div key={name}><strong>{name}</strong><p>{body}</p></div>)}</div>
      <p>{task.choice}</p><p className="tool-task-limit">{task.missing}</p>
      <div className="tool-task-links">{task.tools.map(id=>{const r=resources.find(x=>x.id===id);return r&&<button key={r.id} onClick={()=>onRead(r)}>{r.title}<ArrowUpRight size={14}/></button>;})}</div>
      {applications.length>0&&<section className="tool-field-notes"><h4>工程记录</h4>{applications.map(({resource,entry})=><article key={resource.id}><strong>{resource.title}</strong><div><p>{entry.context}</p><a href={entry.sourceUrl} target="_blank" rel="noreferrer">{entry.organization}<ArrowUpRight size={13}/></a></div></article>)}{selected==='od'&&<a className="tool-case-compare" href="#/resources?task=od&compare=ansys-odtk,freeflyer&view=compare">并列查看 JWST 两套工具的输入与产物<ArrowUpRight size={14}/></a>}</section>}
    {selected==='ground'&&<a className="tool-worked-link" href="#/resources?task=telemetry-packets">打开 CTIM 字节流，核对遥测参数解码与显示的交接 <ArrowUpRight size={15}/></a>}
    </div>:null}
  </section>;
}
