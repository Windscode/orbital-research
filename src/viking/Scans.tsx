import { canUseNavigationKey } from '../navigationKeys'
import {useLayoutEffect,useMemo,useRef,useState} from 'react'
import type {KeyboardEvent,MouseEvent} from 'react'
import {ArrowDown,ArrowLeft,ArrowRight,ArrowUp,ChevronDown,Crosshair} from 'lucide-react'
import {bounded,epipolar,inside,movePoint,pixel,propose,similarity,value} from './stereo'
import type {Camera,Data,Pair,Pixel,Solution} from './stereo'

export type Experiment={data:Data;pick:Pair;select:(p:Pair)=>void;contrast:boolean;result:Solution|null}
const keys:Record<string,Pixel>={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}
const controls=[
  ['ArrowUp','上一行',ArrowUp],['ArrowLeft','前一列',ArrowLeft],
  ['ArrowRight','后一列',ArrowRight],['ArrowDown','下一行',ArrowDown],
] as const
const tone=['#ffb36a','#6fe6ef']
const read=(n:number,k=2)=>n.toFixed(k)
const zoomW=51,zoomH=35
function relative(e:MouseEvent,w:number,h:number):Pixel{
  const r=e.currentTarget.getBoundingClientRect()
  return [Math.floor((e.clientX-r.left)*w/r.width),Math.floor((e.clientY-r.top)*h/r.height)]
}
function Scan({k,data,pick,select,contrast}:{k:Camera}&Experiment){
  const {meta:m,images}=data,{width:w,height:h}=m,f=m.frames[k]
  const main=useRef<HTMLCanvasElement>(null),lens=useRef<HTMLCanvasElement>(null)
  const [x,y]=pixel(pick,k),[u,v]=f.origin
  const x0=x-u,y0=y-v
  const range=m.cloud?[22,141]:f.diode==='BB4'?[20,178]:[20,189]
  const [black,white]=contrast?range:[0,255]
  useLayoutEffect(()=>{
    const ctx=main.current?.getContext('2d')
    if(!ctx)return
    const image=ctx.createImageData(w,h)
    for(let i=0;i<w*h;i++){
      const intensity=255*(images[k][i]-black)/(white-black)
      image.data[4*i]=intensity;image.data[4*i+1]=intensity;image.data[4*i+2]=intensity
      image.data[4*i+3]=255
    }
    ctx.putImageData(image,0,0)
  },[images,w,h,black,white,k])
  useLayoutEffect(()=>{
    const ctx=lens.current?.getContext('2d')
    if(!main.current||!ctx)return
    ctx.imageSmoothingEnabled=false
    ctx.fillStyle='#0c1b27';ctx.fillRect(0,0,zoomW,zoomH)
    ctx.drawImage(main.current,-x0+(zoomW-1)/2,-y0+(zoomH-1)/2)
  },[images,k,x0,y0,black,white])
  const set=(a:number,b:number)=>select(movePoint(pick,k,bounded(m,k,[a,b])))
  const step=(key:string,n=1)=>{
    const [i,j]=keys[key]
    set(x+i*n,y+j*n)
  }
  const key=(e:KeyboardEvent)=>{
    if(!canUseNavigationKey(e))return;
    if(!Object.hasOwn(keys,e.key))return
    e.preventDefault();step(e.key,e.shiftKey?10:1)
  }
  const curve=useMemo(()=>k?epipolar(m,[pick[0],pick[1]]).map(({xy:[a,b]},j)=>
    (j?'L':'M')+(a-u+.5).toFixed(2)+' '+(b-v+.5).toFixed(2)).join(''):'',
    [m,k,pick[0],pick[1],u,v])
  const number=value(data,k,[x,y]),label='相机 '+(k+1)+'，原图第 '+x+' 列，第 '+y+' 行，DN '+number
  const moveKeys='。方向键逐格移动，按住 Shift 每次移动十格'
  const r=w*.019
  return <section className={'vs-scan vs-cam'+k}>
    <header><strong>相机 {k+1}</strong><span>{f.file}</span><small>Sol {f.sol}</small></header>
    <button type="button" className="vs-image" aria-label={label+moveKeys}
      onClick={e=>{
        if(e.detail===0)return
        const [a,b]=relative(e,w,h)
        set(u+a,v+b)
      }} onKeyDown={key}>
      <canvas ref={main} width={w} height={h}/>
      <svg viewBox={'0 0 '+w+' '+h} aria-hidden="true">
        {m.usable<w&&<g>
          <rect x={m.usable} width={w-m.usable} height={h} fill="#0b1e34" opacity=".63"/>
          <path d={'M'+m.usable+' 0V'+h} stroke="#ffdc9b" strokeDasharray="5 5" strokeWidth="2"/>
          <text transform={'translate('+(m.usable+14)+' 14) rotate(90)'} fontSize="20" fill="#fff">复扫</text>
        </g>}
        {curve&&<g fill="none" strokeLinecap="round">
          <path d={curve} stroke="#050d19" strokeWidth={r*.23} opacity=".68"/>
          <path d={curve} stroke="#ffe1a7" strokeWidth={r*.1}/>
        </g>}
        <g transform={'translate('+(x0+.5)+' '+(y0+.5)+') scale('+r/10+')'} fill="none">
          {['#00121c',tone[k]].map((color,i)=><g key={color} stroke={color} strokeWidth={i?1.55:3.5}>
            <circle r="10"/><path d="M-21 0H-7M7 0H21M0 -21V-7M0 7V21"/>
          </g>)}
          <circle r="1.2" fill={tone[k]}/>
        </g>
        <g transform={'translate('+(w*.034)+' '+(h-.062*w)+')'}>
          <rect width={w*.21} height={w*.047} rx={w*.005} fill="#061421" opacity=".75"/>
          <path d={'M'+w*.013+' '+w*.019+'v'+w*.012+'h'+(f.step===.12?10:2)/f.step+'v-'+w*.012}
            stroke="#fff6e4" strokeWidth={w*.002} fill="none"/>
          <text x={w*.13} y={w*.033} fontSize={w*.028} fill="#fff">{f.step===.12?'10°':'2°'}</text>
        </g>
      </svg>
    </button>
    <div className="vs-fine">
      <button type="button" className="vs-lens" aria-label={'放大窗，'+label+moveKeys} onKeyDown={key}
        onClick={e=>{
          if(e.detail===0)return
          const [a,b]=relative(e,zoomW,zoomH)
          set(x+a-25,y+b-17)
        }}>
        <canvas ref={lens} width={zoomW} height={zoomH}/>
        <svg viewBox="0 0 51 35" aria-hidden="true">
          {['#0a1828',tone[k]].map((s,i)=><g key={s} stroke={s} strokeWidth={i?.28:.69} fill="none">
            <path d="M12 17.5H23M28 17.5H39M25.5 4V15M25.5 20V31"/>
            <rect x="25" y="17" width="1" height="1"/>
          </g>)}
        </svg>
      </button>
      <div className="vs-position">
        <span><b>{x}</b> 列</span><span><b>{y}</b> 行</span><span>DN <b>{number}</b></span>
      </div>
      <div className="vs-pad" role="group" aria-label={'逐格微调相机 '+(k+1)}>
        {controls.map(([id,name,Icon])=>{
          const [i,j]=keys[id]
          return <button key={id} type="button" className={id} title={name}
            disabled={!inside(m,k,[x+i,y+j])} aria-label={'相机 '+(k+1)+' '+name} onClick={()=>step(id)}>
            <Icon size={17}/></button>
        })}
        <Crosshair size={15} aria-hidden="true"/>
      </div>
    </div>
  </section>
}

function Suggestion({data,pick,select}:Experiment){
  const [hint,set]=useState<ReturnType<typeof propose>|undefined>()
  const score=similarity(data,pick)
  return <div className="vs-suggest">
    <p>先点相机 1 的地物，再到相机 2 的浅黄线附近找同一点。放大窗可点选，方向键逐格微调。
      当前 13 × 13 格相关系数为 {score===null?'—':read(score,3)}。</p>
    <button type="button" onClick={()=>set(propose(data,pixel(pick,0)))}>沿线找候选点</button>
    {hint!==undefined&&<div role="status">
      {hint?<>
        <p>相机 2 第 {hint.pick[2]} 列、第 {hint.pick[3]} 行，相关系数 {read(hint.score,3)}。
          {hint.rival!==null&&<>相隔至少 10 格的次选为 {read(hint.rival,3)}。</>}
          {hint.score<.6||hint.rival!==null&&hint.score-hint.rival<.05?'纹理区分度低，请核对周围轮廓。':'请核对石块边缘和光影。'}</p>
        <button type="button" onClick={()=>{select(hint.pick);set(undefined)}}>移到候选点</button></>:
        <p>附近没有可比较的正相关窗口。试试远离图边、轮廓清楚的岩块。</p>}
    </div>}
  </div>
}

export function Scans(props:Experiment){
  const {result:r,data,pick}=props
  const metres=(n:number)=>read(n,n<10?3:1)+' m'
  return <>
    <div className="vs-frames"><Scan k={0} {...props}/><Scan k={1} {...props}/></div>
    <div className="vs-measures" aria-live="polite" aria-atomic="true">
      <div><small>相机 1 斜距</small><b>{r?metres(r.s):'—'}</b></div>
      <div><small>相机 2 斜距</small><b>{r?metres(r.t):'—'}</b></div>
      <div><small>两视线夹角</small><b>{r?read(r.angle,3)+'°':'—'}</b></div>
      <div><small>最近间隙</small><b>{r?read(r.miss*1000,1)+' mm':'—'}</b></div>
    </div>
    {(!r||r.crossTrack>3||r.subPixel)&&<p className="vs-caution" role="status">{!r?
      '视线接近平行或会合位置在镜头后方。检查是否选中了同一个地物。':
      r.subPixel?'两条视线的夹角小于一个扫描步长。即使间隙很小，改变一格也可能让前向解消失。':
      '两条视线相差约 '+read(r.crossTrack,1)+' 格。上方只列出射线几何，暂不宜把它当成地物距离。'}</p>}
    <Suggestion key={pick[0]+'-'+pick[1]} {...props}/>
    {data.meta.cloud&&<Repeats {...props}/>}
  </>
}

function Repeats({data,pick}:Experiment){
  const {meta,images}=data
  const lines=([0,1] as const).map(k=>{
    const row=pick[2*k+1],start=(row-1)*meta.width+750
    const a=Array.from(images[k].subarray(start,start+45))
    const mean=a.reduce((v,q)=>v+q,0)/a.length
    const sd=Math.sqrt(a.reduce((v,q)=>v+(q-mean)**2,0)/a.length)
    return {k,row,a,mean,sd}
  })
  const extent=Math.max(20,...lines.flatMap(({a,mean})=>a.map(q=>Math.abs(q-mean))))
  const step=4*Math.ceil(extent/20)
  return <details className="vs-repeat">
    <summary>为什么影像右端有条纹？<ChevronDown size={17}/></summary>
    <p>相机扫到末端后保持方位，从第 751 列到第 795 列原地重复扫描了 45 次。测距只取第一次。
      下图用相同的纵向尺度，把两台相机各自所选行的 45 个原始 DN 与各自行均值比较。纵向每格 {step} DN，每个量化级为 4 DN。</p>
    <div>{lines.map(({k,row,a,mean,sd})=>{
      const sy=(i:number)=>36-(i-mean)*6/step
      return <figure key={k}>
        <figcaption>相机 {k+1} · 第 {row} 行　均值 {read(mean,1)}　标准差 {read(sd,2)}</figcaption>
        <svg viewBox="0 0 374 78" role="img" aria-label="末端同方向的重复读数">
          {[-5,-4,-3,-2,-1,0,1,2,3,4,5].map(n=>
            <path key={n} d={'M10 '+sy(n*step+mean)+'H364'} stroke={n?'#344d5e':'#96acb8'} strokeWidth=".75"/>)}
          <polyline points={a.map((q,i)=>(11+i*8)+','+sy(q)).join(' ')} strokeWidth="1.7"
            fill="none" stroke={tone[k]}/>
        </svg>
      </figure>
    })}</div>
    <p>各行方差取平均后开方，整幅分别为 {meta.cloud!.repeatRms.map(x=>read(x,2)).join(' 和 ')} DN。
      这是重复扫描的离散程度，包含量化和场景变化。两机的取景不同，不能直接相减作为噪声。</p>
  </details>
}
