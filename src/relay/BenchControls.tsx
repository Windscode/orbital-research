import {Check,Copy,Download,RotateCcw} from 'lucide-react'
import {useState} from 'react'

export function Param({label,value,set,min,max,step=1,unit}:{label:string;value:number;set:(v:number)=>void;min:number;max:number;step?:number;unit:string}){
 return <label className="rs-slider"><span>{label} <b>{value} {unit}</b></span>
 <input type="range" aria-label={label} aria-valuetext={value+' '+unit} min={min} max={max} step={step} value={value} onChange={e=>set(e.currentTarget.valueAsNumber)}/></label>
}

export function parseParam(params:URLSearchParams,name:string,base:number,min:number,max:number,step=1){
 const raw=params.get(name)
 if(!raw?.trim()||!Number.isFinite(+raw))return base
 return Math.min(max,Math.max(min,min+Math.round((+raw-min)/step)*step))
}
export function BenchActions({href,makeCsv,name,reset}:{href:string;makeCsv:()=>string;name:string;reset:()=>void}){
 const [done,setDone]=useState(''),[manual,setManual]=useState(false)
 const full=new URL(href,location.href).href
 async function copy(){
   try{await navigator.clipboard.writeText(full);setDone(full);setManual(false)}
   catch{setManual(true)}
 }
 function save(){
   const blob=new Blob([makeCsv()],{type:'text/csv;charset=utf-8'})
   const url=URL.createObjectURL(blob)
   const a=document.createElement('a')
   a.href=url;a.download=name+'.csv';a.click()
   setTimeout(()=>URL.revokeObjectURL(url),2000)
 }
 return <div className="rs-actions">
   <button onClick={save}><Download size={15}/>导出 CSV</button>
   <button onClick={copy}>{done===full?<><Check size={15}/>已复制</>:<><Copy size={15}/>复制实验链接</>}</button>
   <button onClick={reset}><RotateCcw size={15}/>重置</button>
   {manual&&<input aria-label="手动复制实验链接" value={full} readOnly onFocus={e=>e.currentTarget.select()}/>}
 </div>
}
export function Indicators({rows}:{rows:[string,string][]}){
 return <dl className="rs-indicators">{rows.map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
}
