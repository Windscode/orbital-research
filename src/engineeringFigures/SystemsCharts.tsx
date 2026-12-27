import {useState} from 'react'
import {Choices, Diagram, Frame, Key, Slider, blue, fmt, green, grid, orange, pale} from './Controls'
import {commonCause, gridCases, gridExample, nextBudget, nextRows} from './systems'

export function GridConvergence() {
  const [selected, setSelected] = useState(0), [offset, setOffset] = useState(0)
  const values = gridCases[selected].values.map((v, i) => v + (i ? 0 : offset / 1e5))
  const {ratio, fit, reason, d21, d32} = gridExample(values)
  const all = fit ? [...values, fit.extrapolated, values[0] + fit.absolute, values[0] - fit.absolute] : values
  const low = Math.min(...all), high = Math.max(...all)
  const x = (h:number) => 76 + h * 60
  const y = (p:number) => 175 - (p-low)/(high-low) * 140
  const curve = fit && Array.from({length: 201}, (_,i) => {
    const h = i/50
    const value = fit.extrapolated + (values[0]-fit.extrapolated) * h**fit.order
    return `${x(h)},${y(value)}`
  }).join(' ')
  return <Frame title="三组网格结果，哪一组允许外推"
    guide="先复算 NASA 进气道的压力恢复，再切换两个失败序列。"
    plot={<>
      <Diagram label="细、中、粗网格结果和满足判据时的 Richardson 外推曲线" height={235}>
        <text x="9" y="18">输出 φ</text>
        <text x="329" y="18" textAnchor="end">{fit ? '允许拟合' : '暂停外推'}</text>
        {[low, (low+high)/2, high].map(value => <g key={value}>
          <path d={`M76 ${y(value)}H318`} stroke={grid}/>
          <text x="69" y={y(value)+5} textAnchor="end">{fmt(value,4)}</text>
        </g>)}
        <path d="M76 29V189H324" stroke="#8297ae" fill="none"/>
        {[0,1,2,4].map(h => <text x={x(h)} y="207" textAnchor="middle" key={h}>{h}</text>)}
        <text x="195" y="232" textAnchor="middle">相对网格间距 h</text>
        {fit && curve ? <>
          <polyline fill="none" points={curve} stroke={blue} strokeWidth="2.3"/>
          <circle cx={x(0)} cy={y(fit.extrapolated)} r="5.5" stroke={green} fill="#0c1929" strokeWidth="2.5"/>
          <path d={`M136 ${y(values[0]-fit.absolute)}V${y(values[0]+fit.absolute)}
            M129 ${y(values[0]-fit.absolute)}h14M129 ${y(values[0]+fit.absolute)}h14`} stroke={orange} strokeWidth="2.6"/>
        </> : <polyline fill="none" points={values.map((v,i) => `${x(2**i)},${y(v)}`).join(' ')}
          stroke={orange} strokeWidth="2" strokeDasharray="5 4"/>}
        {values.map((v,i) => <circle key={i} cx={x(2**i)} cy={y(v)} r="4.8" fill={blue} stroke="#0c1929" strokeWidth="1.5"/>)}
      </Diagram>
      <Key items={fit ? [['三网格',blue],['外推到 h = 0',green],['细网格 ±U',orange]] : [['三网格',blue],['仅连接数据点',orange]]}/>
    </>}
    readings={[
      ['差值比 R', ratio === null ? '无定义' : fmt(ratio,5)], ['观察阶 p',fit ? fmt(fit.order,5) : '停算'],
      ['外推值',fit ? fmt(fit.extrapolated,7) : '停算'], ['细网格 GCI',fit ? fmt(fit.gci21*100,5) + '%' : '停算'],
    ]}
    insight={fit ? <>绝对估计量 U = <b>{fmt(fit.absolute,7)}</b>。用这三个数据拟合出的阶次再做比值检查，结果等于 |φ₁/φ₂|。它无法单独确认渐近收敛。</> : <>{reason}请核对迭代误差并补做网格细化。</>}
    details={<>
      <p>细到粗的相对间距为 1、2、4。ε₂₁ = {fmt(d21,5)}，ε₃₂ = {fmt(d32,5)}。在两差值同号、0 &lt; R &lt; 1 时，假设 φ(h) = φ₀ + Chᵖ，取 p = log₂(1/R) 和安全因子 1.25。</p>
      {fit && <p>中网格 GCI = {fmt(100*fit.gci32,6)}%，GCI₃₂/(2ᵖ GCI₂₁) = {fmt(fit.diagnostic,6)}。</p>}
      <p>以 NASA 页面列出的五位小数重算，p 约为 1.78617。页面 VERIFY 输出约为 1.78618，且列出的比值 0.997980 对应这里比值的倒数。保留原始输入与比值定义，便于复核。</p>
    </>}
    note={selected === 0 && offset === 0
      ? '使用 NASA NPARC 的三组无量纲压力恢复值。误差条只表示离散不确定度估计。'
      : '当前是教学扰动或失败反例。未重新运行 CFD 求解器。'}
    links={[[ 'NASA NPARC · 网格收敛示例', 'https://www.grc.nasa.gov/www/wind/valid/tutorial/spatconv.html' ]]}>
    <Choices label="网格结果序列" options={gridCases.map(c => c.label)} selected={offset ? -1 : selected}
      choose={i => {setSelected(i); setOffset(0)}}/>
    <Slider name="细网格结果扰动" value={offset} min={-300} max={300}
      display={fmt(offset/1e5,5)} set={setOffset}/>
    <div className="ef-list">
      {values.map((v,i) => <span key={i}>{['细','中','粗'][i]}网格 <b>{fmt(v,5)}</b></span>)}
    </div>
  </Frame>
}

export function NextThruster() {
  const [idx, setIdx] = useState(0), [duty, setDuty] = useState(60)
  const row = nextRows[idx], b = nextBudget(idx,duty)
  const x = (p:number) => 48 + p * 39
  const y = (thrust:number) => 196 - thrust * .68
  return <Frame title="同样 6 kW，推力和比冲怎样取舍"
    guide="在 NASA 的两组 6 kW 工况之间切换，再把每日开机时间减半。"
    plot={<>
      <Diagram label="NEXT 离子推力器的八个历史工作点，横轴为推力器功率，纵轴为推力" height={245}>
        <text x="7" y="18">推力 · mN</text>
        {[0,60,120,180,240].map(v => <g key={v}>
          <path d={`M48 ${y(v)}H321`} stroke={grid}/>
          <text x="40" y={y(v)+5} textAnchor="end">{v}</text>
        </g>)}
        {[0,2,4,6].map(v => <g key={v}>
          <path d={`M${x(v)} 32V196`} stroke={grid} strokeDasharray="4 4"/>
          <text x={x(v)} y="216" textAnchor="middle">{v}</text>
        </g>)}
        <path d={`M48 ${y(row.thrustMilliN)}H${x(row.powerKW)}V196`} stroke={orange} fill="none" strokeDasharray="5 3"/>
        {nextRows.map((r,i) => <circle key={i} cx={x(r.powerKW)} cy={y(r.thrustMilliN)}
          r="4" fill={i === idx ? orange : blue}/>)}
        <circle cx={x(row.powerKW)} cy={y(row.thrustMilliN)} r="7.8" fill="none" stroke={orange} strokeWidth="2.2"/>
        <text x="172" y="240" textAnchor="middle">推力器输入功率 · kW</text>
      </Diagram>
      <Key items={[[ '报告选点',blue ],['当前工况',orange]]}/>
    </>}
    readings={[
      ['每日冲量',fmt(b.impulse,1) + ' N·s'],['每日耗氙',fmt(b.mass*1000,2) + ' g'],
      ['推力器日用电',fmt(b.energyKWh,2) + ' kWh'],['瞬时等效效率',fmt(b.efficiency*100,1) + '%'],
    ]}
    insight={<>开机 <b>{fmt(b.duration/3600,1)} h</b>。{row.powerKW === 6
      ? '两组 6 kW 数据中，221 mN 这一档推力更高，208 mN 这一档每单位氙气能提供更多冲量。'
      : '每个点都按束流电流和电压配对。改变占空比会改变累计量，开机时的比冲和效率保持不变。'}</>}
    details={<>
      <p>取 g₀ = 9.80665 m/s²，流率 ṁ = F/(g₀Iₛₚ) = {fmt(b.massRate*1e6,4)} mg/s。推力与输入功率分别换算为 N 和 W 后，等效效率为 Fg₀Iₛₚ/(2P)。表 1、表 2 使用同一行列索引。</p>
      <p>若另设电源处理单元效率为 92%，其余分系统同时消耗 1 kW，按此教学预算，开机母线功率为 {fmt(b.busKW,3)} kW。图中日用电只计推力器输入。</p>
      <table>
        <caption>从原报告选取的八个工况</caption>
        <thead><tr>{['A','V','kW','mN','比冲 s'].map(v => <th key={v} scope="col">{v}</th>)}</tr></thead>
        <tbody>{nextRows.map((r,i) => <tr key={i} className={i===idx ? 'ef-highlight' : ''}>
          <td>{fmt(r.amps)}</td><td>{r.volts}</td><td>{fmt(r.powerKW,1)}</td><td>{r.thrustMilliN}</td><td>{r.isp}</td>
        </tr>)}</tbody>
      </table>
    </>}
    note="采用 NASA/TM—2010-216920 表 1、表 2 的舍入值。一天为 24 h，停机段耗质和推力器用电均设为零。历史数据只适用于相应 NEXT 工况。"
    links={[[ 'NASA · NEXT 历史节流表', 'https://ntrs.nasa.gov/api/citations/20110000535/downloads/20110000535.pdf#page=6' ]]}>
    <label className="ef-select">束流电流与电压
      <select value={idx} onChange={e => setIdx(Number(e.target.value))}>
        {nextRows.map((r,i) => <option value={i} key={i}>{fmt(r.amps)} A · {r.volts} V</option>)}
      </select>
    </label>
    <Choices label="6 kW 对照" options={['6 kW · 高推力','6 kW · 高比冲']}
      selected={idx === 1 ? 0 : idx === 2 ? 1 : -1} choose={i => setIdx(i+1)}/>
    <div className="ef-list">
      <span>输入功率 <b>{fmt(row.powerKW,1)} kW</b></span>
      <span>推力 <b>{row.thrustMilliN} mN</b></span>
      <span>比冲 <b>{row.isp} s</b></span>
    </div>
    <Slider name="每日开机占比" min={0} max={100} value={duty} set={setDuty} display={duty + '%'}/>
  </Frame>
}
const probability = (p:number) => fmt(p*100,5) + '%'
export function FaultTree() {
  const [q, setQ] = useState(1), [p, setP] = useState(.2), [state, setState] = useState(4)
  const cause = commonCause(q/100,p/100)
  const row = cause.rows[state]
  const indicators = [row.a,row.b,row.c]
  const color = (on:boolean) => on ? orange : '#6c86a3'
  const label = (cx:number, cy:number, text:string, active:boolean, width = 94) =>
    <g>
      <rect x={cx-width/2} y={cy-17} width={width} height="34" rx="4" stroke={color(active)} strokeWidth="2"
        fill={active ? '#4a3025' : '#172a3e'}/>
      <text textAnchor="middle" x={cx} y={cy+5} fill={active ? orange : pale}>{text}</text>
    </g>
  return <Frame title="两路冗余共用同一台电源"
    guide="点亮故障事件，找出哪些组合会切断两路。再改变概率，比较两种可靠性计算。"
    plot={<>
      <Diagram label="双通道故障树，共用电源失效或两路各自同时失效，都能引起系统失效" height={236}>
        <g strokeWidth="2.5" fill="none">
          <path d="M170 41V55" stroke={color(row.failed)}/>
          <path d="M158 83V100H61V127" stroke={color(row.c)}/>
          <path d="M182 83V100H231V117" stroke={color(row.a && row.b)}/>
          <path d="M218 151V170H172V192" stroke={color(row.a)}/>
          <path d="M244 151V170H288V192" stroke={color(row.b)}/>
          <path d="M137 86Q141 61 170 53Q199 61 203 86Q170 76 137 86Z" stroke={color(row.failed)}/>
          <path d="M204 151V138A27 21 0 0 1 258 138V151Z" stroke={color(row.a && row.b)}/>
        </g>
        <text x="170" y="75" textAnchor="middle">或</text>
        <text x="231" y="142" textAnchor="middle">与</text>
        {label(170,24,row.failed ? '系统失效' : '系统可用',row.failed,126)}
        {label(61,144,'C 共用电源',row.c,110)}
        {label(172,209,'A 通道',row.a)}
        {label(288,209,'B 通道',row.b)}
      </Diagram>
      <Key items={[[ '故障触发',orange ],['未触发','#6c86a3']]}/>
    </>}
    readings={[
      ['顶事件概率',probability(cause.top)], ['无共因时的 q²',probability((q/100)**2)],
      ['单路总失效概率',probability(cause.marginal)], ['错按两路独立相乘',probability(cause.independentGuess)],
    ]}
    insight={<>只有两个最小割集，分别是 <b>单独 C</b> 和 <b>A 与 B 同时发生</b>。
      当前共因分支贡献 {probability(p/100)}，剩余分支贡献 {probability(cause.privatePair)}。图中开关只选择一种事件组合，不改变总体概率。</>}
    details={<>
      <p>把 A、B 定义为两路独立的自身故障，C 为独立的共用电源故障。共因使实际通道失效事件相互依赖。解析结果为 p + (1 − p)q²。</p>
      <table>
        <caption>八种基本事件组合，1 表示发生</caption>
        <thead><tr>{['C','A','B','失效','组合概率'].map(v => <th scope="col" key={v}>{v}</th>)}</tr></thead>
        <tbody>{cause.rows.map((r,i) => <tr key={i} className={state===i ? 'ef-highlight' : ''}>
          {[r.c,r.a,r.b,r.failed].map((v,j) => <td key={j}>{Number(v)}</td>)}<td>{probability(r.probability)}</td>
        </tr>)}</tbody>
      </table>
      <p>所有失效行的概率相加为 {probability(cause.rows.filter(r => r.failed).reduce((s,r) => s+r.probability,0))}。</p>
    </>}
    note="教学概率都指同一任务时间窗。静态故障树未描述故障发生先后、备用切换、维修或诊断覆盖率。"
    links={[
      ['NASA · 航天故障树手册', 'https://s3vi.ndc.nasa.gov/ssri-kb/static/resources/Fault%20Tree%20Handbook_NASA.pdf'],
      ['NRPM · 共因失效', 'https://nrpmhandbook.reliability.space/en/stable/system/handbook/reliability_prediction/modelling_common_cause_failure.html'],
    ]}>
    <div className="ef-choices" role="group" aria-label="选择已发生的故障">
      {['A 通道','B 通道','C 电源'].map((v,i) =>
        <button type="button" key={v} aria-pressed={indicators[i]} onClick={() => setState(s => s ^ [2,1,4][i])}>{v}</button>)}
    </div>
    <span role="status">{row.failed ? '两路均不可用' : '至少一路可用'}</span>
    <Slider name="单路自身故障 q" min={0} max={5} step={.01} value={q} set={setQ} display={fmt(q) + '%'}/>
    <Slider name="电源故障 p" min={0} max={2} step={.01} value={p} set={setP} display={fmt(p) + '%'}/>
  </Frame>
}
