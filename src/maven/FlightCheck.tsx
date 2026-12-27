import { useMemo } from 'react'
import { ArrowUpRight, Download } from 'lucide-react'
import { assetUrl } from '../assetUrl'
import { cachedResource } from '../cachedResource'
import { usePublicData } from '../usePublicData'
import {
  closest,
  signed,
  timeText,
  type EventData,
  type MavenFrame,
  type View,
} from '../momag/observations'
import {
  axisLabels,
  flight,
  modelSample,
  reconstructionHash,
  reconstructionPath,
  type FlightSample,
  type Reconstruction,
} from './attitude'
import './flight.css'

type Props = {
  data: EventData
  index: number
  frame: MavenFrame
  change: (v: Partial<View>) => void
}
const directory = 'https://lasp.colorado.edu/maven/sdc/public/data/sci/mag/l2/2021/12/'
const resource = cachedResource(async () => {
  const response = await fetch(assetUrl(reconstructionPath))
  if (!response.ok) throw Error('MAVEN ' + response.status)
  const bytes = await response.arrayBuffer()
  if (globalThis.crypto?.subtle) {
    const sum = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))
    if (Array.from(sum, (n) => n.toString(16).padStart(2, '0')).join('') !== reconstructionHash)
      throw Error('MAVEN data changed')
  }
  return JSON.parse(new TextDecoder().decode(bytes)) as Reconstruction
})

// YZ projection seen from -Xsc. +Ysc is left. The wing tips, hinge, and
// sensor axes use the same coordinates as the 3-D model. The arrow is the
// direction of the local field projected onto this fixed plane, not its norm.
function WingPlane({ sample, frame }: { sample: FlightSample; frame: MavenFrame }) {
  const [_, y, z] = sample.field.sc
  const angle = (-Math.atan2(y, z) * 180) / Math.PI
  const sx = 5.601 * 22.5,
    xh = 3.17 * 22.5,
    sz = 2.871 * 22.5
  const hz = sz - (sx - xh) * Math.tan(Math.PI / 9)
  const a = 0.66 * 22.5
  return (
    <svg
      className="mvn-wings"
      viewBox="0 0 326 164"
      role="img"
      aria-label="沿负 X 侧看向机身，左侧为正 Y 的主探头。黄箭头表示磁场在机体 YZ 平面上的方向。"
    >
      <g transform="translate(163 105)">
        <path
          d="M-26 0 V-44 H26 V0 Z M-18 0 L-12 12 H12 L18 0"
          fill="#344f61"
          stroke="#9db4c4"
          strokeWidth="1.2"
        />
        <path d="M-22 -55 Q0 -42 22 -55 L0 -70 Z" fill="#233646" stroke="#a2b5c2" />
        <path d="M-22 -55 L22 -55 M0 -55 V-45 M-26 -17 H26 M0 0 V-44" stroke="#9db4c4" />
        <path d="M-12 6 L-68 27 M12 6 L68 27" stroke="#668390" strokeWidth="1.25" />
        {(
          [
            ['py', -1],
            ['my', 1],
          ] as const
        ).map(([id, side]) => {
          const active = frame === id
          return (
            <g key={id}>
              <g transform={'scale(' + side + ' 1)'}>
                <rect x="26" y={-hz - 3} width={xh - 26} height="6" rx="1" fill="#7495aa" />
                <g transform={'translate(' + xh + ' ' + -hz + ') rotate(-20)'}>
                  <path
                    d={'M0 0 H' + (sx - xh) / Math.cos(Math.PI / 9)}
                    stroke="#b0c5d0"
                    strokeWidth="2.2"
                  />
                  <rect
                    y="-3"
                    width={(sx - xh) / Math.cos(Math.PI / 9) - a}
                    height="6"
                    rx="1"
                    fill="#7495aa"
                  />
                  <circle r="3.4" fill="#dfc29f" />
                </g>
                <circle
                  cx={sx}
                  cy={-sz}
                  r="5"
                  stroke={id === 'py' ? '#6adfdd' : '#bdcbd3'}
                  strokeWidth="2"
                  fill={id === 'py' ? '#6adfdd' : '#1e3a48'}
                />
                {active && (
                  <circle
                    cx={sx}
                    cy={-sz}
                    r="10"
                    fill="none"
                    stroke="#ffcc87"
                    strokeWidth="1.6"
                  />
                )}
              </g>
              <text
                x={side * 121}
                y="-84"
                textAnchor="middle"
                fill={active ? '#ffcc87' : '#dce9ee'}
              >
                {id === 'py' ? '+Y 主' : '−Y 副'}
              </text>
            </g>
          )
        })}
        <g transform="translate(0 -19)">
          <path
            d="M-96 0 H89 M0 -71 V42"
            stroke="#c5d9dc"
            strokeOpacity=".68"
            strokeDasharray="3 3"
          />
          <text x="-101" y="4" textAnchor="end" fill="#c9dce2">
            +Y
          </text>
          <text x="8" y="-66" fill="#c9dce2">
            +Z
          </text>
          <g transform={'rotate(' + angle + ')'}>
            <path d="M0 0 V-54" stroke="#ffc17c" strokeWidth="3.6" strokeLinecap="round" />
            <path d="M0 -64 L-6 -50 H6 Z" fill="#ffc17c" />
          </g>
          <circle r="3.5" fill="#ffca8e" />
        </g>
      </g>
      <text x="163" y="158" fill="#ffcd96" textAnchor="middle">
        磁场方向　/　机体 YZ 投影
      </text>
    </svg>
  )
}

function Profile({
  samples,
  index,
  rows,
  choose,
}: {
  samples: FlightSample[]
  index: number
  rows: EventData['measurements']
  choose: (idx: number) => void
}) {
  const start = samples[0].time,
    end = samples.at(-1)!.time
  const x = (t: number) => 36 + ((t - start) / (end - start)) * 290
  const shift = (v: FlightSample) => 36 - v.shift * 16500
  const height = (v: FlightSample) => 191 - (v.altitude - 200) * 0.102
  const current = samples[index]
  const paths = useMemo(
    () =>
      [shift, height].map((y) =>
        samples
          .map((v, i) => (i === 0 ? 'M' : 'L') + x(v.time).toFixed(2) + ' ' + y(v).toFixed(2))
          .join(''),
      ),
    [samples],
  )
  return (
    <figure className="mvn-profile">
      <div>
        <span>固定姿态后的方位差</span>
        <b>{signed(current.shift, 6)}°</b>
      </div>
      <svg
        viewBox="0 0 338 218"
        role="img"
        aria-label="横轴为相对转向时刻的秒数。上图表示固定姿态和实际姿态的方位差，单位为千分之一度。下图表示相对火星参考球面的几何高度，单位为千米。"
        onClick={(e) => {
          const rect = e.currentTarget.getBoundingClientRect()
          const position = (((e.clientX - rect.left) / rect.width) * 338 - 36) / 290
          choose(closest(rows, start + (end - start) * position))
        }}
      >
        <g className="mvn-axis">
          {[
            [-2, 69],
            [-1, 52.5],
            [0, 36],
            [1, 19.5],
            [200, 191],
            [500, 160.4],
            [800, 129.8],
          ].map(([v, y]) => (
            <g key={v}>
              <path
                d={'M36 ' + y + ' H326'}
                stroke={v === 0 ? '#8a9da7' : '#ccd8dd'}
                strokeDasharray={v === 0 ? '' : '3 3'}
              />
              {v !== -1 && (
                <text x="30" y={y + 4} textAnchor="end">
                  {v}
                </text>
              )}
            </g>
          ))}
          {[-300, 0, 165, 400].map((t) => (
            <g key={t} transform={'translate(' + x(t * 1000) + ' 0)'}>
              <path
                d="M0 9 V91 M0 129 V194"
                stroke={t === 0 ? '#839ca0' : '#ccd8dd'}
                strokeDasharray="3 3"
              />
              <text y="211" textAnchor="middle">
                {t > 0 ? '+' : ''}
                {t}s
              </text>
            </g>
          ))}
          <text x="36" y="112">
            相对球面高度
          </text>
          <text x="326" y="112" textAnchor="end" fill="#8d461f" fontWeight="700">
            {current.altitude.toFixed(1)} km
          </text>
          <text x="36" y="10" fontSize="12">
            ×10⁻³ °
          </text>
        </g>
        {paths.map((d, i) => (
          <g key={d[0] + i} stroke={i === 0 ? '#10696e' : '#aa5422'}>
            <path d={d} strokeWidth="1.6" strokeLinejoin="round" fill="none" />
            <path
              d={
                i === 0
                  ? 'M' + x(current.time) + ' 10 V90'
                  : 'M' + x(current.time) + ' 129 V194'
              }
              strokeWidth="1.1"
            />
            <circle
              cx={x(current.time)}
              cy={(i === 0 ? shift : height)(current)}
              r="3.8"
              fill="#fff"
              strokeWidth="2"
            />
          </g>
        ))}
      </svg>
      <input
        aria-label="同步调整 MAVEN 姿态和磁场时刻"
        type="range"
        min="1"
        max={samples.length}
        step="1"
        value={index + 1}
        aria-valuetext={
          timeText(current.time) +
          ' UTC，高度 ' +
          current.altitude.toFixed(1) +
          ' 千米，方位差 ' +
          signed(current.shift, 6) +
          ' 度'
        }
        onChange={(e) => choose(Number(e.currentTarget.value) - 1)}
      />
    </figure>
  )
}

function Review({
  data,
  index,
  frame,
  change,
  reconstruction: r,
}: { reconstruction: Reconstruction } & Props) {
  const rows = data.measurements
  const samples = useMemo(() => {
    try {
      return flight(r, rows)
    } catch {
      return null
    }
  }, [r, rows])
  if (!samples) return <p role="alert">姿态或时间校验未通过，无法与磁场逐行对照。</p>
  const choose = (i: number) => change({ index: i })
  const sphereEntry = samples.findIndex((s) => s.nadirAngle < s.diskAngle)
  const ellipsoidEntry = samples.findIndex((s) => s.ellipsoidHit)
  const current = samples[index],
    first = samples[0],
    last = samples.at(-1)!
  const peak = samples.reduce(
    (best, s, i) => (Math.abs(s.shift) > Math.abs(samples[best].shift) ? i : best),
    0,
  )
  const { summary } = r
  return (
    <>
      <header className="mvn-top">
        <div>
          <small>
            2021.12.23　/　{timeText(current.time)} UTC　·　第 {index + 1} 条
          </small>
          <h3>把机身固定在 23:07:54.488</h3>
        </div>
        <nav aria-label="MAVEN 姿态样本">
          <button onClick={() => choose(modelSample)} aria-pressed={index === modelSample}>
            模型时刻
          </button>
          <button onClick={() => choose(peak)} aria-pressed={index === peak}>
            方位差最大
          </button>
        </nav>
      </header>
      <p>
        把每条磁场向量转回机体系，再统一用第 356 条的姿态投回
        MSO。与逐条使用飞行姿态相比，方位最多相差{' '}
        <b>{summary.fieldMaxAbsFrozenShiftDeg.toFixed(5)}°</b>。这一段局地磁场的 MSO
        方位范围却有 <b>{summary.fieldSpanDeg.toFixed(2)}°</b>。
      </p>
      <div className="mvn-grid">
        <figure className="mvn-body">
          <WingPlane sample={current} frame={frame} />
          <div role="group" aria-label="同一磁场向量的坐标系" className="mvn-options">
            {(Object.keys(axisLabels) as MavenFrame[]).map((key) => (
              <button
                key={key}
                onClick={() => change({ frame: key })}
                aria-pressed={frame === key}
              >
                {axisLabels[key]}
              </button>
            ))}
          </div>
          <dl>
            {current.field[frame].map((v, i) => (
              <div key={i}>
                <dt>{['Bx', 'By', 'Bz'][i]} · nT</dt>
                <dd>{signed(v, 2)}</dd>
              </div>
            ))}
          </dl>
          <figcaption>
            {frame === 'my'
              ? '仅将主探头测得的向量投到副探头三根轴上。这里没有第二份独立观测。'
              : frame === 'py'
                ? '使用 +Y 侧主探头的名义坐标轴，探头随外翼倾斜 20°。'
                : frame === 'sc'
                  ? '机体 +Y 沿主探头一侧的内翼，+Z 沿固定高增益天线轴。'
                  : '原表使用火星太阳轨道坐标，+X 指向太阳。上图始终按机体轴画方向。'}
          </figcaption>
        </figure>
        <div className="mvn-track">
          <Profile samples={samples} rows={rows} index={index} choose={choose} />
          <dl>
            <div>
              <dt>实测方位</dt>
              <dd>{current.clock.toFixed(5)}°</dd>
            </div>
            <div>
              <dt>固定姿态后</dt>
              <dd>{current.frozen.toFixed(5)}°</dd>
            </div>
            <div>
              <dt>机身转角</dt>
              <dd>{current.drift.toFixed(5)}°</dd>
            </div>
          </dl>
        </div>
      </div>
      <p>
        机身在 MSO 中相对模型时刻的最大转角只有 {summary.maxDriftDeg.toFixed(5)}
        °。与此同时，MAVEN 从约 {Math.round(first.altitude)} 千米降至{' '}
        {Math.round(last.altitude)} 千米。
        <b>太阳风转向引起的时间变化和沿轨道穿过不同磁区的空间变化仍然混在一起。</b> 高度以半径
        3390 千米的球面为零点，未扣除地形。
      </p>
      <details className="mvn-proof">
        <summary>核对原始产品、坐标系和秒级误差</summary>
        <div>
          <div>
            <h3>同一台磁强计，两份坐标产品</h3>
            <p>
              MAG 的 OB 指 +Y 侧主探头。图 2b 的 {samples.length} 条样本逐个按 UTC
              匹配，其单精度三分量与 ss1s 一致。按飞行姿态转入机体系后，本条与 pl1s 磁场向量相差{' '}
              {current.deltaB.toFixed(4)} nT，全段最大 {summary.maxFieldDiffNT.toFixed(4)}{' '}
              nT。原表各分量只保留到 0.01 nT。
            </p>
            <p>
              小数位供比对算法。机身转角是与第 356
              条相比的三维旋转角，方位差是固定姿态减实际姿态的 MSO 平面投影差，两者的定义不同。
            </p>
            <p>
              两只 MAG 固定在外翼上。换到探头轴时遵循 SPICE
              坐标核启用的名义安装角，未把注释里另列的实测安装矩阵当作额外校准。
            </p>
          </div>
          <div>
            <h3>轨道位置还要说明光行时</h3>
            <p>
              本条重算的 MSO 几何位置为 [{current.position.map((n) => n.toFixed(2)).join('，')}]
              千米。与 ss1s 位置相差 {current.geoError.toFixed(2)} 米。改为从 MAVEN
              看火星，作单程光行时修正再把向量反向，差距降至 {current.ltError.toFixed(2)}{' '}
              米。这里只比较计算约定，无法反推团队使用的完整流程。
            </p>
            <p>
              pl1s 的磁场采用机体系，位置却按分列标签给在
              J2000。轨道图统一采用同时刻几何位置。姿态核只用于变换坐标，未重算磁强计的零偏或太阳翼电流干扰。
            </p>
            <nav aria-label="MAVEN 姿轨核查来源">
              <a href={directory}>MAG L2 文件</a>
              <a href="https://doi.org/10.1007/s11214-015-0169-4">仪器论文</a>
              <a href="https://naif.jpl.nasa.gov/pub/naif/MAVEN/kernels/">SPICE 核</a>
            </nav>
          </div>
        </div>
      </details>
      <details className="mvn-proof">
        <summary>同一时刻，天线和紫外光谱仪指向哪里？</summary>
        <div>
          <div>
            <h3>机身朝向地球</h3>
            <p>
              第 {index + 1} 条，{timeText(current.time)} UTC。高增益天线固定在 +Z
              轴，离太阳方向 {current.sunAngle.toFixed(3)}°，离同时刻地心方向仅{' '}
              {current.earthAngle.toFixed(5)}°。
            </p>
            <p>
              假如现在向地心发送信号，单程约需 {current.lightTime.toFixed(2)} 秒。按 SPICE 的
              XCN+S 修正光行时与恒星光行差后，轴线与发射方向相夹 {current.txAngle.toFixed(5)}
              °。这里只核对几何关系，不代表有地面站接收。
            </p>
            <nav>
              <a href="#/vehicles?model=maven&part=antenna">
                查看固定天线
                <ArrowUpRight />
              </a>
            </nav>
          </div>
          <div>
            <h3>另一副支架上的两个开口</h3>
            <p>
              活动载荷平台相对机身的姿态与模型时刻相差 {current.appDrift.toFixed(5)}°。从 MAVEN
              看火星，盘面角半径为 {current.diskAngle.toFixed(3)}°。把它和 IUVS
              两个开口中心轴偏离火星中心的角度比较，就能判断轴线是否穿过盘面。
            </p>
            <dl className="mvn-aim">
              {(
                [
                  ['临边口', current.limbAngle],
                  ['天底口', current.nadirAngle],
                ] as const
              ).map(([name, angle]) => (
                <div key={name}>
                  <dt>{name}</dt>
                  <dd>{angle.toFixed(3)}°</dd>
                  <dd>{angle < current.diskAngle ? '盘面内' : '盘面外'}</dd>
                </div>
              ))}
            </dl>
            <p>
              换成火星参考椭球，天底口中心轴此刻在
              <b>{current.ellipsoidHit ? '盘面内' : '盘面外'}</b>。它在第 {ellipsoidEntry + 1}{' '}
              条才与椭球相交，比 3390 千米参考球晚{' '}
              {((samples[ellipsoidEntry].time - samples[sphereEntry].time) / 1000).toFixed(1)}{' '}
              秒。这里只看固定开口，实际视向还取决于扫描镜。
            </p>
            <nav className="mvn-sample">
              {[sphereEntry - 1, sphereEntry, ellipsoidEntry].map((i) => (
                <button key={i} onClick={() => choose(i)} aria-pressed={i === index}>
                  第 {i + 1} 条
                </button>
              ))}
              <a href="#/vehicles?model=maven&part=iuvs">
                查看双开口
                <ArrowUpRight />
              </a>
            </nav>
          </div>
        </div>
      </details>
      <nav className="mvn-links" aria-label="MAVEN 姿轨资料">
        <a href="#/vehicles?model=maven&part=mag">
          在模型上看双翼探头
          <ArrowUpRight />
        </a>
        <a href={assetUrl(reconstructionPath)} download>
          <Download />
          姿轨表
        </a>
        <a href={assetUrl('/repro/maven_momag.py')} download>
          <Download />
          复算脚本
        </a>
      </nav>
    </>
  )
}

export default function FlightCheck(props: Props) {
  const { data, error, retry } = usePublicData(resource)
  if (data) return <Review reconstruction={data} {...props} />
  return (
    <div role="status" className="mm-flight-status">
      {error ? (
        <button onClick={retry}>姿轨表读取或校验失败，点此重试</button>
      ) : (
        '正在核对 MAVEN 的飞行姿态和轨道位置…'
      )}
    </div>
  )
}
