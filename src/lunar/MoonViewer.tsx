import {canUseNavigationKey} from '../navigationKeys'
import {TrackMap} from './TrackMap'
import {useEffect, useMemo, useRef, useState} from 'react'
import {Globe2, Map, RotateCcw} from 'lucide-react'
import {assetUrl} from '../assetUrl'
import {cameraAxes, clamp, coverCamera, type Camera, type Readout} from './geometry'
import {type Player} from './PassPlayer'
import OrbitDrawing from './OrbitDrawing'
import {createGlobe} from './drawGlobe'

const coordinate = (v:number, a:string,b:string)=>Math.abs(v).toFixed(1)+'°'+(v>0?a:v<0?b:'')
const globeNames=['自由旋转','月球正面','观察月背','俯瞰北极']
const cameras=[coverCamera,{lon:0,lat:0,roll:0},{lon:180,lat:0,roll:0},{lon:0,lat:90,roll:0}]
function Globe({point}:{point:Readout}){
  const [camera,setCamera]=useState<Camera>(coverCamera)
  const [status,setStatus]=useState<'waiting'|'ready'|'static'>('waiting')
  const [epoch,reset]=useState(0)
  const basis=useMemo(()=>cameraAxes(camera),[camera])
  const node=useRef<HTMLCanvasElement>(null)
  const view=useRef<ReturnType<typeof createGlobe>>(null)
  const drag=useRef<{x:number;y:number;camera:Camera;id:number}|null>(null)
  useEffect(()=>{
    const canvas=node.current!
    const texture=new Image()
    let alive=true
    function lost(event:Event){
      event.preventDefault()
      setCamera(coverCamera)
      setStatus('static')
    }
    function restore(){reset(n=>n+1)}
    canvas.addEventListener('webglcontextlost',lost)
    canvas.addEventListener('webglcontextrestored',restore)
    texture.onload=()=>{
      if(!alive)return
      try {view.current=createGlobe(canvas,texture)}
      catch{view.current=null}
      setStatus(view.current?'ready':'static')
    }
    texture.onerror=()=>{if(alive)setStatus('static')}
    texture.src=assetUrl('/images/lro/lunar-surface.webp')
    return ()=>{
      alive=false
      view.current?.dispose()
      view.current=null
      canvas.removeEventListener('webglcontextlost',lost)
      canvas.removeEventListener('webglcontextrestored',restore)
    }
  },[epoch])
  useEffect(()=>{
    if(status!=='ready')return
    const render=()=>view.current?.render(basis)
    render()
    const observer=new ResizeObserver(render)
    observer.observe(node.current!)
    return ()=>observer.disconnect()
  },[basis,status])
  const rotate=(start:Camera,x:number,y:number)=>setCamera({
    lon:(start.lon+x+540)%360-180,lat:clamp(start.lat+y,-90,90),roll:start.roll
  })
  return <>
    <div className="lunar-disc">
      {status!=='ready'&&<img className="lunar-image" alt="月球和探测器轨迹的固定投影" src={assetUrl('/images/lro/globe-688.webp')}/>}
      <canvas ref={node} tabIndex={status==='ready'?0:-1} aria-label="月球正投影，拖动旋转，方向键每次转十度，Home 键还原" className={'moon-sphere '+status}
        onKeyDown={e=>{
          if(!canUseNavigationKey(e))return
          if(e.key==='Home'){e.preventDefault();setCamera(coverCamera);return}
          if(!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key))return
          e.preventDefault()
          rotate(camera,e.key==='ArrowRight'?10:e.key==='ArrowLeft'?-10:0,e.key==='ArrowUp'?10:e.key==='ArrowDown'?-10:0)
        }}
        onPointerDown={e=>{
          if(status!=='ready'||!e.isPrimary)return
          e.currentTarget.setPointerCapture(e.pointerId)
          drag.current={x:e.clientX,y:e.clientY,camera,id:e.pointerId}
        }}
        onPointerMove={e=>{
          const d=drag.current
          if(!d||e.pointerId!==d.id)return
          const k=135/e.currentTarget.clientWidth
          const dx=(d.x-e.clientX)*k,dy=(e.clientY-d.y)*k
          if(Math.abs(dx)+Math.abs(dy)<.5)return
          const a=d.camera.roll*Math.PI/180
          setCamera({lon:(d.camera.lon+dx*Math.cos(a)-dy*Math.sin(a)+540)%360-180,
            lat:clamp(d.camera.lat+dy*Math.cos(a)+dx*Math.sin(a),-90,90),roll:d.camera.roll})
        }} onLostPointerCapture={()=>{drag.current=null}}
      />
      <OrbitDrawing axes={basis} point={point}/>
    </div>
    <div className="moon-camera">
      {status==='ready'?<>
        {cameras.map((pose,i)=><button key={i} type="button" aria-pressed={camera===pose}
          aria-label={i===0?'复位月球视角':globeNames[i]} onClick={()=>setCamera(pose)}>
          {i===0?<RotateCcw size={15}/>:globeNames[i]}
        </button>)}
      </>:<span>{status==='static'?'当前使用固定视角，仍可回放或查看月面图。':'载入可旋转月面…'}</span>}
    </div>
  </>
}

export default function MoonViewer({player}:{player:Player}){
  const [map,setMap]=useState(false)
  const p=player.point
  return <div className="moon-view">
    <div className="pass-sky" aria-hidden/>
    <header>
      <div role="group" aria-label="月面显示方式">
        <button onClick={()=>setMap(false)} aria-pressed={!map}><Globe2 size={15}/>月球</button>
        <button onClick={()=>setMap(true)} aria-pressed={map}><Map size={15}/>月面图</button>
      </div>
      <span>{coordinate(p.lat,'N','S')}　{coordinate(p.lon,'E','W')}</span>
    </header>
    {map?<TrackMap point={p} seek={player.seek}/>:<Globe point={p}/>}
  </div>
}
