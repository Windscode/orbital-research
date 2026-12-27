import { useEffect, useState } from 'react'
import { ArrowUpRight, Check, ChevronDown, ChevronLeft, ChevronRight, Copy, Download } from 'lucide-react'
import { publicData, usePublicData } from '../usePublicData'
import { assetUrl } from '../assetUrl'
import { onAddress } from '../research/routes'
import {
  address, angle, clock, credits, isColour, name, nearest, photos, pick,
  position, productUrl, readTiming, readView, reconstruct, signed, surface,
  type Body, type Crossing, type Dataset, type Key, type Orbit, type Photo, type View,
} from './scan'
import './hrsc.css'

const resource = publicData<Dataset>('/data/hrsc/pass.json')
const photoName = {colour:'彩色合成', relief:'地形着色', stereo:'立体图', perspective:'斜视重建'}
const captions: Record<Photo,string> = {
  colour: '细节来自第 28331 圈正视影像，色彩来自第 17050、17444 圈。北向右。',
  relief: '蓝色相对低，红色相对高。制图团队把高程设色叠加在影像上。北向右。',
  stereo: '正视与一条立体线阵合成。用红蓝或红绿眼镜查看深度。北向右。',
  perspective: '以数字地形模型和多圈影像重建的斜视图。相机视点由制图团队选取。',
}
const local = (name:string) => assetUrl('/data/hrsc/'+name)
const tap = 'https://psa.esa.int/psa-tap/tap/sync?REQUEST=doQuery&LANG=ADQL&FORMAT=csv&QUERY='
const query = tap + encodeURIComponent("SELECT obs_id,time_min,time_max,label_url FROM psa.epn_core WHERE granule_gid='MEX-M-HRSC-3-RDR-EXT6-V4.0:DATA' AND (obs_id LIKE '%:HH050_0000_%' OR obs_id LIKE '%:HH444_0000_%') ORDER BY obs_id")
const primary = 'https://spiftp.esac.esa.int/data/SPICE/MARS-EXPRESS/kernels/'
const licence = 'https://creativecommons.org/licenses/by-sa/3.0/igo/'
const gridHeight = 360
const vertical = (mm:number) => 50 - angle(mm) / 52 * 100
const timePercent = (p:Orbit, sec:number) => 50 + sec / p.half * 50
type Change = (patch: Partial<View>) => void
type State = { data:Dataset; v:View; pass:Orbit; change:Change }

function coverage(event:Crossing) {
  return event.record ? '已核产品时标' : isColour(event.key) ? '该圈无彩色数据'
    : event.key === 'ND' ? '有正视发布图' : '只核几何'
}

function Gallery({v,change}:Pick<State,'v'|'change'>) {
  const key = v.image
  return <figure className="hs-images">
    <div className={'hs-image hs-'+key}>
      <a href={local(key+'.jpg')} target="_blank" rel="noreferrer" aria-label={'查看千像素发布图 · '+photoName[key]}>
        <img src={local(key+'.jpg')} width="1000" height={key==='perspective'?562:key==='stereo'?383:397}
          alt={'塔尔西斯丘的双重塌陷火山口与侧坡 · '+photoName[key]}/>
      </a>
    </div>
    <div className="hs-tabs" role="group" aria-label="选择火山影像">
      {photos.map(k=><button key={k} aria-pressed={key===k} onClick={()=>change({image:k})}>{photoName[k]}</button>)}
    </div>
    <figcaption>
      <p>{captions[key]}</p>
      <span><a href={credits} target="_blank" rel="noreferrer">ESA/DLR/FU Berlin</a>
        <a href={licence} target="_blank" rel="noreferrer">CC BY-SA 3.0 IGO</a>　原图未改</span>
    </figcaption>
  </figure>
}

function StereoFan({angle:degrees}:{angle:number}) {
  const a = degrees*Math.PI/360
  const dx = Math.sin(a)*52, rise = Math.cos(a)*52
  return <svg viewBox="0 0 64 62" className="hs-stereo-fan" aria-hidden="true">
    <path d={`M${32-dx} ${57-rise} L32 57 L${32+dx} ${57-rise}`} fill="currentColor" fillOpacity=".11" stroke="currentColor" strokeWidth="1.7"/>
    <path d="M2 16 Q32 -5 62 16" opacity=".36" fill="none" stroke="currentColor" strokeDasharray="2 3"/>
    {[-1,1].map(s=><circle key={s} cx={32+s*dx} cy={57-rise} r="2.7" fill="currentColor"/>)}
    <circle cx="32" cy="57" r="2.7" fill="currentColor"/>
  </svg>
}

function Compare({data,v,change}:State) {
  return <section className="hs-compare" aria-labelledby="hs-inquiry">
    <div>
      <h2 id="hs-inquiry">隔得越久，视角差越大吗？</h2>
      <p>选一圈，跟踪同一个地面点。两条立体线阵先后扫过它。从地面望向两个时刻的探测器，视线之间的夹角就是交会角。</p>
    </div>
    <div className="hs-options" role="group" aria-label="选择火星快车号轨道">
      <div className="hs-orbit-head"><span>圈号与日期</span><span>立体时差</span><span>交会角</span></div>
      {data.passes.map(p=>{
        const scan=p[v.body]
        return <button className="hs-orbit" key={p.orbit} aria-pressed={p.orbit===v.orbit} onClick={()=>change({orbit:p.orbit,at:undefined})}>
          <span><strong>{p.orbit}</strong><small>{p.utc.slice(0,10)}</small></span>
          <span>{scan.duration.toFixed(1)} <small>s</small></span>
          <span>{scan.convergence.toFixed(2)}°</span>
          <StereoFan angle={scan.convergence}/>
        </button>
      })}
    </div>
    <p>第 28331 圈贴近火星，短短 {data.passes[0][v.body].duration.toFixed(0)} 秒就拉开约 43°。另两圈从远处转动视线，花了四分钟，交会角仍不到 2°。</p>
  </section>
}

function Timeline({v,pass,change,data}:State) {
  const scan=pass[v.body], event=pick(scan,v.key)
  const sec=v.at??event.sec
  const point=position(pass,v.body,sec)
  const labels = data.sensors.map(sensor=>({
    key:sensor.key, center:sensor.points[1][1], item:pick(scan,sensor.key),
  }))
  const path = scan.path.map(([_,mm],j)=> (j?'L':'M')+(1000*j/(scan.path.length-1)).toFixed(3)+' '+(vertical(mm)*gridHeight/100).toFixed(3)).join(' ')
  const index=scan.events.indexOf(event)
  const choose=(key:Key)=>change({key,at:undefined})
  const scrub=(at:number)=>change({at,key:nearest(scan,at).key})
  const offset=sec-event.sec
  const before=scan.events.filter(row=>row.sec<sec-.0001).at(-1)
  const after=scan.events.find(row=>row.sec>sec+.0001)
  return <section className="hs-chart" aria-label="目标沿相机视场的运动">
    <div className="hs-chart-head">
      <div>目标方向 <strong>{signed(angle(point[1]),2)}°</strong></div>
      <span><time>{clock(pass,sec)}</time> UTC</span>
    </div>
    <div className="hs-plane">
      <div className="hs-plot">
        <svg viewBox={'0 0 1000 '+gridHeight} preserveAspectRatio="none" aria-hidden="true">
          {[0,250,500,750,1000].map(x=><line key={x} x1={x} x2={x} y1="0" y2={gridHeight} stroke="#405565" vectorEffect="non-scaling-stroke" strokeDasharray={x===500?'':'3 5'}/>)}
          <path d={path} fill="none" stroke="#99d2e1" strokeWidth="2" vectorEffect="non-scaling-stroke"/>
        </svg>
        <i className="hs-cursor" style={{left:timePercent(pass,sec)+'%'}} aria-hidden="true"/>
        {labels.map(({key,center,item})=>{
          const missing = !item.record && isColour(key)
          // The small CCD curvature is drawn at the crossing y, the label
          // quotes the nominal angular centre to one decimal place.
          return <button key={key} className={'hs-row'+(missing?' hs-row-off':'')} style={{top:vertical(item.xy[1])+'%'}}
            aria-pressed={key===v.key} aria-label={key+' '+name[key]+'，预计 '+clock(pass,item.sec)+' UTC，'+coverage(item)}
            onClick={()=>choose(key)}>
            <span><b>{key}</b><small>{signed(angle(center))}°</small></span>
            <i style={{left:timePercent(pass,item.sec)+'%'}}/>
            <em>{signed(item.sec-pick(scan,'ND').sec)} s</em>
          </button>
        })}
        <i className="hs-moving" style={{left:timePercent(pass,sec)+'%',top:vertical(point[1])+'%'}} aria-hidden="true"/>
      </div>
      <input type="range" min={-pass.half} max={pass.half} step={.1}
        value={Math.round(sec*10)/10} onChange={e=>scrub(e.currentTarget.valueAsNumber)}
        aria-label="调整扫描时间" aria-valuetext={clock(pass,sec)+' UTC，最接近 '+v.key+' 线阵'}/>
      <div className="hs-clock"><span>{clock(pass,-pass.half).slice(0,8)}</span><span>{clock(pass,0).slice(0,8)}</span><span>{clock(pass,pass.half).slice(0,8)}</span></div>
    </div>
    <div className="hs-step">
      <button disabled={!before} aria-label="前一条线阵" onClick={()=>before&&choose(before.key)}><ChevronLeft/></button>
      <button onClick={()=>choose(event.key)} aria-label={'定位至 '+event.key+' 交点'}><span>{index+1} / 9</span>
        {v.at===undefined?event.key+' 交点':'回到 '+event.key+'　'+signed(-offset)+' s'}</button>
      <button disabled={!after} aria-label="后一条线阵" onClick={()=>after&&choose(after.key)}><ChevronRight/></button>
    </div>
    <p>横轴为 UTC，纵轴为相机 Y 方向角。沿蓝线从左向右读，右列是相对正视线阵 ND 的秒数。{pass.orbit===28331&&'虚线表示当圈没有彩色数据。'}</p>
  </section>
}

function TimingDetail({pass,event}:{pass:Orbit;event:Crossing}) {
  const label=pass.labels[event.key], record=event.record
  if (!label || !record) return <div className="hs-no-line">
    <h4>{isColour(event.key)?'飞越时没有彩色数据':event.key==='ND'?'仅能核对发布图':'从图像说明能知道什么'}</h4>
    <p>{isColour(event.key)?'走过线阵的视场，不代表留下了该通道影像。选 2017 年任一圈，可以查看这一通道的实际曝光记录。'
      :event.key==='ND'?'制图团队给出约 18 米的像元尺度。这里计算的是理想单像元的横向间隔，两者可对照，不能据此恢复原始行号。'
      :'制图团队用正视通道和一个立体通道合成立体图，未在说明中逐条列出其他线阵的采集状态。'}</p>
    <p>截至 2026 年 12 月 26 日，ESA 的 EXT9 这组校准产品中未检到第 28331 圈。图中时刻均来自预报姿态。</p>
    <a href={credits} target="_blank" rel="noreferrer">影像处理说明 <ArrowUpRight/></a>
  </div>
  const timing=readTiming(record)
  return <div className="hs-record">
    <h4>最接近估计时刻的曝光</h4>
    <code>{label.file}</code>
    <dl>
      <div><dt>文件行号</dt><dd>{record.line.toLocaleString('zh-CN')} / {label.lines.toLocaleString('zh-CN')}</dd></div>
      <div><dt>曝光中点 UTC</dt><dd>{record.midpoint.slice(11,23)}</dd></div>
      <div><dt>曝光时间</dt><dd>{timing[1].exposureMs.toFixed(3)} ms</dd></div>
      <div><dt>中点减交点</dt><dd>{signed(record.deltaMs,2)} ms</dd></div>
    </dl>
    <p>由二进制行前缀读取。该行与目标在时间上最接近，尚未核定地面点所在的像素。</p>
    <a href={productUrl+label.file}>ESA 原产品 · ZIP <Download/></a>
    <small>解压约 {Math.ceil((label.recordBytes*label.lines+label.prefix)/1e6)} MB</small>
  </div>
}

function Inspector({pass,v,data}:State) {
  const scan=pass[v.body], event=pick(scan,v.key), label=pass.labels[event.key]
  const sensor=data.sensors.find(s=>s.key===v.key)!
  const time=reconstruct(pass,v.body,sensor)
  return <section className="hs-panel" aria-label="所选线阵">
    <header><div><strong>{v.key}</strong><h3>{name[v.key]}线阵</h3></div><small>{coverage(event)}</small></header>
    <dl className="hs-metrics">
      <div><dt>估计交点 UTC</dt><dd>{clock(pass,event.sec)}</dd></div>
      <div><dt>目标斜距</dt><dd>{event.slant.toFixed(1)} km</dd></div>
      <div><dt>出射角</dt><dd>{event.emission.toFixed(2)}°</dd></div>
      <div><dt>单像元横向间隔</dt><dd>{event.step.toFixed(2)} m</dd></div>
    </dl>
    <p>{label?'产品按 '+label.macro+' × '+label.macro+' 合并像元。':'按 7 μm 像元估算。'}
      出射角从参考面外法线量起，略去坡度。{event.key==='ND'&&pass.orbit!==28331&&'正视是通道名称，机身转动后也能斜看地表。'}</p>
    <TimingDetail event={event} pass={pass}/>
    <details className="hs-audit">
      <summary>核对视线和时标 <ChevronDown/></summary>
      <div>
        <code>{sensor.sensor}　{sensor.ik}</code>
        <p>把目标方向投到相机前方 175 mm 的平面上，交点为（{event.xy[0].toFixed(4)}, {event.xy[1].toFixed(4)}）mm。
          {time!==null&&<>用稀疏轨迹插值重算，和直接调用 SPICE 的结果相差 {Math.abs((time-event.sec)*1e6).toFixed(2)} μs。这只检验插值。</>}</p>
        {event.record&&label&&<>
          <p>标签时间窗为 {label.start.slice(11,23)} 至 {label.stop.slice(11,23)} UTC。下列三行的中点以 J2000 起算的 TDB 秒表示。</p>
          <ol>{readTiming(event.record).map(row=><li key={row.line}><b>{row.line}</b><code>{row.midpoint.toFixed(6)}</code></li>)}</ol>
          <p>文件首行从 1 开始。所选行的前缀始于第 {label.prefix+(event.record.line-1)*label.recordBytes} 字节，以文件开头为零。</p>
          {label.intervals.map(g=><p key={g.line}>本次核对了前 {label.nread} 行。从第 {g.line} 行曝光结束到下一行开始，相隔 {g.delayMs.toFixed(2)} ms。若假设各行连续曝光，就会从这里开始计错时间。</p>)}
        </>}
      </div>
    </details>
  </section>
}

function Method({data,pass,v}:State) {
  const count=data.samples.c.filter(n=>n>0).length
  const height=data.samples.t.reduce((s,x)=>s+x,0)/4000
  const t=pass.mola.duration-pass.ellipsoid.duration
  return <section className="hs-notes">
    <div className="hs-terrain">
      <div>
        <span>13° N　269° E</span>
        <h2>这个地面点高出椭球多少？</h2>
        <p>这个点取自发布图给出的近似中心。这里的激光测高网格半径比参考椭球多 {(data.molaRadius-data.ellipsoidRadius).toFixed(2)} km。换成以火星水准面为基准的高程，结果是 {height.toFixed(2)} km。</p>
      </div>
      <div>
        <span>第 {pass.orbit} 圈 · S1 / S2 时差</span>
        <strong>{pass.ellipsoid.duration.toFixed(3)} <b>→</b> {pass.mola.duration.toFixed(3)} s</strong>
        <p>从椭球换到 MOLA，时差变化 {signed(t,3)} s。当前采用{surface(v.body)}。网格约 460 米，四个相邻格中 {count} 个有测量，另 {4-count} 个由插值补齐。</p>
      </div>
    </div>
    <details className="hs-method">
      <summary>计算方法、适用边界与数据来源 <ChevronDown/></summary>
      <div>
        <section>
          <h3>九条线阵的顺序</h3>
          <p>HRSC 用四条带滤光片的线阵、两条测光线阵、两条立体线阵和一条正视线阵逐行记录图像。飞行速度、机身转动和观察方向共同决定顺序。第 17050 圈是 S2 在前，另两圈是 S1 在前。</p>
          <p>用仪器核给出的左右边界中点和中央视线，在相机方向平面上拟合二次曲线。投影目标位置，在时间轴上用二分法解交点，并检查目标位于感光范围内。</p>
          <a href="https://www.dlr.de/en/research-and-transfer/projects-and-missions/mars-express/how-hrsc-works" target="_blank" rel="noreferrer">DLR 相机原理 <ArrowUpRight/></a>
          <a href={primary+'ik/MEX_HRSC_V09.TI'} target="_blank" rel="noreferrer">仪器核 V09 <ArrowUpRight/></a>
        </section>
        <section>
          <h3>几何解的精度</h3>
          <p>采用 ESA 的 ORMM 轨道核和 ATNM 预报姿态核。固定在 IAU_MARS，纬度按火心定义，经度东正。UTC 是探测器处的时刻。几何解没有修正光行时、光行差、逐像元畸变和局部起伏导致的遮挡。</p>
          <p>MOLA 每度 128 格。双线性插值采用 MEGR 平均半径，MEGT 高程仅作对照。以相似椭球通过目标，计算两条相邻视线与光滑曲面的交点间距。估计时刻保留毫秒以便对照行前缀，实际指向误差未定。</p>
          <a href={primary+'mk/MEX_OPS_V325_20261225_001.TM'} target="_blank" rel="noreferrer">ESA 内核清单 <ArrowUpRight/></a>
          <a href="https://pds-geosciences.wustl.edu/missions/mgs/megdr.html" target="_blank" rel="noreferrer">MOLA 网格 <ArrowUpRight/></a>
        </section>
        <section>
          <h3>档案能验证什么</h3>
          <p>2017 年两圈在 ESA 行星科学档案馆共 18 幅辐射定标产品。以 IMG 附带标签确认圈号、通道与起止时间，逐行读取小端格式的起始 ET 和曝光毫秒数。比较曝光中点时保留行间缺口。</p>
          <p>复算使用 Python 3.11 或更新版本，安装 NumPy、SpiceyPy 与 Requests。首次下载内核并流式读取每幅产品的前段，建议留出约 1 GB 缓存。加上 --check-catalogue 可再查第 28331 圈的发布状态。</p>
          <a href={query}>ESA 产品目录 · CSV <Download/></a>
          <a href="https://astrogeology.usgs.gov/docs/manuals/usgscsm/sensors/MarsExpress.html" target="_blank" rel="noreferrer">USGS 行前缀 <ArrowUpRight/></a>
        </section>
      </div>
      <footer>
        <a href={assetUrl('/repro/hrsc_pass.py')} download>复算脚本 <Download/></a>
        <a href={local('pass.json')} download>轨迹和行时标 <Download/></a>
        <a href={local('sources.json')} download>内核、影像与 SHA-256 <Download/></a>
      </footer>
    </details>
  </section>
}

function Reader({data}:{data:Dataset}) {
  const [v,set]=useState(()=>readView(data,location.hash))
  const [copied,show]=useState('')
  const active=()=>new URLSearchParams(location.hash.split('?')[1]).get('view')==='hrsc'
  useEffect(()=>onAddress(()=>{
    if(active()) {set(readView(data,location.hash));show('')}
  }),[data])
  const pass=data.passes.find(p=>p.orbit===v.orbit)!
  const change:Change=(patch)=>{
    if(!active())return
    const next={...v,...patch}
    history.replaceState(history.state,'',address(next,location.hash))
    set(next)
    show('')
  }
  const link=new URL(address(v),location.href).href
  async function copy(){
    try {await navigator.clipboard.writeText(link);show('ok')}
    catch {show('select')}
  }
  const state={v,data,pass,change}
  return <>
    <header className="hs-title">
      <div><span>MARS EXPRESS　/　HRSC　·　塔尔西斯丘</span><h1>九条线阵扫过火山</h1></div>
      <div>
        <a href="#/vehicles?model=mars-express&part=hrsc">三维相机 <ArrowUpRight/></a>
        <button onClick={copy}>{copied==='ok'?<><Check/>已复制</>:<><Copy/>复制视图</>}</button>
      </div>
    </header>
    {copied==='select'&&<input className="hs-copy" aria-label="复制当前视图链接" value={link} readOnly onFocus={e=>e.currentTarget.select()}/>}
    <div className="hs-hero"><Gallery {...state}/><Compare {...state}/></div>
    <section className="hs-bench">
      <header className="hs-bar">
        <div><span>第 {v.orbit} 圈</span><h2>{pass.utc.slice(0,10)}　·　{pass.orbit===28331?'近距推扫':'远距扫描'}</h2></div>
        <div role="group" aria-label="选择目标半径">{(['mola','ellipsoid'] as const).map((body:Body)=>
          <button key={body} aria-pressed={body===v.body} onClick={()=>change({body,at:undefined})}>{surface(body)}</button>)}</div>
      </header>
      <div className="hs-work">
        <Timeline {...state}/>
        <Inspector {...state}/>
      </div>
    </section>
    <Method {...state}/>
  </>
}
export default function HrscStudy() {
  const {data,error,retry}=usePublicData(resource)
  return <article className="hs-page">
    {data?<Reader data={data}/>:<p className="hs-wait" role="status">
      {error?<>读取观测资料失败。<button onClick={retry}>重试</button></>:'读取火星快车号九线阵观测…'}
    </p>}
  </article>
}
