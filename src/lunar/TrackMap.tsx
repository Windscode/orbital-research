import {assetUrl} from '../assetUrl'
import {observation,type Readout} from './geometry'
import {orbit} from './PassPlayer'
import './track.css'
const points=Array.from({length:orbit.span/10+1},(_,i)=>{
  const p=observation(orbit,i*10)
  return {x:p.lon+180,y:90-p.lat,time:p.t}
})
const track=points.map((p,i)=>{
  const prev=points[i-1]
  return (prev&&Math.abs(p.x-prev.x)<180?'L':'M')+p.x.toFixed(3)+' '+p.y.toFixed(3)
}).join('')

export function TrackMap({point,seek}:{point:Readout;seek:(seconds:number)=>void}){
  return <>
    <div className="moon-track">
      <svg viewBox="0 0 360 180" role="img" aria-label="等距圆柱投影月面图，东经为正，橙色为星下轨迹" onClick={e=>{
        const b=e.currentTarget.getBoundingClientRect(), x=(e.clientX-b.left)*360/b.width,y=(e.clientY-b.top)*180/b.height
        const distance=(v:typeof points[number])=>Math.hypot(v.x-x,v.y-y)
        const nearest=points.reduce((best,p)=>distance(p)<distance(best)?p:best)
        seek(nearest.time)
      }}>
        <image href={assetUrl('/images/lro/track-map.webp')} width="360" height="180"/>
        <path d="M0 90H360 M180 0V180 M90 0V180 M270 0V180 M0 45H360 M0 135H360" stroke="#fff8" strokeDasharray="2 2" strokeWidth=".4"/>
        <path d={track} stroke="#17120f" strokeWidth="2" fill="none"/>
        <path d={track} stroke="#ff7438" strokeWidth="1.1" fill="none"/>
        <circle cx={point.lon+180} cy={90-point.lat} r="3.6" fill="#ff652a" stroke="#fff" strokeWidth="1.4"/>
      </svg>
      <div aria-hidden="true"><span>180° W</span><span>90° W</span><span>0°</span><span>90° E</span><span>180° E</span></div>
    </div>
    <p className="track-hint">点图跳到最近的轨迹采样点 · 10 秒间隔</p>
  </>
}
