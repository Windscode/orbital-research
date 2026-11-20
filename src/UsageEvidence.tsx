import {ArrowUpRight} from 'lucide-react';
import type {Resource} from './types';

const caseTypes = ['官方案例','官方任务资料','机构公开应用记录'];
type Evidence = NonNullable<Resource['usageEvidence']>[number];
export function isApplicationEvidence(e:Evidence) {
  return caseTypes.includes(e.evidenceType);
}
export default function UsageEvidence({items}:{items:Evidence[]}) {
  const groups=[
    {title:'任务团队怎样使用它', entries:items.filter(isApplicationEvidence), link:'阅读任务原文'},
    {title:'所属平台的使用记录', entries:items.filter(e=>e.evidenceType==='相关软件平台案例'),link:'阅读平台案例'},
    {title:'查接口、数据与方法', entries:items.filter(e=>!isApplicationEvidence(e) && e.evidenceType!=='相关软件平台案例'),link:'打开来源'}
  ];
  return <><h2>工程记录与参考资料</h2>{groups.filter(g=>g.entries.length).map(group=><section key={group.title}>
    <h3 className="evidence-subheading">{group.title}</h3><div className="usage-evidence">{group.entries.map(e=><article key={e.organization+e.sourceUrl}>
      <span className={isApplicationEvidence(e)?'evidence-case':'evidence-document'}>{e.evidenceType}</span>
      <h3>{e.organization}</h3><p>{e.context}</p><a href={e.sourceUrl} target="_blank" rel="noreferrer">{group.link}<ArrowUpRight size={13}/></a>
    </article>)}</div>
  </section>)}</>;
}
