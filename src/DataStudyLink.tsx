import {ArrowUpRight} from 'lucide-react';
import {studies} from './studyCatalog';
type Kind='lessonIds'|'resourceIds'|'vehicleIds'|'dossierIds';
const links:{study:string;context?:string;lessonIds:string[];resourceIds:string[];vehicleIds:string[];dossierIds:string[]}[]=[
 {study:'mro',lessonIds:['orbit-propagation','frames-and-time','data-provenance','orbit-determination','numerical-integration'],resourceIds:['jpl-horizons','spice','orekit','tudat','gmat'],vehicleIds:['mro'],dossierIds:['orbit-navigation-replay']},
 {study:'naca',lessonIds:['aero-database','cfd-verification'],resourceIds:['nasa-tmr','su2','fun3d','openfoam','ansys-fluent'],vehicleIds:[],dossierIds:[]},
 {study:'thermal-cycle',lessonIds:['thermal-control','power-systems'],resourceIds:[],vehicleIds:[],dossierIds:['thermal-power-coupling'],context:'当前覆盖两节点热网络；电池 SOC 和反馈控制仍属于后续研究。'},
 {study:'galileo',lessonIds:['sensors-navigation','data-provenance'],resourceIds:['nasa-pds'],vehicleIds:['galileo'],dossierIds:[]}
];
export default function DataStudyLink({kind,id}:{kind:Kind;id:string}){
 return <>{links.filter(link=>link[kind].includes(id)).map(link=>{const s=studies.find(s=>s.id===link.study)!;return <section className="data-reading-link" key={s.id}><span>已可使用 / {s.title}</span><p>{s.output}。{link.context}</p><a href={s.href}>打开研究<ArrowUpRight size={16}/></a></section>;})}</>;
}
