import { useMemo } from 'react'
import { ArrowRight, ArrowUpDown, BookOpen, Check, Compass, CornerDownRight } from 'lucide-react'
import type { KnowledgeGraphData } from './types'
import type { LessonCard } from './directoryData'
import { conceptNetwork, traceConcepts, type PathMode } from './conceptPaths'
import { domainInk, relationInk, relationNames } from './graphLayout'
import './concept-paths.css'

export type PathSelection = { from?:string|null; to?:string|null; walk?:string|null; via?:string|null }
type Props = {
  graph: KnowledgeGraphData
  params:URLSearchParams
  byLesson:Map<string,LessonCard>
  completed:string[]
  onRead:(l:LessonCard)=>void
  onPick:(s:PathSelection)=>void
  onNode:(id:string)=>void
}
const examples:[string,string,string,PathMode][]=[
  ['月球背面拍到的影像，什么时候才能发回？','state-interpolation','relay-storage','all'],
  ['轨道怎么影响航天器的温度？','orbit-propagation','thermal-control','all'],
  ['怎样从向量运算学到阴影供电预算？','vectors-matrices','energy-envelope','prerequisite'],
  ['地形匹配导航为什么需要概率模型？','probability-processes','terrain-relative-navigation','prerequisite'],
  ['从外形重建到流场计算，如何检查网格？','geometry-reconstruction','cfd-verification','all'],
]
export default function ConceptPaths({graph,params,byLesson,completed,onRead,onPick,onNode}:Props){
  const byNode=useMemo(()=>new Map(graph.nodes.map(n=>[n.id,n])),[graph])
  const from=byNode.get(params.get('from')||'')?.id??examples[0][1]
  const to=byNode.get(params.get('to')||'')?.id??(from===examples[0][2]?examples[0][1]:examples[0][2])
  const mode:PathMode=params.get('walk')==='prerequisite'?'prerequisite':'all'
  const network=useMemo(()=>conceptNetwork(graph,mode),[graph,mode])
  const {count,paths}=useMemo(()=>traceConcepts(network,from,to),[from,to,network])
  const index=Math.max(0,Math.min(paths.length-1,Math.trunc(Number(params.get('via'))||0)))
  const path=paths[index]
  const group=(id:string)=>graph.domains.find(d=>d.id===id)!.label
  const routeIds=path?[from,...path.map(p=>p.next)]:[]
  const options=graph.domains.map(d=><optgroup key={d.id} label={d.label}>{graph.nodes.filter(n=>n.domain===d.id).map(n=><option key={n.id} value={n.id}>{n.label}</option>)}</optgroup>)
  const change=(value:PathSelection)=>onPick({from,to,via:null,walk:mode==='all'?null:mode,...value})
  return <div className="cp-panel">
    <section className="cp-control" aria-label="查找两个概念间的关系">
      <div className="cp-picker">
        <label>起点<select value={from} onChange={e=>change({from:e.target.value})}>{options}</select></label>
        <button aria-label="交换起点和终点" onClick={()=>change({from:to,to:from})}><ArrowUpDown size={16}/></button>
        <label>终点<select value={to} onChange={e=>change({to:e.target.value})}>{options}</select></label>
      </div>
      <div role="group" aria-label="寻径方式" className="cp-mode">
        <button aria-pressed={mode==='all'} onClick={()=>change({walk:null})}>探索全部关系</button>
        <button aria-pressed={mode==='prerequisite'} onClick={()=>change({walk:'prerequisite'})}>只沿先修方向</button>
      </div>
      <p>{mode==='all'?'沿先修、耦合和验证关系双向查找。箭头保留资料中的原始方向，向上表示回溯。':'从基础概念走向后续概念。这里只画出一条先修链，完整的先修要求列在每篇笔记中。'}</p>
    </section>
    <section className="cp-result" aria-label="寻径结果">
      <header><span role="status">{path?from===to?'起点与终点相同':count+' 条最短路径  ·  '+routeIds.length+' 个概念  ·  '+new Set(routeIds.map(id=>byNode.get(id)!.domain)).size+' 门学科':'没有符合条件的路径'}</span>
        {paths.length>1&&<nav aria-label="备选路径">{count>paths.length&&<small>前 {paths.length} 条</small>}{paths.map((_,i)=><button key={i} aria-label={'查看路径 '+(i+1)} aria-pressed={index===i} onClick={()=>change({via:i?String(i):null})}>{i+1}</button>)}</nav>}
      </header>
      {!path&&<div className="cp-empty"><h2>两个概念之间没有顺向先修链</h2><p>没有找到前后相承的课程关系，可能有共同基础或工程上的联系。</p><button onClick={()=>change({walk:null})}>把耦合、验证和回溯也纳入查找 <ArrowRight size={15}/></button></div>}
      {path&&<ol>{routeIds.map((id,i)=>{
        const n=byNode.get(id)!,l=byLesson.get(id)!,hop=path[i]
        return <li key={id} style={{'--node':domainInk[n.domain]} as React.CSSProperties}>
          <article>
            <span aria-hidden="true">{String(i+1).padStart(2,'0')}</span>
            <div><small>{group(n.domain)}{completed.includes(id)&&<><Check size={13}/> 已读</>}</small>
              <h2><button onClick={()=>onRead(l)}>{n.label} <BookOpen size={16}/></button></h2></div>
            <button className="cp-neighbors" onClick={()=>onNode(id)} aria-label={'查看'+n.label+'的直接关系'}><Compass size={15}/>邻接概念</button>
          </article>
          {hop&&<div className="cp-hop" style={{'--edge':relationInk[hop.edge.type]} as React.CSSProperties}><i aria-hidden="true">{hop.reversed?'↑':'↓'}</i><span>{hop.reversed?'回溯 · ':''}{relationNames[hop.edge.type]}</span><p>{hop.edge.reason}</p></div>}
        </li>
      })}</ol>}
      {path&&<footer>选择概念名称阅读笔记，或查看它的全部直接关系。地址栏保留当前寻径条件。</footer>}
    </section>
    <nav className="cp-examples" aria-label="寻径示例">
      <h3>从研究问题出发</h3>
      {examples.map(([question,a,b,m])=><button key={a} aria-pressed={a===from&&b===to&&m===mode} onClick={()=>change({from:a,to:b,walk:m==='all'?null:m})}><CornerDownRight size={14}/>{question}</button>)}
    </nav>
  </div>
}
