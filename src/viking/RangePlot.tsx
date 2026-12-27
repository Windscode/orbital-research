import {Download} from 'lucide-react'
import {address,range,sensitivity,toCSV} from './stereo'
import type {Catalog,State} from './stereo'
import type {Experiment} from './Scans'
import {save} from './Surface'
const fmt=(n:number,j=3)=>(Number(n.toFixed(j))===0?0:n).toFixed(j).replace('-','−')
const delta=(n:number)=>(n>=.00005?'+':'')+(Math.abs(n)<1?fmt(n*1000,1)+' mm':fmt(n,1)+' m')
const metres=(n:number)=>fmt(n,n<10?3:1)+' m'

function Transfer({catalog,state,index}:{catalog:Catalog;state:State;index:number}){
  // Four hand-identified features are shared by the SUR and BB4 products.
  // Post-landing epochs and local times differ, even within each pair.
  const shared=index>=0&&index<4?index:0
  return <div className="vs-compare">
    <h3>同一处轮廓，换两组扫描再量一次</h3>
    <p>第 {catalog.survey.frames[1].sol} 与第 {catalog.survey.frames[0].sol} 个火星日的全景在前，第 20 与第 27 个火星日的远焦扫描在后。
      选取{['岩脊中峰','岩脊左峰','岩脊右峰','坡前小石'][shared]}的两组预置点。表中区间只移动相机 2 的列号各一格，行号不变。</p>
    <div>{(['survey','ridge'] as const).map(key=>{
      const m=catalog[key],{pick}=m.ties[shared]
      const [a,b,c]=sensitivity(m,pick).map(q=>q.result!.s)
      return <a key={key} href={address({...state,key,pick})}>
        <span>{key==='survey'?'全景 SUR':'远焦 BB4'} · 每格 {m.frames[0].step}°</span>
        <b>{metres(b)}</b>
        <small>左右一列　{fmt(a,1)} 至 {fmt(c,1)} m</small>
        <strong>查看这组影像 ↗</strong>
      </a>
    })}</div>
    <p>远焦扫描的角度步长缩小到三分之一。首选点仍有轮廓识别、光照和安装误差，区间只描述离散取点的敏感性。</p>
  </div>
}

export function RangePlot({data,pick,select,result:r,catalog,state,index}:Experiment&
  {catalog:Catalog;state:State;index:number}){
  const m=data.meta
  const cases=sensitivity(m,pick,6),centre=cases[6]
  const rays=cases.flatMap(q=>q.result?[q.result]:[])
  const distances=rays.map(item=>item.s)
  const lo=Math.min(...distances),hi=Math.max(...distances)
  const x=(i:number)=>71+(i+6)*26.4
  const y=(z:number)=>175-132*(z-lo)/Math.max(1e-9,hi-lo)
  const approximate=range(m,pick,false)
  const integer=[-6,-4,-2,0,2,4,6]
  return <section className="vs-sensitivity">
    <header>
      <div><small>01　/　读数检验</small><h2>如果右图点偏一列</h2></div>
      <button type="button" className="vs-download" disabled={!r}
        onClick={()=>save('viking-'+state.key+'-'+pick.join('-'),toCSV(m,pick))}>
        <Download size={16}/>扰动表 CSV
      </button>
    </header>
    <div className="vs-sweep">
      <div className="vs-graph">
        <p>相机 1 斜距　/　m</p>
        {r&&hi>lo?<svg viewBox="0 0 420 211" role="img" aria-label="左右移动第二个取样点时相机一斜距的变化">
          {[lo,(lo+hi)/2,hi].map(t=><g key={t}>
            <text x="58" y={y(t)+4} textAnchor="end">{fmt(t,hi<10?3:hi<1000?1:0)}</text>
            <path d={'M66 '+y(t)+'H397'} stroke="#c5d4da"/>
          </g>)}
          {integer.map(t=><text key={t} x={x(t)} y="198" textAnchor="middle">{t>0?'+':''}{t}</text>)}
          <path d={'M'+x(0)+' 25V177'} stroke="#ba6327" strokeDasharray="3 3"/>
          {cases.map(({dx,result},i)=>{
            if(!result)return null
            const last=cases[i-1]?.result
            return <g key={dx}>
              {last&&<line x1={x(dx-1)} x2={x(dx)} y1={y(last.s)} y2={y(result.s)} stroke="#316887" strokeWidth="2"/>}
              <circle cx={x(dx)} cy={y(result.s)} r={dx?3.1:5.6} fill={dx?'#285a72':'#c75c1e'}/>
            </g>
          })}
        </svg>:<div className="vs-null">当前没有可用的前向交会。请重新取点。</div>}
        <p>相机 2 列号变化　/　格。图中只绘制能向前会合的结果。</p>
      </div>
      <div className="vs-cases">
        <h3>其余三个坐标保持不变</h3>
        <div>{cases.slice(5,8).map(({dx,pick:q,result})=>
          <button type="button" key={dx} disabled={!q||!dx} onClick={()=>q&&select(q)}>
            <span>{dx<0?'前一列':dx?'后一列':'当前列'}</span>
            <b>{result?metres(result.s):'—'}</b>
            <small>{r&&result&&dx?delta(result.s-r.s):q?'第 '+q[2]+' 列':'图外'}</small>
          </button>)}</div>
        <p>橙点为当前选择。点击前一列或后一列可移动右图的十字。两条视线越接近平行，取点偏差的影响通常越大。</p>
        {centre.result&&<p>若只用水平夹角求交，再由相机 1 的仰角算斜距，得到 {r?.sPds?metres(r.sPds):'无有效交点'}。
          {approximate?' 若同时忽略两机的安装和二极管偏移，三维解变为 '+metres(approximate.s)+'。':' 若忽略安装和二极管偏移，没有有效的三维解。'}</p>}
      </div>
    </div>
    {state.key!=='trenches'&&<Transfer catalog={catalog} state={state} index={index}/>}
    <details>
      <summary>展开视线、三维位置和近似条件</summary>
      {r&&<div className="vs-values">
        {[r.left,r.right].map(t=><div key={t.k}>
          <small>相机 {t.k+1}　方位 / 仰角</small>
          <b>{fmt(t.az)}°　{fmt(t.el)}°</b>
          <small>锥扫修正 {fmt(t.cone,5)}°</small>
        </div>)}
        <div>
          <small>视线间隙的等效角差</small><b>{fmt(r.crossTrack,2)} 格</b>
          <small>按较近相机的距离折算</small>
        </div>
      </div>}
      {r&&<p>最近线段的中点相对甲板中心，向下 X、向左 Y、向前 Z 分别为 {r.midpoint.map(n=>fmt(n)).join('、')} m。
        换算到两相机中点为原点的当地坐标，向东、向北、向上分别为 {r.local.map(n=>fmt(n)).join('、')} m。</p>}
      <p>用产品的列号计算扫描方位，行号从顶部 1 起算，中心行是 256.5。两台相机的方位安装修正分别为 −0.79°、−0.20°，
        仰角修正为 −0.18°、−0.07°。按二极管校正随仰角变化的扫描线弯曲，再转到都以机身后方为零的方位角。
        当地坐标采用 PDS 为这台着陆器给出的旋转矩阵，已计入约 2.99° 的倾斜。</p>
      <p>三维解取两条正向射线上最近的两点，分别报告从镜头到那两点的距离。间隙指两点间的距离。
        若间隙折合超过三个取样间隔，页面提示核对，两张图中不同的物体也可能碰巧给出很小的间隙。
        浅黄线沿相机 1 的视线从约 1 m 投到约 4 km。候选点用线上各格及上下三行的 13 × 13 窗口比较亮度纹理。
        一旦视角和明暗变化，最大相关也可能落在另一块岩石上。</p>
    </details>
  </section>
}
