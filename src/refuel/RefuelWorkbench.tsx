import { useCallback, useEffect, useState } from 'react'
import { ArrowUpRight, Box, ExternalLink, Pause, Play } from 'lucide-react'
import chronology from '../../research/tianzhou-events-v26.json'
import { BenchActions, Param } from '../relay/BenchControls'
import { Assembly, InertiaCurve, rounded, signed } from './TransferPlot'
import {
  calculate,
  fields,
  initial,
  eventMass,
  loadTransfer,
  transferCsv,
  transferHash,
  type Field,
  type Settings,
} from './transfer'
import './refuel.css'

const source =
  'https://www.cmse.gov.cn/ztbd/xwzt/kjsysfxrw/rwdt/201709/t20170916_39731.html'
const assumptions: Field[] = ['out', 'into', 'donor', 'receiver']

function EventLog() {
  const [visit, setVisit] = useState(1)
  return (
    <section className="fuel-log">
      <div>
        <span>任务记录　/　2017</span>
        <h3>第二次补加，发生在第几次对接之后？</h3>
        <p>
          按机械连接分组，四月的首次对接支持了两次补加。六月的第二次补加，比绕飞后的第二次对接早了四天。
        </p>
        <p>日期和时刻均为北京时间。展开每一组可以核对通报里的操作顺序。</p>
      </div>
      <div>
        <div className="fuel-visits" role="group" aria-label="对接阶段">
          {['首次对接', '绕飞再对接', '快速对接'].map((title, i) => (
            <button
              key={title}
              onClick={() => setVisit(i + 1)}
              aria-pressed={visit === i + 1}
            >
              <span>0{i + 1}</span>
              {title}
            </button>
          ))}
        </div>
        <ol>
          {chronology
            .filter((event) => event.visit === visit)
            .map((event) => (
              <li key={event.at} data-kind={event.kind}>
                <time dateTime={event.at}>
                  {event.at.slice(5, 10).replace('-', '.')}{' '}
                  <b>{event.at.slice(11, 16)}</b>
                </time>
                <div>
                  <a href={event.url} target="_blank" rel="noreferrer">
                    {event.title} <ExternalLink size={13} />
                  </a>
                  <p>{event.detail}</p>
                </div>
              </li>
            ))}
        </ol>
      </div>
    </section>
  )
}

function Analysis({ s, seek }: { s: Settings; seek: (q: number) => void }) {
  const r = calculate(s)
  return (
    <>
      <section className="fuel-moments">
        <div className="fuel-explain">
          <span>质量与惯量　/　计算值</span>
          <h3>
            总质量保持不变，
            <br />
            质量分布变了。
          </h3>
          <p>
            取对接面为原点，向天宫为正。把 {rounded(s.moved)} kg 从 −
            {s.out.toFixed(1)} m 移到 +{s.into.toFixed(1)} m，质量一阶矩改变{' '}
            {signed(r.moment, 1)} kg·m。除以组合体总质量 {rounded(r.mass)}{' '}
            kg，得到沿舱体的质心位移。
          </p>
          <dl>
            <div>
              <dt>初始质心</dt>
              <dd>{signed(r.start, 4)} m</dd>
            </div>
            <div>
              <dt>当前质心</dt>
              <dd>{signed(r.center, 4)} m</dd>
            </div>
            <div>
              <dt>质量差额</dt>
              <dd>{rounded(r.donor + r.receiver - r.mass)} kg</dd>
            </div>
          </dl>
          <button onClick={() => seek(0)}>回到补加前</button>
        </div>
        <InertiaCurve s={s} seek={seek} />
      </section>
      <details className="fuel-proof">
        <summary>复算公式、初始假设与适用范围</summary>
        <div>
          <article>
            <h4>沿对接轴的一维模型</h4>
            <p>
              两艘飞行器刚性相连，轴向初始质心各在自身全长中点，供方初始质量包含全部待转移推进剂。以接口为原点，两侧质心初值分别为
              −5.3 m 和 +5.205
              m。变动贮箱位置时，初始总质量与初始质心约束保持不变，等价于调整其他部件的分布。
            </p>
            <code>
              C₀ = (−5.3 M₁ + 5.205 M₂) / M<br />
              ΔC = q (b − a) / M
            </code>
            <p>
              供方与受方的等效贮箱坐标为 a、b，总质量 M = M₁ +
              M₂，累计转移质量为
              q。忽略晃动、气体重分布、管内暂存和排放。在无外力、无转动且初始质心静止的惯性参考系中，接口平移
              −ΔC。
            </p>
          </article>
          <article>
            <h4>用平行轴定理消去未知量</h4>
            <p>
              沿轴移动的质量视为点质量。只计算绕垂直于舱体长轴的平行横轴的变化量。先以接口为轴，再换到每个状态各自的质心轴。固定部件的本体惯量在求差时抵消。
            </p>
            <code>
              ΔI₀ = q (b² − a²)
              <br />
              ΔI(C) = ΔI₀ − M (2 C₀ ΔC + ΔC²)
            </code>
            <p>
              当前绕接口横轴变化 {signed(r.aboutDock, 2)}{' '}
              kg·m²。两箱到接口等距时，即使此项为零，质心移动仍会改变绕质心的转动惯量。曲线每
              1 kg 采样，导出包含全部 251 行，转折点用解析式计算。
            </p>
          </article>
        </div>
      </details>
    </>
  )
}

export default function RefuelWorkbench() {
  const [s, set] = useState(() => loadTransfer(location.hash))
  const [start, play] = useState<number | null>(null)
  const playing = start !== null
  const update = useCallback((change: Partial<Settings>) => {
    play(null)
    set((prev) => ({ ...prev, ...change }))
  }, [])
  useEffect(() => {
    function restore() {
      update(loadTransfer(location.hash))
    }
    window.addEventListener('hashchange', restore)
    return () => window.removeEventListener('hashchange', restore)
  }, [update])
  useEffect(() => {
    if (!playing) {
      const hash = location.hash
      const p = new URLSearchParams(hash.split('?')[1])
      if (
        hash.startsWith('#/lab?') &&
        p.get('experiment') === 'refuel' &&
        !p.has('read')
      ) {
        const next = transferHash(s, hash)
        if (hash !== next) history.replaceState(history.state, '', next)
      }
    }
  }, [playing, s])
  useEffect(() => {
    if (start === null) return
    let origin: number | undefined,
      id: number,
      previous = -1
    const tick = (now: number) => {
      origin ??= now
      const q = Math.min(eventMass, start + Math.floor((now - origin) / 24))
      if (q !== previous) {
        previous = q
        set((prev) => ({ ...prev, moved: q }))
      }
      if (q === eventMass) play(null)
      else id = requestAnimationFrame(tick)
    }
    id = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(id)
  }, [start])
  function toggle() {
    play(playing ? null : s.moved >= eventMass ? 0 : s.moved)
  }
  const seek = (moved: number) => update({ moved })
  const second =
    s.out === 9 && s.into === 7 && s.donor === 12000 && s.receiver === 8000
  const first =
    s.out === 8 && s.into === 8 && s.donor === 12000 && s.receiver === 8000
  return (
    <article className="fuel">
      <header className="fuel-title">
        <div>
          <span>天舟一号　×　天宫二号</span>
          <h2>补加之后，质心移了多少？</h2>
        </div>
        <BenchActions
          name="tz1-tg2-mass-transfer"
          makeCsv={() => transferCsv(s)}
          href={transferHash(s, '')}
          reset={() => update(initial)}
        />
      </header>
      <p className="fuel-intro">
        第三次试验向一组贮箱补加了
        <a href={source} target="_blank" rel="noreferrer">
          约 250 kg <ExternalLink size={13} />
        </a>
        推进剂。这里保留这一次的总量，两船质量与贮箱位置均为教学假设。
      </p>
      <div className="fuel-stage">
        <div className="fuel-view">
          <header>
            <div role="group" aria-label="观察参考系">
              <button
                aria-pressed={s.frame === 'dock'}
                onClick={() => update({ frame: 'dock' })}
              >
                固定对接面
              </button>
              <button
                aria-pressed={s.frame === 'free'}
                onClick={() => update({ frame: 'free' })}
              >
                固定质心
              </button>
            </div>
            <span>轴向投影　/　示意</span>
          </header>
          <Assembly s={s} />
          <div className="fuel-slider">
            <button
              onClick={toggle}
              aria-label={playing ? '暂停补加演示' : '播放补加演示'}
            >
              {playing ? (
                <Pause size={17} />
              ) : (
                <Play size={17} fill="currentColor" />
              )}
            </button>
            <Param {...fields.moved} value={s.moved} set={seek} />
          </div>
          <p>
            橙线连接两个假设的贮箱位置。播放进度只表示转移量，无法据此读出实际流率。
          </p>
        </div>
        <aside>
          <h3>实验条件</h3>
          <div className="fuel-presets">
            <button
              aria-pressed={first}
              onClick={() => update({ ...initial, frame: s.frame })}
            >
              等距贮箱
            </button>
            <button
              aria-pressed={second}
              onClick={() =>
                update({
                  ...initial,
                  frame: s.frame,
                  out: 9,
                  into: 7,
                  moved: 123,
                })
              }
            >
              惯量转折点
            </button>
          </div>
          {assumptions.map((k) => (
            <Param
              key={k}
              {...fields[k]}
              value={s[k]}
              set={(n) => update({ [k]: n })}
            />
          ))}
          <p>
            {s.frame === 'free'
              ? '忽略外力，初始质心静止。推进剂向右转移时，舱体向左让出相应距离。'
              : '在组合体坐标中观察。试着改变两箱到接口的距离，随后切换到固定质心。'}
          </p>
        </aside>
      </div>
      <Analysis s={s} seek={seek} />
      <EventLog />
      <nav aria-label="关联研究" className="fuel-links">
        <a href="#/vehicles?model=tianzhou&part=tank">
          <Box size={16} />
          供方贮箱
        </a>
        <a href="#/vehicles?model=tiangong-2&part=docking">
          <Box size={16} />
          受方对接机构
        </a>
        <a href="#/vehicles?exhibit=scale&pair=tianzhou,tiangong-2">
          同尺比较太阳翼 <ArrowUpRight size={16} />
        </a>
        <a href="#/knowledge?read=lesson%2Fmass-properties">
          质量分布与惯量 <ArrowUpRight size={16} />
        </a>
      </nav>
    </article>
  )
}
