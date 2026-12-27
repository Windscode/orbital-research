import {ArrowUpRight, Box, MoveUpRight, Focus} from 'lucide-react'
import {memo, useState} from 'react'
import {assetUrl} from '../assetUrl'
import OrbitDrawing from './OrbitDrawing'
import {cameraAxes, coverCamera, type Readout} from './geometry'
import {orbit, PassPlayer, usePassPlayer} from './PassPlayer'
import './lunar-cover.css'

const axes = cameraAxes(coverCamera)
const StableSky = memo(function StableSky(){
  return <div className="pass-sky" aria-hidden="true"/>
})

export function LunarDisc({point}:{point:Readout}){
  return <div className="lunar-disc">
    <img className="lunar-image" alt="根据 LRO 相机反照率和激光高程数据绘制的月球，实线在正面，虚线表示被月面遮住的弧段"
      src={assetUrl('/images/lro/globe-1440.webp')}
      srcSet={assetUrl('/images/lro/globe-688.webp')+' 688w, '+assetUrl('/images/lro/globe-1440.webp')+' 1440w'}
      sizes="(max-width: 700px) 79vw, (max-width: 1440px) 43vw, 660px" width="1440" height="1440" fetchPriority="high" draggable={false}/>
    <OrbitDrawing point={point} axes={axes}/>
  </div>
}

export default function LunarCover(){
  const player=usePassPlayer()
  const {point} = player
  const [meta,setMeta]=useState(false)
  const passLink='#/lab?experiment=lro&t='+Math.round(point.t)
  return <section className="lunar-cover" aria-labelledby="flyby-title" ref={player.panel}>
    <StableSky/>
    <div className="lunar-spread">
      <div className="lunar-text">
        <div className="flight-kicker"><i/> 轨道回放 <span/> LRO <span/> {orbit.utc.slice(0,10).replaceAll('-','.')}</div>
        <h1 id="flyby-title">绕月一周</h1>
        <p>跟随月球勘测轨道器 LRO 飞越月背。<br/>在重新看见地球之前，它会先迎来日出吗？</p>
        <div className="pass-actions">
          <a href={passLink}>进入仿真实验 <ArrowUpRight size={19}/></a>
          <a href="#/vehicles?model=lro"><Box size={18}/>三维构型</a>
        </div>
        <dl className="lunar-metrics">
          <div><dt>轨道高度</dt><dd>{point.height.toFixed(1)} <small>km</small></dd></div>
          <div><dt>月固系速度</dt><dd>{point.speed.toFixed(3)} <small>km/s</small></dd></div>
          <div><dt>地心通视</dt><dd className="earth-contact"><i className={point.earthAngle<0?'lost':''}/>{point.earthAngle<0?'遮挡':'可见'}</dd></div>
        </dl>
      </div>
      <div className="lunar-window">
        <LunarDisc point={point}/>
        <button className="pass-legend" aria-expanded={meta} onClick={()=>setMeta(v=>!v)}><Focus size={16}/> 图像与数据</button>
        {meta&&<div className="pass-legend-text">
          <strong>月固系正投影</strong>
          <p>实线为镜头前可见的轨迹，虚线在球体背后。时间尺浅灰段表示地心被遮挡。高度以半径 1,737.4 km 的月球为基准。</p>
          <p>月面用 NASA SVS 的 LROC 与 LOLA 数据绘制，光照固定在 01:30 UTC。轨迹来自 PDS 的 LRO 重建星历。</p>
          <a href={passLink+'&panel=sources'}>核对来源与算法 <MoveUpRight size={14}/></a>
        </div>}
      </div>
    </div>
    <div className="cover-player"><PassPlayer player={player}/></div>
  </section>
}
