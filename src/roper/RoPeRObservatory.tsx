import { useEffect, useMemo, useState } from 'react'
import { ArrowLeft, ArrowUpRight, Check, Copy, Download, RotateCcw } from 'lucide-react'
import { assetUrl } from '../assetUrl'
import { onAddress } from '../research/routes'
import { usePublicData } from '../usePublicData'
import { type Radar, type Sol, file, referenceBin } from './archive'
import { Radargram, type Controls } from './Radargram'
import { Processing } from './Processing'
import { product, folder, catalogFile } from './source'
import { type View, preset, readRadar, radarAddress } from './view'
import { stack, transform } from './signal'
import './roper.css'

const views: [Sol, string, string][] = [
  [288, '2022.03.05', '22.00'],
  [94, '2021.08.18', '18.59'],
]
function Sources({ p }: { p: Radar }) {
  const { sections, source, reference, catalog } = p.meta
  const sums = catalog.reduce((s, r) => s.map((v, k) => v + r[k]), [0, 0, 0, 0, 0, 0])
  return (
    <section className="rp-source">
      <small>原始记录与复算</small>
      <h2>保留每道的原记录号</h2>
      <div className="rp-proof">
        <div>
          <p>
            逐一核对 109 个 2C 文件与相应的 2CL 标签。共 {sums[1]} 道，按工作模式跳过 {sums[2]}{' '}
            道自检，余 {sums[1] - sums[2]} 道。另有 {sums[3]} 道质量标记非零，未纳入此次统计。
          </p>
          <p>
            对其余 {sums[4] + sums[5]} 道复算相对 Sol 22 首道的互相关。{sums[4]} 道保持原位置，
            {sums[5]} 道需向右移一个样点。两条选段都在原记录 1 和 65 处自检。记录 64 和 66
            之间约半米的区间里没有补造一道。
          </p>
        </div>
        <div>
          <p>
            2C 数据已经脉冲压缩、升采样并搬移载频。这里只取实部，每道减去全部 6000
            点的均值。图中没有做全程插值、地形校正或偏移成像。
          </p>
          <p>
            网页从归一实部前 768 点复算滤波，图中保留索引 85 至
            564。完整记录用于检验截短误差。亮带还可能来自多次反射和残余噪声，无法据此独自确认地下水冰。
          </p>
        </div>
      </div>
      <div className="rp-crosslinks">
        <a href="#/vehicles?model=zhurong&part=roper">
          放大车头的两根低频天线
          <ArrowUpRight />
        </a>
        <a href="#/research?view=sharad">
          对照轨道雷达 SHARAD
          <ArrowUpRight />
        </a>
        <a href="https://doi.org/10.1038/s41597-026-07034-4">
          低频雷达处理论文 · 图 2 与图 5<ArrowUpRight />
        </a>
        <a href="https://www.mdpi.com/2072-4292/15/4/966">
          从接收信号到 2C 资料
          <ArrowUpRight />
        </a>
      </div>
      <details className="rp-files">
        <summary>数据、文件校验与 Python 复算</summary>
        <p>
          从 <a href={'https://doi.org/' + source.doi}>Figshare 第 1 版</a> 下载约 254 MB
          的原归档。安装 NumPy 并确保可用 bsdtar 或 Windows tar。把脚本和原件放在同一目录，使用
          Python 3.10 或更高版本运行。
        </p>
        <code>python roper.py "RoPeR_CH1 Codes.rar" --output check</code>
        <p>
          脚本先核验整包 SHA-256，再读取 2C 与 2CL。原始回波和 MATLAB
          源码保留在发布者归档。下面的二进制文件按有效道顺序连续存放小端单精度实数，每道 768
          点，参考道 500 点。
        </p>
        <div className="rp-download">
          {(
            [
              ['独立复算 Python', '/repro/roper.py', ''],
              ['归档索引与坐标 JSON', folder + catalogFile, ''],
              ['Sol 22 参考道', folder + referenceBin, reference.sha256],
              ...views.map(([s]) => [
                'Sol ' + s + ' 归一实部',
                folder + file(s),
                sections[s].sha256,
              ]),
            ] as string[][]
          ).map(([label, url, hash]) => (
            <div key={url}>
              <a href={assetUrl(url)} download>
                {label}
                <Download />
              </a>
              {hash && <code>SHA-256　{hash}</code>}
            </div>
          ))}
        </div>
        <p>当前 2C 原件</p>
        <code>{p.line.name}</code>
        <code>2C　{p.line.dataSha256}</code>
        <code>2CL　{p.line.labelSha256}</code>
        <code>RAR　{source.sha256}</code>
        <p>
          以单位范数、对齐、局部 30 道去背景为基准。当前测线三个时间窗内，网页截短算法与 6000
          点算法的最大相对均方根差约{' '}
          {Math.max(...p.line.check.rmsRatio.flatMap((r) => r.slice(0, 2))).toExponential(2)}
          。它只衡量数值处理的影响。
        </p>
      </details>
      <p className="rp-credit">
        资料来自天问一号地面应用系统 GRAS、中国科学院国家天文台。Jianhui Li 与 Meng Xu 于 2026
        年 4 月 29 日在 Figshare 发布{' '}
        <a href={'https://doi.org/' + source.doi}>RoPeR_CH1 Codes v1</a>
        。本站独立选道、归一、截取波形、比较滤波并绘图，数据与派生数值沿用{' '}
        <a href={source.licence}>CC BY 4.0</a>。
      </p>
    </section>
  )
}

function Experiment({ p, v, change }: Controls) {
  const align = v.aligned && p.line.correction !== 0
  const bank = useMemo(() => transform(p, align), [p, align])
  const wave = useMemo(
    () => stack(p, bank, v.projection, v.background),
    [p, bank, v.projection, v.background],
  )
  return (
    <>
      <Radargram p={p} v={v} change={change} wave={wave} />
      <Processing p={p} v={v} change={change} wave={wave} />
      <Sources p={p} />
    </>
  )
}

function Selected({ v, change }: Omit<Controls, 'p'>) {
  const { data, error, retry } = usePublicData(product[v.sol])
  if (!data || data.line.sol !== v.sol)
    return (
      <div className="rp-wait" role="status">
        {error ? (
          <>
            <span>测线未载入或未通过数据核验。</span>
            <button onClick={retry}>重新读取</button>
          </>
        ) : (
          '正在读取测线并计算互相关…'
        )}
      </div>
    )
  return <Experiment p={data} v={v} change={change} />
}

const active = () => new URLSearchParams(location.hash.split('?')[1]).get('view') === 'roper'
export function RoPeRObservatory() {
  const [v, set] = useState(() => readRadar(location.hash))
  const [copied, show] = useState('')
  const address = new URL(radarAddress(v), location.href).href
  useEffect(
    () =>
      onAddress(() => {
        if (active()) {
          set(readRadar(location.hash))
          show('')
        }
      }),
    [],
  )
  function change(delta: Partial<View>) {
    const next = { ...v, ...delta }
    if (active()) history.replaceState(history.state, '', radarAddress(next, location.hash))
    show('')
    set(next)
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(address)
      show('copied')
    } catch {
      show('manual')
    }
  }
  return (
    <article className="rp-page">
      <nav aria-label="祝融号雷达专题" className="rp-nav">
        <a href="#/research">
          <ArrowLeft /> 研究专题
        </a>
        <span>ZHURONG　／　RoPeR</span>
        <button onClick={() => change(readRadar(''))}>
          <RotateCcw />
          复位
        </button>
        <button onClick={copy}>
          {copied === 'copied' ? (
            <>
              <Check />
              已复制
            </>
          ) : (
            <>
              <Copy />
              复制视图
            </>
          )}
        </button>
      </nav>
      {copied === 'manual' && (
        <input
          aria-label="手动复制视图地址"
          className="rp-copy"
          value={address}
          readOnly
          onFocus={(e) => e.target.select()}
        />
      )}
      <header className="rp-title">
        <div>
          <small>祝融号　／　低频雷达 CH1　·　15–95 MHz</small>
          <h1>同一段火星地下回波，滤波会改变什么？</h1>
          <p>
            每前进约 25
            厘米，雷达记下一道回波。把它们沿行驶方向排在一起，再切换论文和代码给出的两组频率拐点，看看同一条亮带的幅值变了多少。
          </p>
        </div>
        <a href="#/vehicles?model=zhurong&part=roper">
          在车上找天线 <ArrowUpRight />
        </a>
      </header>
      <div className="rp-track">
        <div className="rp-tracks" role="group" aria-label="乌托邦平原测线">
          {views.map(([s, date, dist]) => (
            <button key={s} aria-pressed={v.sol === s} onClick={() => change(preset(s))}>
              <b>Sol {s}</b>
              <span>
                {date} · {dist} m
              </span>
            </button>
          ))}
        </div>
        <span>乌托邦平原　/　2C 实部</span>
      </div>
      <Selected v={v} change={change} />
    </article>
  )
}
export default RoPeRObservatory
