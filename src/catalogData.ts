import resources from '../research/library.json';
import lessons from '../research/learning.json';
import vehicles from '../research/vehicles.json';
import briefings from '../research/briefings.json';
import graph from '../research/knowledge-graph.json';
import workflows from '../research/workflows.json';
import dossierResearch from '../research/research-dossiers-v10.json';
import {intelligenceSources} from './intelligenceLibrary';
import type {ResearchCatalog} from './catalog';
import {agencyCollection} from './agencyData';
import {fieldNotes} from './softwareFieldData';
const collectionEntries=[
  ...agencyCollection.entries.map(m=>({id:'nasa-model-'+m.id,title:m.name+' · 机构原模',summary:m.original+' · NASA 3D Resources 馆藏 GLB',searchText:m.group+' '+m.original+' 模型 三维',label:'机构原模',page:'vehicles?exhibit=external&object='+m.id})),
  ...fieldNotes.map(n=>({id:'field-'+n.id,title:n.caseTitle,summary:n.question,searchText:[n.id,n.family,n.input,n.operation,n.output,n.check].join(' '),label:'工程实例',page:'resources?bench='+n.id}))
];
export const catalog={collectionEntries,resources,lessons,vehicles,briefings:briefings.slice().sort((a,b)=>b.date.localeCompare(a.date)),graph,workflows,dossiers:dossierResearch.dossiers,intelligenceSources} as ResearchCatalog;
