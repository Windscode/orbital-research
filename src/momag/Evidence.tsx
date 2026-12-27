import { ArrowUpRight, Download } from 'lucide-react'
import { assetUrl } from '../assetUrl'
import {
  angleText,
  bearing,
  jsonPath,
  propagation,
  referenceNames,
  signed,
  timeText,
  type EventData,
  type Reading,
  type Reference,
  type Pairing,
  type View,
  type Interval,
} from './observations'

type Comparison = {
  current: Reading
  index: number
  source: EventData
  pairing: Pairing
  stats: { rms: number | null; n: number; max: number | null }
  model: Reference
}
const err = (v: number | null) =>
  v === null ? '无可比样本' : v < 1e-6 ? '小于 0.000001°' : v.toFixed(4) + '°'
export function Evidence({ current: r, index, source, pairing, stats, model }: Comparison) {
  const published = source.measurements[index].published
  const nearest = pairing === 'utc'
  const table = [
    { name: '天问一号', s: r.tw, i: r.twIndex, d: 3 },
    { name: 'MAVEN', s: r.mv, i: index, d: 2 },
  ]
  return (
    <details className="mm-evidence">
      <summary>展开第 {index + 1} 条记录，核对三轴分量和坐标变换</summary>
      <div className="mm-math">
        <div>
          <table>
            <caption>MSO 磁场分量 · nT</caption>
            <thead>
              <tr>
                <th scope="col">探测器</th>
                {table.map((t) => (
                  <th scope="col" key={t.name}>
                    {t.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row">附表行号</th>
                {table.map((t) => (
                  <td key={t.name}>{t.i + 1}</td>
                ))}
              </tr>
              {['Bx', 'By', 'Bz'].map((label, i) => (
                <tr key={label}>
                  <th scope="row">{label}</th>
                  {table.map((t) => (
                    <td key={t.name}>{t.s.field ? signed(t.s.field[i], t.d) : '缺测'}</td>
                  ))}
                </tr>
              ))}
              <tr>
                <th scope="row">方位角</th>
                {table.map((t) => (
                  <td key={t.name}>{angleText(t.s.angle, 3)}</td>
                ))}
              </tr>
            </tbody>
          </table>
          <p>
            行号从数据首行算起，表头不计入。原表图 2a、2b 各有 782 个时刻。天问一号有 11
            条三轴缺测，始终按时间找记录，遇空就保留缺口。
          </p>
        </div>
        <div>
          <h3>把太阳风电场方向设为零度</h3>
          <p>
            在火星太阳轨道坐标系 MSO 中，+X 指向太阳，+Z 在图上方，+Y 在右侧。方位角为 atan2(By,
            Bz)，从 +Z 顺时针量取。Bx 不影响这个投影角。
          </p>
          <p>
            若太阳风沿 −X 方向，电场 E = −V × B 就指向天问方位减去 90° 的方向。以 E 为 +Z
            轴，得到随上游磁场转动的 MSE 坐标系。
          </p>
          <dl>
            <div>
              <dt>E 在 MSO 的方位</dt>
              <dd>{angleText(r.tw.angle === null ? null : bearing(r.tw.angle - 90), 3)}</dd>
            </div>
            <div>
              <dt>MAVEN 转入 MSE</dt>
              <dd>{angleText(r.mse, 3)}</dd>
            </div>
            <div>
              <dt>图 2d 的观测列</dt>
              <dd>{angleText(published, 3)}</dd>
            </div>
            <div>
              <dt>{referenceNames[model]}</dt>
              <dd>{angleText(r.reference, 3)}</dd>
            </div>
            <div>
              <dt>观测减参照</dt>
              <dd>{r.residual === null ? '缺测' : signed(r.residual, 3) + '°'}</dd>
            </div>
          </dl>
          <p>
            角度差取 −180° 到 180° 之间的最短有向角。按{nearest ? '最近时刻' : '相同行号'}
            配对，可与图 2d 比较的 {stats.n} 个点中，均方根差{err(stats.rms)}。
          </p>
        </div>
      </div>
    </details>
  )
}

type TimingProps = {
  windows: Record<Reference, Interval | null>
  view: View
  change: (p: Partial<View>) => void
}
export function Timing({ windows, view, change }: TimingProps) {
  const paired = view.pairing === 'utc'
  const corrected = paired && view.corrected
  const selected = windows[view.reference]
  return (
    <section className="mm-timing">
      <small>23:07:45 → 23:10:30　 /　观测下限</small>
      <h2>为什么只能说“至少 165 秒”？</h2>
      <div className="mm-prose">
        <p>
          这 165 秒里，MAVEN
          测到的磁场还在调整。此后航天器逐渐靠近火星，包含和忽略地壳磁场的两条模拟曲线开始分开。局地影响更难排除，单靠观测无法标出恢复结束的时刻。
        </p>
        <p>
          还可以问另一个问题。假设上游磁场已经稳定，局地方向应当是多少？用论文提供的三条曲线作参照，找转向后残差第一次由正回落到零或负值的相邻两点。向上穿过零点不计，缺测两端也不连线。
        </p>
      </div>
      <div className="mm-timeline">
        <div className="mm-bar-header">
          <h3>{paired ? '从转向到首次回落过零' : '同行配对的敏感性试验'}</h3>
          {paired && (
            <label>
              <input
                type="checkbox"
                checked={view.corrected}
                onChange={(e) => change({ corrected: e.target.checked })}
              />
              计入论文传播修正
            </label>
          )}
        </div>
        {(Object.keys(referenceNames) as Reference[]).map((key) => {
          const band = windows[key]
          const value = band
            ? Math.round(band.t1 / 1000) + (corrected ? Math.round(propagation) : 0)
            : null
          return (
            <button
              className="mm-bar"
              key={key}
              aria-pressed={view.reference === key}
              onClick={() => change({ reference: key, ...(band ? { index: band.after } : {}) })}
            >
              <span>{referenceNames[key]}</span>
              <span className="mm-bar-track" aria-hidden="true">
                {value !== null && <i style={{ width: (100 * value) / 300 + '%' }} />}
              </span>
              <strong>{value !== null ? '约 ' + value + ' s' : '未见回落过零'}</strong>
            </button>
          )
        })}
        <p>
          {selected ? (
            <>
              所选曲线的过零区间为{' '}
              <b>
                {timeText(selected.t0)} 至 {timeText(selected.t1)} UTC
              </b>
              ，残差由 {signed(selected.a, 2)}° 变为 {signed(selected.b, 2)}
              °。取后一条记录到整秒，与作者的读数口径一致。
            </>
          ) : (
            <>
              含地壳场的模拟在转向初期向上穿过零点，之后直到本段结束，未见残差由正回到零或负值。
            </>
          )}
        </p>
        <p>
          {paired ? (
            <>
              论文式（3）取火星半径 3390 km。太阳风传播约 2.13 个火星半径，速度取 339
              km/s。磁鞘段约 0.36 个火星半径，速度取 123 km/s。前一段用时减去后一段约为{' '}
              <b>{propagation.toFixed(2)} 秒</b>。
              {corrected
                ? '按论文把约 11 秒加到时间估计，原始时间戳与图中光标不变。'
                : '勾选后以论文的整秒口径加约 11 秒。'}
            </>
          ) : (
            <>
              <b>只改变了天问记录的匹配方式。</b>
              作者给出的三条参照曲线都保持原值。不能用这里的提前或推迟重新估计火星的响应时间。
              <button className="mm-return" onClick={() => change({ pairing: 'utc' })}>
                恢复按最近时刻配对
              </button>
            </>
          )}
        </p>
      </div>
      <p className="mm-caution">
        过零依赖所选参照，方向随后还会起伏。论文中另一个约 168 秒的结果来自 11 月 16
        日的氧离子羽流观测，不能和本次磁场事件合并。
      </p>
    </section>
  )
}

const calibration = ['在轨性能与首次科学观测', '磁强计在轨标定', '磁鞘中的零偏标定']
export function Sources({ data }: { data: EventData }) {
  const original = data.archive.source
  return (
    <section className="mm-sources">
      <small>核查记录　 /　Nature Communications 17, 8727</small>
      <h2>两列方位角，先核对探测器</h2>
      <div className="mm-prose">
        <p>
          用图 2a 和 2b 的磁场分量重算。按上述角度定义，天问一号逐行对应图 2c 的{' '}
          <code>CA_MSO_MVN</code>，MAVEN 对应 <code>CA_MSO_TW1</code>
          。两列与表头给人的预期相反，交叉比较的最大差小于 10⁻¹² 度。
        </p>
        <p>
          本站保留原始表头，按各自的三轴记录重绘。两星各有 781 条记录可以与图 1
          的原表交叉核验。再按最近时刻配对，可复现图 2d 的 771 个有效角和 11
          个缺口。首个天问时刻会匹配到两个 MAVEN 时刻。
        </p>
      </div>
      <details>
        <summary>数据来源、误差和复算文件</summary>
        <div className="mm-prose">
          <div>
            <p>
              林仁桐、周静宜、黄狮勇等，2026 年 8 月 19 日。感谢天问一号 MOMAG 与 MAVEN MAG
              团队。原文及本文所用的 Source Data 按 <a href={original.license}>CC BY 4.0</a>{' '}
              署名。本站选取第一场事件，改用相对毫秒时刻和定点分量，参照曲线保留至百万分之一度，重新绘图。该位数只供数值核查，无法表示仪器精度。
            </p>
            <p>
              作者的绘图脚本使用已经算好的变量。最近时刻配对是可复现表值的一种办法。对图 2c
              列序的核查仅针对下面这份公开文件。
            </p>
            <a href={original.archive}>
              <Download />
              原始附表 ZIP · 1.07 MB
            </a>
            <code className="mm-hash">SHA-256　{original.sha256}</code>
          </div>
          <div className="mm-links">
            <a href={assetUrl('/repro/momag.py')} download>
              <Download />
              Python 复算脚本 · 仅需标准库
            </a>
            <a href={assetUrl(jsonPath)} download>
              <Download />
              本站数据 · 782 行 JSON
            </a>
            <a href="https://doi.org/10.5281/zenodo.21768250">
              作者绘图代码 · Zenodo
              <ArrowUpRight />
            </a>
            <a href="https://space.ustc.edu.cn/dreams/tw1_momag/index.php?language=1&sr=1">
              中国科大 MOMAG 团队资料
              <ArrowUpRight />
            </a>
            {original.methods.map((doi, i) => (
              <a key={doi} href={'https://doi.org/' + doi}>
                {calibration[i]}
                <ArrowUpRight />
              </a>
            ))}
            <a href="https://lasp.colorado.edu/maven/science/instrument-package/mag/">
              MAVEN 双探头与标定
              <ArrowUpRight />
            </a>
          </div>
        </div>
      </details>
      <div className="mm-more">
        <a href={'https://doi.org/' + original.doi}>
          原文图 2 与式（3）
          <ArrowUpRight />
        </a>
        <a href="https://news.whu.edu.cn/info/1015/501507.htm">
          武汉大学团队解读
          <ArrowUpRight />
        </a>
        <a href="#/vehicles?model=tianwen-1&part=momag">
          看 3.19 米伸杆怎样展开
          <ArrowUpRight />
        </a>
        <a href="#/research?view=space-weather">
          继续观察太阳风
          <ArrowUpRight />
        </a>
      </div>
    </section>
  )
}
