import { useMemo, useState } from 'react'
import { angle, offset, sampleAt, type Geometry, type Sample, type Vector } from './geometry'
import type { Band } from '../ringSignals'
import { fmtKm } from '../ringSignals'

const color = { X: '#ffb17e', S: '#75dfda' }

type Props = {
  data: Geometry
  sample: Sample
  band: Band
  lo: number
  hi: number
  onBand: (b: Band) => void
}

const plot = (v: Vector) => {
  const [x,y] = offset(v)
  return [56 + x*7.45, 198 - y*7.45]
}
function alignPath(data: Geometry, lo: number, hi: number) {
  let path = '', prev = ''
  for (let km = lo; km <= hi; km += data.meta.stepKm) {
    const xy = plot(sampleAt(data, km).aim).map(q => q.toFixed(2)).join(' ')
    if (xy !== prev) path += (path ? 'L' : 'M') + (prev = xy)
  }
  return path
}

function Aim({ data, sample, band, lo, hi }: Props) {
  const trace = useMemo(() => alignPath(data, lo, hi), [data, lo, hi])
  const axes = data.meta.boresights
  const [x,y] = plot(sample.aim)
  const [a,b] = plot(axes[band].axis)
  const [u,v] = plot(axes.X.axis)
  return <svg viewBox="0 0 356 234" role="img" aria-label={
    `地面站瞄准方向相对机体负 Z 轴，X、Y 分角各为 ${offset(sample.aim).map(t => t.toFixed(2)).join('、')} 毫度。`
  }>
    <g fontSize="13" fill="#abbfc6">
      {[0,10,20,30].map(i => <g key={i} transform={`translate(${56 + 7.45*i},0)`}>
        <path d="M0 16V198" stroke={i ? '#334657' : '#899da6'} />
        <text x={0} y={217} textAnchor="middle">{i}</text>
      </g>)}
      {[0,10,20].map(i => <g key={i} transform={`translate(0,${198 - 7.45*i})`}>
        <path d="M56 0H338" stroke={i ? '#334657' : '#899da6'} />
        <text x={41} y={4} textAnchor="end">{i}</text>
      </g>)}
      <text x={41} y={26} textAnchor="end">+Y</text><text x={334} y={217} textAnchor="end">+X</text>
    </g>
    <path d={trace} fill="none" stroke="#fff4cb" strokeWidth="1.5" opacity=".8"/>
    <path d={`M${a} ${b}L${x} ${y}`} stroke={color[band]} strokeWidth="1.7" strokeDasharray="4 4"/>
    <g fontSize="15" fontWeight="600">
      <g fill={color.S}>
        <circle cx="56" cy="198" r="4"/>
        <text x="69" y="187">S · −Z</text>
      </g>
      <g fill={color.X}>
        <path d={`M${u} ${v-6}l6 6 -6 6 -6 -6Z`}/>
        <text x={u+12} y={v+6}>X</text>
      </g>
      <circle cx={a} cy={b} r="8" fill="none" stroke={color[band]} strokeWidth="1.2"/>
      <path d="M157 65 H200 L237 39" fill="none" stroke="#e5dcc2" />
      <text x={70} y={70} fill="#fff4cb">DSS-43</text>
      <g transform={`translate(${x} ${y})`} stroke="#fff4cb" strokeWidth="1.4" fill="none">
        <circle r="6.5"/><path d="M-10 0h6m8 0h6M0-10v6m0 8v6"/>
      </g>
    </g>
  </svg>
}

function OffsetTrace({ data, sample, lo, hi, fit }: Props & { fit: boolean }) {
  const { path, reference, min, max } = useMemo(() => {
    const points = [], pole = []
    for (let km = lo; km <= hi; km += data.meta.stepKm) {
      const row = sampleAt(data, km)
      points.push(fit ? row.fitOffsetM : row.offsetM)
      if (fit) pole.push(row.poleM)
    }
    const min = Math.floor(Math.min(...points, ...pole)), max = Math.ceil(Math.max(...points, ...pole))
    const d = (series: number[]) => series.map((m, i) => (i ? 'L' : 'M') +
      (54 + i/(points.length-1)*274).toFixed(1) + ' ' + (190 - (m-min)/(max-min)*148).toFixed(1)).join('')
    return { path:d(points), reference:d(pole), min, max }
  }, [data, lo, hi, fit])
  const x = 54 + (sample.km - lo) / (hi - lo) * 274
  const value = fit ? sample.fitOffsetM : sample.offsetM
  const y = 190 - (value - min)/(max-min)*148
  return <svg viewBox="0 0 356 234" role="img" aria-label={
    `重算减归档半径，当前 +${value.toFixed(3)} 米。${fit ? '虚线表示第 2 列的极轴修正。' : ''}`
  }>
    <g fontSize="13" fill="#c0d0d7">
      <text x="54" y="21">Δr (m)</text>
      {[0,.5,1].map(t => <g key={t} transform={`translate(0,${190-148*t})`}>
        <path d="M54 0h274" stroke="#495968" strokeDasharray="3 5"/>
        <text x="47" y="4" textAnchor="end">{min + t*(max-min)}</text>
      </g>)}
      <text x="54" y="213">{fmtKm(lo)}</text>
      <text x="328" y="213" textAnchor="end">{fmtKm(hi)} km</text>
    </g>
    <path d={path} fill="none" stroke="#99d4df" strokeWidth="1.6"/>
    {fit && <path d={reference} fill="none" stroke="#fdcb94" strokeWidth="1.6" strokeDasharray="4 4"/>}
    <path d={`M${x} 35V190`} stroke="#f3e6d0" strokeDasharray="4 4"/>
    <circle cx={x} cy={y} r="4" fill="#ffae71"/>
  </svg>
}

export default function Diagnostics(props: Props) {
  const [showOffset, select] = useState(false)
  const [fit, chooseFit] = useState(false)
  const { data, sample, band, onBand } = props, axes = data.meta.boresights
  const delta = offset(sample.aim)
  return <div className="cg-diagnostic">
    <div className="cg-switch">
      <button aria-pressed={!showOffset} onClick={() => select(false)}>天线瞄准</button>
      <button aria-pressed={showOffset} onClick={() => select(true)}>半径差值</button>
    </div>
    {showOffset ? <>
      <OffsetTrace {...props} fit={fit}/>
      <div className="cg-bands">
        <button aria-pressed={!fit} onClick={() => chooseFit(false)}>
          <strong>+{sample.offsetM.toFixed(3)} m</strong>
          <span>基准极轴 · PCK 11</span>
        </button>
        <button aria-pressed={fit} onClick={() => chooseFit(true)}>
          <strong>+{sample.fitOffsetM.toFixed(3)} m</strong>
          <span>替换极轴 · Fit 7</span>
        </button>
      </div>
      {fit ? <p>实线是更换极轴后相对第 1 列的差值。虚线是原表的极轴修正，当前 +{sample.poleM.toFixed(3)} 米，两线相差 {sample.fitResidualM.toFixed(3)} 米。</p>
        : <p>实线是重算半径减原表第 1 列。选择 Fit 7，保持发射位置与电波路径不变，只换环面法向，再与第 2 列的极轴修正比较。</p>}
    </> : <>
      <Aim {...props}/>
      <div className="cg-bands">
        {(['X','S'] as const).map(b =>
          <button key={b} aria-pressed={b===band} onClick={() => onBand(b)} style={{ color: color[b] }}>
            <strong>{b}　{angle(sample.aim, axes[b].axis).toFixed(5)}°</strong>
            <span>视场半角 {axes[b].halfAngleDeg.toFixed(5)}°</span>
          </button>
        )}
      </div>
      <p>浅色轨迹是选区内的对地瞄准方向，虚线连到波束轴。相对机体 −Z 的分角为 X +{delta[0].toFixed(2)}、Y +{delta[1].toFixed(2)} 毫度。按钮显示空间夹角。</p>
    </>}
  </div>
}
