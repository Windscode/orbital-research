import {ArrowUpRight,Download} from 'lucide-react'
import AssetDownload from '../AssetDownload'
import {assetUrl} from '../assetUrl'
import {useRef,useEffect,type ReactNode} from 'react'
import './field-rig.css'

export function Rig({title,sub,children,href,action,script}:{title:string;sub:string;children:ReactNode;href:string;action:string;script?:string}){
 const panel=useRef<HTMLElement>(null)
 useEffect(()=>{
   if(history.state?.orbitalFieldReturn!==location.hash)return
   const id=requestAnimationFrame(()=>{
     panel.current?.scrollIntoView({block:'start',behavior:'instant'})
     const state={...history.state};delete state.orbitalFieldReturn
     history.replaceState(state,'',location.href)
   })
   return ()=>cancelAnimationFrame(id)
 },[])
 return <section ref={panel} className="field-rig" aria-label={title}>
   <header><strong>{title}</strong><span>{sub}</span></header>
   {children}
   <footer>
    <a href={href} onClick={e=>{
      if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return
      history.replaceState({...history.state,orbitalFieldReturn:location.hash},'',location.href)
    }}>{action}<ArrowUpRight size={16}/></a>
    {script&&<AssetDownload href={assetUrl('/repro/'+script)}><Download size={15}/>{script}</AssetDownload>}
   </footer>
 </section>
}
export function RigReadings({rows}:{rows:(string|number)[][]}){
 return <dl className="rig-readings">{rows.map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
}
export function RangeInput({label,readout,min=0,max,step=1,value,set}:{label:string;readout:string;min?:number;max:number;step?:number;value:number;set:(n:number)=>void}){
 return <label className="rig-slider"><span>{label}</span><input type="range" aria-label={label} min={min} max={max} step={step}
   value={value} aria-valuetext={readout} onChange={e=>set(e.target.valueAsNumber)}/><output>{readout}</output></label>
}
export function Retry({error,retry}:{error:boolean;retry:()=>void}){
 return <p className="rig-retry" role="status">{error?<>文件加载失败。<button onClick={retry}>重新读取</button></>:'读取原始样本…'}</p>
}
