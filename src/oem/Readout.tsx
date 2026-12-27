import { distance, errorCurve, norm, SPEED, type Model, type Query, type Value } from './experiment'
import type { Note, Vector6 } from './kvn'
import { difference, magnitude } from './view'

export type Locate = (lines: number[]) => void
type Props = { model: Model; result: Query; t: number; locate: Locate }
const noteType: Record<Note['type'],string> = {
  profile:'本工具限制', standard:'标准条款', coverage:'覆盖检查', physics:'物理对照',
}
const rounded = (n: number) => {
  if (n === 0) return '0.000000'
  if (Math.abs(n) >= 1e6 || Math.abs(n) < 1e-6) return n.toExponential(4)
  return n.toFixed(6)
}

export function Finding({note,locate}: {note:Note;locate?:Locate}) {
  return <div className={'om-finding om-'+note.type}>
    <div><b>{noteType[note.type]} · {note.title}</b><span>{note.detail}</span></div>
    {note.lines.length > 0 && (locate ?
      <button type="button" onClick={() => locate(note.lines)}>第 {note.lines.join('、')} 行</button> :
      <span>第 {note.lines.join('、')} 行</span>)}
  </div>
}

function DifferencePlot({model,t,result}: Omit<Props,'locate'>) {
  const curve = errorCurve(model,t,result)
  if (!curve) return null
  const {lower,upper,peak,samples,method,alternative} = curve
  const y = (v:number) => 76 - v/peak*66
  const line = samples.map((v,i) => (i ? 'L':'M') + (5+4.8*i).toFixed(2)+' '+y(v).toFixed(2)).join('')
  const x = 5 + 288*(t-lower)/(upper-lower)
  return <div className="om-curve">
    <div><span>本区间位置差</span><span>峰值约 {magnitude(peak)}</span></div>
    <svg viewBox="0 0 298 85" role="img" aria-label={lower+' 至 '+upper+' 秒的位置差曲线，每个区间取 61 点。采样峰值约 '+magnitude(peak)}>
      <path d="M5 10H293 M5 43H293 M5 76H293" className="om-axis"/>
      <path d={line+'L293 76H5Z'} className="om-fill"/>
      <path d={line} className="om-trace"/>
      <path d={'M'+x+' 4V76'} className="om-cursor"/>
      <circle cx={x} cy={y(result.values[0].comparison!.dr)} r="4.2" />
    </svg>
    <div><span>{lower} s</span><span>{upper} s</span></div>
    <div className="om-alternative">{result.values[0].exact ? <span>采样点直接读原始行，两种方法的结果一致。</span> :
      <><span>若改用{method === 'LINEAR' ? '三次拉格朗日':'线性'}插值</span><strong>{magnitude(alternative)}</strong></>}</div>
  </div>
}

function OneState({item}: {item:Value}) {
  const {comparison,state} = item
  return <div className="om-metrics">
    {comparison ? <>
      <div><span>位置差</span><strong>{magnitude(comparison.dr)}</strong></div>
      <div><span>速度差</span><strong>{difference(comparison.dv)}</strong></div>
    </> : <>
      <div><span>地心距 / km</span><strong>{rounded(norm(state,0))}</strong></div>
      <div><span>速率 / km/s</span><strong>{rounded(norm(state,3))}</strong></div>
    </>}
  </div>
}

function SharedState({values}: {values:Value[]}) {
  const [a,b] = values.map(item => item.state)
  return <>
    <div className="om-metrics">
      <div><span>两侧位置差</span><strong>{magnitude(distance(a,b,0))}</strong></div>
      <div><span>两侧速度差</span><strong>{difference(distance(a,b,3))}</strong></div>
    </div>
    <div className="om-compare">
      <div><span>速度 / km/s</span><b>A 段</b><b>B 段</b></div>
      {['X','Y','Z'].map((axis,i) => <div key={axis}>
        <span>{axis}</span><span>{rounded(a[i+3])}</span><span>{rounded(b[i+3])}</span>
      </div>)}
    </div>
  </>
}

function Jump({lines,locate,label}: {lines:number[];locate:Locate;label:string}) {
  return lines.length > 0 ? <button className="om-jump" type="button" onClick={() => locate(lines)}>
    <span>{label}</span><b>第 {lines.join('、')} 行 ↘</b>
  </button> : null
}

export function Readout({model,result,t,locate}: Props) {
  const {matches,values,lines,status} = result
  const item = values[0]
  const specific = matches.filter(r => !lines.includes(r.line)).map(r => r.line)
  return <div className={'om-readout'+(item ? '' : ' om-unreadable')}>
    <div className="om-result-label"><span>查询结果</span><span>命中 {matches.length} 行样本</span></div>
    <div aria-live="polite" aria-atomic="true">
      <strong className="om-verdict">{result.title}</strong>
      {values.length === 1 ? <OneState item={item}/> : values.length === 2 ?
        <SharedState values={values}/> : <span className="om-empty">未返回状态</span>}
    </div>
    <div className="om-why">{result.detail}</div>
    {values.length === 1 && <DifferencePlot t={t} model={model} result={result}/>}
    {model.example?.id === 'tilt' && status === 'shared' &&
      <div className="om-why">速度大小同为 {SPEED.toFixed(6)} km/s。改变方向也会产生矢量差。</div>}
    {!item && specific.length > 0 && <div className="om-why">文件中有对应时刻的原始行。它们仍受各段可用边界和读取条件约束。</div>}
    <div className="om-jumps">
      <Jump lines={lines} locate={locate} label={item ? '本次取点' : status === 'blocked' ? '检查原文' : '边界字段'}/>
      <Jump lines={specific} locate={locate} label="未采用的样本"/>
      {!item && !lines.length && <Jump
        lines={[model.segments[0].refs.start,model.segments.reduce((a,b) => a.stop >= b.stop ? a:b).refs.stop]}
        locate={locate} label="查看总范围"/>}
    </div>
  </div>
}

function stateRows(item:Value) {
  const {state,comparison} = item
  const cells = (v:Vector6,i:number) => <span>{rounded(v[i])}</span>
  return ['X','Y','Z','Vx','Vy','Vz'].map((name,i) =>
    <div key={name}><span>{name}</span>{cells(state,i)}{comparison && cells(comparison.vector,i)}</div>)
}
export function Vectors({result,locate}: {result:Query;locate:Locate}) {
  if (!result.values.length) return null
  return <details className="om-detail">
    <summary>查看状态分量与取点时刻</summary>
    <div className="om-vectors">
      {result.values.map(item => <div key={item.segment.name}>
        <div className="om-vector-label">{item.segment.name} 段 · {item.exact ? '命中样本' : item.segment.method === 'LINEAR' ? '线性插值':'三次拉格朗日'}</div>
        <div className="om-sources">
          {item.nodes.map(row => <button type="button" key={row.line} onClick={() => locate([row.line])}>{row.t} s · 第 {row.line} 行</button>)}
        </div>
        <div className="om-compare">
          <div><span>分量</span><b>查询值</b>{item.comparison && <b>解析值</b>}</div>
          {stateRows(item)}
        </div>
      </div>)}
    </div>
    <div className="om-help">EME2000 参考系。位置以 km 计，速度以 km/s 计。分量独立插值，差值用舍入前的矢量作差后取模。</div>
  </details>
}
