import {ArrowUpRight} from 'lucide-react'
import {type ReactNode} from 'react'

export const blue = '#8dd3f6', orange = '#ffa46c', green = '#8cdebf', pale = '#dceaf5', grid = '#405976'

export function fmt(x: number, digits = 2) {
  return (Math.abs(x) < .5 * 10 ** (-digits) ? 0 : x).toFixed(digits)
}

export function Slider({name, min, max, step = 1, value, set, display}: {
  name: string; min: number; max: number; step?: number; value: number
  set: (v: number) => void; display: string
}) {
  return <label className="ef-slider">
    <span>{name}<b>{display}</b></span>
    <input type="range" min={min} max={max} step={step} value={value} aria-label={name}
      aria-valuetext={display} onChange={e => set(e.currentTarget.valueAsNumber)}/>
  </label>
}

export function Choices({label, options, selected, choose}: {
  label: string; options: readonly string[]; selected: number; choose: (i: number) => void
}) {
  return <div className="ef-choices" role="group" aria-label={label}>
    {options.map((v,i) => <button key={v} type="button" aria-pressed={i === selected} onClick={() => choose(i)}>{v}</button>)}
  </div>
}

export function Frame({title, guide, plot, children, readings, insight, note, links, details}: {
  title: string; guide: string; plot: ReactNode; children: ReactNode
  readings: [string, string][]; insight: ReactNode; note: ReactNode
  links: [string, string][]; details: ReactNode
}) {
  return <figure className="ef-frame">
    <header><strong>{title}</strong><span>{guide}</span></header>
    <div className="ef-layout">
      <div className="ef-plot">{plot}</div>
      <div className="ef-inputs">{children}</div>
    </div>
    <dl className="ef-readings" aria-live="polite" aria-atomic="true">
      {readings.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
    </dl>
    <div className="ef-insight">{insight}</div>
    <details><summary>计算方法与核对值</summary>{details}</details>
    <figcaption>
      <span>{note}</span>
      <div>{links.map(([name, url]) => <a key={url} href={url} target="_blank" rel="noreferrer">
        {name} <ArrowUpRight size={14} aria-hidden="true"/></a>)}</div>
    </figcaption>
  </figure>
}

export function Diagram({label, height = 222, children}: {label: string; height?: number; children: ReactNode}) {
  return <svg viewBox={`0 0 340 ${height}`} className="ef-diagram" role="img" aria-label={label}>{children}</svg>
}

export function Key({items}: {items: [string, string][]}) {
  return <div className="ef-key">{items.map(([label, color]) =>
    <span key={label}><i style={{background: color}}/>{label}</span>)}</div>
}
