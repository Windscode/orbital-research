import { canUseNavigationKey } from '../navigationKeys'
import type {KeyboardEvent,PointerEvent,ReactNode} from 'react'
import {clamp,format} from './controls'

export const CA='#ffb36b', CB='#77e3ec'
export const blue='#166888', copper='#af4d13'
export function extent(values:number[], floor=1e-5, signed=false):[number,number] {
  const valid=values.filter(Number.isFinite)
  if(!valid.length)return [-1,1]
  const lo=Math.min(...valid), hi=Math.max(...valid), pad=Math.max(floor,(hi-lo)*.08)
  if(signed) {
    const s=Math.max(Math.abs(lo),Math.abs(hi))+pad
    return [-s,s]
  }
  return [lo-pad,hi+pad]
}
export const X=(i:number,n:number)=>1000*(i+.5)/n
export const Y=(v:number,bounds:[number,number])=>160-160*(v-bounds[0])/(bounds[1]-bounds[0])
export function line(points:number[],bounds:[number,number],positions?:number[]) {
  let start=true,out=''
  for(let i=0;i<points.length;++i) {
    const y=Y(points[i],bounds), x=positions?positions[i]:X(i,points.length)
    if(!Number.isFinite(x)||!Number.isFinite(y)){start=true;continue}
    out+=(start?'M':'L')+x.toFixed(3)+' '+y.toFixed(3)
    start=false
  }
  return out
}

type PlotProps={
  title:string; children:ReactNode; bounds:[number,number]; digits:number
  count:number; current:number; change:(i:number)=>void; label:(i:number)=>string
  footer?:ReactNode; className?:string; scale?:string; legend?:ReactNode
}
export function Plot(p:PlotProps) {
  const {title,children,bounds,count,current,label,change,footer,legend}=p
  const setIndex=(e:PointerEvent<HTMLDivElement>)=>{
    const box=e.currentTarget.getBoundingClientRect()
    change(clamp(Math.floor((e.clientX-box.left)/box.width*count),0,count-1))
  }
  const key=(e:KeyboardEvent<HTMLDivElement>)=>{
    if(!canUseNavigationKey(e))return;
    const step=e.shiftKey?10:1
    const command:Record<string,number>={
      ArrowRight:current+step,ArrowLeft:current-step,ArrowUp:current+step,ArrowDown:current-step,
      PageUp:current+10,PageDown:current-10,Home:0,End:count-1,
    }
    if(command[e.key]!==undefined) {
      e.preventDefault()
      change(clamp(command[e.key],0,count-1))
    }
  }
  return <figure className={'kd-plot '+(p.className??'')}>
    <figcaption><strong>{title}</strong>{legend}</figcaption>
    <div className="kd-field">
      <div className="kd-y" aria-hidden="true">
        <span>{format(bounds[1],p.digits)}</span>
        <span>{format((bounds[0]+bounds[1])*.5,p.digits)}</span>
        <span>{format(bounds[0],p.digits)}</span>
      </div>
      <div className="kd-graph" tabIndex={0} role="slider" aria-label={title}
        aria-valuemin={1} aria-valuemax={count} aria-valuenow={current+1} aria-valuetext={label(current)}
        onKeyDown={key}
        onPointerDown={e=>{
          if(e.button!==0)return
          e.currentTarget.setPointerCapture(e.pointerId)
          setIndex(e)
        }}
        onPointerMove={e=>{if(e.currentTarget.hasPointerCapture(e.pointerId))setIndex(e)}}>
        <svg viewBox="0 0 1000 160" preserveAspectRatio="none" aria-hidden="true">
          <path d="M0 40H1000 M0 80H1000 M0 120H1000 M250 0V160 M500 0V160 M750 0V160"
            className="kd-grid"/>
          {children}
          <path d={'M'+X(current,count)+' 0v160'} className="kd-cursor"/>
        </svg>
      </div>
      {footer && <div className="kd-labels" aria-hidden="true">{footer}</div>}
    </div>
  </figure>
}
export function Stroke({values,bounds,colour,positions,dashed=false}:{
  values:number[];bounds:[number,number];colour:string;positions?:number[];dashed?:boolean
}) {
  return <path d={line(values,bounds,positions)} className="kd-stroke" stroke={colour}
    strokeDasharray={dashed?'5 3':undefined}/>
}
export function Legend({colour,children}:{colour:string;children:ReactNode}) {
  return <span className="kd-letter" style={{color:colour}}>{children}</span>
}
