import {useEffect,useState} from 'react';
import {ArrowDownToLine} from 'lucide-react';
import {assetUrl} from './assetUrl';
import TerraCollectionCheck from './TerraCollectionCheck';
import AssetDownload from './AssetDownload';
import {cachedResource} from './cachedResource';

const records=[{platform:'Terra',id:'G3245037744-NSIDC_CPRD'},{platform:'Aqua',id:'G3334314410-NSIDC_CPRD'}];
interface Granule {
 GranuleUR:string;TemporalExtent:{RangeDateTime:{BeginningDateTime:string;EndingDateTime:string}};
 DataGranule:{ProductionDateTime:string;ArchiveAndDistributionInformation:{SizeInBytes:number;Checksum:{Algorithm:string;Value:string}}[]};
}
const url=(id:string)=>assetUrl('/data/terra-snow/'+id+'.json');
const archive=cachedResource(()=>Promise.all(records.map(async record=>{
  const response=await fetch(url(record.id));
  if(!response.ok)throw new Error();
  return {...record,granule:await response.json() as Granule};
})));
export default function TerraProductPair(){
 const [data,setData]=useState(archive.peek),[error,setError]=useState(false),[attempt,setAttempt]=useState(0);
 useEffect(()=>{let live=true;setError(false);archive.load().then(v=>{if(live)setData(v);}).catch(()=>{if(live)setError(true);});return()=>{live=false;};},[attempt]);
 return <><TerraCollectionCheck/><section className="terra-pair"><h2>历史对照与校验值 · 2024 年 5 月 14 日</h2><p>2024 年第 135 日 · h25v05 · 产品版本 61。下列字段直接读取 NASA CMR 颗粒元数据的第 1 次修订。</p>{error?<button onClick={()=>setAttempt(v=>v+1)}>重新读取两份文件记录</button>:!data?<p role="status">正在读取颗粒元数据…</p>:data.map(({id,platform,granule:g})=>{
 const file=g.DataGranule.ArchiveAndDistributionInformation[0],period=g.TemporalExtent.RangeDateTime;
 return <article key={id}><small>{platform} / MODIS</small><h3>{g.GranuleUR}</h3><dl><div><dt>UTC 覆盖日</dt><dd>{period.BeginningDateTime.slice(0,10)}</dd></div><div><dt>产品生成 UTC</dt><dd>{g.DataGranule.ProductionDateTime.replace('T',' ').slice(0,19)}</dd></div><div><dt>科学文件字节数</dt><dd>{file.SizeInBytes.toLocaleString()}</dd></div></dl><details><summary>科学文件的 SHA-256</summary><code>{file.Checksum.Value}</code></details><AssetDownload href={url(id)}>下载该颗粒的元数据 <ArrowDownToLine size={14}/></AssetDownload></article>;})}<p>两份日合成的时间覆盖都是 00:00:00–23:59:59 UTC。元数据说明有哪些文件可取。要检验某个像元是否有雪，还需要科学文件中的积雪值和质量层。</p></section></>;
}
