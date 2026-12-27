import {useEffect,useState} from 'react'
type Values=Record<string,number|string>
export function fieldValue(key:string,initial:number,low:number,high:number,step=1){
 const raw=new URLSearchParams(location.hash.split('?')[1]).get(key)
 const n=Number(raw)
 return raw&&/^\d+$/.test(raw)&&n>=low&&n<=high&&Number.isInteger((n-low)/step)?n:initial
}
export function updateField(values:Values){
 const [route,query]=location.hash.split('?')
 const params=new URLSearchParams(query)
 for(const [key,value] of Object.entries(values)){
    if(value==='')params.delete(key)
    else params.set(key,String(value))
 }
 history.replaceState(history.state,'',route+'?'+params.toString())
}
export function useFieldNumber(key:string,initial:number,low:number,high:number,step=1):[number,(n:number)=>void]{
 const [value,apply]=useState(()=>fieldValue(key,initial,low,high,step))
 useEffect(()=>{
   const sync=()=>apply(fieldValue(key,initial,low,high,step))
   window.addEventListener('hashchange',sync)
   return ()=>window.removeEventListener('hashchange',sync)
 },[key,initial,low,high,step])
 return [value,(n)=>{apply(n);updateField({[key]:n})}]
}
