import {useState, type ComponentProps, type ReactNode} from 'react'
import OrbitViewport from './OrbitViewport'
import './orbit-bench.css'

type PaneProps = ComponentProps<typeof OrbitViewport> & {
  title: string
  legend: ReactNode
  extra?: ReactNode
}

export default function OrbitPane({title, legend, extra, ...props}: PaneProps) {
  const [camera, setCamera] = useState({view: 'oblique', resetView: 0})
  const options = [
    ['oblique', '空间视角'], ['north', '北极俯视'],
    props.transfer ? ['nodes', '沿交线看'] : ['equator', '赤道侧视'],
  ]
  return <section className="kb-pane">
    <header>
      <h3>{title}</h3>
      <div role="group" aria-label="轨道观察方向">
        {options.map(([view, name]) => <button key={view}
          onClick={() => setCamera(c => ({view, resetView: c.resetView + 1}))}>
          {name}
        </button>)}
      </div>
    </header>
    <div className="kb-viewport"><OrbitViewport {...props} {...camera}/></div>
    <div className="kb-key">{legend}</div>
    {extra}
  </section>
}

export function OrbitNotes({title, children, sources}: {
  title: string; children: ReactNode; sources: [string, string][]
}) {
  return <footer className="kb-notes">
    <h3>{title}</h3>
    <p>{children}</p>
    <div>{sources.map(([label, url]) => <a key={url} href={url} target="_blank" rel="noreferrer">{label} ↗</a>)}</div>
  </footer>
}
