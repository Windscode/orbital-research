import { memo, useId } from 'react'
import type { RingRow } from '../ringSignals'
import { intercept, type Sample, type Vector } from './geometry'

// Orthographic projection. The observer looks from 28° above the equator at
// negative y; nearer ellipses cover the lower part of the planet.
const elevation = 28 * Math.PI / 180
const sin = Math.sin(elevation), cos = Math.cos(elevation)
const k = .00127, cx = 458, cy = 134
const eq = 60268, polar = 54364 // BODY699_RADII, pck00011
const height = Math.hypot(eq*sin, polar*cos) * k
const project = ([x,y,z]: Vector) => [cx + x*k, cy - (sin*y + cos*z)*k] as const
const scale = (r: number) => ({ cx, cy, rx: k*r, ry: k*r*sin })
const ink = '#f4f1df'

/** Encode only the measured X-band transect, extended in azimuth as a visual key.
 * Mean power is taken before mapping to opacity. No features outside the record. */
const RingField = memo(function RingField({ rows }: { rows: RingRow[] }) {
  const id = useId().replaceAll(':', '')
  const rMax = rows.at(-1)![0]
  const stops = []
  for (let i = 0; i < rows.length; i += 12) {
    const end = Math.min(rows.length, i + 12)
    let power = 0
    for (let j = i; j < end; j++) power += rows[j][3]
    const opacity = Math.sqrt(Math.max(0, 1 - Math.min(1, power / (end - i))))
    stops.push(
      <stop key={i} offset={rows[i][0] / rMax} stopColor="#f9dab4" stopOpacity={opacity} />,
    )
  }
  return <>
    <defs>
      <radialGradient id={id+'rings'}>
        <stop offset={rows[0][0] / rMax} stopColor="#f9dab4" stopOpacity={0} />
        {stops}
      </radialGradient>
      <linearGradient id={id+'sphere'} x1="0%" x2="8%" y1="0%" y2="100%">
        <stop stopColor="#8fa9af"/>
        <stop offset=".36" stopColor="#e9cca5"/>
        <stop offset=".5" stopColor="#c2a27d"/>
        <stop offset=".68" stopColor="#8b7058"/>
        <stop offset="1" stopColor="#403d40"/>
      </linearGradient>
      <radialGradient id={id+'shade'} cx="80%" cy="23%" r="95%">
        <stop stopColor="#071b29" stopOpacity="0"/>
        <stop offset=".53" stopColor="#071b29" stopOpacity=".05"/>
        <stop offset="1" stopColor="#071b29" stopOpacity=".92"/>
      </radialGradient>
      <clipPath id={id+'near'}><rect x="0" y={cy} width="690" height="200"/></clipPath>
      <clipPath id={id+'far'}><rect x="0" y="0" width="690" height={cy}/></clipPath>
      <clipPath id={id+'limb'}><ellipse cx={cx} cy={cy} rx={k*eq} ry={height}/></clipPath>
    </defs>
    <ellipse {...scale(rMax)} fill={'url(#'+id+'rings)'} clipPath={'url(#'+id+'far)'} />
    <ellipse cx={cx} cy={cy} rx={k*eq} ry={height} fill={'url(#'+id+'sphere)'}/>
    <g clipPath={'url(#'+id+'limb)'} fill="none" stroke="#fbe0b1" opacity=".45">
      {[-68,-46,-31,-18,0,10,32,44,49,58,66].map((v, i) => (
        <path key={v} d={`M${cx-81} ${cy-v-12} q81 ${Math.min(74, 100-v)} 162 0`}
          strokeWidth={i % 3 === 1 ? 4 : 1.2} />
      ))}
    </g>
    <ellipse cx={cx} cy={cy} rx={k*eq} ry={height} fill={'url(#'+id+'shade)'}/>
    <ellipse {...scale(rMax)} fill={'url(#'+id+'rings)'} clipPath={'url(#'+id+'near)'} />
    <path d="M30 280v11m0-5.5H157m0-5.5v11" stroke="#aec0c6" strokeWidth="1.5" />
    <text x="30" y="310" fill="#ccd7da" fontSize="17">100,000 km</text>
  </>
})

function NumberMark({ x, y, n }: { x: number; y: number; n: number }) {
  return <g transform={`translate(${x} ${y})`}>
    <circle r="15" fill="#12202d" stroke={ink} strokeWidth="1.5" />
    <text textAnchor="middle" fill={ink} fontSize="22" y="7">{n}</text>
  </g>
}

export function Projection({ sample, rows }: { sample: Sample; rows: RingRow[] }) {
  const { ring, ray, craft } = intercept(sample)
  const [ax, ay] = project(craft), [bx, by] = project(ring)
  const arrow = Math.atan2(-cos*ray[2], ray[0])
  const ex = 652, ey = by + (ex - bx) * Math.tan(arrow)
  const angle = arrow * 180 / Math.PI
  const id = useId().replaceAll(':','')
  return <svg viewBox="0 0 690 335" className="cg-projection" role="img"
    aria-label={`掩星几何重算。电波在土星北侧发射，穿过环面，朝南侧的地面站方向继续传播。重算半径 ${sample.computedKm.toFixed(3)} 千米。`}>
    <defs>
      <pattern id={id} width="42" height="42" patternUnits="userSpaceOnUse">
        <circle cx="2" cy="2" r="1" fill="#779496" opacity=".37"/>
      </pattern>
    </defs>
    <rect width="690" height="335" fill={'url(#'+id+')'}/>
    <RingField rows={rows}/>
    <path d={`M${cx} ${cy} L${bx} ${by}`} stroke="#fff6d7" strokeWidth="1.8" strokeDasharray="4 4"/>
    <path d={`M${cx - k*sample.computedKm} ${cy} a${k*sample.computedKm} ${k*sample.computedKm*sin} 0 0 0 ${2*k*sample.computedKm} 0`}
      stroke="#fff8ef" strokeWidth="1.5" strokeDasharray="5 7" fill="none"/>
    <circle cx={cx} cy={cy} r="3.2" fill={ink}/>
    <g strokeLinecap="round" strokeLinejoin="round">
      <path d={`M${ax} ${ay} L${bx} ${by} ${ex} ${ey}`} stroke="#0f2637" strokeWidth="6" opacity=".65"/>
      <path d={`M${ax} ${ay} L${bx} ${by} ${ex} ${ey}`} stroke="#9ff6ed" strokeWidth="2.7"/>
      <g transform={`translate(${ax} ${ay}) rotate(${angle})`} stroke={ink} strokeWidth="2">
        <path d="M6 -23Q-12 0 6 23Q0 0 6 -23Z" fill="#bfced1"/>
        <path d="M5 -21 14 0 5 21M-13 0V44M-15 0l-4 40" fill="none"/>
        <path d="M-23 -9h18V9h-18zm-7 -4h5v7h-5zm0 19h5v7h-5z" fill="#ca9766"/>
        <circle cx="14" r="2" fill={ink}/>
      </g>
      <g transform={`translate(${ex} ${ey}) rotate(${angle})`} fill="#9ff6ed">
        <path d="M4 0 -14 -7 -10 0 -14 7Z"/>
      </g>
      <path d={`M${bx} ${by} l-38 38h-36`} fill="none" stroke={ink} strokeWidth="1.6" />
      <circle cx={bx} cy={by} r="8" fill="#fdac67" stroke="#17212a" strokeWidth="2.5" />
    </g>
    <NumberMark x={ax + 39} y={ay - 18} n={1}/>
    <NumberMark x={bx - 90} y={by + 38} n={2}/>
    <NumberMark x={ex - 23} y={ey - 37} n={3}/>
  </svg>
}
