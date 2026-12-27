import {useEffect,useState} from 'react';
import {ArrowDownToLine,ArrowUpRight} from 'lucide-react';
import {assetUrl} from './assetUrl';
import {cachedResource} from './cachedResource';
import AssetDownload from './AssetDownload';
import './mission-bulletins.css';
import './terra-catalog.css'

interface FileRef {file:string;url:string}
interface Manifest {fetchedAt:string;interval:{from:string;through:string};queries:(FileRef&{platform:string;hits:number})[];swaths:(FileRef&{stream:string})[]}
interface Comparison {queriedOn:string;queries:Manifest['queries'];tiles:(FileRef&{platform:string})[]}
interface CatalogEntry {id:string;time_start:string;producer_granule_id:string}
interface Swath {CollectionReference:{ShortName:string;Version:string};TemporalExtent:{RangeDateTime:{BeginningDateTime:string;EndingDateTime:string}};DataGranule:{ProductionDateTime:string;Identifiers:{Identifier:string;IdentifierType:string}[]}}
const local=(name:string)=>assetUrl('/data/terra-snow/'+name);
async function read<T>(file:string):Promise<T>{
 const response=await fetch(local(file));
 if(!response.ok)throw new Error(file);
 return response.json() as Promise<T>;
}
const manifestFile='collection-check-2026-12-02.json';
const comparisonFile='comparison-2026-12-26.json'
const snapshot=cachedResource(async()=>{
 const [manifest,revisit]=await Promise.all([read<Manifest>(manifestFile),read<Comparison>(comparisonFile)])
 const catalogs=async(queries:Manifest['queries'])=>Promise.all(queries.map(async query=>{
   const result=await read<{feed:{entry:CatalogEntry[]}}>(query.file);
   return {...query,entries:result.feed.entry};
 }))
 const products=<T extends FileRef>(list:T[])=>Promise.all(list.map(async ref=>({...ref,record:await read<Swath>(ref.file)})))
 const [first,second,swaths,tiles]=await Promise.all([catalogs(manifest.queries),catalogs(revisit.queries),products(manifest.swaths),products(revisit.tiles)])
 const days:string[]=[];
 for(let ms=Date.parse(manifest.interval.from);ms<=Date.parse(manifest.interval.through);ms+=86_400_000)days.push(new Date(ms).toISOString().slice(0,10));
 return {manifest,first,second,revisit,swaths,days,tiles};
});

export default function TerraCollectionCheck(){
 const [earlier,setEarlier]=useState(false)
 const [data,setData]=useState(snapshot.peek),[error,setError]=useState(false),[attempt,setAttempt]=useState(0);
 useEffect(()=>{let live=true;setError(false);snapshot.load().then(value=>{if(live)setData(value);}).catch(()=>{if(live)setError(true);});return()=>{live=false;};},[attempt]);
 const catalogs=(earlier?data?.first:data?.second)||[]
 return <section className="terra-pair terra-current" aria-labelledby="terra-catalog-title">
  <h2 id="terra-catalog-title">停采日期前后的文件记录</h2>
  {error?<button type="button" onClick={()=>setAttempt(n=>n+1)}>重新读取归档记录</button>:!data?<p role="status">正在读取机构目录与条带元数据…</p>:<>
   <p>固定青藏高原的查询点（85°E，32°N）与时间窗（11 月 24 日 00:00 至 12 月 1 日 16:00 UTC），只改变查目录的日期。每列对应一个 MODIS 日积雪产品。</p>
   <div className="tc-head" role="group" aria-label="选择目录快照">
     <button type="button" aria-pressed={earlier} onClick={()=>setEarlier(true)}>12.01 <span>首次查询</span></button>
     <button type="button" aria-pressed={!earlier} onClick={()=>setEarlier(false)}>12.26 <span>复查</span></button>
   </div>
   <p className="tc-readout" role="status">{earlier?'初查于 '+data.manifest.fetchedAt.replace('T',' ').replace('Z',' UTC')+'，末两日的颗粒尚未列出。':'复查于 '+data.revisit.queriedOn+'，两颗卫星各增加 2 条记录。新增按颗粒概念 ID 判断。'}</p>
   <table className="terra-check-table"><caption>h25v05 · MODIS 每日积雪 · 061 版</caption><thead><tr><th scope="col">覆盖日 UTC</th>{catalogs.map(c=><th scope="col" key={c.platform}>{c.platform} · {c.entries.length} 条</th>)}</tr></thead>
    <tbody>{data.days.map(day=><tr key={day}><th scope="row"><time dateTime={day}>{day.slice(5).replace('-',' / ')}</time></th>
     {catalogs.map(c=>{
      const entry=c.entries.find(e=>e.time_start.startsWith(day))
      const added=entry&&!data.first.find(a=>a.platform===c.platform)?.entries.some(e=>e.id===entry.id)
      return <td key={c.platform} className={added?'tc-new':undefined}>{entry?<a href={'https://cmr.earthdata.nasa.gov/search/concepts/'+entry.id+'.umm_json'} title={entry.producer_granule_id} aria-label={c.platform+' '+day+(added?' 新增':'')+'颗粒记录'} target="_blank" rel="noreferrer">{added?'新增':'颗粒'} ↗</a>:<span className="terra-check-missing">未列出</span>}</td>
     })}</tr>)}</tbody></table>
   <p>这里的“新增”指首次查询中没有出现。目录里的覆盖日不随查询时间移动。</p>
   <div className="terra-check-actions">{catalogs.map(c=><AssetDownload key={c.file} href={local(c.file)}>下载 {c.platform} {earlier?'初查':'复查'}原件 <ArrowDownToLine size={13}/></AssetDownload>)}<AssetDownload href={local(earlier?manifestFile:comparisonFile)}>范围与 SHA-256</AssetDownload></div>
   <details><summary>用同一请求复查 NASA 目录</summary><div className="terra-check-actions">{catalogs.map(c=><a href={c.url} key={c.file} target="_blank" rel="noreferrer">{c.platform} · 当前目录 <ArrowUpRight size={13}/></a>)}</div></details>
   <h3>12 月 1 日瓦片实际生成在哪一天？</h3>
   <p>读取两条 UMM-G 元数据的第 1 次修订，比较 DataGranule.ProductionDateTime。下图从 12 月 1 日 00:00 UTC 起算。生产、上线和获取元数据是三个时刻。</p>
   <div className="tc-tile-bars">{data.tiles.map(tile=>{
    const {DataGranule:g,TemporalExtent:t,CollectionReference:c}=tile.record
    const hours=(Date.parse(g.ProductionDateTime)-Date.parse(t.RangeDateTime.BeginningDateTime))/3600000
    return <div key={tile.file}>
      <div><strong>{tile.platform} · {c.ShortName}</strong> <time dateTime={g.ProductionDateTime}>{g.ProductionDateTime.replace('T',' ').slice(5,19)} UTC</time></div>
      <div className="tc-duration" aria-hidden="true"><div style={{width:Math.min(100,hours/168*100)+'%'}}/></div>
      <div><small>覆盖日起点后 {hours.toFixed(1)} 小时</small>
      <AssetDownload href={local(tile.file)}>下载{tile.platform} 修订 1 <ArrowDownToLine size={13}/></AssetDownload></div>
    </div>
   })}</div>
   <h3>12 月 1 日的两份 Terra 辐射条带</h3>
   {data.swaths.map(s=>{
    const r=s.record,time=r.TemporalExtent.RangeDateTime,name=r.DataGranule.Identifiers.find(x=>x.IdentifierType==='ProducerGranuleId')?.Identifier
    const id=s.file.replace(/\.json$/,'')
    const archived=id==='G4433983519-LANCEMODIS'
    return <article key={s.file}>
     <small>{s.stream==='nrt'?'LANCE · 近实时':'LAADS · 标准处理'} / {r.CollectionReference.ShortName} {r.CollectionReference.Version}</small>
     <h3>{name}</h3>
     <dl><div><dt>覆盖 UTC</dt><dd>{time.BeginningDateTime.slice(11,16)}–{time.EndingDateTime.slice(11,16)}</dd></div><div><dt>生成 UTC</dt><dd>{r.DataGranule.ProductionDateTime.slice(11,19)}</dd></div></dl>
     <p className="tc-readout">CMR {id} · 修订 1
      {archived&&<>。<time dateTime="2026-12-26">2026 年 12 月 26 日</time>复查时，这条近实时元数据的修订直链返回 HTTP 404。下方保留 12 月 1 日的原件快照。该结果仅涉及这一条修订，不能据此判断整个 MODIS 数据集的可用性。</>}
     </p>
     <div className="terra-check-actions">
      {!archived&&<a href={s.url} target="_blank" rel="noreferrer">CMR 修订 1 ↗</a>}
      <AssetDownload href={local(s.file)}>下载条带元数据快照 <ArrowDownToLine size={13}/></AssetDownload>
      {archived&&<AssetDownload href={local(manifestFile)}>原始地址与 SHA-256 <ArrowDownToLine size={13}/></AssetDownload>}
     </div>
    </article>
   })}
   <p>两份条带取自全球目录，没有限制在积雪瓦片所在位置。它们分别证明对应的五分钟确有产品交付，未提供整星末次观测时刻。<a href="https://mcst.gsfc.nasa.gov/news/terra-modis-end-science" target="_blank" rel="noreferrer">MODIS 定标团队的记录</a>给出 Terra MODIS 接到安全模式指令的时间，约为 15:50 UTC。</p>
  </>}
 </section>;
}
