import { ArrowUpRight } from 'lucide-react'
import type { ReactNode } from 'react'

export const orange='#ff9c62',blue='#99d7ec',paper='#ecf5fb',muted='#adc1d2',grid='#35485d'

export function Plate({source,title,caption,link,children}:{
  source:string;title:string;caption:ReactNode;link:[string,string];children:ReactNode
}){
 return <figure className="lf-plate">
   <header><small>{source}</small><strong>{title}</strong></header>
   {children}
   <figcaption>{caption} <a href={link[0]}>{link[1]}<ArrowUpRight size={14}/></a></figcaption>
 </figure>
}
export function Slider({label,min,max,value,set,step=1,unit='',show}:{
 label:string;min:number;max:number;step?:number;value:number;set:(v:number)=>void;unit?:string;show?:string
}){
 const text=show??(value+(unit?' '+unit:''))
 return <label className="lf-slider"><span>{label}</span><input type="range" aria-label={label} min={min} max={max} step={step} value={value} aria-valuetext={text} onChange={e=>set(e.currentTarget.valueAsNumber)}/><b>{text}</b></label>
}
export function Switch({label,choices,value,set}:{label:string;choices:[string,string][];value:string;set:(v:string)=>void}){
 return <div className="lf-switch" role="group" aria-label={label}>{choices.map(([id,l])=><button key={id} aria-pressed={value===id} onClick={()=>set(id)}>{l}</button>)}</div>
}
export function Readings({rows}:{rows:[string,string][]}){
 return <dl className="lf-readings" aria-live="polite">{rows.map(([name,v])=><div key={name}><dt>{name}</dt><dd>{v}</dd></div>)}</dl>
}
export function Status({error,retry}:{error:boolean;retry:()=>void}){
 return <div className="lf-status" role="status">{error?<button onClick={retry}>未读取到原始数据，重新加载</button>:'正在读取核对数据…'}</div>
}
