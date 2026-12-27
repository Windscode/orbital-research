import {useMemo} from 'react'
import {pathSegments, project, type Basis, type Readout} from './geometry'
import {orbit} from './PassPlayer'

export default function OrbitDrawing({point,axes,labels=true}:{point:Readout;axes:Basis;labels?:boolean}) {
  const paths=useMemo(()=>pathSegments(orbit,axes),[axes])
  const mark=project(point.r,axes,orbit.radii.moon[0])
  const side=mark.x<0?'left':'right'
  return <div className="lunar-drawing" aria-hidden="true">
    <svg viewBox="-500 -500 1000 1000" fill="none">
      <path d={paths.back} className="occulted-path" vectorEffect="non-scaling-stroke"/>
      <path d={paths.front} className="orbit-edge" vectorEffect="non-scaling-stroke"/>
      <path d={paths.front} className="lit-path" vectorEffect="non-scaling-stroke"/>
    </svg>
    <span className={'lro-mark '+side+(mark.hidden?' behind':'')} style={{left:(50+mark.x*50)+'%',top:(50+mark.y*50)+'%'}}>
      <i/>{labels&&<b>LRO{mark.hidden?' · 背侧':''}</b>}
    </span>
  </div>
}
