import {useMemo,useState} from 'react'
import {ChevronDown,Download} from 'lucide-react'
import {assetUrl} from '../assetUrl'
import {compare,measured,padCsv} from './padProjection'
import {save} from './Surface'
import type {Pixel} from './stereo'

const publication='https://pubs.usgs.gov/pp/1389/report.pdf'
const ntrs='https://ntrs.nasa.gov/api/citations/19760021205/downloads/19760021205.pdf#page=11'
const fmt=(x:number|null)=>x===null?'—':x.toFixed(2).replace('-','−')
const signed=(x:number|null)=>x===null?'无交点':(x>=.005?'+':'')+fmt(Math.abs(x)<.005?0:x)+' 格'
const path=(p:Pixel[])=>p.map(v=>v.map(x=>x.toFixed(2)).join(',')).join(' ')

function Probe(){
  const [mm,set]=useState(measured),[layers,toggle]=useState(true),[old,reveal]=useState(false)
  const [index,select]=useState(-1)
  const proof=useMemo(()=>compare(mm),[mm])
  const {model,now,initial}=proof
  const selected=now.points[index]
  const {rim,skirt,joint}=model
  const arrow=selected?.diff==null?null:[selected.p[0]+(selected.kind==='left'?selected.diff:0),
    selected.p[1]+(selected.kind==='top'?selected.diff:0)]
  return <>
    <p>先从 2 号相机拍的首幅扫描 12A001 找出脚垫边缘，再把 3 号脚垫的三维轮廓投回这幅照片。
      试着把主支杆从未压缩位置推到落地行程计的读数，观察两条轮廓线扫过哪里。</p>
    <div className="vs-pad-grid">
      <figure className="vs-relief">
        <div className="vs-filters">
          <div>
            <button type="button" aria-pressed={layers} onClick={()=>toggle(!layers)}>模型与边缘</button>
            <button type="button" aria-pressed={old&&layers} onClick={()=>{reveal(!old||!layers);toggle(true)}}>对照箱底方案</button>
          </div>
          <span>12A001 · BB1</span>
        </div>
        <svg viewBox="904.5 120.5 535 392" role="img" aria-label="着陆日首张照片右下部，3 号脚垫的轮廓与 32 个实测亮度跃变点">
          <image x=".5" y=".5" width="1439" height="512" href={assetUrl('/images/archive/viking-12a001.png')}/>
          {layers&&<>
            <g fill="none" stroke="#8fd5ff" strokeWidth="1.4" strokeDasharray="5 4">
              {old&&<><polyline points={path(initial.rim)}/><polyline points={path(initial.skirt)}/></>}
            </g>
            <g fill="none" stroke="#ffb561" strokeWidth="1.7">
              <polyline points={path(rim)}/><polyline points={path(skirt)}/>
              <path d={'M'+(joint[0]-9)+' '+joint[1]+'h18 M'+joint[0]+' '+(joint[1]-9)+'v18'}/>
            </g>
            {now.points.map(({p:[x,y]},i)=><circle key={i} cx={x} cy={y} r="2.05" stroke="#0a2431" fill="#83ffec" strokeWidth=".8"/>)}
            {selected&&<>
              {arrow&&<line x1={selected.p[0]} y1={selected.p[1]} x2={arrow[0]} y2={arrow[1]} strokeWidth="1.8" stroke="#fff2bc"/>}
              <circle cx={selected.p[0]} cy={selected.p[1]} r="6" strokeWidth="2" fill="none" stroke="#fff7da"/>
            </>}
          </>}
        </svg>
        <figcaption>
          {layers?<><span>橙线　盘口与裙边</span><span>青点　实拍边缘</span>
            {old&&<span>蓝虚线　箱底方案</span>}</>:<span>未调整对比度的实拍局部</span>}
        </figcaption>
        <label>3 号腿行程
          <input type="range" min="0" max={measured} step="1" value={mm} aria-label="3 号腿行程"
            aria-valuetext={mm+' 毫米'} onChange={e=>{toggle(true);set(Number(e.target.value))}}/>
          <output>{mm} mm</output>
        </label>
        <div className="vs-filters">
          <div>{[[0,'未压缩'],[measured,'实测 83 mm']].map(([n,label])=>
            <button type="button" key={n} aria-pressed={layers&&mm===n} onClick={()=>{toggle(true);set(Number(n))}}>{label}</button>)}</div>
          <span>销轴　{Math.round(joint[0])} 列　{Math.round(joint[1])} 行</span>
        </div>
      </figure>
      <div className="vs-print">
        <h3>轮廓和影像相差几格？</h3>
        <p>在相同的 {mm} mm 行程下，只改变副杆下铰点相对甲板的深度。
          比较各点所在行最靠左、所在列最靠上的模型边缘。</p>
        <table>
          <thead><tr><th>铰点深度</th><th>460 mm</th><th>558.8 mm</th></tr></thead>
          <tbody>
            <tr><th>交点数</th><td>{proof.old.count} / 32</td><td>{now.count} / 32</td></tr>
            <tr><th>绝对差中位数</th><td>{fmt(proof.old.med)}</td><td>{fmt(now.med)}</td></tr>
            <tr><th>最大绝对差</th><td>{fmt(proof.old.peak)}</td><td>{fmt(now.peak)}</td></tr>
          </tbody>
        </table>
        <p>表内差值以影像格数计，缺少交点时跳过该点。按工程图计算，左侧偏差中位数 {signed(now.horizontal)}，上缘 {signed(now.vertical)}。向右、向下为正。</p>
        <label>查一个边缘点
          <select value={index} onChange={e=>{select(Number(e.target.value));toggle(true)}}>
            <option value={-1}>全体边缘</option>
            {now.points.map(({p:[x,y],kind},i)=>
              <option key={i} value={i}>{kind==='left'?'左侧':'上缘'}　{(i+1).toString().padStart(2,'0')}　({x}, {y})</option>)}
          </select>
        </label>
        {selected&&<p>亮度跃变 {selected.contrast} DN。{selected.kind==='left'?'同一行比较列号':'同一列比较行号'}，
          工程图方案 {signed(selected.diff)}，箱底方案 {signed(proof.old.points[index].diff)}。</p>}
        <button type="button" className="vs-download" onClick={()=>save('viking-12A001-'+mm+'mm',padCsv(proof))}>
          <Download size={15}/>边缘残差 CSV
        </button>
      </div>
    </div>
    <p>最初把副杆下铰点放在箱底，深度取箱厚约 460 mm。
      <a href={ntrs}> JPL 图 8</a> 的几组英寸标注表明铰点比箱底还低 4 英寸。按箱深 18 英寸重算，得 558.8 mm。
      行程取自 <a href={publication+'#page=221'}>USGS 表 44</a>，没有用影像反调支杆长度。</p>
    <p>只检查<a href={publication+'#page=45'}>图 16A 的 3 号脚垫</a>。实测边缘用五格中位数抑制斑点，
      再找两格间亮度增幅最大的地方。盘面朝向、裙边曲线采用近似，阴影和遮挡也可能移动亮度边缘。
      实测行程下，盘缘投影依然偏右。单张图无法区分各项误差来源。</p>
    <footer><a href="#/vehicles?model=viking-1-lander&part=footpads">查看脚垫与支腿的三维关系</a>
      <a href="https://pds-geosciences.wustl.edu/viking/vl1_vl2-m-lcs-2-edr-v1/vl_0001/A0XX/12A001.BB1">12A001 原始文件</a>
      <a href={publication+'#page=216'}>支腿几何和位移公式</a></footer>
  </>
}
export function PadInset(){
  const [open,show]=useState(false)
  return <details className="vs-pad" onToggle={e=>show(e.currentTarget.open)}>
    <summary><ChevronDown size={17}/>用着陆首图核对 3 号脚垫</summary>
    {open&&<Probe/>}
  </details>
}
