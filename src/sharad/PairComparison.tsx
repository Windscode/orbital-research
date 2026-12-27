import { memo, useMemo, useState } from 'react'
import { ArrowUpRight, Download } from 'lucide-react'
import type { RadarStudy, RadarTrace } from './radar'
import { summarize, transcript } from './roll'
import type { Span, Comparator, FlightRecord } from './roll'
import {
  file,
  cursor,
  signed,
  latitude,
  longitude,
  saveCsv,
  remote,
  pick,
} from './traceFormat'

type Props = {
  study: RadarStudy
  f: FlightRecord
  rows: RadarTrace[]
  position: number
  select: (i: number) => void
}
const keyRef = { zero: '接近 0°', moderate: '约 28°' }
const y = (db: number) => 202 - db * 5.2
const Tracks = memo(function Tracks({
  rows,
  against,
}: {
  rows: RadarTrace[]
  against: Comparator
}) {
  const line = (ref: boolean) => {
    let prior = ''
    return rows
      .map((r, i) => {
        const p = ref ? r[against] : r
        if (!p) return ''
        const id = ref ? r[against]!.id : 'vlr',
          cmd = prior === id ? 'L' : 'M'
        prior = id
        return (
          cmd +
          (((i + 0.5) * 1050) / rows.length).toFixed(2) +
          ' ' +
          y(p.smoothDb).toFixed(2)
        )
      })
      .join('')
  }
  return (
    <svg aria-hidden="true" viewBox="0 0 1050 210" preserveAspectRatio="none">
      {[0, 10, 20, 30].map((v) => (
        <path
          key={v}
          stroke="#afbac0"
          strokeDasharray="2 4"
          d={'M0 ' + y(v) + 'h1050'}
        />
      ))}
      <path d={line(false)} fill="none" stroke="#bb4319" strokeWidth="2" />
      <path d={line(true)} fill="none" stroke="#22659a" strokeWidth="1.8" />
    </svg>
  )
})
function Histogram({ study, item }: { study: RadarStudy; item: RadarTrace }) {
  const [round, change] = useState(false)
  const h = study.histogram,
    f = study.noiseOffset + (round ? 1 : 0)
  const v = round ? h.roundedUp : h.optimized,
    n = round ? h.predicted267 : h.predicted
  const { sensitivity: s, comparisons: c } = study
  return (
    <details className="vlr-method">
      <summary>信号与噪声相隔 10 μs，应该移动几行？</summary>
      <div>
        <p>
          一次采样对应 {study.stepUs} μs。论文附录建议向上取 10 μs
          处的噪声，换算成 {(10 / study.stepUs).toFixed(3)}{' '}
          行，没有整数解。下面用同一批数据分别试两种取法。
        </p>
        <div className="vlr-buttons">
          {[false, true].map((k) => (
            <button
              key={String(k)}
              aria-pressed={k === round}
              onClick={() => change(k)}
            >
              {study.noiseOffset + (k ? 1 : 0)} 行 ·{' '}
              {((study.noiseOffset + (k ? 1 : 0)) * study.stepUs).toFixed(4)} μs
            </button>
          ))}
        </div>
        <div className="vlr-table-wrap">
          <table>
            <caption>第 7858301 景 · 先逐迹换算为 dB，再求算术平均</caption>
            <thead>
              <tr>
                <th>取信号的位置</th>
                <th>信号</th>
                <th>噪声</th>
                <th>信噪比</th>
              </tr>
            </thead>
            <tbody>
              {[n, v].map((x, i) => (
                <tr key={i}>
                  <th>{i ? '天底 ±3 格的峰' : '天底预测行'}</th>
                  <td>{x.signalDb.toFixed(2)}</td>
                  <td>{x.noiseDb.toFixed(2)}</td>
                  <td>{x.localDb.toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p>
          取 {f} 行，VLR1 比接近 0° 的轨段高{' '}
          <strong>{(round ? s.zero267Db : c.zero.gainDb).toFixed(4)} dB</strong>
          ，比约 28° 的轨段高{' '}
          <strong>
            {(round ? s.moderate267Db : c.moderate.gainDb).toFixed(4)} dB
          </strong>
          。取 {study.noiseOffset} 行能按两位小数复现
          <a
            href={remote.preprint + '#page=19'}
            target="_blank"
            rel="noreferrer"
          >
            图 A1
          </a>
          的六个均值。这是本站根据结果选择的约定，未见作者代码确认。
        </p>
        <p>
          上面的配对曲线采用论文图 4
          的另一种噪声口径。先在每景内平均线性噪声功率，再对每个峰与均值的比值取
          10 log₁₀。以默认的 {study.noiseOffset} 行为例，第 {item.index + 1}{' '}
          迹用本迹噪声 {item.noise.toExponential(5)} 得{' '}
          {item.localDb.toFixed(3)} dB，改用全景平均噪声{' '}
          {study.meanNoise.toExponential(5)} 得 {item.trackDb.toFixed(3)}{' '}
          dB。后者沿迹做 {study.smoothingWindow} 点居中平均，读数为{' '}
          {item.smoothDb.toFixed(3)} dB。
        </p>
      </div>
    </details>
  )
}

export default function PairComparison({
  study,
  rows,
  f,
  position,
  select,
}: Props) {
  const [against, comparison] = useState<Comparator>('zero')
  const [span, scope] = useState<Span>('whole')
  const [images, display] = useState(false)
  const ref = study.comparisons[against]
  const current = rows[position],
    match = current[against]
  const point = span === 'local' ? position : 0
  const region = useMemo(
    () => summarize(rows, against, span, point),
    [rows, against, span, point],
  )
  const band = (i: number) => (100 * i) / rows.length + '%'
  const markers = cursor(position, rows.length)
  const data = study.preview
  const width = (db: number) => y(db) / 2.1 + '%'
  return (
    <section className="vlr-pairs vlr-width" id="vlr-pairs">
      <div className="vlr-section-title">
        <div>
          <span>02 / 六次过境</span>
          <h2>多出的 {study.paperGainDb} dB</h2>
        </div>
        <p>
          <a href={remote.paper} rel="noreferrer" target="_blank">
            Putzig 等人
          </a>
          在图 4 报告，相比接近 0° 的观测，地表信噪比平均提高了约{' '}
          {study.paperGainDb}{' '}
          dB。把这次翻滚和另外五次过境的重合部分配对，可以检查这个差值对选段有多敏感。
        </p>
      </div>
      <div className="vlr-toolbar">
        <div className="vlr-buttons" role="group" aria-label="选择对照轨道">
          {(['zero', 'moderate'] as const).map((id) => (
            <button
              key={id}
              aria-pressed={against === id}
              onClick={() => comparison(id)}
            >
              {keyRef[id]}
            </button>
          ))}
        </div>
        <div className="vlr-buttons" role="group" aria-label="选择比较范围">
          {(
            [
              ['whole', '全部配对'],
              ['common', '三组共有'],
              ['local', '附近 201 迹'],
            ] as const
          ).map(([id, name]) => (
            <button
              key={id}
              aria-pressed={span === id}
              onClick={() => scope(id)}
            >
              {name}
            </button>
          ))}
        </div>
      </div>
      <div className="vlr-result">
        <div>
          <span>平均信噪比之差</span>
          <strong>{region ? signed(region.gain) + ' dB' : '无配对'}</strong>
        </div>
        {region ? (
          <>
            <p>
              翻滚观测 <b>{region.vlr.toFixed(2)} dB</b>
              <br />
              {keyRef[against]} 对照 <b>{region.reference.toFixed(2)} dB</b>
            </p>
            <p>
              第 {region.start + 1} 至 {region.end + 1} 迹<br />
              {region.count.toLocaleString('en-US')} 对，
              {region.distinct.toLocaleString('en-US')} 个不同参照点
            </p>
            <p>
              足迹间距中位数 <b>{region.median.toFixed(2)} km</b>
              <br />
              最大间距 <b>{region.max.toFixed(2)} km</b>
            </p>
          </>
        ) : (
          <p>
            当前选段没有 {keyRef[against]} 对照。
            <button onClick={() => select(ref.segments.at(-1)!.endIndex)}>
              去最后一个配对点
            </button>
          </p>
        )}
      </div>
      <div className="vlr-signal">
        <div className="vlr-chart-values">
          <span className="vlr-db">翻滚 {current.smoothDb.toFixed(2)} dB</span>
          <span className="vlr-sim">
            {keyRef[against]}{' '}
            {match ? match.smoothDb.toFixed(2) + ' dB' : '无覆盖'}
          </span>
          <span>第 {position + 1} 迹</span>
        </div>
        <div className="vlr-lines">
          {[0, 10, 20, 30].map((v) => (
            <span key={v} style={{ top: width(v) }}>
              {v}
            </span>
          ))}
          {region && (
            <i
              style={{
                left: band(region.start),
                right: band(rows.length - region.end - 1),
              }}
            />
          )}
          <Tracks rows={rows} against={against} />
          <b style={{ left: markers }} />
          <input
            type="range"
            value={position + 1}
            min={1}
            max={rows.length}
            aria-label="选择比较迹号"
            aria-valuetext={
              '第 ' +
              (position + 1) +
              ' 迹，' +
              (match
                ? '信噪比之差 ' +
                  (current.smoothDb - match.smoothDb).toFixed(2) +
                  ' 分贝'
                : '没有对照迹')
            }
            onChange={(e) => select(+e.target.value - 1)}
          />
        </div>
        <div className="vlr-segments">
          {ref.segments.map((s, i) => (
            <button
              key={i}
              aria-label={'定位到对照景 ' + s.id + ' 的第一处配对'}
              title={
                s.id +
                ' · 第 ' +
                (s.startIndex + 1) +
                ' 至 ' +
                (s.endIndex + 1) +
                ' 迹'
              }
              style={{ width: band(s.count) }}
              onClick={() => select(s.startIndex)}
            >
              {s.id}
            </button>
          ))}
        </div>
      </div>
      <div className="vlr-match">
        <p>
          <strong>7858301 · 第 {position + 1} 迹</strong>
          <br />
          {latitude(current.lat)}　{longitude(current.lon)}
        </p>
        {match ? (
          <>
            <p>
              {match.separationKm.toFixed(3)} km 间距
              <br />
              此处相差 {signed(current.smoothDb - match.smoothDb)} dB
            </p>
            <p>
              <strong>
                {match.id} · 第 {match.index + 1} 迹
              </strong>
              <br />
              {latitude(match.lat)}　{longitude(match.lon)}
            </p>
          </>
        ) : (
          <p>本迹超出对照景的纬度范围，未向外推算。</p>
        )}
      </div>
      <div className="vlr-pair-links">
        {data[against] && (
          <button onClick={() => display(!images)} aria-expanded={images}>
            {images ? '收起配对图' : '查看配对雷达图'}
            <ArrowUpRight size={15} />
          </button>
        )}
        <button
          onClick={() => saveCsv(transcript(f, rows), 'SHARAD-7858301-pairs')}
        >
          <Download size={15} />
          下载全部配对 CSV
        </button>
      </div>
      {images && data[against] && (
        <div className="vlr-paired-plates">
          {[
            ['7858301 · 120°', data.radar],
            [keyRef[against] + ' · 最近足迹', data[against]!],
          ].map(([title, image]) => (
            <div
              key={image}
              onClick={(e) =>
                select(
                  pick(
                    e.currentTarget.getBoundingClientRect(),
                    e.clientX,
                    rows.length,
                  ),
                )
              }
            >
              <img
                src={file(image)}
                alt={title + '配对雷达图'}
                width={data.width}
                height={data.height}
              />
              <span>{title}</span>
              <div className="vlr-column" style={{ left: markers }} />
            </div>
          ))}
          <p>
            两图按 VLR1
            迹号对齐，参照景重排到对应的列，空白处没有配对。每景按自己的平均噪声归一化。
          </p>
        </div>
      )}
      <p className="vlr-legend">
        色带为所选样本范围。先在每景内独立计算 {study.smoothingWindow}{' '}
        点居中均值，边缘只取有效迹。再在有纬度重叠的景中按最小球面距离配对。读数受地形、离轨距离、时段与仪器构型共同影响。相邻的平均窗重叠，参照点也可能重复，不能把配对数当成独立样本数。
      </p>
      <Histogram study={study} item={current} />
      <details className="vlr-method">
        <summary>为什么约 28° 的曲线提前结束？</summary>
        <div>
          <p>
            两条接近 28° 的轨道只覆盖了当前观测前{' '}
            {study.sensitivity.commonCount.toLocaleString('en-US')}{' '}
            迹。在这段共同范围里，VLR1 相对 0° 组高{' '}
            {study.sensitivity.commonZeroDb.toFixed(3)} dB，相对 28° 组高{' '}
            {study.sensitivity.commonModerateDb.toFixed(3)}{' '}
            dB。固定范围可以减少因取样地貌不同带来的比较差异。
          </p>
          <p>
            还可以改动平滑边界。如果两边都只接受完整的 201 点窗口，0° 组剩{' '}
            {study.sensitivity.zeroFullWindowCount} 对，相差{' '}
            {study.sensitivity.zeroFullWindowDb.toFixed(3)} dB。28° 组剩{' '}
            {study.sensitivity.moderateFullWindowCount} 对，相差{' '}
            {study.sensitivity.moderateFullWindowDb.toFixed(3)} dB。
          </p>
          <div className="vlr-table-wrap">
            <table>
              <caption>
                每景滚转为文献观测分组，只有 7858301 在本页重建逐时姿态。
              </caption>
              <thead>
                <tr>
                  <th>景号</th>
                  <th>代表角</th>
                  <th>起始 UTC</th>
                  <th>原迹数</th>
                  <th>平均噪声</th>
                </tr>
              </thead>
              <tbody>
                {study.observations.map((o) => (
                  <tr key={o.id}>
                    <th>{o.id}</th>
                    <td>{o.rollDeg}°</td>
                    <td>{o.startUtc.slice(0, 19).replace('T', ' ')}</td>
                    <td>{o.count}</td>
                    <td>{o.meanNoise.toExponential(4)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </details>
    </section>
  )
}
