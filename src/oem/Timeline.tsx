import type { PointerEvent } from 'react'
import { utc, type Segment } from './kvn'
import { type Model, type Query } from './experiment'
import { bounds, timeStops } from './view'

type Props = {
  model: Model
  t: number
  result: Query
  move: (t: number) => void
}

function limits(s: Segment) {
  const samples = s.samples.map(p => p.t)
  return samples.length ? [Math.min(...samples), Math.max(...samples)] : null
}
function ticks(span: number) {
  if (span <= 6) return Array.from({length: span+1}, (_,i) => i)
  return Array.from({length:7}, (_,i) => Math.round(i*span/6))
}

export default function Timeline({model, t, result, move}: Props) {
  const { min,max } = bounds(model.span)
  const position = (x: number) => (x-min) / (max-min)*100 + '%'
  const width = (duration: number) => duration/(max-min)*100 + '%'
  const [a,b] = model.segments
  const knot = b && Math.min(a.end,b.begin)
  const tags = ticks(model.span)
  const targets = model.segments.flatMap(s => [s.begin,s.end,...s.samples.map(row => row.t)])
  const pointer = (e:PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect()
    const at = min + (max-min) * (e.clientX - box.left) / box.width
    const snap = targets.reduce((best,x) => Math.abs(at-x) < Math.abs(at-best) ? x : best, targets[0])
    const x = Math.abs(at-snap)*box.width/(max-min) < 4 ? snap : Math.round(at)
    move(Math.max(min,Math.min(x,max)))
  }
  const absolute = utc(model.epoch+t).replace('T',' ')
  return <div className="om-time">
    <div className="om-time-title">
      <div><span>查询时刻</span><strong>{t} s</strong></div>
      <span>{absolute} UTC</span>
    </div>
    <div className="om-legend">
      <span><i className="om-l-dots"/>状态样本</span>
      <span><i className="om-l-bar"/>可用区间</span>
      <span><i className="om-l-used"/>本次取点</span>
    </div>
    <div className="om-plot">
      <div className="om-ruler" aria-hidden="true"
        onPointerDown={e => {
          if (e.button !== 0) return
          e.currentTarget.setPointerCapture(e.pointerId)
          pointer(e)
        }}
        onPointerMove={e => { if (e.currentTarget.hasPointerCapture(e.pointerId)) pointer(e) }}>
        {tags.map((at,i) => <span key={at} className={'om-tick' + (i % 2 && i !== tags.length-1 && !(model.example && at === 180) ? ' om-minor':'')}
          style={{left: position(at)}}><span>{at}</span></span>)}
        {b && b.begin !== a.end && <i className={'om-window '+ (b.begin > a.end ? 'om-missing':'om-conflict')}
          style={{left:position(knot),width:width(Math.abs(b.begin - a.end))}}/>}
        {model.segments.map(s => {
          const ends = limits(s)
          return <div key={s.name} className={'om-lane om-'+s.name}>
            <b>{s.name}</b>
            {ends && <i className="om-span" style={{left:position(ends[0]),width:width(ends[1]-ends[0])}}/>}
            <i className="om-usable" style={{left:position(s.begin),width:width(s.end-s.begin)}}/>
            {s.samples.map(sample => {
              const picked = result.values.some(r => r.nodes.includes(sample))
              const flagged = s.blocked?.lines.includes(sample.line) ||
                model.notes.some(note => note.type === 'physics' && note.lines.includes(sample.line))
              return <i key={sample.line} title={sample.t+' s · 第 '+sample.line+' 行'}
                className={'om-dot'+(picked?' is-picked':'')+(flagged?' is-flagged':'')}
                style={{left:position(sample.t)}}/>
            })}
          </div>
        })}
        <i className="om-needle" style={{left:position(t)}}/>
      </div>
      <input aria-label="查询相对时刻，秒" type="range" min={min} max={max} step={1} value={t}
        aria-valuetext={t+' 秒，'+absolute+' UTC'} onChange={e => move(Number(e.currentTarget.value))}/>
    </div>
    <div className="om-stops" role="group" aria-label="跳到采样点、中点或区间端点，单位秒">
      {timeStops(model).map(({at,label}) => <button type="button" key={at}
        aria-pressed={t === at} onClick={() => move(at)}>
        <strong>{at} s</strong><span>{label}</span>
      </button>)}
    </div>
    <div className="om-grid om-bands">
      <div><span>段</span><span>点数</span><span>样本跨度 / s</span><span>可用区间 / s</span></div>
      {model.segments.map(s => {
        const ends = limits(s)
        return <div key={s.name} className={'om-'+s.name}>
          <b>{s.name}</b><span>{s.samples.length}</span><span>{ends ? ends.join(' – ') : '—'}</span>
          <span>{s.begin} – {s.end}</span>
        </div>
      })}
    </div>
    <div className="om-origin">以 {utc(model.epoch).replace('T',' ')} UTC 为 0 s</div>
  </div>
}
