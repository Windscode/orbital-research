import { canUseNavigationKey } from '../navigationKeys'
import {useMemo} from 'react'
import type {KeyboardEvent,MouseEvent} from 'react'
import type {Control} from './controls'
import type {Pair} from './Workbench'
import {againstRoll,maskNames,projection,rollData} from './analysis'
import {format,signed} from './controls'
import {blue,copper} from './Plot'

export function Projection({data:d,view,change,jump,pair}:Control&{pair:Pair}) {
  const roll=useMemo(()=>rollData(d),[d])
  const {star:j,row:axis,mask}=view, current=view.lc-d.meta.start
  const l=pair[j], s=l.sensor, m=s.meta
  const {radius,factor}=projection(d.meta.boresight,m)
  const actual=againstRoll(roll,axis?s.row:s.col,factor[axis])
  const center=againstRoll(roll,axis?l.y:l.x,factor[axis])
  const keep=actual.ok.map((_,i)=>i).filter(i=>actual.ok[i])
  const range=Math.ceil(Math.max(...keep.flatMap(i=>[Math.abs(actual.observed[i]),Math.abs(center.observed[i])]),
    25*Math.abs(factor[axis]))*10)/10
  const x=(v:number)=>250+v/25*250, y=(v:number)=>129-v/range*125
  const point=(i:number,centroid=false)=>[x(actual.index[i]),y(centroid?center.observed[i]:actual.observed[i])]
  const click=(e:MouseEvent<SVGSVGElement>)=>{
    const box=e.currentTarget.getBoundingClientRect()
    const dx=e.clientX-box.left,dy=e.clientY-box.top
    const scale=Math.min(box.width/500,box.height/258)
    let best=Infinity, winner=keep[0]
    for(const i of keep)for(const centroid of [false,true]) {
      const [u,v]=point(i,centroid)
      const distance=Math.hypot((u-250)*scale+box.width*.5-dx,(v-129)*scale+box.height*.5-dy)
      if(distance<best){best=distance;winner=i}
    }
    jump(d.meta.start+winner)
  }
  const keys=(e:KeyboardEvent<SVGSVGElement>)=>{
    if(!canUseNavigationKey(e))return;
    let selected:number|undefined
    switch(e.key){
      case 'ArrowRight':case 'ArrowUp':selected=keep.find(i=>i>current);break
      case 'ArrowLeft':case 'ArrowDown':selected=keep.filter(i=>i<current).pop();break
      case 'Home':selected=keep[0];break
      case 'End':selected=keep[keep.length-1];break
      default:return
    }
    e.preventDefault()
    if(selected!==undefined)jump(d.meta.start+selected)
  }
  const axisName=axis?'行':'列', field='POS_CORR'+(axis+1)
  const value=actual.ok[current]?'滚转偏差 '+signed(actual.index[current])+
    '″，管线 '+signed(actual.observed[current],3)+' px，孔径 '+signed(center.observed[current],3)+' px':
    '有质量标志，不进入拟合'
  return <section className="kd-section kd-projection">
    <header className="kd-line">
      <div><small>02　/　几何校验</small><h2>绕视轴转 1 角秒，星像移几格？</h2></div>
      <div className="kd-toggle" role="group" aria-label="选择几何校验的恒星与方向">
        <button type="button" aria-pressed={!j} onClick={()=>change({star:0})}>星 A</button>
        <button type="button" aria-pressed={!!j} onClick={()=>change({star:1})}>星 B</button>
        <button type="button" aria-pressed={!axis} onClick={()=>change({row:0})}>列方向</button>
        <button type="button" aria-pressed={!!axis} onClick={()=>change({row:1})}>行方向</button>
      </div>
    </header>
    <p>EPIC {m.epic} 离标称视轴 {format(radius,3)}°。同样的滚转角，在视场边缘扫过的弧更长。
      先按球面几何和目标窗口的天球坐标矩阵估算，再与管线给出的位移和当前孔径的质心对照。</p>
    <div className="kd-comparison">
      <figure className="kd-scatter">
        <figcaption>
          <b>{axisName}移 · px</b><span>─ 几何估算</span><span style={{color:blue}}>● 管线</span>
          <span style={{color:copper}}>○ 质心</span>
        </figcaption>
        <div className="kd-field">
          <div className="kd-y">
            <span>+{format(range,1)}</span><span>0</span><span>−{format(range,1)}</span>
          </div>
          <svg className="kd-dots" viewBox="0 0 500 258" onClick={click} onKeyDown={keys}
            role="slider" tabIndex={0} aria-label="点散点或按方向键选择无标志的长采样"
            aria-valuemin={d.meta.start} aria-valuemax={d.meta.stop}
            aria-valuenow={view.lc} aria-valuetext={'LC '+view.lc+'，'+value}>
            <path className="kd-grid" d="M0 129H500 M250 0V258 M0 66.5H500 M0 191.5H500 M125 0V258 M375 0V258"/>
            <line x1="0" x2="500" y1={y(-25*factor[axis])} y2={y(25*factor[axis])}
              stroke="#142e41" strokeWidth="1.8"/>
            {keep.map(i=><g key={i}>
              <circle cx={x(actual.index[i])} cy={y(center.observed[i])} r="2.85"
                fill="none" stroke={copper} opacity=".62"/>
              <circle cx={x(actual.index[i])} cy={y(actual.observed[i])} r="1.85" fill={blue} opacity=".78"/>
            </g>)}
            {actual.ok[current]&&<g>
              <path d={'M'+x(actual.index[current])+' 0v258'} stroke="#495f70" strokeDasharray="4 3"/>
              {[actual,center].map((v,j)=><circle key={j} cx={x(actual.index[current])}
                cy={y(v.observed[current])} r={j?7:5} stroke={j?copper:blue}
                strokeWidth="2.1" fill="none"/>)}
            </g>}
          </svg>
          <div className="kd-labels"><span>−25″</span><span>绕 X 轴的误差减均值</span><span>+25″</span></div>
        </div>
        <p>LC {view.lc}　{value}。点选任一散点可切换上方重放。</p>
      </figure>
      <div className="kd-proof">
        <table>
          <thead><tr><th>{axisName}方向</th><th>斜率 · px/″</th><th>残差 · px</th></tr></thead>
          <tbody>
            <tr><th>几何</th><td>{signed(factor[axis],5)}</td><td>基准</td></tr>
            <tr><th>管线</th><td>{signed(actual.fit,5)}</td><td>{format(actual.rms,5)}</td></tr>
            <tr><th>质心</th><td>{signed(center.fit,5)}</td><td>{format(center.rms,5)}</td></tr>
          </tbody>
        </table>
        <p>当前选用{maskNames[mask]}。{field} 是管线用多星运动模型给出的位移，质心由选中像元独立求出。两者各减去自己的均值，残差为相对几何估算的均方根差。</p>
        <p>取两颗星质量值均为零的 {actual.n} 帧。改孔径能改变质心，管线位移保持不变。注意对照星 B 左下方的邻光。</p>
        <button type="button" onClick={()=>change({star:1,row:1,mask:mask==='wide'?'sap':'wide',compare:false})}>
          {mask==='wide'?'看 B 的任务孔径':'看 B 的 7 × 7 孔径'} · 行方向
        </button>
      </div>
    </div>
    <details>
      <summary>几何估算与拟合的边界</summary>
      <p>视轴赤经 {d.meta.boresight[0]}°、赤纬 {d.meta.boresight[1]}°，恒星赤经 {m.sky[0]}°、赤纬 {m.sky[1]}°。
        把视轴与恒星的单位矢量叉乘，投影到恒星处的东、北方向，再乘 FITS 局部天球矩阵的逆。所得列、行系数为
        {signed(factor[0],6)}、{signed(factor[1],6)} px/″。符号取星像随 X 轴误差的实测方向。</p>
      <p>对每个 LC 内分配到的所有 ADATTERRX 样本求算术平均，转成角秒。用去均值后的滚转误差乘几何系数作预测，另用最小二乘拟合实测斜率。两者只对齐零点，未按实测斜率缩放预测。模型忽略另两轴、局部畸变变化、曝光时序权重和星像形状，残差也包含孔径截光及邻光。此处不能据此确定绝对指向精度。</p>
    </details>
  </section>
}
