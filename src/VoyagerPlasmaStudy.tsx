import { useEffect, useState } from 'react'
import { assetUrl } from './assetUrl'
import AssetDownload from './AssetDownload'
import {
  catalogDates,
  channelPaper,
  densityFiles,
  electronDensity,
  interferencePaper,
  readCatalog,
  readSpectrum,
  strongestBin,
  waveStem,
} from './voyagerPlasma'
import type { Mark, Spectrum } from './voyagerPlasma'
import './voyager-plasma.css'

const path = (file: string) => assetUrl('/data/voyager-pws/' + file)
const instrument =
  'https://pds.nasa.gov/data/vg1-j-spice-6-spk-v2.0/vg_1501/document/pws/pwsinst.htm'
const densitySource =
  'https://pds-ppi.igpp.ucla.edu/data/voyager-pws-vlism-density/data/'
const stamp = (iso: string) =>
  iso.replace('T', ' ').replace(/(\.\d{3})\d*Z/, '$1')
type Data = { s: Spectrum; catalogs: Mark[][] }
async function fetchData(signal: AbortSignal): Promise<Data> {
  const get = async (name: string) => {
    const res = await fetch(path(name), { signal })
    if (!res.ok) throw Error(name)
    return res
  }
  const [s, ...catalogs] = await Promise.all([
    get('spectrum.json').then((r) => r.json()).then(readSpectrum),
    ...densityFiles.map((name, i) =>
      get(name + '.csv')
        .then((r) => r.text())
        .then(text => readCatalog(text, i)),
    ),
  ] as const)
  return { s, catalogs }
}
function SpectrumWorkbench({ s }: { s: Spectrum }) {
  const [capture, setCapture] = useState(0),
    [mode, setMode] = useState<'average' | 'capture'>('average'),
    [bin, setBin] = useState(41),
    [listening, setListening] = useState(false)
  const row = mode === 'average' ? s.average : s.power[capture]
  const hz = s.bins[bin],
    peak = Math.max(...row),
    level = (p: number) =>
      Math.max(-40, 10 * Math.log10(Math.max(p / peak, 1e-12)))
  const points = row
    .map(
      (power, i) =>
        (40 + (520 * i) / (row.length - 1)).toFixed(1) +
        ',' +
        (16 - 2.2 * level(power)).toFixed(1),
    )
    .join(' ')
  const whole = strongestBin(s.bins, row, 1800, 3240),
    nearLine = strongestBin(s.bins, row, 2484, 2628)
  return (
    <section className="pws-instrument" aria-label="旅行者波形读数">
      <h3>2013 年 4 月 9 日的 46 秒</h3>
      <p>
        每列是一段独立采样，从下到上是 1.80–3.24
        kHz。亮度是相对于整幅图最高谱功率的分贝值。选择一列，再移动频率读针。
      </p>
      <div className="pws-waterfall">
        <div className="pws-axis">
          <span>3.24</span>
          <span>2.52</span>
          <span>1.80 kHz</span>
        </div>
        <div
          className="pws-map"
          onClick={(e) => {
            const rect = e.currentTarget.getBoundingClientRect()
            setCapture(
              Math.min(
                154,
                Math.max(
                  0,
                  Math.floor((155 * (e.clientX - rect.left)) / rect.width),
                ),
              ),
            )
            setBin(
              Math.max(
                0,
                Math.min(
                  80,
                  Math.floor((1 - (e.clientY - rect.top) / rect.height) * 81),
                ),
              ),
            )
            setMode('capture')
          }}
        >
          <img
            src={path('wave-spectrum.png')}
            width="930"
            height="486"
            alt="155 段波形的频谱，约 2.4 kHz 与 2.54 kHz 附近出现两条平行亮带"
          />
          <i style={{ left: (100 * (capture + 0.5)) / 155 + '%' }} />
          <b style={{ bottom: (100 * (bin + 0.5)) / 81 + '%' }} />
        </div>
      </div>
      <div className="pws-scale">
        <span>第 1 段</span>
        <span>
          −40 dB <i /> 0 dB
        </span>
        <span>第 155 段</span>
      </div>
      <div className="pws-controls">
        <label>
          采样段 {capture + 1} / 155
          <input
            aria-label="波形采样段"
            type="range"
            min="0"
            max="154"
            value={capture}
            onChange={(e) => {
              setCapture(Number(e.target.value))
              setMode('capture')
            }}
          />
        </label>
        <label>
          频率读针 {hz} Hz
          <input
            aria-label="频率读针"
            type="range"
            min="0"
            max="80"
            value={bin}
            onChange={(e) => setBin(Number(e.target.value))}
          />
        </label>
      </div>
      <div className="pws-obstime">
        <span>
          探测器采样 <b>{stamp(s.epochs[capture])} UTC</b>
        </span>
        <span>
          地面接收 <b>{stamp(s.receive[capture])} UTC</b>
        </span>
      </div>
      <div className="pws-pills" role="group" aria-label="谱功率范围">
        <button
          aria-pressed={mode === 'average'}
          onClick={() => setMode('average')}
        >
          155 段平均谱
        </button>
        <button
          aria-pressed={mode === 'capture'}
          onClick={() => setMode('capture')}
        >
          第 {capture + 1} 段频谱
        </button>
      </div>
      <svg
        viewBox="0 0 582 128"
        className="pws-spectrum"
        role="img"
        aria-label={
          mode === 'average'
            ? '平均谱功率，已按本曲线最大值归一化'
            : '单段归一化谱功率'
        }
      >
        {[0, -20, -40].map((v) => (
          <g key={v}>
            <line x1="39" x2="560" y1={16 - 2.2 * v} y2={16 - 2.2 * v} />
            <text x="34" y={19 - 2.2 * v} textAnchor="end">
              {v} dB
            </text>
          </g>
        ))}
        <polyline
          points={points}
          fill="none"
          stroke="#ffcd83"
          strokeWidth="2"
        />
        <path
          stroke="#d2edec"
          strokeDasharray="3 3"
          d={'M' + (40 + (520 * bin) / 80) + ' 8v98'}
        />
        {[0, 40, 80].map((i) => (
          <text key={i} x={40 + (520 * i) / 80} y="122" textAnchor="middle">
            {(s.bins[i] / 1000).toFixed(2)} kHz
          </text>
        ))}
      </svg>
      <div className="pws-pills">
        <button onClick={() => setBin(whole)}>取显示频带的最高峰</button>
        <button onClick={() => setBin(nearLine)}>取 2484–2628 Hz 的峰</button>
      </div>
      <dl className="pws-meters">
        <div>
          <dt>读针频率</dt>
          <dd>
            {hz} <small>Hz</small>
          </dd>
        </div>
        <div>
          <dt>相对本曲线峰值</dt>
          <dd>
            {(10 * Math.log10(Math.max(row[bin] / peak, 1e-12))).toFixed(1)}{' '}
            <small>dB</small>
          </dd>
        </div>
        <div>
          <dt>若解释为电子等离子体频率</dt>
          <dd>
            {electronDensity(hz).toFixed(4)} <small>cm⁻³</small>
          </dd>
        </div>
      </dl>
      <p className="pws-interp">
        {hz >= 2358 && hz <= 2430
          ? '读针落在约 2.4 kHz 的已知电源干扰附近。把这一格换算成密度，会把飞行器自身的电信号带入结果。'
          : hz >= 2484 && hz <= 2628
            ? '读针位于本次事件的候选谱带。任务组当天较早的一条记录标在 2538 Hz，密度为 0.079879 cm⁻³。频率对得上，还需核对是否为同一段采样。'
            : '这一格只给出数值换算。谱线的成因需要多段观测、仪器干扰记录和任务组判读支持。'}
      </p>
      <details
        className="pws-listen"
        onToggle={(e) => setListening(e.currentTarget.open)}
      >
        <summary>试听真实采样节奏</summary>
        <p>
          原速 28,800 样本/秒。每段保留原缓冲区前导空位，随后约 55
          毫秒有采样，两次采样起点相隔约 300
          毫秒。空档在试听文件中补静音，振幅随接收机增益而变。
        </p>
        {listening && (
          <audio
            controls
            preload="none"
            src={path('captures.wav')}
            aria-label="按实际采样间隔播放旅行者等离子体波形"
          />
        )}
      </details>
    </section>
  )
}
function DensityLedger({ catalogs }: { catalogs: Mark[][] }) {
  const [craft, setCraft] = useState(0),
    [series, setSeries] = useState('all'),
    [line, setLine] = useState(
      () => catalogs[0].find((r) => r.utc.startsWith(catalogDates[0]))!.line,
    )
  const rows = catalogs[craft].filter(
      (x) => series === 'all' || x.source === series,
    ),
    index = Math.max(
      0,
      rows.findIndex((x) => x.line === line),
    ),
    r = rows[index]
  const switchCraft = (i: number) => {
    setCraft(i)
    setSeries('all')
    setLine(
      catalogs[i].find((x) =>
          x.utc.startsWith(catalogDates[i]),
      )!.line,
    )
  }
  const selectSeries = (value: string) => {
    setSeries(value)
    if (value !== 'all' && r.source !== value)
      setLine(catalogs[craft].find((a) => a.source === value)!.line)
  }
  return (
    <section className="pws-ledger">
      <h3>查阅任务组的密度标记</h3>
      <p>
        旅行者 1 号有 755 行，2 号有 5 行。同一时刻可能有多条判读，选择器保留
        CSV 的行号和原顺序。相邻两行之间没有补点。
      </p>
      <div className="pws-pills" role="group" aria-label="选择航天器">
        {[0, 1].map((i) => (
          <button
            aria-pressed={i === craft}
            key={i}
            onClick={() => switchCraft(i)}
          >
            旅行者 {i + 1} 号
          </button>
        ))}
      </div>
      <label>
        信号类型
        <select value={series} onChange={(e) => selectSeries(e.target.value)}>
          <option value="all">全部记录</option>
          <option value="epo">EPO · 电子等离子体振荡事件</option>
          {craft === 0 && <option value="qtn">QTN · 准热谱线</option>}
        </select>
      </label>
      <label>
        归档记录（{rows.length} 行）
        <select
          value={r.line}
          onChange={(e) => setLine(Number(e.target.value))}
        >
          {rows.map((x) => (
            <option key={x.line} value={x.line}>
              第 {x.line} 行 · {stamp(x.utc)} · {x.frequency} Hz
            </option>
          ))}
        </select>
      </label>
      <div className="pws-pills">
        <button
          disabled={index === 0}
          onClick={() => setLine(rows[index - 1].line)}
        >
          上一行
        </button>
        <button
          disabled={index === rows.length - 1}
          onClick={() => setLine(rows[index + 1].line)}
        >
          下一行
        </button>
      </div>
      <dl className="pws-rows">
        <div>
          <dt>归档标记频率</dt>
          <dd>
            {r.frequency} Hz · {r.source.toUpperCase()}
          </dd>
        </div>
        <div>
          <dt>电子密度与给定范围</dt>
          <dd>
            {r.density} cm⁻³{' '}
            <small>
              （{r.low}–{r.high}）
            </small>
          </dd>
        </div>
        <div>
          <dt>日心距离</dt>
          <dd>{r.radius === null ? '该行缺测' : r.radius + ' AU'}</dd>
        </div>
        <div>
          <dt>磁场强度</dt>
          <dd>{r.b === null ? '该行缺测' : r.b + ' nT'}</dd>
        </div>
      </dl>
      <p>
        {craft === 1 && r.utc.startsWith('2020-06-26')
          ? '这行标记 3110 Hz，若直接换算会得到约 0.120 cm⁻³。研究者利用 1.78 与 3.11 kHz 相邻通道的响应比，将发射频率约束到约 2.65 kHz，因此表列 0.087 cm⁻³。'
          : 'EPO 记录来自振荡事件，QTN 记录用较弱的准热谱线估计密度。上下界沿用作者给出的最小与最大可能值，未赋予统一的置信水平。'}
      </p>
      <a href={channelPaper + '#page=3'} target="_blank" rel="noreferrer">
        Kurth 与 Gurnett · 双通道响应的原始分析
      </a>
    </section>
  )
}
export default function VoyagerPlasmaStudy({
  onPart,
}: {
  onPart: (part: string) => void
}) {
  const [data, setData] = useState<Data>(),
    [failed, setFailed] = useState(false),
    [attempt, setAttempt] = useState(0)
  useEffect(() => {
    const ac = new AbortController()
    setFailed(false)
    fetchData(ac.signal)
      .then((value) => {
        if (!ac.signal.aborted) setData(value)
      })
      .catch(() => {
        if (!ac.signal.aborted) setFailed(true)
      })
    return () => ac.abort()
  }, [attempt])
  return (
    <section className="voyager-pws">
      <h2>旅行者的两条谱线</h2>
      <p>
        2013 年 4 月，旅行者 1
        号在日球层顶外记录到局部等离子体振荡。它用两根互成直角的 10
        米细天线测电势差。这个接收机也会听见航天器自己的电源。
      </p>
      <div className="pws-source-intro">
        <figure>
          <img
            src={path('voyager-testing.webp')}
            loading="lazy"
            alt="旅行者探测器位于 JPL 大型空间模拟舱，工作人员在平台上围绕探测器工作"
          />
          <figcaption>
            1977.04.27 · JPL 空间模拟舱内的旅行者探测器。照片资料未区分 1 号与 2
            号。NASA/JPL-Caltech
          </figcaption>
        </figure>
        <div>
          <h3>从哪一副天线取数</h3>
          <p>
            3.7 米抛物面承担对地通信。PWS 与行星射电仪共用 V
            形电天线，两根元件的差分电压送给接收机。磁强计在另一根长臂上，提供独立的磁场观测。
          </p>
          <div className="pws-pills">
            <button onClick={() => onPart('pws')}>定位双电天线</button>
            <button onClick={() => onPart('mag')}>定位磁强计臂</button>
          </div>
          <a href={instrument} target="_blank" rel="noreferrer">
            Scarf 与 Gurnett · 仪器原文
          </a>
        </div>
      </div>
      {data ? (
        <>
          <SpectrumWorkbench s={data.s} />
          <h3>为什么不能取整幅图中最亮的线</h3>
          <p>
            在 1.80–3.24 kHz 的 155 段平均谱中，最高格为 2394
            Hz。任务组发表的频谱标出约 2.4 kHz 的电源干扰。把查峰区间缩到
            2484–2628 Hz，最高格移至 2538 Hz。两条线在同一份记录中共存。
          </p>
          <p>
            密度表当天的 2538 Hz 记录在 00:07:19.643 UTC。这份 CDF 的首段采样是
            00:17:21.244 UTC，两者相隔 601.601 秒。接收历元在 4 月 25
            日，还包括记录与下传安排。目录和本段独立采样得到相近的频率量级。
          </p>
          <a
            href={interferencePaper + '#page=2'}
            target="_blank"
            rel="noreferrer"
          >
            Gurnett 等（2013）· 图 2，等离子体振荡与电源干扰
          </a>
          <p>
            <a
              href="https://space.physics.uiowa.edu/~dag/publications/2019_PlasmaDensitiesNearAndBeyondTheHeliopauseFromVoyager-Instruments_Nature_Astronomy.pdf#page=2"
              target="_blank"
              rel="noreferrer"
            >
              Gurnett 与 Kurth（2019）· 图 2，2.4 kHz 干扰的频率标注
            </a>
          </p>
          <DensityLedger catalogs={data.catalogs} />
        </>
      ) : (
        <p role="status">
          {failed
            ? '波形或密度表未能读取。'
            : '正在读取 CDF 派生谱与两份密度表…'}
          {failed && (
            <button onClick={() => setAttempt(attempt + 1)}>重新读取</button>
          )}
        </p>
      )}
      <details className="pws-downloads">
        <summary>下载原始档案与复算材料</summary>
        <p>
          每段 CDF 有 1600 个位置，前 16
          项在本文件中均为零，超出有效的奇数编码集合。复算使用后 1584
          项，去均值、乘 Hann 窗，补零到 1600 点，频率格距为 18
          Hz。先求每段功率再平均。自动增益未随波形下传，图只保留相对幅度。
        </p>
        <div>
          {[
            [waveStem + '.cdf', '完整波形 CDF'],
            [waveStem + '.xml', 'CDF 的 PDS4 标签'],
            ...densityFiles.flatMap((name, i) => [
              [name + '.csv', '旅行者 ' + (i + 1) + ' 号密度 CSV'],
              [name + '.lblx', '旅行者 ' + (i + 1) + ' 号列定义'],
            ]),
            ['average-spectrum.csv', '平均谱 CSV'],
            ['captures.wav', '带采样间隔的 WAV'],
            ['reproduce.py', 'Python 复算脚本'],
            ['sources.json', '原件清单与 SHA-256'],
            ['errata.md', '归档勘误'],
          ].map(([file, title]) => (
            <AssetDownload key={file} href={path(file)}>
              {title}
            </AssetDownload>
          ))}
        </div>
        <p>
          在同一目录放入 CDF、原标签、两份 CSV 及标签、勘误和校验清单，安装
          numpy、cdflib、Pillow，执行 <code>python reproduce.py</code>。数据署名
          W. S. Kurth、C. W. Piker、University of Iowa、NASA PDS/PPI。
        </p>
        <p>
          <a
            href="https://pds-ppi.igpp.ucla.edu/data/voyager1-pws-wf/readme.txt"
            target="_blank"
            rel="noreferrer"
          >
            PDS/PPI · 宽带接收器、采样与自动增益说明
          </a>
        </p>
        <a href={densitySource} target="_blank" rel="noreferrer">
          NASA PDS/PPI · VLISM 密度数据 v2.0
        </a>
      </details>
    </section>
  )
}
