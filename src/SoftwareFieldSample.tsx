import { lazy, Suspense, useEffect, useState } from 'react'
import { FileText } from 'lucide-react'
import { assetUrl } from './assetUrl'
import type { SoftwareFieldNote } from './softwareFieldData'
import { useFieldNumber, useRawDisclosure } from './field/state'

const LunarFile=lazy(()=>import('./field/LunarFile'))
const MarsFile=lazy(()=>import('./field/MarsFile'))
const RangingFile=lazy(()=>import('./field/RangingFile'))
const SystemCheck=lazy(()=>import('./field/SystemCheck'))
const NativeFileInstrument = lazy(() => import('./NativeFileInstruments'))

function PanelReadout({ raw }: { raw: string }) {
  const [mm, setThickness] = useFieldNumber('thickness')
  const cards = raw.split(/\r?\n/).map((line) => line.trim().split(','))
  const quad = cards.find((row) => row[0] === 'CQUAD4')
  const shell = quad && cards.find((row) => row[0] === 'PSHELL' && row[1] === quad[2])
  const material = shell && cards.find((row) => row[0] === 'MAT1' && row[1] === shell[2])
  const corners = quad?.slice(3, 7).map((id) =>
    cards
      .find((row) => row[0] === 'GRID' && row[1] === id)
      ?.slice(3, 6)
      .map(Number),
  )
  if (
    !shell ||
    !material ||
    !corners ||
    corners.length !== 4 ||
    corners.some((p) => !p || p.length !== 3)
  )
    return <p>未找到此试件的四节点壳单元。</p>
  const [a, b, , d] = corners as number[][]
  const width = Math.hypot(...b.map((v, i) => v - a[i]))
  const height = Math.hypot(...d.map((v, i) => v - a[i]))
  const area = width * height
  const rho = Number(material[5])
  const original = Number(shell[3]) * 1000
  return (
    <>
      <div className="panel-readout">
        <div
          className="panel-blueprint"
          role="img"
          aria-label={`四节点平板，边长 ${width} 米和 ${height} 米`}
        >
          <div className="panel-skin" style={{ aspectRatio: String(width / height) }}>
            <i />
            <i />
            <i />
            <i />
            <span>CQUAD4　{quad![1]}</span>
          </div>
          <p>
            {width * 1000} × {height * 1000} mm
          </p>
        </div>
        <div className="panel-instrument">
          <small>按面板几何与材料密度计算</small>
          <strong>
            {((area * rho * mm) / 1000).toFixed(3)} <em>kg</em>
          </strong>
          <label>
            板厚 <output>{mm.toFixed(1)} mm</output>
            <input
              aria-label="面板厚度（毫米）"
              type="range"
              min="1"
              max="5"
              step=".1"
              value={mm}
              aria-valuetext={mm.toFixed(1) + ' mm'}
              onChange={(e) => setThickness(Number(e.target.value))}
            />
          </label>
          <button onClick={() => setThickness(original)}>恢复文件值 {original} mm</button>
        </div>
      </div>
      <p className="sample-note">
        浏览器读取这份 BDF 的 GRID、CQUAD4、PSHELL 和 MAT1
        卡片。厚度滑块只改变这块均匀矩形板的质量试算。
      </p>
    </>
  )
}
function OrbitReadout({ raw }: { raw: string }) {
  const rows = raw
    .trim()
    .split(/\r?\n/)
    .slice(1)
    .map((line) => line.split(',').map(Number))
    .filter((r) => r.length === 4 && r.every(Number.isFinite))
  const periods = [...new Set(rows.map((r) => r[1]))]
  const [selected, setSelected] = useFieldNumber('periods')
  if (!periods.length) return <p>缺少积分结果行。</p>
  const current = periods.includes(selected) ? selected : periods[0]
  const slice = rows.filter((r) => r[1] === current).sort((a, b) => a[0] - b[0])
  const max = Math.max(...slice.map((r) => r[2]))
  return (
    <div className="orbit-readout">
      <div>
        <h4>日心位置差</h4>
        <label>
          积分时长
          <select
            aria-label="选择积分时长"
            value={current}
            onChange={(e) => setSelected(Number(e.target.value))}
          >
            {periods.map((p) => (
              <option key={p} value={p}>
                {p} × 2π
              </option>
            ))}
          </select>
        </label>
      </div>
      {slice.map(([steps, , position, energy]) => (
        <div className="orbit-sample-row" key={steps}>
          <span>{steps} 步 / 2π</span>
          <div>
            <i style={{ width: (position / max) * 100 + '%' }} />
          </div>
          <b>{position.toExponential(3)}</b>
          <small>相对能量误差 {energy.toExponential(2)}</small>
        </div>
      ))}
      <p className="sample-note">
        同一时刻比较 WHFast 与 IAS15
        的日心位置。条长按当前时刻最大位置差归一，读数使用该教学系统的无量纲距离。
      </p>
    </div>
  )
}
export default function FieldSample({ note }: { note: SoftwareFieldNote }) {
  const rawDisclosure = useRawDisclosure()
  const file =
    note.id === 'pynastran'
      ? 'instrument-panel.bdf'
      : note.id === 'rebound-nbody'
        ? 'orbit-comparison.csv'
        : ''
  const [raw, setRaw] = useState('')
  const [failed, setFailed] = useState(false)
  const [attempt, retry] = useState(0)
  useEffect(() => {
    if (!file) return
    const controller = new AbortController()
    fetch(assetUrl('/data/software-cases/' + file), { signal: controller.signal })
      .then((r) => {
        if (!r.ok) throw new Error(String(r.status))
        return r.text()
      })
      .then((data) => {
        if (!controller.signal.aborted) setRaw(data)
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true)
      })
    return () => controller.abort()
  }, [file, attempt])
  const rig=['spiceypy','cosmographia','lroc-quickmap','moon-data-cn'].includes(note.id)?<LunarFile id={note.id}/>:
    ['jmars','mars-ode'].includes(note.id)?<MarsFile/>:note.id==='ilrs-edc'?<RangingFile/>:
    ['ansys-stk','nasa-ion','comsol-multiphysics'].includes(note.id)?<SystemCheck id={note.id}/>:null
  if(rig)return <Suspense fallback={<p role="status">准备数据样本…</p>}>{rig}</Suspense>
  if (['jpl-vicar','rms-opus','gaia-archive','cds-aladin','stilts'].includes(note.id)) return <Suspense fallback={<p role="status">正在打开样本…</p>}><NativeFileInstrument id={note.id}/></Suspense>
  if (!file) return null
  return (
    <section className="native-sample" aria-label="原文件检视">
      <header>
        <FileText size={16} />
        <b>{file}</b>
      </header>
      {raw ? (
        <>
          {note.id === 'pynastran' ? <PanelReadout raw={raw} /> : <OrbitReadout raw={raw} />}
          <details {...rawDisclosure}>
            <summary>查看原文件文本</summary>
            <pre>{raw}</pre>
          </details>
        </>
      ) : (
        <p role="status">
          {failed ? <>暂时无法读取样本，可在下方下载原件。
            <button className="native-reload" type="button" onClick={() => {
              setFailed(false)
              retry(n => n + 1)
            }}>重新读取</button>
          </> : '正在读取样本…'}
        </p>
      )}
    </section>
  )
}
