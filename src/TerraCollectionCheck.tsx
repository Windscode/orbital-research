import {useEffect,useState} from 'react';
import {ArrowDownToLine,ArrowUpRight} from 'lucide-react';
import {assetUrl} from './assetUrl';
import {cachedResource} from './cachedResource';
import AssetDownload from './AssetDownload';
import './mission-bulletins.css';

interface FileRef {file:string;url:string}
interface Manifest {fetchedAt:string;interval:{from:string;through:string};queries:(FileRef&{platform:string;hits:number})[];swaths:(FileRef&{stream:string})[]}
interface CatalogEntry {id:string;time_start:string;producer_granule_id:string}
interface Swath {CollectionReference:{ShortName:string;Version:string};TemporalExtent:{RangeDateTime:{BeginningDateTime:string;EndingDateTime:string}};DataGranule:{ProductionDateTime:string;Identifiers:{Identifier:string;IdentifierType:string}[]}}
const local=(name:string)=>assetUrl('/data/terra-snow/'+name);
async function read<T>(file:string):Promise<T>{
 const response=await fetch(local(file));
 if(!response.ok)throw new Error(file);
 return response.json() as Promise<T>;
}
const manifestFile='collection-check-2026-12-02.json';
const snapshot=cachedResource(async()=>{
 const manifest=await read<Manifest>(manifestFile);
 const [catalogs,swaths]=await Promise.all([
  Promise.all(manifest.queries.map(async query=>{
   const result=await read<{feed:{entry:CatalogEntry[]}}>(query.file);
   return {...query,entries:result.feed.entry};
  })),
  Promise.all(manifest.swaths.map(async ref=>({...ref,record:await read<Swath>(ref.file)})))
 ]);
 const days:string[]=[];
 for(let ms=Date.parse(manifest.interval.from);ms<=Date.parse(manifest.interval.through);ms+=86_400_000)days.push(new Date(ms).toISOString().slice(0,10));
 return {manifest,catalogs,swaths,days};
});

export default function TerraCollectionCheck(){
 const [data,setData]=useState(snapshot.peek),[error,setError]=useState(false),[attempt,setAttempt]=useState(0);
 useEffect(()=>{let live=true;setError(false);snapshot.load().then(value=>{if(live)setData(value);}).catch(()=>{if(live)setError(true);});return()=>{live=false;};},[attempt]);
 return <section className="terra-pair terra-current" aria-labelledby="terra-catalog-title">
  <h2 id="terra-catalog-title">停采日期前后的文件记录</h2>
  {error?<button type="button" onClick={()=>setAttempt(n=>n+1)}>重新读取归档记录</button>:!data?<p role="status">正在读取机构目录与条带元数据…</p>:<>
   <p>NASA CMR 查询点为东经 85°、北纬 32°。下面逐日对照 h25v05 瓦片的两套日积雪目录，再核对另一类已入库的 12 月 1 日辐射条带。样本于 {data.manifest.fetchedAt.replace('T',' ').replace('Z',' UTC')} 取回。</p>
   <table className="terra-check-table"><caption>h25v05 · MODIS 每日积雪 · 版本 61</caption><thead><tr><th scope="col">覆盖日期 UTC</th>{data.catalogs.map(c=><th scope="col" key={c.platform}>{c.platform} · {c.hits} 条</th>)}</tr></thead><tbody>{data.days.map(day=><tr key={day}><th scope="row">{day}</th>{data.catalogs.map(c=>{const entry=c.entries.find(e=>e.time_start.startsWith(day));return <td key={c.platform}>{entry?<a href={'https://cmr.earthdata.nasa.gov/search/concepts/'+entry.id+'.umm_json'} title={entry.producer_granule_id} aria-label={c.platform+' '+day+' 颗粒记录'} target="_blank" rel="noreferrer">颗粒记录 ↗</a>:<span className="terra-check-missing">此次未列出</span>}</td>;})}</tr>)}</tbody></table>
   <p>查询截止到 12 月 1 日 16:00 UTC。末两行显示目录在取样时尚未列出对应颗粒。重新请求同一时间窗时，后续入库的文件可能改变结果。</p>
   <div className="terra-check-actions">{data.catalogs.map(c=><AssetDownload key={c.file} href={local(c.file)}>下载 {c.platform} 查询原件 <ArrowDownToLine size={13}/></AssetDownload>)}<AssetDownload href={local(manifestFile)}>下载查询范围与 SHA-256</AssetDownload></div>
   <details><summary>用同一查询复查 NASA 目录</summary><div className="terra-check-actions">{data.catalogs.map(c=><a href={c.url} key={c.file} target="_blank" rel="noreferrer">{c.platform} · 当前目录 <ArrowUpRight size={13}/></a>)}</div></details>
   <h3>12 月 1 日的两份 Terra 辐射条带</h3>
   {data.swaths.map(s=>{const r=s.record,time=r.TemporalExtent.RangeDateTime,name=r.DataGranule.Identifiers.find(x=>x.IdentifierType==='ProducerGranuleId')?.Identifier;return <article key={s.file}><small>{s.stream==='nrt'?'LANCE · 近实时':'LAADS · 标准处理'} / {r.CollectionReference.ShortName} {r.CollectionReference.Version}</small><h3>{name}</h3><dl><div><dt>覆盖 UTC</dt><dd>{time.BeginningDateTime.slice(11,16)}–{time.EndingDateTime.slice(11,16)}</dd></div><div><dt>生成 UTC</dt><dd>{r.DataGranule.ProductionDateTime.slice(11,19)}</dd></div></dl><div className="terra-check-actions"><a href={s.url} target="_blank" rel="noreferrer">CMR 修订 1 ↗</a><AssetDownload href={local(s.file)}>下载条带元数据 <ArrowDownToLine size={13}/></AssetDownload></div></article>;})}
   <p>两份条带取自全球目录，没有限制在积雪瓦片所在位置。它们分别证明对应的五分钟确有产品交付，未提供整星末次观测时刻。</p>
  </>}
 </section>;
}
