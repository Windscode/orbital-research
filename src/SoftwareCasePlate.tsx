import { useState } from 'react'
import { ArrowUpRight } from 'lucide-react'
import { apparentSlope, comparisonFor, maneuverPlot, maneuvers, x57Meshes } from './softwareComparisons'

function ManeuverPlate() {
  const [entry, setEntry] = useState(maneuvers[3])
  const { rows, extent } = maneuverPlot(entry)
  return (
    <>
      <div className="sw-study-intro">
        <small>NASA GODDARD　/　JWST</small>
        <h3>同一次机动，为什么有两份估计？</h3>
        <p>FreeFlyer 负责机动规划、重建和标定。地面团队用 ODTK 做序贯滤波定轨，在第二次中途修正 MCC-1b 前则以批处理工具 GTDS 为主。</p>
        <p>机动时的多普勒观测给出视线方向初估。再跟踪数天，团队能用定轨结果回算速度增量。两次估计使用的观测时段与方法都不同。</p>
      </div>
      <div className="sw-study-figure">
        <div className="sw-study-choices" role="group" aria-label="中途修正机动">
          {maneuvers.map((m) => (
            <button key={m.name} aria-pressed={m === entry} onClick={() => setEntry(m)}>{m.name}</button>
          ))}
        </div>
        <div className="sw-maneuvers" aria-live="polite">
          <div><span>Δv</span><span>m/s</span><span>相对计划</span><span>差值 m/s</span></div>
          {rows.map(({ label, value, diff, width, left }) => (
            <div key={label}>
              <span>{label}</span><b>{value.toFixed(3)}</b>
              <i aria-hidden="true"><span style={{ width: width + '%', left: left + '%' }} /></i>
              <b>{diff > 0 ? '+' : ''}{diff.toFixed(3)}</b>
            </div>
          ))}
        </div>
        <small><span>中线为机动计划值，左右量程各 {extent.toFixed(3)} m/s。</span>差值由本站按表 4 计算。</small>
      </div>
    </>
  )
}

function X57Plate() {
  const [config, setConfig] = useState(x57Meshes[1])
  return (
    <>
      <div className="sw-study-intro">
        <small>NASA LANGLEY　/　X-57 MOD 3</small>
        <h3>机翼装上机身，外形能直接划网格吗？</h3>
        <p>团队在 OpenVSP 中调整翼身交界，把几何交给 Siemens NX。工程师求出交线，按襟翼偏角修剪支架整流罩，缝合曲面后才得到封闭外形。</p>
        <p>这项无动力研究采用早期机身。下游的 HeldenMesh 生成四面体网格，USM3D 计算流场。三组建网参数也有差异，单元数的变化不能只归因于偏角。</p>
      </div>
      <div className="sw-study-figure">
        <div className="sw-study-choices" role="group" aria-label="X-57 襟翼构型">
          {x57Meshes.map((m) => (
            <button key={m.name} aria-pressed={m === config} onClick={() => setConfig(m)}>{m.name} {m.angle}°</button>
          ))}
        </div>
        <svg viewBox="0 0 360 105" aria-hidden="true">
          <path d="M8 42H354M231 12V98" stroke="#7791a2" strokeDasharray="4 5" />
          <path d="M220 32C163 24 66 5 18 31Q-4 45 35 52C100 59 133 49 220 48Q214 40 220 32Z" fill="#25445c" stroke="#b2d5e9" strokeWidth="1.5" />
          <path d="M221 32 Q298 35 339 42L221 48" stroke="#7393a8" fill="none" strokeDasharray="4 3"/>
          <g transform={'rotate(' + config.angle + ' 231 42)'}>
            <path d="M231 34Q285 36 340 42L230 49Q216 43 231 34Z" stroke="#ffa976" fill="#713f2d" strokeWidth="2"/>
            <circle cx="231" cy="42" r="3.5" fill="#ffb485"/>
          </g>
          <text x="14" y="90" fill="#ffbf91" fontSize="15">襟翼偏角　{config.angle}°</text>
        </svg>
        <div className="sw-grid-counts" aria-live="polite">
          <span>四面体单元 <b>约 {(config.cells / 100).toFixed(2)} 亿</b></span>
          <span>表面三角形 <b>约 {config.faces * 100} 万</b></span>
        </div>
        <small>本站偏角示意。初始网格数量按第 2.7.1 至 2.7.3 节标题及正文的偏角归组。</small>
      </div>
    </>
  )
}

const baselineX = (m: number) => 35 + (m - 20) / 180 * 306
const slopeY = (degrees: number) => 112 - degrees * 11
const curve = Array.from({ length: 181 }, (_, i) => baselineX(i + 20).toFixed(2) + ',' + slopeY(apparentSlope(i + 20)).toFixed(2)).join(' ')

function CtxPlate() {
  const [span, setSpan] = useState(20)
  const slope = apparentSlope(span)
  return (
    <>
      <div className="sw-study-intro">
        <small>USGS ASTROGEOLOGY　/　MRO CTX</small>
        <h3>同一处高差，量多远才合适？</h3>
        <p>ISIS 定标火星 CTX 影像并恢复相机几何。ASP 匹配像对，将点云对准 MOLA 激光测高轨迹，生成格距 20 米的地形。GDAL 把结果封装成云优化 GeoTIFF。</p>
        <p>按 USGS 的例子，假设平地上两端的高差读数相差 3 米。拉长基线，观察这项误差引起的表观坡角。格距只说明采样间隔，不能保证小地貌都能分辨。</p>
      </div>
      <div className="sw-study-figure">
        <label className="sw-baseline">
          <span>水平基线 <b>{span} m</b></span>
          <span>表观坡角 <b>{slope.toFixed(2)}°</b></span>
          <input type="range" min="20" max="200" step="20" aria-label="水平基线，米" aria-valuetext={span + ' 米，表观坡角 ' + slope.toFixed(2) + ' 度'} value={span} onChange={(e) => setSpan(Number(e.target.value))} />
        </label>
        <svg viewBox="0 0 360 143" aria-hidden="true" fill="#c2d5e1" fontSize="13">
          {[0, 4, 8].map((n) => <g key={n}>
            <path d={'M35 ' + slopeY(n) + 'H341'} stroke="#496174"/>
            <text x="8" y={slopeY(n) + 4}>{n}°</text>
          </g>)}
          {[20, 60, 100, 140, 200].map((m) => <text key={m} x={baselineX(m)} y="134" textAnchor="middle">{m}{m === 200 ? ' m' : ''}</text>)}
          <polyline points={curve} fill="none" stroke="#92c8e8" strokeWidth="2"/>
          <path d={'M' + baselineX(span) + ' 112V' + slopeY(slope)} stroke="#ffb37a" strokeDasharray="4 3"/>
          <circle cx={baselineX(span)} cy={slopeY(slope)} r="5" fill="#ffb37a" stroke="#182f41" strokeWidth="1.5"/>
        </svg>
        <small>本站按 arctan(3 m / 基线长度) 计算。3 米是示例假设，实际应查每景产品的质量报告。</small>
      </div>
    </>
  )
}

export default function SoftwareCasePlate({ ids }: { ids: string[] }) {
  const study = comparisonFor(ids)
  if (!study) return null
  const label = study.id === 'jwst' ? 'NASA · AAS 22-611 第 4 页及表 4'
    : study.id === 'x57' ? 'NASA · TM 20210011034 第 2.6 与 2.7 节'
      : 'USGS · CTX DTMs，处理流程与使用说明'
  return (
    <figure className="sw-study">
      {study.id === 'jwst' ? <ManeuverPlate /> : study.id === 'x57' ? <X57Plate /> : <CtxPlate />}
      <figcaption>
        <a href={study.source} target="_blank" rel="noreferrer">{label} <ArrowUpRight size={15} /></a>
      </figcaption>
    </figure>
  )
}
