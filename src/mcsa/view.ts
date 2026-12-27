import {bases,dates,type Basis,type TestDate} from './analysis'

export type View={
  date:TestDate
  group:number
  basis:Basis
  current:number
  thermal:number
  bias:number
}

export const defaults:View={date:dates[1],group:6,basis:'bus',current:37,thermal:31,bias:0}

export function fromAddress(hash:string):View{
  const q=new URLSearchParams(hash.split('?')[1]??'')
  const index=(name:string,maximum:number,fallback:number)=>{
    const key=q.get(name)??''
    return /^[1-9]\d?$/.test(key)&&Number(key)<=maximum?Number(key):fallback
  }
  const value=q.get('bias')
  return {
    date:dates.find(d=>d===q.get('date'))??defaults.date,
    group:index('group',12,defaults.group),
    basis:bases.find(d=>d===q.get('basis'))??defaults.basis,
    current:index('amp',38,defaults.current+1)-1,
    thermal:index('rtd',36,defaults.thermal+1)-1,
    bias:value==='-1.5'||value==='1.5'?Number(value):0,
  }
}

// In-place edits preserve the model, reader, assembly and any other
// navigation parameters. Passing no context yields a standalone link.
export function mcsaAddress(state:View,context=''){
  const q=new URLSearchParams(context.split('?')[1]??'')
  for(const key of ['view','date','group','basis','amp','rtd','bias'])q.delete(key)
  q.set('view','mcsa')
  q.set('date',state.date)
  q.set('group',String(state.group))
  if(state.basis!==defaults.basis)q.set('basis',state.basis)
  if(state.current!==defaults.current)q.set('amp',String(state.current+1))
  if(state.thermal!==defaults.thermal)q.set('rtd',String(state.thermal+1))
  if(state.bias)q.set('bias',String(state.bias))
  return '#/research?'+q
}
