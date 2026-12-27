import {Limb,Interpolation,Energy} from './LunarFigures'
import {Laser,Storage,Wheels} from './EngineeringFigures'
import './figures.css'

const charts:Record<string,React.ComponentType>={'lunar-limb':Limb,'state-interpolation':Interpolation,'relay-storage':Storage,'laser-epochs':Laser,'wheel-authority':Wheels,'energy-envelope':Energy}
export default function LessonFigure({id}:{id:string}){
 const Chart=charts[id]
 return Chart?<Chart/>:null
}
