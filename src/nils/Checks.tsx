import { useMemo } from 'react'
import { ArrowUpRight, Download } from 'lucide-react'
import { assetUrl } from '../assetUrl'
import {
  label,
  corrected,
  differential,
  exposure,
  type Product,
  type Exposure,
} from './archive'
import { folder } from './source'
import { integer, type Controls } from './Spectra'

const paper = 'https://doi.org/10.1038/s43247-025-02399-7'
const instrument = 'https://doi.org/10.1007/s11214-025-01162-w'
const repository = 'https://researchdata.se/en/catalogue/dataset/2024-442/3'
const files = 'https://api.researchdata.se/dataset/2024-442/3/file/documentation/'
const cc = 'https://creativecommons.org/licenses/by-nc-sa/4.0/'
const f = (v: number) =>
  v.toLocaleString('en-US', { maximumFractionDigits: 2, minimumFractionDigits: 2 })

export function Evidence({ p, v, row, result, change }: Controls) {
  const { full, reduced, delta, lower, upper } = result
  const h = full.theta[1],
    limit = upper * 1.14,
    cut = p.a.intervalCutoff
  const x = (s: number) => 34 + (278 * s) / limit,
    y = (d: number) => 142 - Math.min(d, 6) * 20
  const curve = useMemo(() => {
    const ticks = [
      lower,
      h,
      upper,
      ...Array.from({ length: 45 }, (_, i) => (limit * i) / 44),
    ].sort((a, b) => a - b)
    return ticks
      .map((t, i) => (i ? 'L' : 'M') + x(t).toFixed(2) + ' ' + y(result.ratio(t)).toFixed(2))
      .join('')
  }, [result])
  return (
    <section className="ns-evidence">
      <div className="ns-sub">
        <div>
          <small>PROFILE LIKELIHOOD</small>
          <h2>把 H⁻ 固定为零，会差多少？</h2>
        </div>
      </div>
      <p>
        每次固定 H⁻ 的计数后，另外三个分量都重新拟合。泊松偏差从 <b>{full.dev.toFixed(2)}</b>{' '}
        变到 <b>{reduced.dev.toFixed(2)}</b>，增加 <b>{delta.toFixed(2)}</b>。
        {delta <= cut ? '零值仍在当前的近似区间里。' : '零值落在当前的近似区间外。'}
      </p>
      <figure>
        <svg
          className="ns-graph ns-likelihood"
          viewBox="0 0 320 185"
          role="img"
          aria-label={
            'H 负离子计数的轮廓似然偏差。极小值位于 ' +
            h.toFixed(2) +
            '，九成近似区间 ' +
            lower.toFixed(2) +
            ' 至 ' +
            upper.toFixed(2)
          }
        >
          <path d="M34 22V142H312" stroke="#8c9ba0" fill="none" />
          <rect
            x={x(lower)}
            width={x(upper) - x(lower)}
            y={y(cut)}
            height={142 - y(cut)}
            fill="#d7e7e3"
          />
          {[0, cut, 6].map((d) => (
            <g key={d}>
              <text x="30" textAnchor="end" y={y(d) + 3}>
                {d.toFixed(d === cut ? 2 : 0)}
              </text>
              <path
                d={'M34 ' + y(d) + 'H312'}
                stroke={d === cut ? '#b86636' : '#b4c2c4'}
                strokeDasharray={d === cut ? '5 3' : '1 3'}
              />
            </g>
          ))}
          <text x="34" y="11">
            偏差增量
          </text>
          <text x="309" y={y(cut) - 6} textAnchor="end">
            90% 阈值
          </text>
          <path d={curve} stroke="#12595c" strokeWidth="2.1" fill="none" />
          <path d={'M' + x(h) + ' 22V142'} stroke="#497c79" strokeDasharray="3 3" />
          <circle cx={x(h)} cy={142} r="3" fill="#105859" />
          {Array.from({ length: 5 }, (_, i) => (upper * i) / 4).map((n, i) => (
            <text key={i} textAnchor="middle" x={x(n)} y={157}>
              {n.toFixed(1)}
            </text>
          ))}
          <text x="174" textAnchor="middle" y="179">
            固定的 H⁻ 计数
          </text>
        </svg>
        <figcaption>
          曲线最低点 {f(h)} 次，近似 90% 区间{' '}
          <b>
            {f(lower)}–{f(upper)}
          </b>{' '}
          次。纵轴在 6 截断。
        </figcaption>
      </figure>
      <details>
        <summary>怎样理解区间和论文图 6 的差别？</summary>
        <p>
          对 63 道计数建立独立泊松模型。每道均值等于四个响应乘以各自计数后求和。按论文式
          9，以一个自由度的 χ² 第 90 百分位 2.70554
          截取轮廓似然曲线。区间只反映当前模型中的计数波动，靠近非负边界或数据稀疏时覆盖率可能偏离
          90%。
        </p>
        <p>
          论文图 6 在 E25 给出约 40 次和约 28–54 次。本站从第三版 CSV 和响应重算得到 35.58 次和
          23.56–49.85 次。下方单独比较两条电子曲线，检查这项差异能否由曲线形状解释。
        </p>
        <p>
          这里固定仪器响应，不估计标定参数误差。文中式 8
          的检出阈值另需模拟，不能按这条区间曲线判定发现了某种粒子。
        </p>
        <button
          className="ns-jump"
          onClick={() => change({ e: 25, m: 8, noH: false, linear: false })}
        >
          回到图 6 观测行
        </button>
        <a href={paper}>
          原论文图 6 与方法 <ArrowUpRight />
        </a>
      </details>
      {row.e === 25 && (
        <p className="ns-cue">
          同一能档在论文图 6 标为约 40 次，90% 区间约
          28–54。此处使用公开第三版程序中的标定值，重算结果存在差异。
        </p>
      )}
    </section>
  )
}

const timingNames: [Exposure, string][] = [
  ['code', '程序平均'],
  ['steps', '逐方向加权'],
  ['readme', '按说明均摊'],
]
function Aperture({ p, v }: Controls) {
  const { a } = p
  const energy = a.energyEV[v.e]
  const rows = a.nominalDeg.map((angle, i) => ({
    i,
    d: a.directions[i],
    angle,
    current: corrected(energy, angle),
    samples: a.directionSamples[a.directions[i]],
    weight: a.speedGF[i],
  }))
  const x = (q: number) => 54 + -q * 4.68
  return (
    <figure className="ns-aperture">
      <h3>同一能档，八个扫描方向</h3>
      <p>
        质量谱来自八个方向的累加。每条线连接该方向的高能标称角和当前能量下的估计中心，角度相对当地水平面。
      </p>
      <svg
        viewBox="0 0 340 227"
        className="ns-graph ns-angles"
        role="img"
        aria-label={
          energy > 60 ? '按式 20 估算的八个仰角变化' : '低于公式适用范围，只显示八个高能标称角'
        }
      >
        <text x="4" y="12">
          方向
        </text>
        <text x={54} y="12">
          水平
        </text>
        <text x="307" textAnchor="end" y="12">
          向下
        </text>
        {[0, -10, -20, -30, -40, -50].map((k) => (
          <g key={k}>
            <path
              d={'M' + x(k) + ' 20V199'}
              stroke="#b1c3c5"
              strokeDasharray={k ? '2 3' : ''}
            />
            <text x={x(k)} y="216" textAnchor="middle">
              {k}°
            </text>
          </g>
        ))}
        {rows.map(({ i, d, angle, current }) => (
          <g key={d} transform={'translate(0 ' + (31 + i * 22) + ')'}>
            <text x="4" y="3">
              D{label(d)}
            </text>
            <path d="M54 0H306" stroke="#d3ddde" />
            {current !== null && (
              <path
                d={'M' + x(angle) + ' 0H' + x(current)}
                stroke="#b36735"
                strokeWidth="1.9"
              />
            )}
            <circle cx={x(angle)} r="4.3" fill="#f5f7f6" stroke="#346c72" strokeWidth="1.6" />
            {current !== null && <circle cx={x(current)} r="3.5" fill="#9a4a24" />}
          </g>
        ))}
      </svg>
      <figcaption>
        {energy > 60
          ? '空圈为标称角，实点按仪器论文式 20 估算。'
          : '式 20 只适用于 60 eV 以上。此档只显示高能标称角，不外推低能视场。'}
        {energy < 100 ? ' 在 100 eV 以下，视场向地平附近收拢，通量解释尤其依赖模型。' : ''}
      </figcaption>
      <details>
        <summary>查看各方向的几何因子和样本数</summary>
        <table>
          <thead>
            <tr>
              <th>方向</th>
              <th>标称 °</th>
              <th>估计 °</th>
              <th>G₀ × 10⁵</th>
              <th>样本</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ d, angle, current, weight, samples }) => (
              <tr key={d}>
                <th scope="row">D{label(d)}</th>
                <td>{angle.toFixed(1)}</td>
                <td>{current === null ? '—' : current.toFixed(1)}</td>
                <td>{(weight * 1e5).toFixed(3)}</td>
                <td>{samples}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p>
          G₀ 用程序中的速度定义，单位 cm² sr。样本数来自包内
          elev_step.npy，不能还原每个方向的粒子计数。角度估计仅供判读，不修改标定表。
        </p>
      </details>
    </figure>
  )
}
export function Flux(c: Controls) {
  const { p, v, result, change } = c,
    { a } = p
  const stage = exposure(a, v.time),
    energy = a.energyEV[v.e]
  const efficiency = a.startEfficiency[v.e] * a.stopEfficiency[v.e]
  const scale = (n: number) => differential(n, energy, efficiency, stage.acceptance)
  const h = result.full.theta[1]
  return (
    <div className="ns-split ns-flux">
      <section>
        <small>CALIBRATION　/　E{label(v.e)}</small>
        <h2>从计数换到微分通量</h2>
        <p>
          把四分量拟合中的 H⁻ 计数除以仪器的能量、效率和有效曝光。
          {v.noH ? '上图正演示移走 H⁻ 的对照条件，此处仍取完整拟合。' : ''}
          切换对时间的解释，观察同一计数换算出的通量。
        </p>
        <div className="ns-buttons">
          {timingNames.map(([id, name]) => (
            <button key={id} aria-pressed={v.time === id} onClick={() => change({ time: id })}>
              {name}
            </button>
          ))}
        </div>
        <div className="ns-output">
          <span>J(H⁻) · cm⁻² s⁻¹ sr⁻¹ eV⁻¹</span>
          <strong>{f(scale(h))}</strong>
          <p>
            只传播计数区间　{f(scale(result.lower))}–{f(scale(result.upper))}
          </p>
        </div>
        <p>
          {v.time === 'code'
            ? '第三版程序按每个方向平均 171 次扫描、每档 31.25 ms 计算。'
            : v.time === 'steps'
              ? '按包内八个方向的 1,371 项记录加权，假定每项都包含该能档的一次有效读数。'
              : '假设 README 所写的每档 43.3 秒均匀分到八个方向。该值和 172 × 8 × 31.25 ms 得到的 43.0 秒略有差别。'}
          当前合计 <b>{stage.collected.toFixed(5)} s</b>。
        </p>
        <details>
          <summary>展开公式与仪器论文的算例</summary>
          <p className="ns-formula">J = C / (2 E η Σ tᵢG₀ᵢ)</p>
          <dl className="ns-values">
            <div>
              <dt>拟合计数 C</dt>
              <dd>{h.toFixed(4)}</dd>
            </div>
            <div>
              <dt>标定能量 E</dt>
              <dd>{energy.toFixed(6)} eV</dd>
            </div>
            <div>
              <dt>起始效率 × 终止效率</dt>
              <dd>
                {a.startEfficiency[v.e].toFixed(5)} × {a.stopEfficiency[v.e].toFixed(5)}
              </dd>
            </div>
            <div>
              <dt>符合效率 η</dt>
              <dd>{efficiency.toFixed(6)}</dd>
            </div>
            <div>
              <dt>Σ tᵢG₀ᵢ</dt>
              <dd>{stage.acceptance.toExponential(5)} cm² sr s</dd>
            </div>
          </dl>
          <p>
            系数 2 对应仪器论文式 74，从速度定义的几何因子换到能量定义。式 77 给出微分数通量。因
            G₀ 已分方向求和，每项只乘该方向的累积时长。
          </p>
          <p>
            论文第 5.4.1 节另设一组假想数据。单个方向、1,050 eV、42 次、31.25 ms、η = 0.014、G₀
            = 7.84 × 10⁻⁵ cm² sr。代入得{' '}
            {differential(42, 1050, 0.014, 0.03125 * 7.84e-5).toExponential(2)}，符合原例。
          </p>
        </details>
      </section>
      <Aperture {...c} />
    </div>
  )
}

export function Provenance({ p }: { p: Product }) {
  const { a } = p
  return (
    <section className="ns-sources">
      <div>
        <small>SOURCE　/　SND 2024-442 V3</small>
        <h2>计数保留到哪一步？</h2>
        <p>
          2024 年 6 月 2 日 03:01 至 3 日 03:37 UTC
          期间，仪器分段采集。归档时筛选高压正常、朝地平线以下超过 5° 的记录，再合并时间和视向。
          {integer(p.all)} 次符合中有 {integer(p.overflow)} 次进入
          M63。表中无法读出某一分钟或某个方向的事件。
        </p>
        <p>
          电子、氢负离子与氧负离子的响应会重叠。偶然符合描述无关粒子触发相邻起止信号，在这里按均匀分布处理。近零拟合值不能证明该粒子不存在。本文也没有从一个视场推算整个月表的反散射产额。
        </p>
      </div>
      <div className="ns-links">
        <a href="#/vehicles?model=change-6&part=nils">
          在着陆器上找 NILS <ArrowUpRight />
        </a>
        <a href="#/intelligence?read=briefing%2Fchange6-nils-ions">
          对照 8.5 eV 的情报原文 <ArrowUpRight />
        </a>
        <a href="#/intelligence?view=missions&mission=change6-nils">
          追踪三个归档版本 <ArrowUpRight />
        </a>
        <a href={paper}>
          Wieser 等 · 观测论文与图 6 <ArrowUpRight />
        </a>
        <a href={instrument}>
          Canu-Blot 等 · 仪器与标定 <ArrowUpRight />
        </a>
        <a href={repository}>
          瑞典研究数据门户 · 第三版 <ArrowUpRight />
        </a>
      </div>
      <details className="ns-wide">
        <summary>下载数据、标定结果与独立复算脚本</summary>
        <div className="ns-downloads">
          {(
            [
              ['原始归档 CSV', folder + 'nils_exm_matrix_surface.csv', a.matrixSha256],
              ['说明 README', files + 'README.txt', a.readmeSha256],
              ['作者程序 ZIP', files + 'nils_analysis.zip', a.bundleSha256],
              ['条件响应 F64', folder + 'response-v27.bin', a.responseSha256],
              ['标定索引 JSON', folder + 'calibration-v27.json', ''],
              ['独立复算 Python', '/repro/nils_spectrum.py', ''],
            ] as string[][]
          ).map(([label, url, hash]) => (
            <div key={label}>
              <a href={assetUrl(url)} download={url.startsWith('/') ? true : undefined}>
                {label}
                <Download />
              </a>
              {hash && <code>SHA-256　{hash}</code>}
            </div>
          ))}
        </div>
        <p>
          将 CSV、作者程序 ZIP、README.txt 和独立脚本放在同一目录，使用 Python 3.12 以上版本与
          NumPy、SciPy，运行 <code>python nils_spectrum.py --out recomputed</code>
          。脚本核验原件哈希，只读取程序包中的数值。浏览器使用另一套坐标迭代法计算拟合与区间。
        </p>
        <p>
          程序中的 5,000
          个电子响应采样点按飞行时间分箱，氢、氧响应按质量道求值。三张曲线均在保留的 63
          道内归一化。响应文件顺序为能档、物种、质量道，每值占 8 字节，小端双精度。
        </p>
      </details>
      <p className="ns-credit ns-wide">
        数据由 Martin Wieser、Aibing Zhang
        提供，瑞典空间物理研究所与中国科学院国家空间科学中心，2025 年第 3 版。
        <a href="https://doi.org/10.5878/v4sy-3t95">DOI 10.5878/v4sy-3t95</a>。原 CSV
        未改动。本站重算响应、拟合和图表，数据及派生结果沿用 <a href={cc}>CC BY-NC-SA 4.0</a>
        。原标定软件由 R. Canu-Blot 与 M. Wieser 提供，适用{' '}
        <a href="https://www.apache.org/licenses/LICENSE-2.0">Apache 2.0</a>。
      </p>
    </section>
  )
}
