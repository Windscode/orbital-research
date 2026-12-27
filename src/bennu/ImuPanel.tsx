import { useMemo } from 'react'
import { ArrowDownToLine, ArrowUpRight } from 'lucide-react'
import { assetUrl } from '../assetUrl'
import { save } from '../orbitLabUI'
import {
  imuTable,
  integrate,
  travelBand,
  onset,
  sam50,
  type Clock,
  type Reading,
} from './acceleration'
import type { Session } from './session'
import type { SiteData } from './site'
import film from '../../research/bennu-contact-v24.json'

type Props = {
  s: Session
  records: Reading[]
  meta: SiteData
  set: (p: Partial<Session>) => void
}
const labels: Record<Clock, string> = {
  paper: '论文 Fig. 2',
  label: '曝光起始',
  geometry: '几何历元',
}
export default function ImuPanel({ s, records, meta, set }: Props) {
  const index = s.sample - 1
  const start = s.from / 1000,
    end = sam50[s.reference],
    speed = s.speed / 1000
  const result = integrate(records, start, end, speed)
  const paper = integrate(records, start, sam50.paper, speed)
  const value = records[index]
  const z = useMemo(() => {
    const points = records
      .map(
        (pt, i) =>
          (i ? 'L' : 'M') +
          ((800 * i) / (records.length - 1)).toFixed(3) +
          ' ' +
          (63 - 68 * pt.z).toFixed(5),
      )
      .join(' ')
    return points
  }, [records])
  const x = (t: number) =>
    ((t - records[0].t) / (records.at(-1)!.t - records[0].t)) * 800
  const y = (d: number) => 136 - 1600 * d
  const at = (t: number) => integrate(records, start, t, speed)
  const area = useMemo(() => {
    const band = travelBand(records, speed)
    const upper = band.map((p) => x(p.t).toFixed(3) + ' ' + y(p.hi).toFixed(4))
    const lower = band
      .map((p) => x(p.t).toFixed(3) + ' ' + y(p.lo).toFixed(4))
      .reverse()
    return 'M' + [...upper, ...lower].join('L') + 'Z'
  }, [records, speed])
  const path = useMemo(() => {
    const trace = (a: number, v: number) => {
      const sampled = [a, ...records.map((p) => p.t).filter((t) => t > a)]
      return sampled
        .map(
          (time, i) =>
            (i ? 'L' : 'M') +
            x(time).toFixed(3) +
            ' ' +
            y(integrate(records, a, time, v).travel).toFixed(4),
        )
        .join(' ')
    }
    return trace(start, speed)
  }, [records, start, speed])
  const sel = value.t < start ? null : at(value.t)
  const file = meta.accelerometer
  return (
    <>
      <div className="bn-film bn-imu">
        <div className="bn-imu-chart">
          <div className="bn-imu-label">
            <span>
              机体 Z 轴加速度　<small>200 Hz</small>
            </span>
            <strong>{value.z.toFixed(5)} m/s²</strong>
          </div>
          <div className="bn-imu-move">
            <div className="bn-imu-graph">
              <span>+0.8</span>
              <span>0</span>
              <span>−0.8</span>
              <svg
                viewBox="0 0 800 126"
                preserveAspectRatio="none"
                aria-label="300 个未滤波加速度样本"
                role="img"
              >
                <rect
                  x={x(onset[0])}
                  width={x(onset[1]) - x(onset[0])}
                  height="126"
                  fill="#dce4ee18"
                />
                <path d="M0 63H800" stroke="#8da2b8" strokeDasharray="4 4" />
                <path
                  d={z}
                  fill="none"
                  strokeWidth="1.25"
                  vectorEffect="non-scaling-stroke"
                  stroke="#9bdbe5"
                />
                <path
                  d={'M' + x(start) + ' 0v126M' + x(end) + ' 0v126'}
                  stroke="#ff9b66"
                  strokeDasharray="4 4"
                />
                <path
                  d={'M' + x(value.t) + ' 0v126'}
                  stroke="white"
                  vectorEffect="non-scaling-stroke"
                />
              </svg>
              <i
                style={{
                  left: x(value.t) / 8 + '%',
                  top: (63 - 68 * value.z) / 1.26 + '%',
                }}
              />
            </div>
            <div className="bn-imu-label">
              <span>
                轴向位移　<small>mm</small>
              </span>
              <strong>
                {sel ? (1000 * sel.travel).toFixed(3) + ' mm' : '尚未起算'}
              </strong>
            </div>
            <div className="bn-imu-graph is-depth">
              <span>80</span>
              <span>40</span>
              <span>0</span>
              <svg
                viewBox="0 0 800 144"
                preserveAspectRatio="none"
                role="img"
                aria-label="不同起算时刻对应的双积分轨迹"
              >
                <path d="M0 8H800M0 72H800M0 136H800" stroke="#394d62" />
                <path d={area} fill="#ffbb7952" />
                <path
                  d={'M' + x(start) + ' 0v136M' + x(end) + ' 0v136'}
                  stroke="#ff9b66"
                  strokeDasharray="4 4"
                />
                <path
                  d={path}
                  fill="none"
                  strokeWidth="2"
                  vectorEffect="non-scaling-stroke"
                  stroke="#ffad70"
                />
                <path
                  d={'M' + x(value.t) + ' 0v144'}
                  stroke="white"
                  vectorEffect="non-scaling-stroke"
                />
              </svg>
              <i
                className="result"
                style={{
                  left: x(end) / 8 + '%',
                  top: y(result.travel) / 1.44 + '%',
                }}
              />
              {sel && (
                <i
                  style={{
                    left: x(value.t) / 8 + '%',
                    top: y(sel.travel) / 1.44 + '%',
                  }}
                />
              )}
            </div>
            <input
              type="range"
              aria-label="检查原始加速度采样点"
              min={0}
              max={records.length - 1}
              value={index}
              step={1}
              aria-valuetext={
                value.t.toFixed(3) +
                ' 秒，' +
                value.z.toFixed(6) +
                ' 米每二次方秒'
              }
              onChange={(e) => set({ sample: Number(e.target.value) + 1 })}
            />
          </div>
          <div className="bn-imu-axis">
            <span>49.004</span>
            <span>49.50</span>
            <span>50.00</span>
            <span>50.499 s</span>
          </div>
          <div className="bn-imu-meta">
            <span>
              21:49:<strong>{value.t.toFixed(3)}</strong> UTC
            </span>
            <span>
              采样点 {s.sample} / {records.length}
            </span>
          </div>
          <div className="bn-imu-key">
            <span>双积分</span>
            <span>起算时刻的影响范围</span>
            <span>所选采样点</span>
          </div>
        </div>
        <aside className="bn-imu-side">
          <div className="bn-imu-top">
            <img
              alt="第 70 帧，采样头周围的碎屑"
              src={assetUrl(film.frames[6].thumbnail)}
            />
            <div>
              <span>到 SAM50 时的轴向位移</span>
              <strong>
                {(result.travel * 1000).toFixed(2)} <small>mm</small>
              </strong>
            </div>
          </div>
          <label>
            起算时刻 <b>21:49:{start.toFixed(3)}</b>
            <input
              type="range"
              min={49795}
              max={49895}
              value={s.from}
              step={1}
              aria-label="起算时刻"
              aria-valuetext={start.toFixed(3) + ' 秒'}
              onChange={(e) => set({ from: Number(e.target.value) })}
            />
          </label>
          <label>
            初始速度 <b>{(s.speed / 10).toFixed(1)} cm/s</b>
            <input
              type="range"
              min={90}
              max={110}
              value={s.speed}
              step={1}
              aria-label="初始速度"
              aria-valuetext={s.speed + ' 毫米每秒'}
              onChange={(e) => set({ speed: Number(e.target.value) })}
            />
          </label>
          <div className="bn-clock" role="group" aria-label="选择 SAM50 的时刻">
            {(Object.keys(labels) as Clock[]).map((key) => (
              <button
                key={key}
                aria-pressed={s.reference === key}
                onClick={() => set({ reference: key })}
              >
                {labels[key]} <span>{sam50[key].toFixed(3)} s</span>
              </button>
            ))}
          </div>
          <div className="bn-at">
            <span>积分时长</span>
            <strong>{((end - start) * 1000).toFixed(0)} ms</strong>
          </div>
          <div className="bn-at">
            <span>相对匀速</span>
            <strong>
              {((result.travel - result.constant) * 1000).toFixed(3)} mm
            </strong>
          </div>
          <div className="bn-at">
            <span>相对论文标时下的积分</span>
            <strong>
              {((result.travel - paper.travel) * 1000).toFixed(3)} mm
            </strong>
          </div>
          <button
            className="bn-default"
            onClick={() => {
              set({ sample: 261, from: 49845, speed: 100, reference: 'paper' })
            }}
          >
            恢复初值
          </button>
        </aside>
      </div>
      <div className="bn-lab">
        <section>
          <div className="bn-chapter">01　/　积分起点</div>
          <h2>在哪一刻开始计深度？</h2>
          <p>
            Walsh 等人结合影像和加速度推断，采样头贴合表面并开始贯入的时刻在
            21:49:49.795 至 49.895 UTC
            之间。它与最早碰到凸起石块的时刻有区别。浅橙色区域每隔 1
            毫秒计算一次，取当时已经起算的各条曲线中的最小值和最大值。101
            个可选起点全部参与。它描述起点选择的影响，不代表统计置信区间。
          </p>
          <p>
            若初速取 10 cm/s，到论文标记的 SAM50 时刻，两端分别算出{' '}
            <b>30.27 mm</b> 和 <b>20.60 mm</b>，与论文图 2 的约 2–3 cm
            同量级。这项演算使用论文给出的区间，无法独立验证其起算时刻。
          </p>
          <div className="bn-shortcuts">
            {onset.map((x) => (
              <button
                key={x}
                onClick={() =>
                  set({
                    from: Math.round(1000 * x),
                    speed: 100,
                    reference: 'paper',
                  })
                }
              >
                试算 {x.toFixed(3)} s
              </button>
            ))}
          </div>
        </section>
        <section>
          <div className="bn-chapter">02　/　一个产品，三个时刻</div>
          <h2>30 毫秒能差多少？</h2>
          <p>
            论文与文件名以 50.101 秒标识 SAM50。PDS 标签记录的曝光起点为 50.071
            秒，几何历元为 50.077
            秒。这三个时刻对应同一幅照片，几何复算遵照标签，和论文图表对照时保留原标时。
          </p>
          <p>
            轴向取向地表为正。对相邻 5 ms
            采样间的加速度做线性插值，直接求速度和位移的解析积分。没有估计零偏、姿态变化、机械臂柔性或地面反力。轨道解的切换差不参与运算，也不外推至喷气阶段。
          </p>
          <p className="bn-credit">
            原始记录由 {file.citation} 提供，按{' '}
            <a href={file.license} target="_blank" rel="noreferrer">
              CC BY 4.0
            </a>{' '}
            使用。本站绘图与积分。
          </p>
          <div className="bn-downloads">
            <button
              onClick={() =>
                save(
                  imuTable(records, start, s.reference, speed),
                  'bennu-imu-integral.csv',
                  'text/csv',
                )
              }
            >
              <ArrowDownToLine />
              积分表 CSV
            </button>
            <a download href={assetUrl('/data/osiris/imu.txt')}>
              原始 S1 TXT
            </a>
            <a href={file.paper} target="_blank" rel="noreferrer">
              查阅论文 <ArrowUpRight />
            </a>
          </div>
        </section>
      </div>
    </>
  )
}
