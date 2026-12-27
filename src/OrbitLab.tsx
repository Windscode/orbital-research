import { lazy, Suspense, useEffect, useState } from 'react'
import { ArrowLeft, ArrowRight, ChevronDown } from 'lucide-react'
import {
  experiments,
  families,
  readExperiment,
  labHref,
  nextExperiment,
  type Experiment,
} from './lab/catalog'
import './lab-navigation.css'

const LabDirectory = lazy(() => import('./lab/LabDirectory'))
const Notes = lazy(() => import('./lab/ReferenceShelf'))
const rooms = {
  webb: lazy(() => import('./optics/webb/WebbLab')),
  lro: lazy(() => import('./lunar/LunarWorkbench')),
  themis: lazy(() => import('./themis/ThemisWorkbench')),
  refuel: lazy(() => import('./refuel/RefuelWorkbench')),
  relay: lazy(() => import('./relay/RelayWorkbench')),
  observe: lazy(() => import('./OrbitObservatory')),
  transfer: lazy(() =>
    import('./OrbitalStudies').then((m) => ({ default: m.TransferStudy })),
  ),
  j2: lazy(() =>
    import('./OrbitalStudies').then((m) => ({ default: m.PerturbationStudy })),
  ),
  'corner-cube': lazy(() => import('./optics/CornerCube')),
  'laser-ranging': lazy(() => import('./LaserRanging')),
  'light-time': lazy(() => import('./DeepSpaceLightTime')),
  numerical: lazy(() => import('./NumericalWorkbench')),
}
function LabHeader({ item }: { item: Experiment }) {
  const n = experiments.indexOf(item)
  const group = families.find((g) => g.id === item.family)!
  return (
    <header className="experiment-header lab-wayfinding">
      <a href="#/lab">
        <ArrowLeft />
        仿真实验室
      </a>
      <span>{group.title}</span>
      <h1>{item.title}</h1>
      <label>
        <span>
          实验 {String(n + 1).padStart(2, '0')} / {experiments.length}
        </span>
        <ChevronDown />
        <select
          aria-label="切换实验"
          value={item.id}
          onChange={(e) => {
            const next = experiments.find((r) => r.id === e.target.value)
            location.hash = next ? labHref(next.id) : '#/lab'
          }}
        >
          <option value="">全部实验</option>
          {families.map((g) => (
            <optgroup label={g.title} key={g.id}>
              {experiments.map((r) =>
                r.family === g.id ? (
                  <option key={r.id} value={r.id}>
                    {r.title}
                  </option>
                ) : null,
              )}
            </optgroup>
          ))}
        </select>
      </label>
    </header>
  )
}
const current = () => readExperiment(location.hash)
export default function OrbitLab() {
  const [item, setItem] = useState(current)
  useEffect(() => {
    const sync = () => {
      const next = current()
      if (next !== item) {
        setItem(next)
        window.scrollTo({ top: 0, behavior: 'instant' })
      }
    }
    window.addEventListener('hashchange', sync)
    return () => window.removeEventListener('hashchange', sync)
  }, [item])
  if (!item)
    return (
      <Suspense fallback={<p role="status">正在载入实验目录…</p>}>
        <LabDirectory />
      </Suspense>
    )
  const Experiment = rooms[item.id]
  const next = nextExperiment(item.id)
  return (
    <div className="orbital-lab-v9">
      <LabHeader item={item} />
      <div className="orbital-lab-body">
        <Suspense fallback={<p role="status">正在载入{item.title}…</p>}>
          <Experiment />
        </Suspense>
      </div>
      {['observe', 'transfer', 'j2', 'light-time', 'numerical'].includes(
        item.id,
      ) && (
        <Suspense fallback={null}>
          <Notes tab={item.id} />
        </Suspense>
      )}
      <nav className="lab-after" aria-label="继续实验">
        <a href="#/lab">
          <ArrowLeft />
          全部实验
        </a>
        <a href={labHref(next.id)}>
          <span>下一项</span>
          {next.title}
          <ArrowRight />
        </a>
      </nav>
    </div>
  )
}
