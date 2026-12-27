import { ArrowUpRight } from 'lucide-react'
import { papers, type Row, type State, type Study } from './analysis'
import type { Change } from './view'

type Props={study:Study;sample:number;change:Change}
const stages=['受损前','受损后','隔离前','拔线后','改接后']
const detail=[
  '报告中这组读数早于 2022 年的电缆损伤。右毯已失效 2 串，左毯尚未出现这一批失效。',
  '内侧带状电缆有电弧损伤，左毯 12 串无法供电。报告怀疑微流星体或轨道碎片撞击，原因并未确定。',
  '拔线前的下一组观测。仍有 12 串受损，左右电流都有小幅变化，不能把每次变化都归因于新的失效。',
  '2022 年 12 月 3 日，航天员出舱拔除相关连接，左毯又有 8 串被隔离。右毯仍有原先的 2 串失效。',
  '2023 年 6 月 15 日，1B 加装卷展翼。20 条受影响的左毯电路中有 12 条改接，余下 8 串加上右毯 2 串仍受影响。',
]
const labels={normal:'未标记',prior:'原有失效',damage:'受损',isolated:'拔线隔离',rerouted:'已改接'}
const colors={normal:'#c5d4df',prior:'#714768',damage:'#c65015',isolated:'#9f710b',rerouted:'#067768'}
const states:State[]=['prior','damage','isolated','rerouted']
const pct=(n:number)=>(n-50)*100/70+'%'
const delta=(n:number)=>(n>0?'+':'−')+Math.abs(n).toFixed(1)+' A'

function Pairs({study,sample,change}:Props){
  const v=study.current[sample-1],prev=study.current[sample-2]
  return <div className="ip-pairs">
    <div className="ip-pair ip-labels" aria-hidden="true">
      <span>阶段</span>
      <span><small>50</small><small>85</small><small>120 A</small></span>
      <span>左毯</span><span>右毯</span>
    </div>
    <div role="group" aria-label="选择 1B 两条电池毯的分流电流读数">
      {study.current.map(({left,right},i)=><button key={i} className="ip-pair"
        aria-label={stages[i]+'，左毯约 '+left.toFixed(1)+' 安，右毯约 '+right.toFixed(1)+' 安'}
        aria-pressed={sample===i+1} onClick={()=>change({sample:i+1})}>
        <span>{stages[i]}</span>
        <span className="ip-bar" aria-hidden="true">
          <i style={{left:pct(Math.min(left,right)),right:100-(Math.max(left,right)-50)*100/70+'%'}}/>
          <b style={{left:pct(left)}}/><b style={{left:pct(right)}}/>
        </span>
        <span>{left.toFixed(1)}</span><span>{right.toFixed(1)}</span>
      </button>)}
    </div>
    <div className="ip-reading" aria-live="polite" aria-atomic="true">
      {prev?<strong>较上一读数　左毯 {delta(v.left-prev.left)}　右毯 {delta(v.right-prev.right)}</strong>:
        <strong>首组读数　左右相差约 {Math.abs(v.left-v.right).toFixed(1)} A</strong>}
      <small>差值用未舍入的图点读数相减，再保留一位小数。</small>
      <p>{detail[sample-1]}</p>
    </div>
  </div>
}

function Blanket({rows,index}:{rows:Row[];index:number}){
  const data=states.map(k=>({k,nums:rows.filter(r=>r.left===k||r.right===k).map(r=>r.row).reverse()}))
  const [old,damage,isolated]=data.map(v=>v.nums.length)
  const total=old+damage+isolated
  return <div className="ip-blanket">
    <svg viewBox="0 0 146 309" role="img"
      aria-label={stages[index]+'的 1B 电池毯，'+data.map(({k,nums})=>labels[k]+nums.length+' 串').join('，')}>
      <g textAnchor="middle" fontSize="12" fill="#214863">
        <text x="50" y="13">右毯</text><text x="105" y="13">左毯</text>
        {rows.map(({row,left,right},i)=><g key={row} transform={`translate(0 ${21+i*6.5})`}>
          {(i%10===0)&&<text x="10" y="7">{row}</text>}
          <rect x="26" width="48" height="5.5" fill={colors[right]}/>
          <rect x="81" width="48" height="5.5" fill={colors[left]}/>
        </g>)}
        <text x="77" y="305">翼根</text>
      </g>
    </svg>
    <div aria-live="polite" aria-atomic="true">
      <small>{stages[index]}　/　1B</small>
      <h3>仍受影响 {total} 串</h3>
      <dl>
        {data.map(({k,nums})=><div key={k}>
          <dt><i style={{background:colors[k]}}/>{labels[k]}</dt>
          <dd>{nums.length}</dd>
        </div>)}
      </dl>
      <p>沿用报告的观察方向。由翼根向外，每条毯各有 41 串。</p>
    </div>
  </div>
}

export function Shunt(props:Props){
  const {study,sample}=props,v=study.current[sample-1],rows=study.rows[sample-1]
  const checks=[v,...v.checks]
  return <section className="ip-section" id="ip-shunt" tabIndex={-1}>
    <header>
      <div>
        <small>1B 通道　/　分流电流，约值</small>
        <h2>改接后，左毯的电流回升了多少？</h2>
      </div>
      <a href={papers.slides} target="_blank" rel="noreferrer">原报告第 13 张 <ArrowUpRight/></a>
    </header>
    <div className="ip-side">
      <Pairs {...props}/>
      <Blanket rows={rows} index={sample-1}/>
    </div>
    <p className="ip-caption">选择一行对照接线变化。五组点按报告顺序排列，无精确采样时刻。分流器按需旁路电池串，读数还受光照和负载影响，不能乘以母线电压当作可用功率。</p>
    <details className="ip-details">
      <summary>复核{stages[sample-1]}的图点与行号</summary>
      <p>横纵坐标取自内嵌图，原点在左上，单位为像素。2024 年第 13 张图读取最后五组点。2025 年第 12、11 页图分别提供其中前四组和前两组的对照。</p>
      <table>
        <thead><tr><th>报告</th><th>左毯 (x, y)</th><th>右毯 (x, y)</th><th>左 / 右 (A)</th></tr></thead>
        <tbody>{checks.map(({pixels:[x,y,u,w],left,right,key})=><tr key={key}>
          <th>{key==='after'?'2024 · 13':key==='unplug'?'2025 · 12':'2025 · 11'}</th>
          <td>{x.toFixed(1)}, {y.toFixed(1)}</td><td>{u.toFixed(1)}, {w.toFixed(1)}</td>
          <td>{left.toFixed(1)} / {right.toFixed(1)}</td>
        </tr>)}</tbody>
      </table>
      <p>{v.checks.length===0?'最后一组只见于 2024 年第 13 张图。':''}可配对的读数最大差约 {study.maxGap.toFixed(2)} A。主图上偏移 2 像素约合 0.38 A，表格小数位仅为复核方便。</p>
      {states.map(k=>{
        const n=rows.filter(r=>r.left===k||r.right===k).map(r=>r.row).reverse()
        return n.length>0&&<p key={k}><b>{k==='prior'?'右':'左'}毯{labels[k]}</b>　第 {n.join('、')} 行</p>
      })}
      <p>每条毯从根到梢独立记为 1 到 41 行。左毯行号加 41 对应 2024 年原图右缘编号。这里描述空间位置，不代表电路的分流顺序。</p>
    </details>
  </section>
}
