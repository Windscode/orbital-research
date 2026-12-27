import { useMemo } from 'react'
import { ArrowUpRight, Download } from 'lucide-react'
import { assetUrl } from '../assetUrl'
import { publicData, usePublicData } from '../usePublicData'
import { withPaperCurve, label, type PaperCurve } from './archive'
import { compare } from './solver'
import { folder } from './source'
import type { Controls } from './Spectra'

const path = folder + 'figure6-v27.json'
const file = publicData<PaperCurve>(path)
function Sensitivity({ p, v, change, curve }: { curve: PaperCurve } & Controls) {
  const row = p.data[25],
    n = v.prefix
  const sample = useMemo(() => withPaperCurve(row, curve, n), [row, curve, n])
  const result = useMemo(
    () => compare(sample, p.a.intervalCutoff),
    [sample, p.a.intervalCutoff],
  )
  const ref = row.basis[0],
    adjusted = sample.basis[0]
  const x = (i: number) => 40 + 17.2 * i
  const y = (r: number) => 17 - Math.log10(r) * 35
  function draw(shape: Float64Array) {
    return Array.from(
      { length: 17 },
      (_, i) => (i ? 'L' : 'M') + x(i).toFixed(2) + ' ' + y(shape[i] / shape[1]).toFixed(2),
    ).join('')
  }
  return (
    <section className="ns-split ns-paper">
      <div>
        <small>FIG. 6　/　固定 E25 · 189 eV</small>
        <h2>同一行观测，两条电子曲线</h2>
        <p>
          把论文图 6 的圆点按对数刻度换回整数，{curve.matches} 个非零观测点全部与 E25
          对得上。差异出现在电子曲线的尾部。M08 的高度与 M01 相比，原图约为{' '}
          <b>{((100 * curve.relative[8]) / curve.relative[1]).toFixed(2)}%</b>，第三版程序给出{' '}
          <b>{((100 * ref[8]) / ref[1]).toFixed(2)}%</b>。
        </p>
        <p>
          只调整电子响应前一段的相对形状，保持这段的总概率不变。其余道和另三个分量的响应沿用第三版。这里的试验始终使用
          E25，不改变上方所选的能量档。
        </p>
        <div className="ns-buttons">
          {[
            [0, '第三版'],
            [10, '前 10 道'],
            [17, '前 17 道'],
          ].map(([q, t]) => (
            <button
              key={q}
              aria-pressed={n === q}
              onClick={() => change({ prefix: Number(q) })}
            >
              {t}
            </button>
          ))}
        </div>
        <label htmlFor="ns-prefix">
          按图调整的范围 <b>{n ? 'M00–M' + label(n - 1) : '不替换'}</b>
        </label>
        <input
          id="ns-prefix"
          type="range"
          min="0"
          max="17"
          value={n}
          onChange={(ev) => change({ prefix: +ev.target.value })}
          aria-valuetext={n ? '从 M00 起的 ' + n + ' 道' : '不替换'}
        />
        <div className="ns-readout" aria-live="polite">
          <div>
            H⁻ 拟合计数 <strong>{result.full.theta[1].toFixed(2)}</strong>
          </div>
          <div>
            近似 90% 区间{' '}
            <b>
              {result.lower.toFixed(2)}–{result.upper.toFixed(2)}
            </b>
          </div>
        </div>
      </div>
      <figure>
        <div className="ns-figure-key">
          <span>第三版</span>
          <span>当前试验</span>
        </div>
        <svg
          className="ns-graph"
          viewBox="0 0 338 209"
          role="img"
          aria-label={
            '电子响应相对 M01 的高度，横轴为前 17 个质量道。当前相对尾部高度为 ' +
            ((100 * adjusted[8]) / adjusted[1]).toFixed(2) +
            '%'
          }
        >
          {n > 0 && <rect x="32" y="9" width={n * 17.2} height="157" fill="#f6e8d9" />}
          {[1, 0.1, 0.01, 0.001, 0.0001].map((k) => (
            <g key={k}>
              <text x="31" textAnchor="end" y={y(k) + 3}>
                {+(100 * k).toFixed(2)}%
              </text>
              <path d={'M34 ' + y(k) + 'H324'} stroke="#acbfc4" strokeDasharray="2 2" />
            </g>
          ))}
          <path d={draw(ref)} stroke="#146469" strokeWidth="2.2" fill="none" />
          <path
            d={draw(adjusted)}
            stroke="#a85524"
            strokeWidth="2"
            strokeDasharray="4 3"
            fill="none"
          />
          {[0, 2, 4, 6, 8, 10, 12, 14, 16].map((i) => (
            <text key={i} x={x(i)} y="180" textAnchor="middle">
              {i}
            </text>
          ))}
          {[1, 8].map((i) => (
            <circle key={i} cx={x(i)} cy={y(adjusted[i] / adjusted[1])} r="3" fill="#a85524" />
          ))}
          <text x="178" y="201" textAnchor="middle">
            质量道 M　·　相对 M01 的电子响应
          </text>
        </svg>
        <figcaption>
          替换到 M16 后，H⁻ 估计达到 40.01 次，接近论文的约 40
          次。这个对照说明电子响应足以影响氢的估计。图上读数不能还原作者所用的完整标定文件。
        </figcaption>
        <details>
          <summary>如何从论文矢量图复核？</summary>
          <p>
            图 6
            横轴是等距质量道，纵轴是十进对数。用五个主刻度定位纵轴，圆点中心换算为计数后与最近整数的最大偏离为{' '}
            {curve.largestRoundingError} 次。电子虚线只取前 17
            个连续道中心，此后的道中心不再一一保留为顶点。
          </p>
          <p>
            Wieser 等，2025，图 6。按{' '}
            <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>{' '}
            读取数值并归一化，本站自行作图。源文件 SHA-256 为 <code>{curve.pdfSha256}</code>。
          </p>
          <a href={curve.source + '#page=6'}>
            论文第 6 页 <ArrowUpRight />
          </a>
          <a href={assetUrl(path)} download>
            相对读数 JSON <Download />
          </a>
          <a href={assetUrl('/repro/nils_figure6.py')} download>
            读图脚本 <Download />
          </a>
        </details>
      </figure>
    </section>
  )
}
export function PaperStudy(c: Controls) {
  const { data, error, retry } = usePublicData(file)
  return data ? (
    <Sensitivity {...c} curve={data} />
  ) : (
    <div role="status">
      {error ? <button onClick={retry}>重新读取图 6 数值</button> : '读取图 6 对照…'}
    </div>
  )
}
