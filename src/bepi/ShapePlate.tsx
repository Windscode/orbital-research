import {useEffect,useState} from 'react'
import {ArrowUpRight,ChevronLeft,ChevronRight,Download} from 'lucide-react'
import {assetUrl} from '../assetUrl'
import ProfilePlot from './ProfilePlot'
import {readShape,span,type Catalog,type Projection} from './sections'

const base='/data/bepi/'
export const componentNotes:Record<string,[string,string,string,string]>={
 'mpo-sa':['MPO 单侧太阳翼','mpo-solar','capture','正面能看到支承架与三块板。改选 YZ，读出侧向投影面积，注意细梁和接头也会留下轮廓。'],
 mag:['MPO 磁强计伸杆','mpo-mag','capture','两个隆起提示探头的位置。外廓从铰点背后就已开始，整段包络与探头间距回答不同的问题。'],
 mosif:['MOSIF 遮阳罩','heatshield','separated','换到 XY 可以看清罩口和内侧空间。投影孔洞保留下来，计算面积时也要扣除。'],
 mpo:['MPO 轨道器主体','body','separated','主体形状核还包括固定附件和伸出的细杆。总宽超过设备舱本身，不应替代舱体三边的标称尺寸。'],
 mio:['Mio 磁层轨道器','payload','mio','八棱柱在 XY 面上有棱角。凸出的装置、坐标方向和本体定义都会改变两条包络线间的距离。'],
 hga:['MPO 高增益天线','antenna','capture','这里能看到反射面以外的支承。求天线增益时需要有效口径，不能将整幅投影的面积代入。'],
 mga:['MPO 中增益天线','antenna','capture','细长的臂和末端天线同在一份形状核里。用游标找出末端，再换一组坐标轴核对它的外廓。'],
 mtm:['MTM 转移模块','service','cruise','这份网格不含两片展开翼。只算它的外廓会严重低估组合体需要预留的空间。'],
 plus:['MTM 正向太阳翼','solar','cruise','观察局部 X 的范围。起始坐标不在零点，形状文件的参考点也和结构角点的参考点分开编号。'],
 minus:['MTM 负向太阳翼','solar','cruise','整片网格位于局部 X 负侧，最靠近根部的一端在右边。下文列出与结构点方向的差异。'],
}
type Panel={id:string; views?:Projection[]; error?:boolean}

export async function jsonFile<T>(name:string,signal:AbortSignal):Promise<T>{
 const r=await fetch(assetUrl(base+name+'.json'),{signal})
 if(!r.ok)throw new Error('HTTP '+r.status)
 return r.json()
}

export default function ShapePlate({catalog}:{catalog:Catalog}){
 const pick=()=>readShape(location.hash.split('?')[1]||'',catalog.parts)
 const [state,setState]=useState(pick)
 const [panel,setPanel]=useState<Panel>({id:''})
 const [attempt,retry]=useState(0)
 const {shape,axes,cursor}=state
 const id=shape.id
 const [name,part,mode,note]=componentNotes[id]
 const index=catalog.parts.indexOf(shape)
 useEffect(()=>{
   const sync=()=>setState(pick())
   window.addEventListener('hashchange',sync)
   return ()=>window.removeEventListener('hashchange',sync)
 },[catalog])
 useEffect(()=>{
   const request=new AbortController()
   jsonFile<Projection[]>(id,request.signal).then(views=>{
     if(views.length!==3||views.some((r,i)=>r.axes!==shape.axes[i]||!r.paths.length||!(r.area>0)))throw Error('Unexpected projection')
     if(!request.signal.aborted)setPanel({id,views})
   }).catch(()=>{if(!request.signal.aborted)setPanel({id,error:true})})
   return ()=>request.abort()
 },[id,attempt,shape])
 const view=panel.id===id?panel.views?.find(v=>v.axes===axes):undefined
 const apply=(next:typeof state)=>{
   setState(next)
   const [route,params]=location.hash.split('?')
   const q=new URLSearchParams(params)
   for(const [key,val] of [['shape',next.shape.id],['plane',next.axes],['cursor',String(next.cursor)]])q.set(key,val)
   history.replaceState(history.state,'',route+'?'+q)
 }
 const choose=(i:number)=>{
   const items=catalog.parts,shape=items[(i+items.length)%items.length]
   apply({shape,axes:shape.axes[0],cursor:604})
 }
 const limits=(k:string)=>{
   const s=span(shape,k)
   return <div key={k}><dt>{k} 范围</dt><dd>{s.low.toFixed(3)} 至 {s.high.toFixed(3)} m</dd></div>
 }
 return <section className="bc-board" aria-label="部件投影量测">
   <div className="bc-controls">
    <div className="bc-pick">
     <button aria-label="上一个部件" onClick={()=>choose(index-1)}><ChevronLeft size={18}/></button>
     <select value={id} aria-label="选择形状文件" onChange={e=>choose(e.target.selectedIndex)}>
       {catalog.parts.map((s,i)=><option key={s.id} value={s.id}>{String(i+1).padStart(2,'0')}　{componentNotes[s.id][0]}</option>)}
     </select>
     <button aria-label="下一个部件" onClick={()=>choose(index+1)}><ChevronRight size={18}/></button>
    </div>
    <div className="bc-planes" role="group" aria-label="投影坐标轴"><span>投影平面</span>{shape.axes.map(key=><button key={key} aria-pressed={axes===key} onClick={()=>apply({...state,axes:key})}>{key}</button>)}</div>
   </div>
   <div className="bc-instrument">
    {view?<ProfilePlot shape={shape} cursor={cursor} projection={view} move={cursor=>apply({...state,cursor})}/>:
     <div className="bc-load" role="status">{panel.id===id&&panel.error?<><span>该轮廓暂时无法载入。</span><button onClick={()=>{setPanel({id:''});retry(t=>t+1)}}>重试</button></>:'读取投影轮廓…'}</div>}
    <section className="bc-result">
     <div>
      <span>正投影面积 · {axes} 平面</span>
      <output aria-live="polite">{view?view.area.toFixed(4):'—'} <small>m²</small></output>
      <dl>{limits(axes[0])}{limits(axes[1])}<div><dt>三角面片</dt><dd>{shape.plates.toLocaleString('en-US')}</dd></div></dl>
     </div>
     <div>
      <p>{note}</p>
      <a href={`#/vehicles?model=bepicolombo&part=${part}&assembly=${mode}`}>在三维构型中找它 <ArrowUpRight size={16}/></a>
     </div>
    </section>
   </div>
   <div className="bc-id">
     <span><span>中心 {shape.center}　坐标系 {shape.frame}</span> <a href={catalog.host+shape.file} target="_blank" rel="noreferrer">{shape.file.slice(4)} <ArrowUpRight size={13}/></a></span>
     <a download href={assetUrl(base+id+'.json')}><Download size={14}/> 三面投影数据</a>
   </div>
   <p className="bc-instructions">拖动图上橙线或用方向键移动游标。覆盖长度只累计游标穿过轮廓的实线段，取自简化图形。{view?'当前绘图简化容差为 '+(view.drawingTolerance*1000).toFixed(2)+' mm。':''}面积取简化前的三角形投影并集。</p>
 </section>
}
