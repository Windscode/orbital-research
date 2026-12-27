import type {StationId} from '../slrObservations'
import {choices, counts, order, profile, type ChangeKey} from './analysis'

export type View={station:StationId;point:number;test:ChangeKey;detrend:boolean}
export type Change=(update:Partial<View>)=>void
export const initial:View={station:'simosato',point:3,test:'linear',detrend:false}

export function decodeAddress(hash:string):View{
  const q=new URLSearchParams(hash.split('?')[1]??'')
  const station=order.find(id=>id===q.get('station'))??initial.station
  const point=q.get('point')??''
  return {
    station,point:/^\d+$/.test(point)&&Number(point)>0&&Number(point)<=counts[station]?Number(point):profile(station).defaultPoint,
    test:choices.find(t=>t===q.get('test'))??initial.test,
    detrend:station==='simosato'&&q.get('trend')==='removed',
  }
}

export function address(v:View,hash=''){
  const q=new URLSearchParams(hash.split('?')[1]??'')
  for(const name of ['view','station','point','test','trend'])q.delete(name)
  q.set('view','slr-forecast')
  q.set('station',v.station)
  q.set('point',String(v.point))
  if(v.test!==initial.test)q.set('test',v.test)
  if(v.detrend&&v.station==='simosato')q.set('trend','removed')
  return '#/research?'+q
}

export function observationAddress(view:View){
  return '#/lab?'+new URLSearchParams({experiment:'laser-ranging',station:view.station,point:String(view.point)})
}

export function visit(id:string){
  const el=document.getElementById('sfp-'+id)
  el?.focus({preventScroll:true})
  el?.scrollIntoView({block:'start'})
}

export function signed(n:number,digits=3){
  const zero=Number(n.toFixed(digits))===0
  return (zero?'':n<0?'−':'+')+Math.abs(n).toFixed(digits)
}

export function pick(times:number[],fraction:number){
  const t=times[0]+(times[times.length-1]-times[0])*fraction
  return times.reduce((best,x,i)=>Math.abs(x-t)<Math.abs(times[best]-t)?i:best,0)+1
}

export function scale(values:number[]){
  if(!values.length||!values.every(Number.isFinite))throw new Error('缺少有效坐标')
  let lo=Math.min(...values,0),hi=Math.max(...values,0)
  if(lo===hi){lo=-1;hi=1}
  const base=(hi-lo)/5,pow=10**Math.floor(Math.log10(base))
  const step=([1,1.5,2,2.5,4,5,10].find(v=>v*pow>=base)??10)*pow
  const lower=Math.floor(lo/step),upper=Math.ceil(hi/step)
  const ticks=Array.from({length:upper-lower+1},(_,i)=>(lower+i)*step)
  const digits=Math.max(0,Math.ceil(-Math.log10(step)))+(step/10**Math.floor(Math.log10(step))%1===0?0:1)
  return {ticks,digits,position:(v:number)=>100*(upper-v/step)/(upper-lower)}
}
