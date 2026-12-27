import {useEffect,useMemo,useState} from 'react';
import type {Dispatch,SetStateAction} from 'react';
import bootstrap from '../research/home-bootstrap.json';
import type {Briefing,Detail,KnowledgeGraphData,Lesson,ResearchDossier,ResearchWorkflow,Resource,Vehicle} from './types';
import type {IntelligenceSource} from './intelligenceLibrary';
import {cachedResource} from './cachedResource';
import type {ResearchMedia} from './media';
import {catalogRoutes,pageCatalog,readerCatalog} from './catalogRoutes';
import type {CatalogPart,CatalogRoute} from './catalogRoutes';

export interface ResearchCatalog {
  mediaItems:ResearchMedia[];
  lessons:Lesson[];
  resources:Resource[];
  vehicles:Vehicle[];
  briefings:Briefing[];
  graph:KnowledgeGraphData;
  workflows:ResearchWorkflow[];
  dossiers:ResearchDossier[];
  intelligenceSources:IntelligenceSource[];
  collectionEntries:{id:string;title:string;summary:string;searchText:string;label:string;page:string}[];
  references:Record<string,{kind:Exclude<Detail['kind'],'about'>;id:string;title:string}>;
  routeLinks:{
    resourceCount:number;
    lessons:Pick<Lesson,'id'|'title'|'sources'>[];
    vehicles:Pick<Vehicle,'id'|'name'|'sources'>[];
    resources:Pick<Resource,'id'|'title'|'url'|'docsUrl'|'license'|'verifiedOn'>[];
    briefings:Pick<Briefing,'id'|'title'|'source'|'date'|'publishedOn'>[];
  };
}
export const homeHeadlines=bootstrap.briefings;
export const homeCatalog:ResearchCatalog={mediaItems:[],lessons:[],resources:[],vehicles:[],briefings:[],graph:{domains:[],nodes:[],edges:[],paths:[]},workflows:[],dossiers:[],intelligenceSources:[],collectionEntries:[],references:{},routeLinks:{resourceCount:0,lessons:[],resources:[],vehicles:[],briefings:[]}};

// Each slice has one in-flight promise, even if a page, dialog and search all need it.
const slices = {
  lessons: cachedResource(async () => ({lessons:(await import('../research/learning.json')).default as Lesson[]})),
  resources: cachedResource(async () => ({resources:(await import('../research/library.json')).default as Resource[]})),
  vehicles: cachedResource(async () => ({vehicles:(await import('../research/vehicles.json')).default as Vehicle[]})),
  briefings: cachedResource(async () => {
    const {default:records} = await import('../research/briefings.json');
    return {briefings:records.slice().sort((a,b)=>b.date.localeCompare(a.date)) as Briefing[]};
  }),
  graph: cachedResource(async () => ({graph:(await import('../research/knowledge-graph.json')).default as KnowledgeGraphData})),
  mediaItems: cachedResource(async () => ({mediaItems:(await import('./media')).mediaItems})),
  workflows: cachedResource(async () => ({workflows:(await import('../research/workflows.json')).default as ResearchWorkflow[]})),
  dossiers: cachedResource(async () => ({dossiers:(await import('../research/research-dossiers-v10.json')).default.dossiers as ResearchDossier[]})),
  references: cachedResource(async () => ({references:(await import('virtual:orbital-references')).default})),
  routeLinks: cachedResource(async () => ({routeLinks:(await import('virtual:orbital-route-links')).default})),
  searchExtras: cachedResource(async () => (await import('./catalogData')).searchCatalog),
} satisfies Record<CatalogPart,ReturnType<typeof cachedResource<Partial<ResearchCatalog>>>>;
type Loaded = Partial<Record<CatalogPart,Partial<ResearchCatalog>>>;

function useCatalogRequest(route:CatalogRoute, loaded:Loaded, setLoaded:Dispatch<SetStateAction<Loaded>>, attempt:number) {
  const [failed,setFailed] = useState<CatalogRoute>();
  const ready = catalogRoutes[route].every(part => loaded[part]);
  useEffect(() => {
    if (ready) return;
    let current = true;
    setFailed(undefined);
    const reads = catalogRoutes[route].map(async part => [part,await slices[part].load()] as const);
    Promise.all(reads).then(values => {
      if (current) setLoaded(previous => ({...previous,...Object.fromEntries(values)}));
    }, () => { if (current) setFailed(route); });
    return () => { current = false; };
  }, [route,ready,attempt,setLoaded]);
  return ready ? 'ready' : failed === route ? 'error' : 'loading';
}

export function useResearchCatalog(page:string, params:URLSearchParams, searchOpen:boolean) {
  const [loaded,setLoaded] = useState<Loaded>({});
  const [attempt,setAttempt] = useState(0);
  const pageStatus = useCatalogRequest(pageCatalog(page,params,loaded.workflows?.workflows),loaded,setLoaded,attempt);
  const readerStatus = useCatalogRequest(readerCatalog(params),loaded,setLoaded,attempt);
  const status = useCatalogRequest(searchOpen?'search':'none',loaded,setLoaded,attempt);
  const data:ResearchCatalog = useMemo(() => Object.assign({...homeCatalog},...Object.values(loaded)),[loaded]);
  return {data,pageStatus,readerStatus,status,retry:()=>setAttempt(n=>n+1)};
}
