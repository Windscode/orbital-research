import {useEffect,useState} from 'react';
import bootstrap from '../research/home-bootstrap.json';
import type {Briefing,KnowledgeGraphData,Lesson,ResearchDossier,ResearchWorkflow,Resource,Vehicle} from './types';
import type {IntelligenceSource} from './intelligenceLibrary';
import {cachedResource} from './cachedResource';
import type {ResearchMedia} from './media';
export interface ResearchCatalog {mediaItems:ResearchMedia[];lessons:Lesson[];resources:Resource[];vehicles:Vehicle[];briefings:Briefing[];graph:KnowledgeGraphData;workflows:ResearchWorkflow[];dossiers:ResearchDossier[];intelligenceSources:IntelligenceSource[];collectionEntries:{id:string;title:string;summary:string;searchText:string;label:string;page:string}[]}
export const homeHeadlines=bootstrap.briefings;
export const homeCatalog:ResearchCatalog={mediaItems:[],lessons:[],resources:[],vehicles:[],briefings:[],graph:{domains:[],nodes:[],edges:[],paths:[]},workflows:[],dossiers:[],intelligenceSources:[],collectionEntries:[]};
const catalogResource=cachedResource(()=>import('./catalogData').then(module=>module.catalog));
export const loadResearchCatalog=catalogResource.load;
export function useResearchCatalog(needed:boolean){
 const completed=catalogResource.peek();
 const [data,setData]=useState(completed??homeCatalog),[status,setStatus]=useState<'idle'|'loading'|'ready'|'error'>(completed?'ready':'idle'),[attempt,setAttempt]=useState(0);
 useEffect(()=>{
  if(!needed||status==='ready')return;
  let current=true;setStatus('loading');
  loadResearchCatalog().then(value=>{if(current){setData(value);setStatus('ready');}},()=>{if(current)setStatus('error');});
  return()=>{current=false;};
 },[needed,attempt]);
 return {data,status,retry:()=>setAttempt(n=>n+1)};
}
