import { canUseNavigationKey } from '../navigationKeys'
import {useLayoutEffect,useMemo,useRef} from 'react'
import type {KeyboardEvent,MouseEvent} from 'react'
import {clamp,match,native,reading as fmt,select,step} from './beams'
import type {Comparison,Dataset,Field,Selected} from './beams'

type Plate='raw'|'smooth'|'hfi'
export interface Display {
  d:Dataset
  comparison:Comparison
  here:Selected
  offset:number
  pick:(p:Selected)=>void
}
const palette=[
  [9,19,38],[22,53,85],[43,103,131],[89,159,164],
  [154,178,157],[226,172,107],[249,207,137],[255,248,214],
]
export const colour=(a:number)=>{
  const n=palette.length-1,x=clamp(a,0,1)*n,i=Math.min(n-1,Math.floor(x))
  return palette[i].map((lo,k)=>Math.round(lo+(palette[i+1][k]-lo)*(x-i)))
}
const lut=Array.from({length:1024},(_,k)=>colour(k/1023))
const scales={
  aquila:{low:-50,high:1200,k:70,ticks:[-50,0,100,300,1200]},
  polaris:{low:-6,high:40,k:6,ticks:[-6,0,6,16,40]},
}
const stretch=(field:Field,z:number)=>{
  const {low,high,k}=scales[field]
  return Math.asinh((z-low)/k)/Math.asinh((high-low)/k)
}
const plateName={raw:'赫歇尔原分辨率',smooth:'赫歇尔展宽',hfi:'普朗克实测'}
const nav:Record<string,[number,number]>={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}
const project=(e:MouseEvent)=>{const r=e.currentTarget.getBoundingClientRect()
  return {x:(e.clientX-r.left)/r.width,y:(e.clientY-r.top)/r.height}}
const move=(e:KeyboardEvent,props:Display)=>{
  if(!canUseNavigationKey(e))return;
  const v=nav[e.key]
  if(v){e.preventDefault();props.pick(step(props.comparison.rows,props.here,...v))}
  if(e.key==='Home'||e.key==='End'){
    e.preventDefault()
    const id=props.d.meta.checks[e.key==='Home'?0:1][0]
    props.pick(props.comparison.rows.find(p=>p.id===id)!)
  }
}
const centre=(props:Display)=>{
  const mid=(props.d.meta.side-1)/2
  props.pick(select(props.comparison.rows,props.d,mid,mid))
}
function PlateItem(props:Display & {mode:Plate}){
  const {mode,d,comparison,offset,pick,here}=props
  const {side:n,pad,field}=d.meta
  const raw=mode==='raw',planck=mode==='hfi'
  const plane=raw?d.raster:planck?null:comparison.map
  const add=planck?0:offset
  const ref=useRef<HTMLCanvasElement>(null)
  // The pixels, the FWHM overlay and the numeric readout must paint together.
  useLayoutEffect(()=>{
    const ctx=ref.current?.getContext('2d')
    if(!ctx)return
    const buf=ctx.createImageData(n,n)
    for(let j=0;j<n;j++)for(let i=0;i<n;i++){
      const k=j*n+i,b=plane?plane[(j+pad)*d.width+i+pad]+add:d.pixels[d.cells[k]].intensity
      const c=lut[clamp(Math.round(1023*stretch(field,b)),0,1023)]
      buf.data[4*k]=c[0];buf.data[4*k+1]=c[1];buf.data[4*k+2]=c[2];buf.data[4*k+3]=255
    }
    ctx.putImageData(buf,0,0)
  },[d,n,pad,field,add,plane])
  const x=here.x+.5,y=here.y+.5,fwhm=raw?native:planck?match:comparison.target
  const value=planck?here.intensity:(raw?here.raw:here.value)+add
  const name=plateName[mode]
  return <figure className={'sm-plate sm-'+mode}>
    <figcaption><span>{name}</span><small>{fmt(fwhm,1)}″</small></figcaption>
    <button className="sm-image" type="button" onClick={e=>{
      if(e.detail===0)return centre(props)
      const {x,y}=project(e)
      pick(select(comparison.rows,d,x*n-.5,y*n-.5))
    }} onKeyDown={e=>move(e,props)}
      aria-label={name+'，'+fmt(value)+' 兆央斯基每球面度。方向键切换天球像元'}>
      <canvas ref={ref} width={n} height={n}/>
      <svg viewBox={'0 0 '+n+' '+n} aria-hidden="true">
        <path d={'M0 '+y+'H'+n} stroke="#fcffec" opacity=".52" strokeDasharray="6 5"/>
        <g transform={'translate('+x+' '+y+')'} strokeWidth="1.4" fill="none">
          <circle r={fwhm/20} stroke="#042239" strokeWidth="3.2"/>
          <circle r={fwhm/20} stroke="#fff7e8"/>
          <path d="M-23 0H-7M7 0H23M0 -23V-7M0 7V23" stroke="#04172a" strokeWidth="3.4"/>
          <path d="M-23 0H-7M7 0H23M0 -23V-7M0 7V23" stroke="#fffbdc"/>
        </g>
        <g transform="translate(14 326)">
          <rect width="84" height="25" rx="4" fill="#031323" opacity=".72"/>
          <path d="M12 14V19H72V14" fill="none" strokeWidth="2" stroke="#e5edde"/>
          <text x="42" y="14" fontSize="15" textAnchor="middle" fill="#fff">10′</text>
        </g>
      </svg>
    </button>
    <div><b>{fmt(value)}</b><small>MJy/sr</small></div>
  </figure>
}

export function Plates(props:Display){
  const {field}=props.d.meta
  return <>
    <section className="sm-grid" aria-label="同一区域的三幅星图">
      <PlateItem mode="raw" {...props}/><PlateItem mode="smooth" {...props}/><PlateItem mode="hfi" {...props}/>
    </section>
    <div className="sm-legend"><div>
      <div className="sm-ramp" style={{background:'linear-gradient(90deg,'+
        palette.map(c=>'rgb('+c.join(',')+')').join(',')+')'}}/>
      {scales[field].ticks.map((v,i)=><span key={v} style={{left:stretch(field,v)*100+'%'}}>
        {i===4?'≥':''}{v}</span>)}
    </div><small>MJy/sr · 非线性色阶</small></div>
  </>
}

/** Image-plane slice through the nearest SPIRE row. HEALPix is drawn as
 * steps along the stored ownership map, never bilinearly interpolated. */
export function Profile(props:Display){
  const {d,comparison,here,offset,pick}=props
  const {field,side:n,pad}=d.meta
  const y=clamp(Math.round(here.y),0,n-1)
  const k=(y+pad)*d.width+pad
  const offsetRows=field==='aquila'?[[-50,0,100,300,1000,7000],[0,100,300,1000,7000]]:[[ -6,0,5,15,40,100]]
  const ticks=offsetRows[offset?1:0]
  const z0=ticks[0],z1=ticks[ticks.length-1],scale=field==='aquila'?90:8
  const x=(i:number)=>50+354*(i+.5)/n
  const projectY=(z:number)=>191-166*Math.asinh((z-z0)/scale)/Math.asinh((z1-z0)/scale)
  const lines=useMemo(()=>{
    const points=[d.raster,comparison.map].map(map=>Array.from({length:n},(_,i)=>
      (i?'L':'M')+x(i).toFixed(2)+' '+projectY(map[k+i]+offset).toFixed(2)).join(''))
    let path='',last=-1
    for(let i=0;i<n;i++){
      const at=d.cells[y*n+i]
      if(last!==at)path+=(i?'H'+x(i-.5)+'V':'M50 ')+projectY(d.pixels[at].intensity).toFixed(2)
      last=at
    }
    return [...points,path+'H404']
  },[comparison,d,offset,y,k,n,z0,scale,z1])
  return <section className="sm-chart">
    <h3>穿过所选像元的横切线</h3>
    <div className="sm-symbols">
      <span>原图</span><span>展宽后</span><span>普朗克</span>
    </div>
    <button type="button" aria-label="星图横切线，按左右方向键换点" className="sm-graph"
      onKeyDown={e=>move(e,props)} onClick={e=>{
        if(e.detail===0)return centre(props)
        pick(select(comparison.rows,d,((project(e).x*424-50)/354)*n-.5,y))
      }}>
      <svg viewBox="0 0 424 225" aria-hidden="true">
        {ticks.map(t=><g key={t}>
          <path stroke="#304c60" d={'M50 '+projectY(t)+'H404'}/>
          <text x="42" y={projectY(t)+4} textAnchor="end">{t}</text>
        </g>)}
        <path d={'M'+x(here.x)+' 19V191'} stroke="#fff" strokeDasharray="3 4"/>
        <g fill="none" strokeLinejoin="round">
          <path d={lines[0]} stroke="#c0ccda" strokeWidth="1.3"/>
          <path d={lines[1]} stroke="#f8ac62" strokeWidth="2.3"/>
          <path d={lines[2]} stroke="#7cd0e0" strokeWidth="1.8" strokeDasharray="4 2"/>
        </g>
        {[0,15,30,45,60].map(t=><text x={50+354*t/60} y="212" textAnchor="middle" key={t}>{t}′</text>)}
      </svg>
    </button>
    <p>从图左缘起算切平面角距。纵轴为非线性亮度刻度，单位 MJy/sr。取最近的 10″ 栅格行，与精确中心插值略有差别。</p>
  </section>
}

export function Scatter(props:Display){
  const {d,comparison:{rows},offset,here,pick}=props
  const field=d.meta.field
  const [lo,hi]=field==='aquila'?[-100,1900]:[-10,75]
  // Adjust plot extent to contain all data including unsmoothed SPIRE peaks.
  const high=Math.max(hi,...rows.map(p=>p.value+offset))
  const x=(v:number)=>60+335*(v-lo)/(high-lo)
  const y=(v:number)=>190-164*(v-lo)/(high-lo)
  const ticks=field==='aquila'?[0,600,1200,1800]:[0,20,40,60]
  const path=useMemo(()=>rows.map(p=>'M'+x(p.intensity).toFixed(2)+' '+y(p.value+offset).toFixed(2)+'h.1').join(''),
    [rows,offset,high,lo])
  const sx=x(here.intensity),sy=y(here.value+offset)
  return <section className="sm-chart">
    <h3>同一方向的两次亮度测量</h3>
    <div className="sm-axes">纵轴 · 展宽后　横轴 · 普朗克</div>
    <button type="button" aria-label="两仪器的散点图，方向键换点" className="sm-graph"
      onKeyDown={e=>move(e,props)} onClick={e=>{
        if(e.detail===0)return centre(props)
        const a=project(e)
        const distance=(p:Selected)=>(x(p.intensity)-424*a.x)**2+(y(p.value+offset)-225*a.y)**2
        pick(rows.reduce((b,p)=>distance(p)<distance(b)?p:b))
      }}>
      <svg viewBox="0 0 424 225" aria-hidden="true">
        {ticks.map(t=><g key={t}>
          <path d={'M60 '+y(t)+'H395M'+x(t)+' 26V190'} stroke="#2a495c" fill="none"/>
          <text x={x(t)} y="212" textAnchor="middle">{t}</text>
          <text x="48" y={y(t)+4} textAnchor="end">{t}</text>
        </g>)}
        <path d="M60 190L395 26" fill="none" stroke="#9eabba" strokeDasharray="4 4"/>
        <path d={path} stroke="#6acad9" strokeLinecap="round" strokeWidth="2.5" opacity=".74"/>
        <circle r="6" cx={sx} cy={sy} fill="#f7b06d" stroke="#142135" strokeWidth="2"/>
      </svg>
    </button>
    <p>每个点对应一个普朗克像元中心，虚线表示亮度相等。两轴均为线性 MJy/sr。选点可回到三幅星图。</p>
  </section>
}
