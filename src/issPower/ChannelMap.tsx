import { ArrowDown, ArrowUpRight } from 'lucide-react'
import { member, modes, papers, type Channel, type Display, type Point, type Quad, type Study, type Wing } from './analysis'
import type { Change, View } from './view'

type Props={study:Study;view:View;change:Change;visit:(id:string)=>void}
const help={
  all:['只看旧翼','保留原图全部失效标记，隐去卷展翼轮廓'],
  replace:['标出改接','显示六处卷展翼轮廓，区分与轮廓相交的旧串'],
  remain:['看剩余','只显示供电端仍受影响的旧串'],
} as const

// Four outer corners traced in the 1833 × 1189 reference photograph
// embedded in SPW 2025 slide 14. They position the drawing only. All
// counting uses the original PDF vector paths, independently of this
// photo registration and of any drawing scale.
const corners:Record<Channel,Quad>={
  '4B':[[14,76],[196,65],[224,578],[45,594]],
  '2A':[[255,62],[442,53],[465,577],[281,589]],
  '3A':[[1372,30],[1557,30],[1558,554],[1376,556]],
  '1B':[[1617,27],[1799,28],[1797,550],[1616,549]],
  '2B':[[57,700],[236,693],[271,1175],[99,1183]],
  '4A':[[292,695],[473,688],[503,1174],[326,1184]],
  '1A':[[1374,663],[1557,662],[1546,1152],[1370,1151]],
  '3B':[[1610,654],[1789,651],[1774,1139],[1598,1140]],
}
const mix=(a:Point,b:Point,t:number):Point=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]
function drawing(id:Channel){
  const [a,b,c,d]=corners[id].map(([x,y]):Point=>[169.2+x*599.88/1833,100.8+y*388.8/1189])
  const at=(s:number,t:number)=>mix(mix(a,d,t),mix(b,c,t),s).map(v=>Number(v.toFixed(2))).join(',')
  const line=(s:number,t:number,u:number,v:number)=>'M'+at(s,t)+'L'+at(u,v)
  const rect=(s:number,u:number)=>[at(s,0),at(u,0),at(u,1),at(s,1)].join(' ')
  const fields=[rect(0,.4),rect(.6,1)]
  const grid=[0,.6].map(s=>
    Array.from({length:40},(_,i)=>line(s,(i+1)/41,s+.4,(i+1)/41)).join('')+
    [.1,.2,.3].map(i=>line(s+i,0,s+i,1)).join('')
  ).join('')
  const frame=Array.from({length:24},(_,i)=>line(i%2?.55:.45,i/24,i%2?.45:.55,(i+1)/24)).join('')
  const xs=[a[0],b[0],c[0],d[0]],ys=[a[1],b[1],c[1],d[1]]
  const extent=(n:number[])=>Math.max(...n)-Math.min(...n)
  return {fields,frame,grid,spine:rect(.45,.55),
    box:[Math.min(...xs)-3,Math.min(...ys)-3,extent(xs)+6,extent(ys)+6].join(' ')}
}
const geometry=new Map(Object.keys(corners).map(id=>[id,drawing(id as Channel)]))
const points=(q:Quad)=>q.map(p=>p.join(',')).join(' ')

function Artwork({wing,mode}:{wing:Wing;mode:Display}){
  const {fields,frame,grid,spine}=geometry.get(wing.id)!
  return <g>
    {fields.map((f,i)=><polygon key={i} points={f} fill="#25495e" stroke="#94b3c2" strokeWidth=".9"/>)}
    <path d={grid} stroke="#5b8193" strokeWidth=".41"/>
    <polygon points={spine} stroke="#6e8f9f" fill="#0d2332" strokeWidth=".65"/>
    <path d={frame} stroke="#7b9aa7" strokeWidth=".58"/>
    {mode!=='all'&&wing.mask&&<polygon points={points(wing.mask)} fill="#4f99bd"
      fillOpacity=".44" stroke="#86cbee" strokeWidth="1.2" strokeDasharray="4 2"/>}
    {wing.marks.map(m=>{
      if(mode==='remain'&&m.changed)return null
      const covered=mode==='replace'&&m.changed
      return <polygon key={m.id} points={points(m.shape)}
        fill={covered?'#76e1ca':'#ff9f54'} stroke="#102334" strokeWidth=".52"/>
    })}
  </g>
}

const centers=[209,288,648,731]
function Grid({study,view,change}:Props){
  const {mode,channel}=view
  return <section className="ip-map">
    <header>
      <h2>八条供电通道</h2>
      <div className="ip-modes" role="group" aria-label="切换失效标记的显示方式">
        {modes.map(m=><button key={m} onClick={()=>change({mode:m})}
          aria-pressed={mode===m} title={help[m][1]}>{help[m][0]}</button>)}
      </div>
    </header>
    <div className="ip-plan" role="group" aria-label="选择供电通道，前向朝上，左舷在左">
      <svg viewBox="158 68 626 452" aria-hidden="true">
        <path d="M201 301L735 289V303L201 315Z" fill="#355264" stroke="#88a4b5"/>
        <path d="M201 305L735 293M201 311L735 299" stroke="#9db6c4"/>
        {centers.map((x,i)=><g key={x}>
          <rect x={x-2} y={i<2?286:276} width="8" height={i<2?46:44} fill="#8eacbb"/>
          <rect x={x-9} y={i<2?299:290} width="22" height="18" fill="#9eb4be"/>
        </g>)}
        {study.wings.map(w=><Artwork key={w.id} wing={w} mode={mode}/>)}
      </svg>
      {study.wings.map((w,i)=>{
        const column=i%4
        return <button key={w.id} className={'ip-channel '+(i<4?'forward':'aft')}
          aria-pressed={channel===w.id}
          aria-label={member[column]+' 桁架，'+w.id+' 供电通道，旧翼累计 '+w.count+' 串失效，改接 '+w.changed+' 串，余 '+w.remaining+' 串'}
          onClick={()=>change({channel:w.id})}
          style={{left:(centers[column]-158)*100/626+'%'}}>
          <span>{w.id}</span>
        </button>
      })}
      <div className="ip-counts" aria-live="polite" aria-atomic="true">
        <small>2024 年末</small>
        <div data-on={mode==='all'}><span>旧翼失效</span><strong>{study.legacy}</strong></div>
        <div className="reassigned" data-on={mode==='replace'}><span>新翼接替</span><strong>−{study.changed}</strong></div>
        <div data-on={mode==='remain'}><span>仍受影响</span><strong>{study.remaining}</strong></div>
        <small>电池串数</small>
      </div>
    </div>
    <div className="ip-legend">
      <span><i/>{mode==='all'?'旧翼失效':'仍受影响'}</span>
      {mode==='replace'&&<span><i className="reassigned"/>已改接</span>}
      {mode!=='all'&&<span><i className="area"/>卷展翼轮廓</span>}
      <span>↑ 前向</span>
    </div>
  </section>
}

function Note({study,view,visit,change}:Props){
  const wing=study.wings.find(w=>w.id===view.channel)!
  const hasMask=Boolean(wing.mask)
  const text=!hasMask?'截至 2024 年，这里尚未装卷展翼。2026 年完成安装，报告没有给出改装后的失效计数。':
    wing.changed?wing.changed+' 条标记与新翼轮廓相交。这些旧串依旧失效，但供电路径已由新串接替。':
    '本组已经装有卷展翼。旧串失效标记都在改接范围外，因此供电端的失效计数没有减少。'
  const jump=()=>{
    if(wing.id==='1B'){visit('ip-shunt');return}
    change({year:wing.retrofit??2024})
    visit('ip-trend')
  }
  return <section className="ip-note">
    <header>
      <h2>{wing.id} 通道</h2>
      <span>{wing.beam.startsWith('P')?'左舷':'右舷'}　·　{wing.beam} 桁架</span>
    </header>
    <div className="ip-zoom">
      <svg viewBox={geometry.get(wing.id)!.box} role="img"
        aria-label={wing.id+' 通道放大图，'+help[view.mode][1]}>
        <Artwork wing={wing} mode={view.mode}/>
      </svg>
      <div aria-live="polite" aria-atomic="true">
        <small>截至 2024 年　/　单组</small>
        <p className="ip-sum">{wing.count} − {wing.changed} = <b>{wing.remaining}</b> <small>串</small></p>
        <p>{text}</p>
        <button className="ip-jump" onClick={jump}><ArrowDown/>{wing.id==='1B'?'看 1B 电流变化':
          hasMask?'看 '+wing.retrofit+' 年的改接批次':'看报告截止年份'}</button>
      </div>
    </div>
    <p>点击翼面切换通道。旧翼各有两条电池毯，合计 82 串。图上每条短横代表一串。计数按报告的接线示意，翼面投影和阴影面积不能替代这一步。</p>
    <a href={papers.spw25+'#page=14'} target="_blank" rel="noreferrer">核对 NASA 第 14 页原图 <ArrowUpRight/></a>
  </section>
}

export function ChannelMap(props:Props){
  return <div className="ip-overview">
    <Grid {...props}/><Note {...props}/>
  </div>
}
