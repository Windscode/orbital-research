import { ArrowRight, ArrowUpRight, Bookmark, ChevronDown } from 'lucide-react'
import { assetUrl } from '../assetUrl'
import { guides, byId, readingHref, type Guide } from './guides'
import { entryKey, studyFormat } from './directory'
import { studyRestore } from './routes'
import './reading-guide.css'
type Props = {
  guide: Guide
  change: (g: string) => void
  saved: string[]
  toggle: (id: string) => void
}
const artwork: Record<string, [string, string, string]> = {
  vectors: [
    '/images/fleet-v26/juice.webp',
    'JUICE 的四个电场探针分布在机身外侧。三维模型示意。',
    '轨研 · JUICE 抵达木星前的展开构型',
  ],
  inverse: [
    '/images/thermal-inference/branches.svg',
    '只用合成热控试验第 4 和 6 包的 A 端温度，允许的热导分成两段。',
    '轨研计算 · 热导与功率的可行范围',
  ],
  ephemeris: [
    '/images/oem-v29/segments.svg',
    '两段各五个星历样本。第 150 秒星历段 A 可用，第 180 秒两段共用一个端点。',
    '轨研 · 合成圆轨道的采样和可用区间',
  ],
  pointing: [
    '/images/fleet-v26/change-3.webp',
    '嫦娥三号着陆器及月基望远镜，构型示意。',
    '轨研 · 嫦娥三号构型重建',
  ],
  photometry: [
    '/images/observations-v28/eclipse.svg',
    '2025 年 3 月 14 日 08:55 UTC，从危海看去，地球边缘外仅露出约两成日面。',
    '轨研计算 · LROC / NAIF / LASP',
  ],
  ranging: [
    '/images/fleet-v26/lageos-1.webp',
    '激光测距卫星 LAGEOS-1 的球壳与角反射器阵列',
    '轨研 · LAGEOS-1 构型重建',
  ],
  depth: [
    '/images/fleet-v26/zhurong.webp',
    '祝融号火星车与车体前方的雷达天线',
    '轨研 · 祝融号构型重建',
  ],
  parallax: [
    '/images/fleet-v26/viking-1-lander.webp',
    '维京一号两台扫描相机的相对位置',
    '轨研 · 维京一号构型重建',
  ],
  response: [
    '/data/mars-seis/pia23177.webp',
    '火星地表的 SEIS 防风隔热罩',
    'NASA / JPL-Caltech',
  ],
  power: [
    '/images/fleet-v26/mir.webp',
    '和平号与太阳翼的部署外形',
    '轨研 · 1996 年构型重建',
  ],
  pixels: [
    '/images/bennu-v24/samcam-070.webp',
    '采样头与夜莺地表的碎石',
    'NASA / Goddard / University of Arizona',
  ],
  navigation: [
    '/images/saturn-v25/jewel-small.webp',
    '卡西尼在土星环附近拍摄的土星',
    'NASA / JPL-Caltech / SSI / Cornell',
  ],
  signal: [
    '/images/polar/array.webp',
    '天极的闪烁体阵列',
    '轨研 · 按公开尺寸重建',
  ],
  inertia: [
    '/data/project-swing/specimen.webp',
    '惯量试验的红色试件',
    'Gabl 等 · University of Edinburgh / CC BY 4.0',
  ],
  telemetry: [
    '/data/ctim-telemetry/radiometer.webp',
    'CTIM 辐射计芯片',
    'Nathan Tomlin / NIST',
  ],
  thermal: [
    '/data/project-board-thermal/probe-layout.webp',
    'AcubeSAT 板卡上的测点',
    'SpaceDot / AcubeSAT · 轨研标注',
  ],
}
export default function ReadingGuide({
  guide: g,
  change,
  saved,
  toggle,
}: Props) {
  const [src, alt, credit] = artwork[g.id]
  const num = (v: number) => String(v + 1).padStart(2, '0')
  return (
    <div className="ri-guides">
      <nav aria-label="选择连读问题">
        <label>
          选择问题 <ChevronDown size={16} />
          <select
            aria-label="选择连读问题"
            value={g.id}
            onChange={(e) => change(e.target.value)}
          >
            {guides.map((q, i) => (
              <option key={q.id} value={q.id}>
                {num(i)}　{q.title}
              </option>
            ))}
          </select>
        </label>
        {guides.map((q, i) => (
          <button
            key={q.id}
            aria-pressed={q.id === g.id}
            onClick={() => change(q.id)}
          >
            <span>{num(i)}</span>
            {q.title}
          </button>
        ))}
      </nav>
      <div className="ri-guide-content">
        <div className="ri-essay">
          <figure>
            <img
              className={
                src.includes('/fleet-v26/') || g.id === 'signal'
                  ? 'is-render'
                  : ''
              }
              src={assetUrl(src)}
              alt={alt}
            />
            <figcaption>{credit}</figcaption>
          </figure>
          <header>
            <span>
              问题 {num(guides.indexOf(g))}　/　{g.title}
            </span>
            <h2>{g.question}</h2>
          </header>
        </div>
        <ol>
          {g.stages.map(([id, name, note], i) => {
            const s = byId.get(id)!,
              key = entryKey(id),
              marked = saved.includes(key)
            return (
              <li key={id} data-index-row={id}>
                <span className="ri-count">{num(i)}</span>
                <div>
                  <h3>{name}</h3>
                  <p>{note}</p>
                  <a href={readingHref(id)} onClick={() => studyRestore(id)}>
                    <span>{studyFormat(s.href)}</span>
                    {s.title}
                    <ArrowUpRight size={16} />
                  </a>
                </div>
                <button
                  className="ri-flag"
                  aria-label={
                    s.title + ' · ' + (marked ? '移出阅读队列' : '加入阅读队列')
                  }
                  title={marked ? '移出阅读队列' : '加入阅读队列'}
                  aria-pressed={marked}
                  onClick={() => toggle(key)}
                >
                  <Bookmark fill={marked ? 'currentColor' : 'none'} size={18} />
                </button>
              </li>
            )
          })}
        </ol>
        <footer>
          <div>
            <strong>读完三篇，再回答一次</strong>
            <p>{g.conclusion}</p>
          </div>
          <a href={g.next.href}>
            {g.next.name}
            <ArrowRight size={17} />
          </a>
        </footer>
      </div>
    </div>
  )
}
