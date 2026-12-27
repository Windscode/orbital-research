import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, ArrowUpRight, Box, Download, RotateCcw } from 'lucide-react'
import AssetDownload from '../AssetDownload'
import { assetUrl } from '../assetUrl'
import { BenchActions } from '../relay/BenchControls'
import { publicData, usePublicData } from '../usePublicData'
import { analyzePolar, type PolarData } from './burst'
import {
  initial,
  normalize,
  polarHash,
  readPolar,
  short,
  type Adjust,
} from './settings'
import { integrate, polarCsv } from './analysis'
import { PulseChart, type PolarContext } from './PulseChart'
import { Timing } from './Timing'
import { Spectrum } from './Spectrum'
import { Response } from './Response'
import { Azimuth } from './Azimuth'
import './polar.css'

const path = '/data/polar/grb170207a.json'
const fetched = publicData<PolarData>(path)
function read() {
  return readPolar(location.hash)
}
const sections = [
  ['curve', '光变'],
  ['timing', '时间窗'],
  ['bands', '能段'],
  ['response', '响应'],
  ['angles', '方位'],
  ['source', '复算'],
]
const instrument = '#/vehicles?model=tiangong-2&part=scintillator'
function Header() {
  return (
    <header className="po-hero">
      <div>
        <a className="po-back" href="#/research">
          <ArrowLeft />
          研究专题
        </a>
        <div className="po-heading">
          <div>GRB 170207A　/　POLAR</div>
          <h1>
            天宫二号记录的
            <br />
            一次伽马暴
          </h1>
          <p>
            2017 年 2 月 7
            日，天极探测器在轨道上捕捉到三段高能辐射。算上最弱的第三段，窗内测得的持续时间几乎翻倍。
          </p>
        </div>
        <a className="po-model" href={instrument}>
          <Box />
          单独查看 1,600 根闪烁棒 <ArrowUpRight />
        </a>
      </div>
      <figure>
        <a href={instrument} aria-label="在三维模型中查看天极探测阵列">
          <img
            alt="5 乘 5 的天极阵列，一角抽出含 64 根闪烁棒的模块"
            src={assetUrl('/images/polar/array.webp')}
            fetchPriority="high"
            width="1600"
            height="1040"
          />
        </a>
        <figcaption>
          <b>25 × 64</b>　探测阵列 · 移除封装，拉开间距示意
        </figcaption>
      </figure>
    </header>
  )
}
function Sources({ data, s, result, adjust }: PolarContext) {
  return (
    <section id="po-source" className="po-chapter po-source">
      <header className="po-lead">
        <span>05　/　复算</span>
        <h2>回到事件表</h2>
        <p>
          合作组的 ROOT 表已有 {short(data.audit.rows, 0)}{' '}
          次经清理和标定的触发。去掉相对时间 [−100, 145) 秒以外的{' '}
          {short(data.audit.outsideTime, 0)} 次，再去掉能量不在 [10, 750) keV
          内的 {data.audit.outsideBand} 次，余下 {short(data.audit.selected, 0)}{' '}
          次进入本站聚合表。
        </p>
      </header>
      <div className="po-docs">
        <article>
          <h3>两个零点相差 0.33 秒</h3>
          <p>
            这里采用{' '}
            <a
              href="https://gcn.nasa.gov/circulars/20630"
              target="_blank"
              rel="noreferrer"
            >
              Fermi / GBM 通报
            </a>
            与目录 §4.2 的 21:45:03.67 UTC。
            <a
              href="https://gcn.nasa.gov/circulars/20645"
              target="_blank"
              rel="noreferrer"
            >
              POLAR 初报
            </a>
            使用 21:45:04.00 UTC，并给出不同能段的初步时长。
          </p>
          <h3>怎样重复这次计算</h3>
          <p>
            下载聚合表和 Python 脚本，放在同一个目录。运行{' '}
            <code>python polar_burst.py --check grb170207a.json</code>{' '}
            可离线校验。脚本也能从归档原件重新筛选和分箱。
          </p>
          <div className="po-files">
            <AssetDownload href={assetUrl(path)}>
              <Download />
              分箱数据 · JSON
            </AssetDownload>
            <AssetDownload href={assetUrl('/repro/polar_burst.py')}>
              <Download />
              复算脚本 · Python
            </AssetDownload>
            <a
              href="https://github.com/Windscode/orbital-research/blob/main/docs/POLAR_V26.md"
              target="_blank"
              rel="noreferrer"
            >
              复算报告
              <ArrowUpRight />
            </a>
          </div>
          <p>
            导出的 CSV 包括当前信号窗、全时段光变、六个能段、24
            个方位扇区、无方位组和当前入射道的响应。概率未定义时留空。
          </p>
          <BenchActions
            href={polarHash(s)}
            makeCsv={() => polarCsv(data, s, result)}
            name="POLAR-GRB170207A"
            reset={() => adjust(initial)}
          />
        </article>
        <article>
          <h3>校方产品与归档</h3>
          <p>
            <a href={data.source} target="_blank" rel="noreferrer">
              日内瓦大学产品目录
            </a>{' '}
            和{' '}
            <a href={data.readme} target="_blank" rel="noreferrer">
              字段说明
            </a>
            。原站访问不稳定，本例采用 2025 年 11
            月的文件存档。另列的偏振响应存档不完整，未用于计算。
          </p>
          {data.products.map((item) => (
            <div className="po-file" key={item.name}>
              <a href={item.url} target="_blank" rel="noreferrer">
                {item.name}
                <ArrowUpRight />
              </a>
              <span>
                {short(item.bytes, 0)} B　
                <a href={item.archive} target="_blank" rel="noreferrer">
                  已核验快照
                </a>
              </span>
            </div>
          ))}
          <p lang="en">
            <a href={data.paper} target="_blank" rel="noreferrer">
              {data.citation}
            </a>
          </p>
          <p lang="en">{data.credit}</p>
        </article>
      </div>
      <nav className="po-related" aria-label="从天极继续研究">
        <a href="#/vehicles?read=vehicle%2Ftiangong-2">
          天宫二号档案
          <ArrowUpRight />
        </a>
        <a href="#/knowledge?read=lesson%2Fradiation-transport">
          辐射输运
          <ArrowUpRight />
        </a>
        <a href="#/knowledge?read=lesson%2Fevent-time-reconstruction">
          事件时间重建
          <ArrowUpRight />
        </a>
        <a href="#/research">
          研究索引
          <ArrowUpRight />
        </a>
      </nav>
    </section>
  )
}
function current() {
  const [p, q] = location.hash.split('?')
  const args = new URLSearchParams(q)
  return (
    p === '#/research' &&
    args.get('view') === 'polar' &&
    !args.has('read') &&
    !args.has('model')
  )
}
function RecordView({ data }: { data: PolarData }) {
  const [s, set] = useState(read)
  const hash = polarHash(s)
  const latest = useRef(0)
  useLayoutEffect(() => {
    if (!current() || location.hash === hash) return
    function save() {
      if (!current()) return
      history.replaceState(history.state, '', hash)
      latest.current = performance.now()
    }
    if (performance.now() - latest.current > 100) {
      save()
      return
    }
    const tm = window.setTimeout(save, 105)
    document.addEventListener('click', save, { capture: true, once: true })
    return () => {
      clearTimeout(tm)
      document.removeEventListener('click', save, true)
    }
  }, [hash])
  useEffect(() => {
    const sync = () => {
      if (current()) set(read())
    }
    window.addEventListener('hashchange', sync)
    window.addEventListener('popstate', sync)
    return () => {
      window.removeEventListener('hashchange', sync)
      window.removeEventListener('popstate', sync)
    }
  }, [])
  const adjust: Adjust = (patch) =>
    set((old) => normalize({ ...old, ...patch }))
  const result = useMemo(
    () => integrate(data, s),
    [data, s.signal, s.before, s.after, s.background, s.step, s.band, s.live],
  )
  const props = { data, s, adjust, result }
  return (
    <article className="po">
      <div className="po-night">
        <div className="po-width">
          <Header />
          <nav className="po-jump" aria-label="天极研究章节">
            <span>零点　21:45:03.67 UTC</span>
            <div>
              {sections.map(([id, name]) => (
                <button
                  key={id}
                  onClick={() =>
                    document
                      .getElementById('po-' + id)
                      ?.scrollIntoView({ block: 'start' })
                  }
                >
                  {name}
                </button>
              ))}
            </div>
          </nav>
          <PulseChart {...props} />
        </div>
      </div>
      <div className="po-width">
        <Timing {...props} />
        <Spectrum {...props} />
        <Response {...props} />
        <Azimuth {...props} />
        <Sources {...props} />
      </div>
    </article>
  )
}
export default function PolarStudy() {
  const { data, error, retry } = usePublicData(fetched)
  const valid = useMemo(() => {
    if (!data) return false
    try {
      analyzePolar(data)
      return true
    } catch {
      return false
    }
  }, [data])
  if (!valid || !data)
    return (
      <section className="po-load">
        <p role="status">
          {data || error
            ? '未能读取完整的 POLAR 数据。'
            : '正在载入天极的触发记录与能量响应…'}
        </p>
        {error && (
          <button onClick={retry}>
            <RotateCcw />
            重新载入
          </button>
        )}
        {!error && data && (
          <button onClick={() => location.reload()}>
            <RotateCcw />
            刷新页面
          </button>
        )}
      </section>
    )
  return <RecordView data={data} />
}
