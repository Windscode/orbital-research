import { canUseNavigationKey } from '../navigationKeys'
import {useMemo,useState} from 'react'
import type {KeyboardEvent,PointerEvent} from 'react'
import {ChevronLeft,ChevronRight,Download} from 'lucide-react'
import type {Light} from './analysis'
import type {Control} from './controls'
import {clamp,clock,format,saveCsv,signed} from './controls'
import {code,commonShift,crossing,DUMP,FIRE,frames,index,lcStamp,maskNames,masks,quality,toCSV} from './analysis'
import {CA,CB,extent,Legend,Plot,Stroke,X} from './Plot'

const colours=[CA,CB]
export type Pair = [Light,Light]
type Props = Control & {pair:Pair}
const pixelsColour = (v:number) => {
  const stops=[[7,20,36],[12,39,58],[35,97,131],[92,177,204],[239,226,170],[255,255,248]]
  const x = clamp(Math.asinh(v/300)/Math.asinh(150000/300),0,1)*(stops.length-1)
  const k = Math.min(stops.length-2,Math.floor(x))
  return 'rgb('+stops[k].map((c,j)=>Math.round(c+(x-k)*(stops[k+1][j]-c))).join(',')+')'
}
function Stamp({light,i,k}:{light:Light;i:number;k:number}) {
  const {sensor,series,mask,n,variation}=light, v=series[i]
  const {meta:m,pixels}=sensor, {width:w,height:h,origin}=m
  const [cursor,select]=useState(()=>Math.round(m.center[1])*w+Math.round(m.center[0]))
  const x=cursor%w, y=Math.floor(cursor/w), stride=m.mask.length
  const value=pixels[i*stride+cursor], unavailable=!Number.isFinite(v.flux)
  const label=origin[0]+x+' 列 '+(origin[1]+y)+' 行，'+(Number.isFinite(value)?
    format(value,1)+' 电子每秒，'+(mask[cursor]?'计入孔径':'孔径外'):'缺测')
  const pointer=(e:PointerEvent<SVGSVGElement>)=>{
    const rect=e.currentTarget.getBoundingClientRect()
    const ix=clamp(Math.floor((e.clientX-rect.left)*w/rect.width),0,w-1)
    const iy=clamp(h-1-Math.floor((e.clientY-rect.top)*h/rect.height),0,h-1)
    select(iy*w+ix)
  }
  const keypad=(e:KeyboardEvent<SVGSVGElement>)=>{
    if(!canUseNavigationKey(e))return;
    const keys:Record<string,number>={
      ArrowUp:Math.min(stride-w+x,cursor+w),ArrowDown:Math.max(x,cursor-w),
      ArrowRight:Math.min(cursor+w-1-x,cursor+1),ArrowLeft:Math.max(cursor-x,cursor-1),
      Home:0,End:stride-1,
    }
    if(keys[e.key]!==undefined){e.preventDefault();select(keys[e.key])}
  }
  // Draw only the outside of the mask, including disconnected outlines.
  const edges=useMemo(()=>mask.map((taken,id)=>{
    if(!taken)return ''
    const x=id%w,y=h-1-Math.floor(id/w)
    let edge=''
    if(x===0||!mask[id-1])edge+='M'+x+' '+y+'v1'
    if(x===w-1||!mask[id+1])edge+='M'+(x+1)+' '+y+'v1'
    if(!mask[id+w])edge+='M'+x+' '+y+'h1'
    if(!mask[id-w])edge+='M'+x+' '+(y+1)+'h1'
    return edge
  }).join(''),[mask,h,w])
  const before=series[i-1], delta=crossing(light,i)
  const colour=colours[k]
  return <article className="kd-stamp">
    <header><Legend colour={colour}>{k?'B':'A'}</Legend><span>EPIC {m.epic}</span>
      <small>{n} 格</small></header>
    <div className="kd-plate">
      <svg viewBox={'0 0 '+w+' '+h} width={w*32} height={h*32} role="slider"
        tabIndex={0} aria-label={'EPIC '+m.epic+' 探测器像元，方向键选格'}
        aria-valuemin={1} aria-valuemax={stride} aria-valuenow={cursor+1} aria-valuetext={label}
        onKeyDown={keypad} onPointerDown={pointer}
        onPointerMove={e=>{if(e.pointerType==='mouse')pointer(e)}}>
        {m.mask.map((_,j)=>{
          const flux=pixels[i*stride+j]
          const xx=j%w,yy=h-1-Math.floor(j/w)
          return <g key={j}>
            <rect x={xx} y={yy} width="1" height="1" stroke="#2b4758" strokeWidth=".018"
              fill={Number.isFinite(flux)?pixelsColour(flux):'#102434'}/>
            {!Number.isFinite(flux)&&<path d={'M'+xx+' '+(yy+1)+'l1 -1'} stroke="#365265" strokeWidth=".025"/>}
          </g>
        })}
        <path d={edges} stroke="#051b28" strokeWidth=".15" fill="none"/>
        <path d={edges} stroke={colour} strokeWidth=".085" fill="none"/>
        {!unavailable && <>
          {before&&Number.isFinite(before.flux)&&<circle cx={before.x+.5} cy={h-before.y-.5}
            r=".135" fill="none" stroke="#122536" strokeWidth=".06"/>}
          <g transform={'translate('+(v.x+.5)+' '+(h-v.y-.5)+')'}>
            <path d="M-.48 0H.48 M0-.48V.48" stroke="#031320" strokeWidth=".145"/>
            <path d="M-.48 0H.48 M0-.48V.48" stroke="#ff674c" strokeWidth=".078"/>
          </g>
        </>}
        <rect x={x+.06} y={h-y-.94} width=".88" height=".88" fill="none" stroke="#fff"
          strokeDasharray=".18 .07" strokeWidth=".05"/>
      </svg>
      {unavailable && <span>本帧缺测</span>}
    </div>
    <div className="kd-pixread"><span>{origin[0]+x} 列 · {origin[1]+y} 行</span>
      <span>{Number.isFinite(value)?format(value,1)+' e⁻/s':(m.mask[cursor]&1)?'缺测':'未采集'}</span></div>
    <dl>
      <div><dt>孔径通量</dt><dd>{format(v.flux,0)} <small>e⁻/s</small></dd></div>
      <div><dt>偏离中位数</dt><dd style={{color:colour}}>{signed(variation[i])} ‰</dd></div>
      <div><dt>质心列 / 行</dt><dd>{format(v.x+origin[0],3)} / {format(v.y+origin[1],3)}</dd></div>
      <div><dt>跨帧列移</dt><dd>{delta?signed(delta.x,3):'—'} px</dd></div>
    </dl>
  </article>
}
function Traces({data:d,pair,view,jump,change}:Props) {
  const {row,compare}=view, i=view.lc-d.meta.start, n=frames(d)
  const track=pair.map(t=>t.track[row])
  const variation=pair.map(t=>compare?t.pdc:t.variation)
  const motion=extent(track.flat(),.01,true), flux=extent(variation.flat(),.01,true)
  const props={
    change:(j:number)=>jump(j+d.meta.start),count:n,current:i,
    label:(j:number)=>'长采样 '+(d.meta.start+j)+'，'+code(quality(d,j)),
    footer:['05-18','05-19','05-20','05-21','05-22'].map(day=><span key={day}>{day}</span>),
  }
  const flags=pair[0].series.map((_,j)=>{
    const q=quality(d,j)
    if(!(q&FIRE))return null
    return <rect key={j} x={X(j,n)-3} y="0" width="6" height="160"
      fill={q&DUMP?'#ff785e':'#e2ebed'} opacity={(q&DUMP) ? .58 : .22}/>
  })
  const draw=(points:number[][],b:[number,number])=><>{flags}
    {points.map((a,k)=><Stroke key={k} values={a} bounds={b} colour={colours[k]} dashed={k===1}/>)}</>
  const numbers=(points:number[][])=>points.map((a,k)=>
    <Legend key={k} colour={colours[k]}>{k?'B':'A'} {signed(a[i],3)}</Legend>)
  return <div className="kd-traces">
    <div className="kd-line">
      <div className="kd-toggle" role="group" aria-label="质心坐标方向">
        {(['列方向','行方向'] as const).map((label,k)=>
          <button type="button" key={k} aria-pressed={k===row} onClick={()=>change({row:k?1:0})}>{label}</button>)}
      </div>
      <span>两星相关系数 <b>{format(commonShift(pair[0],pair[1],row).r,4)}</b></span>
    </div>
    <Plot title={'质心'+(row?'行':'列')+'移 · px'} {...props} digits={2} bounds={motion}
      legend={numbers(track)}>{draw(track,motion)}</Plot>
    <div className="kd-line">
      <div className="kd-toggle" role="group" aria-label="通量曲线来源">
        <button type="button" aria-pressed={!compare} onClick={()=>change({compare:false})}>当前孔径</button>
        <button type="button" aria-pressed={compare} onClick={()=>change({compare:true})}>管线校正后</button>
      </div>
      <span>相对中位数 · ‰</span>
    </div>
    <Plot title={compare?'PDCSAP · ‰':'通量变化 · ‰'} {...props} digits={flux[1]<1?2:1}
      bounds={flux} legend={numbers(variation)}>{draw(variation,flux)}</Plot>
    <p>橙实线 A，蓝虚线 B。灰带标记确定喷气，红带另有飞轮卸载。白线为当前采样。点击或拖动曲线选帧。</p>
  </div>
}

export function Workbench(props:Props) {
  const {pair,data:d,view,jump,change}=props, {lc,mask,compare}=view
  const i=lc-d.meta.start, n=index(d,i), q=quality(d,i)
  const marks=Array.from(d.stars[0].quality.subarray(d.meta.start-d.meta.first,d.meta.stop-d.meta.first+1),
    (v,k)=>v&FIRE?d.meta.start+k:0).filter(Boolean)
  const stamp=clock(lcStamp(d,n),true)
  const changeMask=(mask:typeof masks[number])=>change({mask,compare:false})
  const caption={
    sap:'任务孔径按每颗星分别选格。试把范围改到 7 × 7，观察 B 左下的亮源怎样牵动质心。',
    core:'中心取 FITS 目标坐标最近的整格。小孔径排除了部分邻光，也会截断移动星像的边缘。',
    wide:'B 的 7 × 7 方框切进左下方的亮源。切到行方向，两星测得的行移一同变向了吗？',
    all:'纳入全部采集格后，B 左侧的亮源也在求和范围内。此时质心代表整片光，不能单独代表 B。',
  }[mask]
  return <section className="kd-console" id="k2-review">
    <header className="kd-line">
      <div>
        <strong>LC {lc}</strong><span>{stamp} · UTC 约值</span>
      </div>
      <div><span className={'kd-status'+(q&DUMP?' unload':q&FIRE?' fire':'')}>{code(q)}</span>
        <span>质量值 {q}</span></div>
    </header>
    <div className="kd-scrub">
      <button type="button" disabled={i===0} onClick={()=>jump(lc-1)} aria-label="上一帧">
        <ChevronLeft size={18}/></button>
      <input type="range" min={d.meta.start} max={d.meta.stop} step={1} value={lc}
        aria-label="长采样编号" aria-valuetext={'LC '+lc+'，'+stamp+'，'+code(q)}
        onChange={e=>jump(e.currentTarget.valueAsNumber)}/>
      <button type="button" disabled={lc===d.meta.stop} onClick={()=>jump(lc+1)} aria-label="下一帧">
        <ChevronRight size={18}/></button>
    </div>
    <div className="kd-events" role="group" aria-label="四天内有确定喷气标志的全部长采样">
      {marks.map(v=>{
        const slot=v-d.meta.first, unload=!!(d.stars[0].quality[slot]&DUMP)
        return <button key={v} className={unload?'unload':''} type="button"
          aria-label={'LC '+v+(unload?' 卸载':' 喷气')} aria-pressed={lc===v} onClick={()=>jump(v)}>
          {unload?'卸载 ':''}{v}</button>
      })}
    </div>
    <div className="kd-line kd-aperture">
      <div className="kd-toggle" role="group" aria-label="两颗星的测光孔径">
        {masks.map(k=><button type="button" key={k} aria-pressed={mask===k}
          onClick={()=>changeMask(k)}>{maskNames[k]}</button>)}
      </div>
      <button type="button" onClick={()=>saveCsv(toCSV(d,pair[0],pair[1],mask),'k2-c05-'+mask+'.csv')}>
        <Download size={15}/>导出 196 帧</button>
    </div>
    <div className="kd-stage">
      <div className="kd-frames">
        <div className="kd-stamps">
          {pair.map((light,k)=><Stamp light={light} key={k} i={i} k={k}/>)}
        </div>
        <p>色框圈出计入的格子。红十字是当前质心，小圆是前一帧。列向右，行向上。
          跨帧列移取后一帧减前一帧。点击或用方向键读单格。</p>
      </div>
      <Traces {...props}/>
    </div>
    <div className="kd-hint">
      <p>{q&DUMP?'卸载时两份长采样都缺少校准像元。请看前后帧的位移和下方滚转遥测。':caption}
        {d.stars[1].quality[n]!==q?' 本帧 B 还置了 8192 位，表示孔径关联的辅助像元检出宇宙线。':''}</p>
      <span>通量均方根偏差 · ‰
        {pair.map((t,k)=><Legend key={k} colour={colours[k]}>{k?'B':'A'} {format(compare?t.pdcRms:t.rms,3)}</Legend>)}
      </span>
    </div>
    <details>
      <summary>查看测光和归一化方法</summary>
      <p>两个窗口相距约 103.5 角秒，属于同一 CCD 输出通道。原图是已扣背景的 FLUX，色阶统一按反双曲正弦拉伸。每格按采集掩模筛选，未采集和缺测格画斜线。通量 F 是选格读数之和。列质心为 Σ（列号 × 读数）／ F，行质心同理。没有再扣背景、裁掉负值或拟合点扩散函数。</p>
      <p>曲线保留带标志的有效值。以两星质量值同时为零的 188 帧为基准，分别减去质心中位数，通量换成 1,000 ×（F ／ 中位数 − 1）。相关系数和相对中位数的均方根偏差也只取这 188 帧。任务孔径依 APERTURE 的值 2 位选格，两星与 SAP_FLUX 的最大差分别为 {format(pair[0].sensor.meta.maxDifference,5)} 和 {format(pair[1].sensor.meta.maxDifference,5)} e⁻/s。</p>
      <p>“管线校正后”只把通量曲线切到归档 PDCSAP_FLUX，质心和左侧读数仍按当前孔径计算。校正沿用各星原有任务孔径，不能当作当前改选孔径的校正结果。短时的波动也可能来自天体本身、像元响应和混入的邻光。</p>
    </details>
  </section>
}
