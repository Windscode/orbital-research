import {ArrowUpRight} from 'lucide-react';
import {studies} from './studyCatalog';
type Kind='lessonIds'|'resourceIds'|'vehicleIds'|'dossierIds';
const links:{study:string;context?:string;lessonIds:string[];resourceIds:string[];vehicleIds:string[];dossierIds:string[]}[]=[
 {study:'soho-recovery',lessonIds:['flight-configuration','event-time-reconstruction'],resourceIds:['astropy-fits'],vehicleIds:[],dossierIds:[]},
 {study:'bearing-test',lessonIds:['structural-dynamics'],resourceIds:[],vehicleIds:[],dossierIds:[]},
 {study:'ctim-telemetry',lessonIds:['data-provenance'],resourceIds:[],vehicleIds:[],dossierIds:[]},
 {study:'voyager-plasma',lessonIds:['space-environment'],resourceIds:[],vehicleIds:['voyager-1'],dossierIds:[]},
 {study:'tess',lessonIds:['aperture-photometry','data-provenance'],resourceIds:['astropy-fits'],vehicleIds:['tess'],dossierIds:[]},
 {study:'laser-ranging',lessonIds:['orbit-determination','event-time-reconstruction'],resourceIds:[],vehicleIds:[],dossierIds:[]},
 {study:'swing-inertia',lessonIds:['structural-dynamics'],resourceIds:[],vehicleIds:[],dossierIds:[]},
 {study:'space-weather',lessonIds:['thermosphere-drag','space-environment'],resourceIds:[],vehicleIds:[],dossierIds:[]},
 {study:'project-recordings',lessonIds:['systems-engineering'],resourceIds:[],vehicleIds:[],dossierIds:[]},
 {study:'mars-seis',lessonIds:['sensors-navigation'],resourceIds:['pymseed'],vehicleIds:[],dossierIds:[]},
 {study:'terra-product',lessonIds:['earth-observation-quality'],resourceIds:['earthdata'],vehicleIds:[],dossierIds:[]},
 {study:'viking-camera',lessonIds:['data-provenance'],resourceIds:[],vehicleIds:[],dossierIds:[]},
 {study:'voyager-light-time',lessonIds:['event-time-reconstruction','frames-and-time'],resourceIds:['jpl-horizons'],vehicleIds:['voyager-1'],dossierIds:[]},
 {study:'apollo-descent',lessonIds:['fdir','event-time-reconstruction'],resourceIds:[],vehicleIds:['apollo-lm','apollo-csm'],dossierIds:[]},
 {study:'rosetta-philae',lessonIds:['event-time-reconstruction'],resourceIds:['esa-psa'],vehicleIds:[],dossierIds:[]},
 {study:'lunar-frames',lessonIds:['frames-and-time'],resourceIds:['proj','gdal'],vehicleIds:[],dossierIds:[]},
 {study:'rpwi',lessonIds:['observability','sensors-navigation','space-environment'],resourceIds:[],vehicleIds:['juice'],dossierIds:[],context:'切换 JUICE 四探针的差分接线，辨别能测到的电场方向。'},
 {study:'thermal-inference',lessonIds:['observability','thermal-control'],resourceIds:[],vehicleIds:[],dossierIds:[],context:'对照温度与实收记录，检查反演出的热导为什么会出现两段。'},
 {study:'project-board-probes',lessonIds:['thermal-control'],resourceIds:[],vehicleIds:[],dossierIds:[]},
 {study:'landsat7',lessonIds:['earth-observation-quality','data-provenance','fdir'],resourceIds:['gdal','rasterio','earthdata'],vehicleIds:[],dossierIds:[]},
 {study:'swift-xrt',lessonIds:['data-provenance'],resourceIds:['heasarc-swift'],vehicleIds:[],dossierIds:[]},
 {study:'hubble-service',lessonIds:['systems-engineering'],resourceIds:[],vehicleIds:[],dossierIds:[]},
 {study:'clipper',lessonIds:['power-systems','thermal-control','data-provenance'],resourceIds:['nasa-pds','spice'],vehicleIds:['galileo','juice'],dossierIds:[],context:'按科学目标阅读仪器协作和工程设计；包含现有公开资料入口。'},
 {study:'estimation',lessonIds:['state-estimation','uncertainty-quantification','probability-processes','observability','sensors-navigation'],resourceIds:['freeflyer','ansys-odtk'],vehicleIds:[],dossierIds:['orbit-navigation-replay','lunar-descent-navigation'],context:'这是线性位置—速度基础实验，未实现真实轨道定轨或月面导航。'},
 {study:'mro',lessonIds:['orbit-propagation','frames-and-time','data-provenance','orbit-determination','numerical-integration'],resourceIds:['jpl-horizons','spice','orekit','tudat','gmat'],vehicleIds:['mro'],dossierIds:['orbit-navigation-replay']},
 {study:'naca',lessonIds:['aero-database','cfd-verification'],resourceIds:['nasa-tmr','su2','fun3d','openfoam','ansys-fluent'],vehicleIds:[],dossierIds:[]},
 {study:'thermal-cycle',lessonIds:['thermal-control','power-systems'],resourceIds:[],vehicleIds:[],dossierIds:['thermal-power-coupling'],context:'当前覆盖两节点热网络；电池 SOC 和反馈控制仍属于后续研究。'},
 {study:'galileo',lessonIds:['sensors-navigation','data-provenance'],resourceIds:['nasa-pds'],vehicleIds:['galileo'],dossierIds:[]}
];
export default function DataStudyLink({kind,id}:{kind:Kind;id:string}){
 return <>{links.filter(link=>link[kind].includes(id)).map(link=>{const s=studies.find(s=>s.id===link.study)!;return <section className="data-reading-link" key={s.id}><span>案例研读 · {s.title}</span><p>{s.output}。{link.context}</p><a href={s.href}>阅读完整记录<ArrowUpRight size={16}/></a></section>;})}</>;
}
