import { canUseNavigationKey } from '../navigationKeys'
import {useLayoutEffect,useMemo,useRef,useState} from 'react'
import {Download,RotateCcw} from 'lucide-react'
import {bounded,clamp,cloudCSV,points} from './stereo'
import type {V} from './stereo'
import {draw,start,stops,viewAt} from './relief'
import {operations,sampler,vicinity,type Operation} from './kinematics'
import type {Place,View} from './relief'
import type {Experiment} from './Scans'

export const save=(name:string,text:string)=>{
  const a=document.createElement('a')
  const url=URL.createObjectURL(new Blob([text],{type:'text/csv;charset=utf-8'}))
  a.download=name+'.csv';a.href=url;a.click()
  window.setTimeout(()=>URL.revokeObjectURL(url),2000)
}
const options=[['all','采样区'],['103','长沟 · 图 103'],['107','短沟 · 图 107'],['site','相机站位']] as const
const publication='https://pubs.usgs.gov/pp/1389/report.pdf'
const signed=(n:number)=>(n>0?'+':'')+String(n).replace('-','−')

export function Surface({data,select,result}:Experiment){
  const cloud=useMemo(()=>points(data),[data])
  const [view,update]=useState<View>(start),[mark,choose]=useState(-1)
  const [showArm,toggleArm]=useState(false)
  const [op,setOp]=useState<Operation>(operations[0])
  const [progress,setProgress]=useState(66)
  const extension=Number((op.initial+progress*.1).toFixed(1))
  const arm=useMemo(()=>showArm?{op,extension}:undefined,[showArm,op,extension])
  const {tip}=sampler(op,extension)
  const comparison=showArm?vicinity(cloud,tip):null
  const {place,az,alt,colour}=view
  const canvas=useRef<HTMLCanvasElement>(null)
  const action=useRef<ReturnType<typeof draw>>(undefined)
  const gesture=useRef<{id:number;x:number;y:number;az:number;alt:number;drag:boolean}|null>(null)
  const {count,figures,medianReverseMm}=data.meta.cloud!
  const section=!showArm&&(place==='103'||place==='107')?figures[place]:undefined
  const markers=useMemo(()=>section?.points.map(([y,z,x]):V=>[x/1000,y,z])??[],[section])
  const focus=section?.points[mark]
  const near=result&&result.crossTrack<=3&&result.s<6?result.midpoint:null
  const aim=(p:Place)=>{
    if((p==='103'||p==='107')&&p!==op.fig)setOp(operations.find(o=>o.fig===p)!)
    update({...viewAt(p),colour})
    choose(!showArm&&(p==='103'||p==='107')?0:-1)
  }
  const adjust=(az:number,alt:number)=>update(s=>({...s,az:Math.round((az+540)%360-180),alt:Math.round(clamp(alt,9,90))}))
  useLayoutEffect(()=>{
    const element=canvas.current!
    let id=0
    const repaint=()=>{
      cancelAnimationFrame(id)
      id=requestAnimationFrame(()=>{action.current=draw(element,view,cloud,near,markers,mark,arm)})
    }
    const resize=new ResizeObserver(repaint)
    resize.observe(element);repaint()
    return ()=>{resize.disconnect();cancelAnimationFrame(id)}
  },[cloud,near,view,markers,mark,arm])
  return <section className="vs-surface">
    <header>
      <div><small>02　/　双向匹配</small><h2>从两张照片还原采样沟</h2></div>
      <button type="button" className="vs-download" onClick={()=>save('viking-11D185-12D186-LSCS',cloudCSV(cloud))}>
        <Download size={16}/>点云 CSV
      </button>
    </header>
    <p>两台相机分别寻找对应点，保留 {count.toLocaleString('zh-CN')} 个通过筛选的位置。
      拖动下图改变视向，点选岩面可更新上方两幅照片。中央暗色缝隙中也有匹配失败留下的空白。</p>
    <div className="vs-relief">
      <div className="vs-filters">
        <div>{options.map(([p,name])=>
          <button type="button" key={p} aria-pressed={place===p} onClick={()=>aim(p)}>{name}</button>)}</div>
        <div>
          <button type="button" aria-pressed={showArm} onClick={()=>{
            toggleArm(!showArm)
            choose(showArm&&(place==='103'||place==='107')?0:-1)
          }}>叠加采样臂</button>
          <button type="button" aria-pressed={colour} onClick={()=>update(v=>({...v,colour:true}))}>高低</button>
          <button type="button" aria-pressed={!colour} onClick={()=>update(v=>({...v,colour:false}))}>灰度</button>
          <button type="button" title="恢复当前视角" aria-label="恢复当前视角" onClick={()=>aim(place)}><RotateCcw size={15}/></button>
        </div>
      </div>
      <canvas className="vs-cloud" ref={canvas} tabIndex={0}
        aria-label="采样沟三维点云。左右键旋转，上下键改变俯视角，Home 恢复视角"
        onPointerDown={e=>{
          if(!e.isPrimary||e.button!==0)return
          gesture.current={id:e.pointerId,x:e.clientX,y:e.clientY,az,alt,drag:false}
          e.currentTarget.setPointerCapture(e.pointerId)
        }}
        onPointerMove={e=>{
          const g=gesture.current
          if(!g||g.id!==e.pointerId)return
          const dx=e.clientX-g.x,dy=e.clientY-g.y
          if(Math.hypot(dx,dy)>4)g.drag=true
          if(g.drag)adjust(g.az-dx*.4,g.alt+dy*.3)
        }}
        onPointerCancel={()=>{gesture.current=null}}
        onPointerUp={e=>{
          if(gesture.current?.id!==e.pointerId)return
          const g=gesture.current;gesture.current=null
          if(g.drag)return
          const rect=e.currentTarget.getBoundingClientRect()
          const hit=action.current?.(e.clientX-rect.left,e.clientY-rect.top)
          if(!hit)return
          choose(hit.index)
          if(hit.point){
            const {source,target}=hit.point
            select([...source,...bounded(data.meta,1,target)])
          }
        }}
        onKeyDown={e=>{
          if(!canUseNavigationKey(e))return;
          if(e.key==='Home'){e.preventDefault();aim(place);return}
          if(!['ArrowRight','ArrowLeft','ArrowUp','ArrowDown'].includes(e.key))return
          e.preventDefault()
          adjust(az+Number(e.key==='ArrowRight')*5-Number(e.key==='ArrowLeft')*5,
            alt+Number(e.key==='ArrowUp')*5-Number(e.key==='ArrowDown')*5)
        }}/>
      <div className="vs-strip">
        {colour?<div className="vs-colour">
          <span>较低　≤ −1.02</span><i style={{background:'linear-gradient(90deg,'+stops+')'}}/>
          <span>≥ −0.90 m　较高</span>
        </div>:<span>相机 1 原图灰度拉伸</span>}
        <span>旋转 {az}°　俯视 {alt}°</span>
      </div>
      {showArm&&<div className="vs-arm">
        <div className="vs-filters">
          <div>{operations.map(o=><button type="button" key={o.sol} aria-pressed={op===o} onClick={()=>{
            setOp(o)
            if(place==='103'||place==='107')update({...viewAt(o.fig),colour})
          }}>第 {o.sol} 日</button>)}</div>
          <span>方位 {op.az.toFixed(1)}°　下俯 {op.down}°</span>
        </div>
        <label>伸出量　{extension.toFixed(1)} in
          <input type="range" min={0} max={66} step={1} value={progress}
            aria-label="采样臂伸出量" aria-valuetext={extension.toFixed(1)+' 英寸'}
            onChange={e=>setProgress(Number(e.target.value))}/>
          <span>{Math.round(extension*25.4)} mm</span>
        </label>
        <div className="vs-tip">
          <span>铲尖 X　<b>{Math.round(1000*tip[0])} mm</b></span>
          <span>Y　{tip[1].toFixed(3)} m</span><span>Z　{tip[2].toFixed(3)} m</span>
          <span>邻近点云 X　<b>{comparison?Math.round(comparison.x*1000)+' mm':'样本不足'}</b></span>
        </div>
        <p>橙点是铲尖。虚线连接
          <a href={publication+'#page='+(op.sol===280?162:163)}>表 39 第 {op.item} 项</a>
          的两次伸出读数，拖动滑块可在其间插值。选择“相机站位”看整臂，切换到{op.fig==='103'?'长':'短'}沟看铲尖。
          <a href={publication+'#page=153'}>几何计算</a>忽略臂杆挠曲和触地后铲斗转动，可偏离数厘米。</p>
        <p>点云取水平半径 25 mm 内最近五点的 X 中位数。照片拍于第 318 日，土壤在作业中已经移位。
          叠线始终画在最上层。铲尖与点云的高度差不能代表当时的切入深度。</p>
      </div>}
      <p>{place==='site'?'甲板、支腿与天线是站位示意。橙线从相机 1 出发，蓝线从相机 2 出发，指向所选中点。':
        '按甲板坐标等比例投影，+Z 朝着陆器前方。高低模式标出相对甲板的高度 −X。'}
        {mark>=0?' 亮点为图上标高，橙点为正在比较的标高。':' 空心圈指示上方测点，超出当前窗口时不显示。'}</p>
    </div>
    {section&&<div className="vs-print">
      <h3>把测量结果放回美国地质调查局的图 {place}</h3>
      <p>{place==='103'?'这条沟由着陆器在第 280 个火星日开挖。':'这条沟记录了第 311、312 个火星日的采样作业。'}
        {' '}<a href={publication+'#page='+(place==='103'?194:196)}>USGS 原图</a>和这里的点云都使用第 318 个火星日的同一对照片。
        在所选图点的水平位置，取最近五个点的 X 中位数。X 从甲板中心向下为正。</p>
      <label>选取图上标高
        <select value={mark} onChange={e=>choose(Number(e.target.value))}>
          <option value={-1}>跟随上方测点</option>
          {section.points.map((q,i)=><option value={i} key={i}>第 {i+1} 点　X = {q[2]} mm</option>)}
        </select>
      </label>
      <div className="vs-values">
        <div><small>图上 X</small><b>{focus?focus[2]+' mm':'—'}</b></div>
        <div><small>点云 X</small><b>{focus?focus[3]+' mm':'—'}</b></div>
        <div><small>点云减图上</small><b>{focus?signed(focus[3]-focus[2])+' mm':'—'}</b></div>
      </div>
      <p>{focus&&<>图点 Y = {focus[0].toFixed(3)} m，Z = {focus[1].toFixed(3)} m，第五近点相距 {focus[4].toFixed(1)} mm。</>}
        共读 {section.points.length} 个图点，差值绝对值的中位数为 {section.medianAbsMm} mm，最大 {section.maxAbsMm} mm。
        印刷、读图和匹配都会引入差异。两种方法共用影像，无法独立验证地面绝对位置。</p>
    </div>}
    {!section&&<p>{showArm?'关闭采样臂叠图后，':''}切换到长沟或短沟，可逐点比较印刷图中的标高。选择“相机站位”能看清两台相机和测区的相对位置。</p>}
    <details>
      <summary>点云的来源和筛选条件</summary>
      <p>在相机 1 和 2 的原图中隔一格取样。假设小范围地面平行于甲板，
        在甲板下方 650 至 1,110 mm 之间每 4 mm 尝试一个高度，把图像块投到另一台相机。
        按 7 × 7 和 11 × 11 两种窗口的归一化相关系数平均值寻找峰顶，用相邻三个值抛物线插值。
        要求平均相关大于 0.55，且比相隔 28 mm 以上的竞争峰高出 0.08 以上。</p>
      <p>剔除弱纹理、边缘、反向匹配高度差达 12 mm 或局部高度突变达 13 mm 的点。
        保留样本的双向高度差中位数为 {medianReverseMm.toFixed(2)} mm。连续平面、视线遮挡或岩石陡边均可能产生漏点和误配。
        以毫米存储仅指格网编码。点击点云时，相机 2 取反投影后最近的整格，重新求交会有小幅变化。</p>
    </details>
  </section>
}
