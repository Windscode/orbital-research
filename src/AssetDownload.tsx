import {useState} from 'react';
import {readDownload} from './downloadResponse';
/** Download local published assets through a Blob, including in embedded browsers. */
export default function AssetDownload({href,name,className,children}:{href:string;name?:string;className?:string;children:React.ReactNode}){
 const [busy,setBusy]=useState(false),[failure,setFailure]=useState<{href:string;message:string}|null>(null);
 return <><a href={href} download={name||true} className={className} aria-busy={busy} onClick={async event=>{
  if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
  event.preventDefault();if(busy)return;setBusy(true);setFailure(null);
  try{
   const response=await fetch(href);
   const blob=await readDownload(response,href),url=URL.createObjectURL(blob),a=document.createElement('a');
   a.href=url;a.download=name||new URL(href,location.href).pathname.split('/').at(-1)||'download';a.click();
   setTimeout(()=>URL.revokeObjectURL(url),1000);
  }catch(error){setFailure({href,message:error instanceof TypeError?'网络请求未能完成。':error instanceof Error?error.message:'下载未完成。'});}finally{setBusy(false);}
 }}>{children}</a>{failure?.href===href&&<span role="status" className="asset-download-status">{failure.message} <a href={href} target="_blank" rel="noreferrer">直接打开文件 ↗</a></span>}</>;
}
