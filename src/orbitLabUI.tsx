import {canUseNavigationKey} from './navigationKeys';
import {useEffect,useState,type ReactNode} from 'react';
export function save(data:unknown,name:string,type='application/json'){const url=URL.createObjectURL(new Blob([typeof data==='string'?data:JSON.stringify(data,null,2)],{type}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
export const number=(v:number,d=2)=>(Math.abs(v)<.5*10**(-d)?0:v).toLocaleString('en-US',{minimumFractionDigits:d,maximumFractionDigits:d});
const format=(v:number)=>String(Number(v.toFixed(5)));
/** Keep a computed preset exact until its displayed digits actually change.
 * A typed difference too small to show must not create an invisible ellipse. */
export function committedOrbitValue(draft:string,value:number,min:number,max:number){
 const parsed=draft.trim()?Number(draft):NaN;
 if(!Number.isFinite(parsed)||format(parsed)===format(value))return value;
 return Math.min(max,Math.max(min,Number(format(parsed))));
}
export function Field({name,value,min,max,step=1,unit='',onChange}:{name:string;value:number;min:number;max:number;step?:number;unit?:string;onChange:(n:number)=>void}){
 const [draft,setDraft]=useState(format(value));
 useEffect(()=>setDraft(format(value)),[value]);
 const commit=()=>{
   const next=committedOrbitValue(draft,value,min,max);
   setDraft(format(next));
   if(next!==value)onChange(next);
 };
 const clamp=(next:number)=>Math.max(min,Math.min(max,Number(next.toFixed(12))));
 function slide(raw:number){
   if(raw===min||raw===max)return onChange(raw);
   onChange(clamp(min+Math.round((raw-min)/step)*step));
 }
 return <div className="mission-field">
   <span>{name}<span>
     <input aria-label={`${name}数值`} type="number" min={min} max={max} step="any" value={draft}
       onChange={e=>setDraft(e.target.value)} onBlur={commit}
       onKeyDown={e=>{if(e.key==='Enter')e.currentTarget.blur();if(e.key==='Escape')setDraft(format(value));}}/>
     <small>{unit}</small>
   </span></span>
   <input aria-label={name} aria-valuetext={format(value)+unit} type="range" min={min} max={max}
     step="any" value={value} onChange={e=>slide(Number(e.target.value))}
     onKeyDown={e=>{
       if(!canUseNavigationKey(e))return;
       const delta=({ArrowLeft:-1,ArrowDown:-1,ArrowRight:1,ArrowUp:1,PageDown:-10,PageUp:10} as Record<string,number>)[e.key];
       if(delta){e.preventDefault();onChange(clamp(value+delta*step));}
     }}/>
 </div>;
}
export function Metric({label,value,unit}:{label:string;value:string;unit?:string}){return <div className="mission-metric"><span>{label}</span><strong>{value}<small>{unit}</small></strong></div>;}
export function Assumptions({title,children}:{title:string;children:ReactNode}){return <div className="lab-assumptions"><strong>{title}</strong><p>{children}</p></div>;}
