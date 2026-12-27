import {assetUrl} from './assetUrl';
export type MediaKind = '实拍影像' | '官方示意' | '原理图解' | '观测数据图' | '生成概念';
export interface ResearchMedia {
  id:string; title:string; src:string; alt:string; caption:string; credit:string;
  sourceUrl:string; assetUrl:string; kind:MediaKind; licenseNote:string;
  verifiedOn:string; vehicleIds?:string[]; lessonIds?:string[]; missionIds?:string[];
  focus?:string; fit?:'cover'|'contain'; rightsUrl?:string; studyHref?:string;
  studyLabel?:string; sourceTitle?:string; instrument?:string; record?:string;
  capturedOn?:string|null; publishedOn?:string; captureNote?:string;
  observationDate?:string; releaseDate?:string; date?:string; photojournalId?:string;
  thumbnail?:string; screen?:string; width?:number; height?:number;
}
const documents=import.meta.glob('../research/media-*.json',{eager:true,import:'default'});
const editorialOrder=['sdo-may14-flare','viking-12a001-bb1','insight-seis-shield','webb-lights-out-inspection','apollo11-eagle-descent','clipper-array-deployed','landsat7-pearl-delta-scene','diagram-six-dof-coupling'];
export const mediaItems=(Object.values(documents).flatMap(value=>Array.isArray(value)?value:[]) as ResearchMedia[]).map(item=>({...item,src:assetUrl(item.src)})).sort((a,b)=>{
  const ai=editorialOrder.indexOf(a.id),bi=editorialOrder.indexOf(b.id);
  return (ai<0?100:ai)-(bi<0?100:bi);
});
export const vehicleImages=(id:string)=>mediaItems.filter(m=>m.vehicleIds?.includes(id));
export const lessonImages=(id:string)=>mediaItems.filter(m=>m.lessonIds?.includes(id));
export const conceptImage=mediaItems.find(m=>m.id==='concept-spacecraft-study');
