import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { ArrowUpRight, Check, Copy, Download, FolderOpen } from 'lucide-react'
import { onAddress } from '../research/routes'
import { MAX_BYTES, type Method, type Note } from './kvn'
import { CASES, fixture, inspectBytes, makeKvn, MIDPOINT_BIAS, type Model, query } from './experiment'
import { address, readSelection, startingCase, type Selection } from './view'
import { Finding, Readout, Vectors } from './Readout'
import Timeline from './Timeline'
import './oem.css'

const STANDARD = 'https://ccsds.org/wp-content/uploads/gravity_forms/5-448e85c647331d9cbaf66c096458bdd5/2026/10/502x0b3e2tc11.pdf?gv-iframe=true'
const active = () => new URLSearchParams(location.hash.split('?')[1]).get('view') === 'oem'

function download(example: Selection) {
  const { id, method } = example
  const text = makeKvn(id,method)
  const url = URL.createObjectURL(new Blob([text], {type:'text/plain;charset=us-ascii'}))
  const link = document.createElement('a')
  link.href = url
  link.download = 'orbital-'+id+'-'+method.toLowerCase()+'.oem'
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1500)
}

function ReadingGuide() {
  return <details className="om-detail om-guide">
    <summary>复算方法与适用边界</summary>
    <div className="om-copy">
      <div>
        <b>从圆弧回到弦</b>
        <p>合成圆轨道的地心半径 r = 7000 km，μ = 398600.4418 km³/s²。令 n = √(μ/r³)，在轨道平面内取 r(cos nt, sin nt)，速度是它对时间的导数。</p>
        <p>每 60 s 采样。线性插值的中点向内偏 r[1 − cos(n × 30 s)] ≈ {MIDPOINT_BIAS.toFixed(6)} km。原始行只有十进制定点舍入误差。曲线在本段相邻时刻间等距取 61 点，峰值取这 61 点中的最大值。</p>
      </div>
      <div>
        <b>只在同一段内取点</b>
        <p>线性法用相邻两点。三次拉格朗日法用四个时刻，优先左右各两点，靠近边缘时将窗口移回本段。查询时刻要在可用范围内，辅助点可落在其外。两种方法都对六个分量分别求值。</p>
        <p>平面变更以 180 s 的地心向径为转轴，把 B 段的轨道面转过 1°。两侧辅助点各自沿所属圆轨道延拓。共用端点同时返回两侧状态，避免自动抹平速度跳变。</p>
      </div>
      <div>
        <b>文件与物理分开检查</b>
        <p>单段内严格递增是本工具的读取条件。可用缺口是覆盖问题。错填 m/s 后，数字仍可读取，只有与预设圆轨道对比才会显示千倍差异。自选文件不作这种推断。</p>
        <p>教学文件中的时间、对象和本地生成方 ORBITAL-TRAINING 均为算例约定。未核对 SANA 机构登记，未做轨道确定、动力学传播或完整标准认证。</p>
      </div>
      <div>
        <b>原始条文</b>
        <p><a href={STANDARD+'#page=40'} target="_blank" rel="noreferrer">CCSDS 502.0-B-3 表 5-2、5-3</a> 列出头部与元数据的字段和顺序。
          <a href={STANDARD+'#page=44'} target="_blank" rel="noreferrer">§5.2.4.1–7</a> 说明状态行、可用时段、时间系统和插值边界。</p>
        <p><a href={STANDARD+'#page=106'} target="_blank" rel="noreferrer">§7.3–7.8</a> 规定文本与单位，尤其参见 §7.7.2.1。此处使用含 2026 年 9 月技术勘误 1 的文本。该项勘误涉及 OCM，不能将其字段规则移入 OEM。</p>
      </div>
    </div>
  </details>
}

export default function OemCheck({layout = 'page'}: {layout?: 'page' | 'reader'} = {}) {
  const page = layout === 'page'
  const [selection,setSelection] = useState<Selection>(() => readSelection(page && typeof location !== 'undefined' ? location.hash : ''))
  const [local,setLocal] = useState<{model:Model;t:number} | null>(null)
  const [failure,setFailure] = useState<Note>()
  const [busy,setBusy] = useState(false)
  const [copied,setCopied] = useState<'ok' | 'select'>()
  const [focus,setFocus] = useState<number[]>([])
  const upload = useRef<HTMLInputElement>(null)
  const raw = useRef<HTMLDetailsElement>(null)
  const listing = useRef<HTMLDivElement>(null)
  const serial = useRef(0)
  const help = useId()
  const builtIn = useMemo(() => fixture(selection.id,selection.method), [selection.id, selection.method])
  const model = local?.model ?? builtIn
  const t = local?.t ?? selection.t
  const result = query(model,t)
  const selected = CASES.find(c => c.id === model.example?.id)
  const highlight = focus.length ? focus : result.lines
  const methods = new Set(model.segments.map(s => s.method))

  function resetFeedback() {
    serial.current++
    setFailure(undefined)
    setBusy(false)
    setFocus([])
    setCopied(undefined)
  }
  useEffect(() => {
    if (!page) return
    const unsub = onAddress(() => {
      if (!active()) return
      resetFeedback()
      setLocal(null)
      setSelection(readSelection(location.hash))
    })
    return () => { serial.current++; unsub() }
  }, [page])
  function select(next:Selection) {
    resetFeedback()
    setLocal(null)
    setSelection(next)
    if (page && active()) history.replaceState(history.state,'',address(next,location.hash))
  }
  function move(value:number) {
    if (local) {
      setFocus([])
      setLocal({...local,t:value})
    } else select({...selection,t:value})
  }
  function locate(lines:number[]) {
    const box = listing.current
    if (!raw.current || !box || !lines.length) return
    setFocus(lines)
    raw.current.open = true
    const first = box.children[lines[0] - 1] as HTMLElement | undefined
    if (first) box.scrollTop = first.offsetTop - first.offsetHeight * 2
    box.scrollLeft = 0
    box.focus({preventScroll:true})
    box.scrollIntoView({block:'nearest'})
  }
  function returnToExample() {
    select(selection)
  }
  async function openFile(file: File) {
    resetFeedback()
    const ticket = serial.current
    setBusy(true)
    try {
      if (file.size > MAX_BYTES) {
        setFailure({ type:'profile',title:'文件超过 32 KiB',detail:'文件未读取。',lines:[] })
        return
      }
      const report = inspectBytes(new Uint8Array(await file.arrayBuffer()))
      if (ticket !== serial.current) return
      if (!report.ok) { setFailure(report.error); return }
      const next = report.model
      const scenario = CASES.find(c => c.id === next.example?.id)
      const initial = scenario?.id === selection.id ? selection.t : scenario?.at ?? next.segments[0].begin
      setLocal({ model:next, t:initial })
      if (raw.current) raw.current.open = false
    } catch {
      if (ticket === serial.current) setFailure({type:'profile',title:'本地文件读取失败',detail:'请选择可读取的纯文本文件。',lines:[]})
    } finally {
      if (ticket === serial.current) setBusy(false)
    }
  }
  async function copy() {
    const ticket = serial.current
    try {
      await navigator.clipboard.writeText(new URL(address(selection),location.href).href)
      if (ticket === serial.current) setCopied('ok')
    } catch { if (ticket === serial.current) setCopied('select') }
  }
  const methodName = (method:Method) => method === 'LINEAR' ? '线性 · 1 次' : '拉格朗日 · 3 次'
  return <section className={'oem-check om-'+layout} aria-label="OEM 轨道星历核验">
    {page ? <header className="om-mast">
      <div>
        <small>轨道数据交换　/　CCSDS 502.0-B-3</small>
        <h1>OEM 星历核验器</h1>
        <p>两段星历都写了同一时刻，该取哪一行？移动时间标记，核对每次计算引用的原始样本。</p>
      </div>
      <div className="om-actions">
        {!local && <button type="button" onClick={copy}>{copied === 'ok' ? <Check/> : <Copy/>}{copied === 'ok' ? '已复制' : '复制视图'}</button>}
        {!local && <button type="button" onClick={() => download(selection)}><Download/>导出算例 KVN</button>}
        {local && <button type="button" onClick={returnToExample}>退出本地回读</button>}
        <button type="button" onClick={() => upload.current?.click()} aria-describedby={help}><FolderOpen/>{busy ? '读取中' : '本地回读'}</button>
        <input type="file" hidden ref={upload} accept=".kvn,.oem,.txt,text/plain"
          aria-label="选择本地 OEM 文件"
          onChange={e => {const f=e.currentTarget.files?.[0];e.currentTarget.value='';if (f) void openFile(f)}}/>
      </div>
      {copied === 'select' && <input readOnly className="om-link" aria-label="可复制的公开算例链接"
        value={new URL(address(selection),location.href).href} onFocus={e => e.currentTarget.select()}/>}
    </header> : <div className="om-caption">
      <strong>两段星历如何交接</strong>
      <a href={address(selection)}>完整核验器 <ArrowUpRight/></a>
    </div>}
    {failure && <div role="alert" className="om-error"><Finding note={failure}/><span>未载入这个文件。下方保留上一次内容。</span></div>}
    <div className="om-work">
      <div className="om-cases" role="group" aria-label="切换合成算例">
        {CASES.map(c => <button type="button" key={c.id} aria-pressed={!local && selection.id === c.id}
          onClick={() => select(startingCase(c.id,selection))}>{c.title}</button>)}
      </div>
      <div className="om-config">
        <div>
          <b>{local ? (selected ? '本地回读 · 与“'+selected.title+'”算例一致' : '本地回读 · 无解析参照') : '合成圆轨道 · 半径 7000 km'}</b>
          <span>{selected?.intro ?? '按文件给出的方法求位置和速度。没有独立的实测或动力学参考，不能判断轨道精度。'}</span>
        </div>
        {local ? <b>{Array.from(methods).map(methodName).join(' / ')}</b> :
          <div className="om-method" role="group" aria-label="生成算例的插值方法">
            {(['LINEAR','LAGRANGE'] as const).map(method =>
              <button type="button" key={method} aria-pressed={method === selection.method}
                onClick={() => select({...selection,method})}>{methodName(method)}</button>)}
          </div>}
      </div>
      {model.notes.map((note,i) => <Finding note={note} key={i} locate={locate}/>)}
      <div className="om-console">
        <Timeline model={model} result={result} t={t} move={move}/>
        <Readout model={model} result={result} t={t} locate={locate}/>
      </div>
    </div>
    <div className="om-sheet">
      <Vectors result={result} locate={locate}/>
      <details className="om-detail" ref={raw} onToggle={e => {if (!e.currentTarget.open) setFocus([])}}>
        <summary>KVN 原文 · {model.lines.length} 行{highlight.length ? '　定位第 '+highlight.join('、')+' 行':''}</summary>
        <div className="om-help">状态行按 UTC 时刻、X Y Z（km）、Vx Vy Vz（km/s）排列。行号从 1 开始，包含空白行。</div>
        <div className="om-listing" tabIndex={0} ref={listing} role="region" aria-label="按文件原序显示的 OEM 数据">
          {model.lines.map((line,i) => <div key={i} className={highlight.includes(i+1) ? 'om-chosen':''}>
            <span aria-hidden="true">{i+1}</span><code>{line || ' '}</code>
          </div>)}
        </div>
      </details>
      {page && <>
        <details className="om-detail">
          <summary id={help}>本地回读可接受哪些文件</summary>
          <div className="om-copy">
            <div><b>导出与回读</b><p>每个算例先生成 KVN，再使用同一读取器求值。选“导出算例 KVN”保存原文，选“本地回读”打开文件。六个算例都可导出，故障行原样保留。</p>
              <p>文件仅在本页内存中处理。不会上传、写入网址或持久保存。只有与内置算例逐字吻合的文件才显示解析参照，允许换行符不同。</p></div>
            <div><b>读取范围</b><p>OEM 3.0 纯 ASCII 文本，最多 32 KiB、256 行，每行最多 254 字符。一个对象，地心 EARTH、EME2000、UTC 日历日整秒，同一天一小时内，最多两段，每段最多 32 组。</p>
              <p>按样例顺序填写关键词，插值方法和次数限 LINEAR 1 或 LAGRANGE 3。省略可用边界时取对应总边界。暂不读取协方差、加速度、XML、闰秒及其他坐标系。</p></div>
          </div>
        </details>
        <ReadingGuide/>
      </>}
    </div>
  </section>
}
