import { Limb, Interpolation, Energy } from './LunarFigures'
import { Laser, Storage, Wheels } from './EngineeringFigures'
import { Solar, Quality, Motion, RangeBias } from './ObservationFigures'
import './figures.css'

const charts: Record<string, React.ComponentType> = {
  'lunar-limb': Limb,
  'state-interpolation': Interpolation,
  'relay-storage': Storage,
  'laser-epochs': Laser,
  'wheel-authority': Wheels,
  'energy-envelope': Energy,
  'finite-sun': Solar,
  'quality-mask': Quality,
  'angular-motion': Motion,
  'range-residual': RangeBias,
}
export default function LessonFigure({ id }: { id: string }) {
  const Chart = charts[id]
  return Chart ? <Chart /> : null
}
