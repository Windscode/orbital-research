import {useEffect, useMemo, useState} from 'react'
import {ArrowDownToLine, Pause, Play, RotateCcw} from 'lucide-react'
import {OrbitProfile} from './OrbitViewport'
import OrbitPane, {OrbitNotes} from './OrbitPane'
import {assetUrl} from './assetUrl'
import {EARTH_RADIUS, orbitElements} from './orbit'
import {defaultMission, sunSynchronousInclination, type MissionOrbit} from './orbitMission'
import {
  groundTrackCSV, longitudeStep, observation, observationReport, orbitEvents,
  projectedTrack, synchronousAltitude,
} from './orbitObservation'
import {Field, Metric, number, save} from './orbitLabUI'

const presets = [
  {id: 'leo', name: '近地倾斜轨道', code: 'LEO', height: '400 km · 51.6°', config: defaultMission},
  {id: 'sso', name: '近太阳同步', code: 'SSO', height: '700 km · 98.19°',
    config: {...defaultMission, perigee: 700, apogee: 700, inclination: sunSynchronousInclination(700, 700)!}},
  {id: 'geo', name: '赤道同步轨道', code: 'GEO', height: '35,786 km · 0°',
    config: {...defaultMission, perigee: synchronousAltitude, apogee: synchronousAltitude, inclination: 0, raan: 0}},
  {id: 'gto', name: '地球转移椭圆', code: 'GTO', height: '400 × 35,786 km',
    config: {...defaultMission, apogee: 35786, inclination: 28.5, argPerigee: 15}},
  {id: 'molniya', name: '高椭圆轨道', code: 'HEO', height: '600 × 39,700 km',
    config: {...defaultMission, perigee: 600, apogee: 39700, inclination: 63.43495, argPerigee: 270}},
  {id: 'polar', name: '极轨观测', code: 'POLAR', height: '800 km · 90°',
    config: {...defaultMission, perigee: 800, apogee: 800, inclination: 90, raan: 0}},
]

function clock(time: number) {
  const n = Math.round(time)
  return [Math.floor(n / 3600), Math.floor(n / 60) % 60, n % 60].map(x => String(x).padStart(2, '0')).join(':')
}

type TrackProps = {
  config: MissionOrbit; time: number; period: number
  point: ReturnType<typeof observation>; jump: (time: number) => void
}

function GroundTrack({config, time, period, point, jump}: TrackProps) {
  const {latitude, longitude} = point
  const track = useMemo(() => projectedTrack(config).map(segments => segments.map(segment =>
    segment.map(p => [(p.longitude + 180) * 2.5, (90 - p.latitude) * 2.5].map(v => v.toFixed(2)).join(',')).join(' '),
  )), [config])
  const events = useMemo(() => orbitEvents(config), [config])
  const lap = Math.min(2, Math.floor(time / period + 1e-13))
  const offset = lap * period
  const difference = longitudeStep(period)
  return <section className="kb-map">
    <header>
      <h3>地面轨迹</h3>
      <div role="group" aria-label="切换圈次并保持相位">{[0, 1, 2].map(i =>
        <button key={i} aria-pressed={i === lap} onClick={() => jump(i * period + (time >= 3 * period ? 0 : Math.max(0, time - offset)))}>第 {i + 1} 圈</button>)}</div>
    </header>
    <svg viewBox="0 0 900 450" role="img" aria-label="三个周期的星下点轨迹，当前圈高亮，极点和经度边界处断线">
      <image href={assetUrl('/images/lab/earth-blue-marble-2004-07.webp')} width="900" height="450" opacity=".56"/>
      {[-120,-60,0,60,120].map(l => <g key={l}>
        <path d={`M${(l+180)*2.5} 0V450`} stroke="#d0deed40"/>
        <text x={(l+180)*2.5+5} y="25">{l}°</text>
      </g>)}
      {[-60,-30,0,30,60].map(l => <g key={l}>
        <path d={`M0 ${(90-l)*2.5}H900`} stroke={l === 0 ? '#d0deed8c' : '#d0deed40'}/>
        <text x="8" y={(90-l)*2.5-5}>{l}°</text>
      </g>)}
      {[...track.keys()].sort((a,b) => Number(a === lap) - Number(b === lap)).map(i =>
        <g key={i} fill="none" stroke={i === lap ? '#97d2ff' : '#b8c8d9'}
          strokeWidth={i === lap ? 3.3 : 2} opacity={i === lap ? 1 : .62}>
          {track[i].map((points,j) => <polyline key={j} points={points}/>)}
        </g>)}
      {longitude === null
        ? <path d={latitude > 0 ? 'M0 1H900' : 'M0 449H900'} stroke="#ffce8f" strokeWidth="5"/>
        : <g transform={`translate(${(longitude + 180) * 2.5},${(90 - latitude) * 2.5})`}>
          <circle r="15" fill="#ff9a53" fillOpacity=".3"/>
          <circle r="7" fill="#ffdd96" stroke="#101924" strokeWidth="2"/>
        </g>}
    </svg>
    <div className="kb-key">
      <span className="kb-blue">当前圈</span>
      <span>其余两圈</span>
      <b>{longitude === null ? '极点经度无定义' : Math.abs(difference) < .005
        ? '同相位经度差约 0°' : `每圈同相位${difference < 0 ? '西移' : '东移'} ${number(Math.abs(difference))}°`}</b>
    </div>
    <div className="kb-events" role="group" aria-label="按本圈轨道事件跳转">
      {events.map(event => <button key={event.kind}
        aria-pressed={Math.abs(event.time + offset - time) < .01}
        onClick={() => jump(offset + event.time)}>
        {event.label}<small>{clock(event.time + offset)}</small>
      </button>)}
      {!events.length && <p>赤道圆轨道没有独立的交点和拱点。切换圈次可检查同一相位的地面位置。</p>}
    </div>
  </section>
}

export default function OrbitObservatory() {
  const [config, setConfig] = useState<MissionOrbit>(defaultMission)
  const [selected, setSelected] = useState('leo')
  const [time, setTime] = useState(0)
  const [running, setRunning] = useState(false)
  const [rate, setRate] = useState(300)
  const [equator, setEquator] = useState(true)
  const [vectors, setVectors] = useState(true)
  const [message, setMessage] = useState('')
  const o = useMemo(() => orbitElements(config.perigee, config.apogee), [config])
  const duration = o.period * 3
  const point = observation(config, time)
  const {state, longitude, latitude, groundSpeed} = point

  useEffect(() => {
    if (!running) return
    let id = 0, last = 0, elapsed = 0
    const tick = (now: number) => {
      if (last && !document.hidden) elapsed += Math.min((now - last) / 1000, .1)
      last = now
      if (elapsed >= 1 / 30) {
        const dt = elapsed
        elapsed = 0
        setTime(t => Math.min(duration, t + dt * rate))
      }
      id = requestAnimationFrame(tick)
    }
    id = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(id)
  }, [running, rate, duration])
  useEffect(() => { if (time >= duration) setRunning(false) }, [time, duration])

  const jump = (t: number) => {
    setRunning(false)
    setTime(Math.max(0, Math.min(duration, t)))
    setMessage('')
  }
  const update = (patch: Partial<MissionOrbit>) => {
    jump(0)
    setSelected('custom')
    setConfig(c => ({...c, ...patch}))
  }
  const choose = (id: string) => {
    const p = presets.find(p => p.id === id)
    if (!p) return
    jump(0)
    setConfig(p.config)
    setSelected(id)
  }
  const current = presets.find(p => p.id === selected)
  return <div className="kepler-bench">
    <header>
      <div><small>二体传播 · 三个周期</small><h2>轨道与地面轨迹</h2></div>
      <div className="kb-tools">
        <button onClick={() => {
          save(observationReport(config, time), 'orbital-mission-study.json')
          setMessage('已导出实验参数、首圈事件和当前状态。')
        }}><ArrowDownToLine size={15}/>实验 JSON</button>
        <button onClick={() => {
          save(groundTrackCSV(config), 'orbital-ground-track.csv', 'text/csv')
          setMessage('已导出三个周期的 721 个等时间隔采样点。')
        }}><ArrowDownToLine size={15}/>轨迹 CSV</button>
      </div>
    </header>
    {message && <p role="status">{message}</p>}
    <label className="kb-select">轨道预设
      <select value={selected} aria-label="选择轨道预设" onChange={e => choose(e.target.value)}>
        {!current && <option value="custom">自定义轨道</option>}
        {presets.map(p => <option key={p.id} value={p.id}>{p.name}　{p.height}</option>)}
      </select>
    </label>
    <div className="kb-presets" role="group" aria-label="轨道场景">{presets.map(p =>
      <button key={p.id} aria-pressed={selected === p.id} onClick={() => choose(p.id)}>
        <OrbitProfile perigee={p.config.perigee} apogee={p.config.apogee}/>
        <span>{p.name}<small>{p.height}</small></span>
      </button>)}
    </div>
    <div className="kb-console kb-observe">
      <OrbitPane title={current?.name ?? '自定义轨道'} config={config} time={time} equator={equator} vectors={vectors}
        legend={<>
          <span className="kb-blue">轨道</span><span className="kb-gold">当前位置</span>
          {vectors && <span className="kb-mint">速度方向</span>}
        </>}
        extra={<div className="kb-options">
          <label><input type="checkbox" checked={equator} onChange={e => setEquator(e.target.checked)}/>赤道参考面</label>
          <label><input type="checkbox" checked={vectors} onChange={e => setVectors(e.target.checked)}/>速度与径向线</label>
        </div>}/>
      <GroundTrack config={config} time={time} period={o.period} point={point} jump={jump}/>
      <div className="kb-player">
        <button className="kb-play" aria-label={running ? '暂停轨道传播' : '开始轨道传播'}
          onClick={() => { if (time >= duration) setTime(0); setRunning(!running) }}>
          {running ? <Pause size={17}/> : <Play size={17}/>}
        </button>
        <button aria-label="重置传播时间" onClick={() => jump(0)}><RotateCcw size={16}/></button>
        <label>
          <span>T+ {clock(time)}<b>{number(time / o.period, 3)} / 3 T</b></span>
          <input aria-label="轨道传播时刻" type="range" min={0} max={duration} step="any" value={time}
            aria-valuetext={clock(time)} onChange={e => jump(Number(e.target.value))}/>
        </label>
        <select aria-label="传播时间倍率" value={rate} onChange={e => setRate(Number(e.target.value))}>
          {[60,300,1200,6000].map(v => <option key={v} value={v}>{v}×</option>)}
        </select>
      </div>
      <div className="kb-meters kb-five">
        <Metric label="当前高度" value={number(state.radius - EARTH_RADIUS, 1)} unit="km"/>
        <Metric label="惯性速度" value={number(state.speed, 3)} unit="km/s"/>
        <Metric label="星下点地速" value={number(groundSpeed, 3)} unit="km/s"/>
        <Metric label="地心纬度" value={number(latitude)} unit="°"/>
        <Metric label="经度 · 东经为正" value={longitude === null ? '无定义' : number(longitude)} unit={longitude === null ? '' : '°'}/>
      </div>
    </div>
    <section className="kb-settings">
      <h3>轨道与初始状态</h3>
      <p>调整任一参数会回到初始时刻。点选地图下方的事件，比较过赤道与转向时的地速。</p>
      <div className="kb-fields">
        <Field name="近地点高度" value={config.perigee} min={200} max={36000} step={10} unit="km"
          onChange={v => update({perigee: v, apogee: Math.max(v, config.apogee)})}/>
        <Field name="远地点高度" value={config.apogee} min={config.perigee} max={80000} step={10} unit="km"
          onChange={v => update({apogee: v})}/>
        <Field name="倾角 i" value={config.inclination} min={0} max={180} step={.1} unit="°" onChange={v => update({inclination: v})}/>
        <Field name="升交点赤经 Ω" value={config.raan} min={0} max={360} unit="°" onChange={v => update({raan: v})}/>
        <Field name="近地点幅角 ω" value={config.argPerigee} min={0} max={360} unit="°" onChange={v => update({argPerigee: v})}/>
        <Field name="初始平均近点角 M₀" value={config.meanAnomaly} min={0} max={360} unit="°" onChange={v => update({meanAnomaly: v})}/>
      </div>
      <div className="kb-meters">
        <Metric label="半长轴 a" value={number(o.a, 1)} unit="km"/>
        <Metric label="偏心率 e" value={number(o.e, 5)}/>
        <Metric label="周期 T" value={number(o.period / 60)} unit="min"/>
        <Metric label="最大地心纬度" value={number(Math.min(config.inclination, 180 - config.inclination), 1)} unit="°"/>
      </div>
    </section>
    <OrbitNotes title="怎样读地面轨迹" sources={[
      ['JPL · 轨道根数与状态向量', 'https://naif.jpl.nasa.gov/pub/naif/toolkit_docs/C/cspice/conics_c.html'],
      ['Weber · 开普勒方程与飞行时间', 'https://orbital-mechanics.space/time-since-periapsis-and-keplers-equation/elliptical-orbits/'],
      ['NASA · 2004 年 7 月地球底图', 'https://science.nasa.gov/earth/earth-observatory/blue-marble-next-generation/base-map/'],
    ]}>
      采用二体模型和匀速自转的球形地球。地速取星下点在球面上的移动速度。同相位经度差按最短方向显示，极点经度留空。
      圆轨道用 ω 约定相位起点，赤道轨道用 Ω 约定参考方向。初始地球转角设为零，未对齐 UTC 或真实星历。三维图可拖动旋转、滚轮缩放，光照和箭头长度仅作示意。
    </OrbitNotes>
  </div>
}
