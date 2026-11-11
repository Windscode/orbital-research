import {ArrowUpRight} from 'lucide-react';
import type {Resource} from './types';
import './tool-selection-guide.css';
import tasks from '../research/tool-tasks-v16.json';
export const toolTasks=tasks;
export default function ToolSelectionGuide({selected,onSelect,resources,onRead}:{selected:string;onSelect:(id:string)=>void;resources:Resource[];onRead:(r:Resource)=>void}){
 const task=toolTasks.find(t=>t.id===selected);
 return <section className="tool-selection-guide"><header><div><span>ENGINEERING WORKFLOWS</span><h2>按实际工作选择工具</h2><p>先确定要交付什么，再区分建模、求解、数据与集成工具。选择一项工作，下方目录会显示对应资源。</p></div><button aria-pressed={selected==='all'} onClick={()=>onSelect('all')}>显示全部资源</button></header><div className="tool-task-options" role="group" aria-label="按研究任务选工具">{toolTasks.map((t,i)=><button key={t.id} aria-pressed={selected===t.id} onClick={()=>onSelect(t.id)}><span>0{i+1}</span><strong>{t.title}</strong><small>{t.question}</small></button>)}</div>{task&&<div className="tool-task-detail"><div className="tool-task-contract"><div><span>需要准备</span><p>{task.input}</p></div><div><span>能够得到</span><p>{task.output}</p></div><div><span>数据交接</span><p>{task.handoff}</p></div></div><p>{task.choice}</p><div className="tool-task-links">{task.tools.map(id=>{const r=resources.find(r=>r.id===id);return r&&<button key={id} onClick={()=>onRead(r)}>{r.title}<ArrowUpRight size={13}/></button>;})}</div><p className="tool-task-limit">{task.missing}</p></div>}</section>;
}
