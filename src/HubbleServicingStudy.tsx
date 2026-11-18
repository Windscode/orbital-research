import {useState} from 'react';
import {ArrowUpRight, Box, Expand} from 'lucide-react';
import record from '../research/hubble-servicing-v17.json';
import {mediaItems} from './media';
import {assetUrl} from './assetUrl';
import {useMediaViewer} from './VisualMedia';
import './hubble-servicing.css';

const views = [
  {id:'observation',label:'1993 光学校正'},
  {id:'service',label:'2009 舱外更换'},
  {id:'science',label:'新仪器的观测'},
] as const;
type View = typeof views[number]['id'];
type Evidence = {
  image:string; title:string; meta:string; reading:string; condition:string; sourceIds:string[];
  followUp?:{title:string;text:string;sourceIds:string[];excerpt?:string};
};
const sources:Record<string,{label:string;url:string}> = record.sources;
const gallery = mediaItems.filter(image=>image.vehicleIds?.includes('hubble'));
const overview = gallery.find(image=>image.id==='hubble-servicing-2009');

function References({ids}:{ids:string[]}) {
  return <div className="hubble-references">{ids.map(id=><a key={id} href={sources[id].url} target="_blank" rel="noreferrer">
    {sources[id].label}<ArrowUpRight size={12} aria-hidden="true"/>
  </a>)}</div>;
}

export default function HubbleServicingStudy({onModel}:{onModel:()=>void}) {
  const openImage = useMediaViewer();
  const [bayIndex,setBayIndex] = useState(0);
  const [view,setView] = useState<View>('observation');
  const bay = record.bays[bayIndex], note:Evidence = bay.views[view];
  const image = gallery.find(item=>item.id===note.image)!;
  return <section className="hubble-study" aria-labelledby="hubble-study-title">
    <header>
      <h2 id="hubble-study-title">{record.title}</h2>
      <p>{record.intro}</p>
    </header>
    <div className="hubble-bays" role="group" aria-label="选择维修舱位">
      {record.bays.map((item,i)=><button type="button" key={item.id} aria-pressed={bayIndex===i} onClick={()=>setBayIndex(i)}>
        <strong>{item.label}</strong><span>{item.stages.map(stage=>stage.unit).join(' → ')}</span>
      </button>)}
    </div>
    <ol className="hubble-lineage" aria-label={bay.label+'的三代构型'}>
      {bay.stages.map(stage=><li key={stage.year}><small>{stage.year}</small><h3>{stage.unit}</h3><p>{stage.detail}</p></li>)}
    </ol>
    <References ids={bay.sourceIds}/>
    <div className="hubble-evidence">
      <div className="hubble-evidence-tabs" role="group" aria-label="选择维修影像或科学结果">
        {views.map(v=><button type="button" key={v.id} aria-pressed={view===v.id} onClick={()=>setView(v.id)}>{v.label}</button>)}
      </div>
      <figure className="hubble-plate" key={image.id}>
        <button type="button" className="hubble-photo" onClick={()=>openImage(image,gallery)} aria-label={'放大查看'+image.title}>
          <img src={image.src} alt={image.alt} loading="lazy" decoding="async"/>
          <span><Expand size={15} aria-hidden="true"/>放大原图</span>
        </button>
        <figcaption><span>{note.meta}</span><a href={image.sourceUrl} target="_blank" rel="noreferrer">{image.credit}<ArrowUpRight size={12} aria-hidden="true"/></a></figcaption>
      </figure>
      <section aria-live="polite" className="hubble-reading">
        <h3>{note.title}</h3>
        <p>{note.reading}</p>
        <p>{note.condition}</p>
        <References ids={note.sourceIds}/>
        {note.followUp&&<details className="hubble-followup" key={note.image}>
          <summary>{note.followUp.title}</summary>
          <p>{note.followUp.text}</p>
          {note.followUp.excerpt&&<div className="hubble-references"><a href={assetUrl(note.followUp.excerpt)} target="_blank" rel="noreferrer">查看实读表头、两行记录与文件校验值<ArrowUpRight size={12} aria-hidden="true"/></a></div>}
          <References ids={note.followUp.sourceIds}/>
        </details>}
      </section>
    </div>
    <div className="hubble-investigation">
      <h3>{record.investigation.title}</h3>
      <p>{record.investigation.detail}</p>
      <References ids={record.investigation.sourceIds}/>
    </div>
    <div className="hubble-actions">
      <button type="button" onClick={onModel}><Box size={17} aria-hidden="true"/>拆看 2009 年的仪器舱</button>
      {overview&&<button type="button" onClick={()=>openImage(overview,gallery)}>维修后的望远镜全貌<Expand size={14} aria-hidden="true"/></button>}
    </div>
  </section>;
}
