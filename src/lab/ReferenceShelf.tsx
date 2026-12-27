import { ArrowUpRight } from 'lucide-react'
import notes from '../../research/orbital-lab-v9.json'
import type { ExperimentId } from './catalog'
export default function ReferenceShelf({ tab }: { tab: ExperimentId }) {
  return (
    <>
      {tab === 'j2' && (
        <aside className="lab-observation-note">
          <div>
            <small>低轨环境 · 公开观测</small>
            <h2>磁暴那几天，怎样准备阻力模型的输入？</h2>
            <p>
              本实验只改变 J₂
              引力项。要估算磁暴期间的沿轨衰减，还要引入随时间变化的密度与弹道参数。可以先读
              2024 年 5 月的三小时 Kp 原表，核对哪些驱动需要另外取数。
            </p>
          </div>
          <a href="#/research?view=space-weather&day=2024-05-11&minute=0">
            查看磁暴观测 <ArrowUpRight size={15} />
          </a>
        </aside>
      )}
      {tab === 'observe' && (
        <aside className="lab-observation-note">
          <div>
            <small>地面轨迹与真实观测</small>
            <h2>星下点经过一条线，相机拍到一条带</h2>
            <p>
              轨迹图给出卫星正下方的位置。传感器横向扫过的宽度、漏扫位置和云层还会改变可用的地表覆盖。打开
              2006 年 12 月 20
              日的珠江三角洲影像，在同一景里比较中线和东侧的缺口。
            </p>
          </div>
          <a href="#/research?view=data&case=landsat7">
            查看 Landsat 7 观测 <ArrowUpRight size={15} />
          </a>
        </aside>
      )}
      {tab === 'light-time' && (
        <aside className="lab-observation-note">
          <div>
            <small>另一份深空接收记录</small>
            <h2>射线何时穿环，天线何时收到？</h2>
            <p>
              卡西尼 RSS 原表同时记录发射、穿环与抵达地球的时刻。到 B
              环中心取同一条记录，读取环面时刻与地面接收时刻的差值。
            </p>
          </div>
          <a href="#/research?view=rings&radius=107000">
            对照卡西尼原始剖面 <ArrowUpRight size={15} />
          </a>
        </aside>
      )}
      {tab === 'numerical' && (
        <aside className="lab-observation-note">
          <div>
            <small>与任务星历对照</small>
            <h2>积分收敛之后，轨迹还会偏多少？</h2>
            <p>
              这里用解析轨道检查积分器。火星勘测轨道器专题则用 JPL Horizons 的
              289 个状态作参照，可以分别查看径向、切向和法向的位置差。
            </p>
          </div>
          <a href="#/research?view=data">
            打开 MRO 星历研究 <ArrowUpRight size={15} />
          </a>
        </aside>
      )}
      {['observe', 'transfer', 'j2', 'numerical'].includes(tab) && (
        <section className="orbital-theory">
          <header>
            <div>
              <span className="lab-kicker">METHODS & REFERENCES</span>
              <h2>计算依据与复核方法</h2>
            </div>
            <a href="#/knowledge?read=lesson%2Forbit-propagation">
              阅读轨道传播笔记
              <ArrowUpRight size={15} />
            </a>
          </header>
          <div className="orbital-theory-grid">
            {notes.theory.map((item) => (
              <details key={item.id}>
                <summary>
                  {item.title}
                  <span>+</span>
                </summary>
                <code>{item.formula}</code>
                <p>{item.explanation}</p>
                <ol>
                  {item.derivation.map((step) => (
                    <li key={step}>{step}</li>
                  ))}
                </ol>
                <ul>
                  {item.pitfalls.map((p: string) => (
                    <li key={p}>{p}</li>
                  ))}
                </ul>
              </details>
            ))}
          </div>
          <div className="orbital-source-list">
            {notes.sources.map((s) => (
              <a key={s.id} href={s.url} target="_blank" rel="noreferrer">
                {s.title}
                <ArrowUpRight size={12} />
              </a>
            ))}
          </div>
          <p className="lab-footnote">
            预设是说明轨道类型的实验初态，不对应真实航天器的当前轨道。计算结果可复核，但不构成任务规划或导航产品。
          </p>
        </section>
      )}
    </>
  )
}
