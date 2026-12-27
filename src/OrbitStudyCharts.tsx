import {number} from './orbitLabUI'
import type {secularDrift} from './orbitDrift'
import type {splitSearch, transferPlan} from './orbitTransfer'
import {DEG} from './orbitMission'

type Plan = ReturnType<typeof transferPlan>
type Search = ReturnType<typeof splitSearch>

export function CostCurve({plan, search}: {plan: Plan; search: Search}) {
  const {best, samples} = search
  const peak = Math.max(...samples.map(p => p.total))
  const scale = Math.max(.000001, peak - best.total)
  const x = (angle: number) => 72 + angle / plan.input.plane * 496
  const y = (cost: number) => 184 - (cost - best.total) / scale * 146
  return <svg className="kb-chart" role="img" aria-label="首次转面角与两次机动总速度增量的关系，圆点为当前分配，菱形为搜得的最低点" viewBox="0 0 600 242">
    <text x="10" y="18">总 Δv · km/s</text>
    {[0, .5, 1].map(f => {
      const cost = best.total + f * scale
      return <g key={f}><path d={`M72 ${y(cost)}H568`} className="kb-grid"/>
        <text x="63" y={y(cost) + 5} textAnchor="end">{number(cost, 3)}</text></g>
    })}
    <polyline points={samples.map(p => `${x(p.angle)},${y(p.total)}`).join(' ')} fill="none" stroke="#166190" strokeWidth="3"/>
    <path d={`M${x(plan.first.angle)} 184V${y(plan.total)}`} stroke="#bc4821" strokeDasharray="5 3" strokeWidth="2"/>
    <path transform={`translate(${x(best.angle)},184)`} d="M0 -8L8 0L0 8L-8 0Z" fill="#0d785e"/>
    <circle cx={x(plan.first.angle)} cy={y(plan.total)} r="6" fill="#f8743d" stroke="#7a2c0c" strokeWidth="1.5"/>
    {[0, .25, .5, .75, 1].map(f =>
      <text key={f} x={x(f * plan.input.plane)} y="211" textAnchor="middle">{number(f * plan.input.plane, 2)}°</text>)}
    <text x="320" y="238" textAnchor="middle">首次转面角 δ</text>
  </svg>
}

export function BurnDiagram({burn, label}: {burn: Plan['first']; label: string}) {
  const scale = 162 / Math.max(burn.before, burn.after)
  const endX = 24 + scale * (burn.before + burn.along)
  const endY = 72 - scale * burn.normal
  const pre = 24 + scale * burn.before
  const top = Math.min(0, endY - 22)
  const height = Math.max(endY + 22, 130) - top
  return <article className="kb-burn">
    <div>
      <h3>{label}</h3>
      <strong>{number(burn.deltaV, 4)} <small>km/s</small></strong>
      <p>{number(burn.before, 3)} → {number(burn.after, 3)} km/s</p>
    </div>
    <svg viewBox={`0 ${top} 210 ${height}`} role="img" aria-label="速度矢量三角形，橙线连接脉冲前后速度矢量的端点">
      <path d={`M24 ${top + 6}V${top + height - 6}M8 72H202`} stroke="#b3bfc8" strokeDasharray="3 3"/>
      <text x="6" y={top + 15}>N</text><text x="195" y="64">T</text>
      <path d={`M24 72H${pre}`} stroke="#166190" strokeWidth="4"/>
      <path d={`M24 72L${endX} ${endY}`} stroke="#0c8264" strokeDasharray="6 3" strokeWidth="3"/>
      <path d={`M${pre} 72L${endX} ${endY}`} stroke="#ed6b34" strokeWidth="3"/>
      <circle cx={pre} cy="72" r="4.8" fill="#166190"/>
      <circle cx={endX} cy={endY} r="4.8" fill="#0c8264"/>
    </svg>
    <dl>
      {([['转面角', number(burn.angle, 3) + '°'], ['切向 Δvₜ', number(burn.along * 1000, 1) + ' m/s'],
        ['法向 Δvₙ', number(burn.normal * 1000, 1) + ' m/s']]).map(([key, value]) =>
        <div key={key}><dt>{key}</dt><dd>{value}</dd></div>)}
    </dl>
  </article>
}

export function DriftChart({result, inclination, days}: {
  result: ReturnType<typeof secularDrift>; inclination: number; days: number
}) {
  const {node, apsidal, equatorial} = result
  const duration = Math.max(days, 1)
  const range = Math.max(1, Math.abs((node ?? 0) * duration), Math.abs((apsidal ?? 0) * duration))
  const y = (a: number) => 119 - a / range * 89
  const x = (t: number) => 86 + 475 * t / duration
  const poles = Array.from({length: 361}, (_, i) => {
    const time = days * i / 360
    const separation = 2 * Math.asin(Math.abs(Math.sin(inclination * DEG) * Math.sin((node ?? 0) * DEG * time / 2))) / DEG
    return `${x(time)},${y(separation)}`
  }).join(' ')
  return <>
    <div className="kb-key">
      {node !== null && <span className="kb-blue">ΔΩ</span>}
      {apsidal !== null && <span className="kb-gold">{equatorial ? '近地点经度变化' : 'Δω'}</span>}
      <span className="kb-mint">法向夹角</span>
    </div>
    <svg className="kb-chart" viewBox="0 0 600 250" role="img" aria-label="累计角度与实际法向夹角随时间的变化">
      {[-1, -.5, 0, .5, 1].map(f => <g key={f}>
        <path d={`M86 ${y(f * range)}H561`} className="kb-grid"/>
        <text x="77" y={y(f * range) + 5} textAnchor="end">{number(f * range, range < 10 ? 2 : 1)}°</text>
      </g>)}
      {node !== null && <path d={`M86 119L${x(days)} ${y(node * days)}`} stroke="#86c1ff" strokeWidth="3"/>}
      {apsidal !== null && <path d={`M86 119L${x(days)} ${y(apsidal * days)}`} stroke="#ffbc7e" strokeWidth="3"/>}
      <polyline points={poles} fill="none" stroke="#81dac5" strokeWidth="2.5" strokeDasharray="7 5"/>
      {[0, .5, 1].map(f =>
        <text key={f} x={x(duration * f)} y="235" textAnchor="middle">{number(duration * f, 1)} 天</text>)}
    </svg>
  </>
}
