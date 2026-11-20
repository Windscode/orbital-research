import {ArrowUpRight} from 'lucide-react';
import type {Resource} from './types';
const caseTypes=['官方案例','官方任务资料','机构公开应用记录'];
type Evidence=NonNullable<Resource['usageEvidence']>[number];
export function isApplicationEvidence(e:Evidence){return caseTypes.includes(e.evidenceType);}
export default function UsageEvidence({items}:{items:NonNullable<Resource['usageEvidence']>}){
 const groups=[{title:'任务与机构应用资料',items:items.filter(isApplicationEvidence)},{title:'相关平台的使用记录',items:items.filter(e=>e.evidenceType==='相关软件平台案例')},{title:'能力文档、示例与方法论文',items:items.filter(e=>!isApplicationEvidence(e)&&e.evidenceType!=='相关软件平台案例')}];
 return <><h2>使用记录与方法文档</h2>{groups.filter(g=>g.items.length).map(g=><section key={g.title}><h3 className="evidence-subheading">{g.title}</h3><div className="usage-evidence">{g.items.map((e,i)=><article key={i}><span className={isApplicationEvidence(e)?'evidence-case':'evidence-document'}>{e.evidenceType.startsWith('项目文档（')?'项目文档':e.evidenceType}</span><h3>{e.organization}</h3>{!e.context.startsWith('官方产品或项目文档用于核实能力与适用边界')&&<p>{e.context}</p>}<a href={e.sourceUrl} target="_blank" rel="noreferrer">查阅原始资料<ArrowUpRight size={13}/></a></article>)}</div></section>)}</>;
}
