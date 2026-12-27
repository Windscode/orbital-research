import { modes, order, type Channel, type Display } from './analysis'

export type View={channel:Channel;year:number;sample:number;mode:Display}
export type Change=(v:Partial<View>)=>void
export const initial:View={channel:'1B',year:2024,sample:5,mode:'replace'}

export function decodeAddress(hash:string):View{
  const q=new URLSearchParams(hash.split('?')[1]??'')
  const year=q.get('year')??'',sample=q.get('sample')??''
  return {
    channel:order.find(k=>k===q.get('channel'))??initial.channel,
    year:/^20\d{2}$/.test(year)&&Number(year)<=2024?Number(year):initial.year,
    sample:/^[1-5]$/.test(sample)?Number(sample):initial.sample,
    mode:modes.find(k=>k===q.get('display'))??initial.mode,
  }
}

// Change only this study's controls. The model, reader, part selection,
// and outer navigation history belong to the surrounding application.
export function address(v:View,context=''){
  const q=new URLSearchParams(context.split('?')[1]??'')
  for(const k of ['view','channel','year','sample','display'])q.delete(k)
  q.set('view','iss-power')
  q.set('channel',v.channel)
  if(v.year!==initial.year)q.set('year',String(v.year))
  if(v.sample!==initial.sample)q.set('sample',String(v.sample))
  if(v.mode!==initial.mode)q.set('display',v.mode)
  return '#/research?'+q
}
