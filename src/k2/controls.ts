import {groups,masks,shortFlags} from './analysis'
import type {Channel,Group,Mask} from './analysis'
import type {Data} from './archive'

export type State = {
  lc:number; mask:Mask; row:Channel; star:Channel; shot:number|null
  compare:boolean; mode:Group; unload:number
}
export const defaultState:State = {
  lc:108593, mask:'sap', row:0, star:0, shot:null, compare:false, mode:'group', unload:108605,
}
// A direct link to either in-window desaturation should show its own wheel plot.
const defaultUnload = (lc:number) => lc===108701 ? lc : defaultState.unload
export type Control = {
  data:Data; view:State; change:(s:Partial<State>)=>void
  jump:(n:number)=>void
}
function integer(v:string|null,lo:number,hi:number) {
  const n=Number(v)
  return v && /^\d+$/.test(v) && Number.isInteger(n) && lo<=n && n<=hi ? n:null
}
export function readState(hash:string):State {
  const query=new URLSearchParams(hash.split('?')[1]), def=defaultState
  const lc=integer(query.get('lc'),108575,108770)??def.lc
  const unload=integer(query.get('unload'),107645,111101)
  return {
    lc, mask:masks.find(k=>k===query.get('aperture'))??def.mask,
    row:query.get('axis')==='row'?1:0, star:query.get('star')==='b'?1:0,
    shot:integer(query.get('sc'),1,30), compare:query.get('pdc')==='1',
    mode:groups.find(k=>k===query.get('intervals'))??def.mode,
    unload:unload && (unload-107645)%96===0?unload:defaultUnload(lc),
  }
}
export function address(s:State, current='') {
  const q=new URLSearchParams({view:'k2-drift',lc:String(s.lc),aperture:s.mask})
  const fields=['axis','star','sc','pdc','intervals','unload']
  if(s.row)q.set('axis','row')
  if(s.star)q.set('star','b')
  if(s.shot)q.set('sc',String(s.shot))
  if(s.compare)q.set('pdc','1')
  if(s.mode!==defaultState.mode)q.set('intervals',s.mode)
  if(s.unload!==defaultUnload(s.lc))q.set('unload',String(s.unload))
  for(const [k,v] of new URLSearchParams(current.split('?')[1]))
    if(!fields.includes(k) && !q.has(k))q.set(k,v)
  return '#/research?'+q
}
export function shotIndex(d:Data,s:State) {
  const flags=shortFlags(d,s.lc-d.meta.first)
  return s.shot===null?(flags.known[0]??flags.possible[0]??14):s.shot-1
}
export const clamp=(v:number,lo:number,hi:number)=>Math.min(hi,Math.max(lo,v))
export const format=(x:number,digits=2,plus=false)=>{
  if(!Number.isFinite(x))return '—'
  const digitsOnly=Math.abs(x).toFixed(digits)
  return (Number(digitsOnly)?x<0?'−':plus?'+':'':'')+digitsOnly
}
export function clock(mjd:number,full=false) {
  if(!Number.isFinite(mjd))return '—'
  const stamp=new Date(Math.round((mjd-40587)*86400)*1000).toISOString()
  return stamp.slice(5,10)+' '+stamp.slice(11,full?19:16)
}
export const signed=(x:number,digits=2)=>format(x,digits,true)
export function saveCsv(csv:string,name:string) {
  const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}))
  const link=document.createElement('a')
  link.href=url;link.download=name;link.click()
  setTimeout(()=>URL.revokeObjectURL(url),1000)
}
