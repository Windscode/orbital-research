import type {ComponentType} from 'react'
import {Projection, Relative, Attitude} from './Geometry'
import {GridConvergence, NextThruster, FaultTree} from './SystemsCharts'
import {Structural, Inertia, Radiation} from './Hardware'
import './engineering.css'

const figures = new Map<string,ComponentType>([
  ['vectors-matrices',Projection],
  ['relative-motion',Relative],
  ['attitude-kinematics',Attitude],
  ['cfd-verification',GridConvergence],
  ['electric-propulsion',NextThruster],
  ['structural-dynamics',Structural],
  ['mass-properties',Inertia],
  ['radiative-view-factors',Radiation],
  ['fault-tree-reliability',FaultTree],
])

export default function EngineeringFigure({id}: {id:string}) {
  const Chart = figures.get(id)
  return Chart ? <div className="engineering-example"><Chart/></div> : null
}
