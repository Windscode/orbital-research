import { useState } from 'react'
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Box,
  Database,
  Expand,
  Layers3,
  Search,
} from 'lucide-react'
import './observatory-home.css'
import './field-home.css'
import { assetUrl } from './assetUrl'
import { mediaItems } from './media'
import { useMediaViewer } from './VisualMedia'

const paths = [
  {
    title: '知识与方法',
    description: '按问题找笔记，或沿知识图谱阅读',
    href: '#/knowledge',
    Icon: BookOpen,
  },
  {
    title: '工程工具',
    description: '查询输入、输出和使用实例',
    href: '#/resources',
    Icon: Layers3,
  },
  {
    title: '飞行器档案',
    description: '查构型，拆解三维部件',
    href: '#/vehicles',
    Icon: Box,
  },
  {
    title: '情报来源',
    description: '任务机构、研究论文与数据发布',
    href: '#/intelligence?view=sources',
    Icon: Database,
  },
]

const frames = [
  { cadence: 106241, label: '凌星前', value: '45,876.38' },
  { cadence: 106352, label: '中心附近', value: '45,388.85' },
  { cadence: 106463, label: '凌星后', value: '45,901.97' },
]
function ObservationCover() {
  const [index, setIndex] = useState(1),
    f = frames[index]
  return (
    <div className="field-home-cover">
      <header className="field-mast">
        <div>
          <span>ORBITAL RESEARCH</span>
          <h1>航天仿真研究手记</h1>
        </div>
        <p>任务档案、观测数据与个人仿真实验</p>
      </header>
      <section className="field-feature">
        <div className="field-lead">
          <small>观测手记　/　TESS 空间望远镜</small>
          <h2>
            一颗恒星的
            <br />
            <em>28 个像元</em>
          </h2>
          <p>
            一颗行星从 WASP-18
            星前经过。把相机发回的像元逐个加起来，读出七个多小时里星光的变化。
          </p>
          <a
            className="field-launch"
            href={'#/research?view=tess&cadence=' + f.cadence}
          >
            打开测光台 <ArrowUpRight size={18} />
          </a>
        </div>
        <figure className="field-hardware">
          <img
            src={assetUrl('/data/tess-photometry/tess-deployment.webp')}
            alt="洁净室内，TESS 银色隔热膜覆盖的机身和两侧已展开的太阳能板"
            width="1900"
            height="1267"
            fetchPriority="high"
          />
          <figcaption>
            <b>TESS 地面展开试验</b>
            <span>2018.02.21　肯尼迪航天中心 · NASA / Leif Heimbold</span>
          </figcaption>
        </figure>
      </section>
      <div className="field-strip">
        <img
          src={assetUrl(
            '/data/tess-photometry/' +
              (index === 1 ? 'aperture' : 'aperture-' + f.cadence) +
              '.png',
          )}
          width="72"
          height="72"
          alt={f.label + '的观测帧，28 个带框像元为 SPOC 孔径'}
        />
        <div>
          <span>第二扇区 · 两分钟测光</span>
          <strong>WASP-18</strong>
        </div>
        <div className="field-switch" role="group" aria-label="选取观测帧">
          {frames.map((frame, i) => (
            <button
              key={frame.cadence}
              aria-pressed={i === index}
              onClick={() => setIndex(i)}
            >
              {frame.label}
            </button>
          ))}
        </div>
        <a
          aria-live="polite"
          href={'#/research?view=tess&cadence=' + f.cadence}
        >
          <small>采样 {f.cadence} · SAP</small>
          <b>
            {f.value} <i>e⁻/s</i>
          </b>
        </a>
      </div>
    </div>
  )
}
const desk = [
  {
    href: '#/project?section=swing-inertia',
    label: '个人项目 / AerospaceSimUE',
    title: '用两处支点测摆架的惯量',
    body: '读六次自由振荡的试验表，再打开同一摆架的 CAD。比较换支点和换网格时，重心与转动惯量各自变了多少。',
    image: '/data/project-swing/specimen.webp',
    alt: '置于摆架上的红色六角试件',
    credit: 'Gabl 等 / University of Edinburgh · CC BY 4.0',
    kind: 'rig',
  },
  {
    href: '#/lab?experiment=laser-ranging',
    label: '轨道实验室 / LAGEOS-1',
    title: '三座测站收到的激光回波',
    body: '取出筑波、下里和格林贝尔特的标准点。回到下里的逐发记录，看看一条斜距背后有多少回波。',
    image: '/data/lageos-slr/lageos-1.webp',
    alt: 'LAGEOS-1 球体表面的角反射器',
    credit: 'NASA / MSFC · LAGEOS-1',
    kind: 'slr',
  },
  {
    href: '#/intelligence?view=missions&mission=hera',
    label: '任务追踪 / Hera',
    title: '两种相机所见的小行星',
    body: '对照 Hera 导航相机与热红外仪器的观测，分开读成像日期、发布日和下一次飞近计划。',
    image: '/images/archive/hera-afc-tiri-20261109.webp',
    alt: 'Hera 任务同一观测日的可见光与热红外影像',
    credit: 'ESA / Hera · AFC 与 TIRI',
    kind: 'hera',
  },
]
function ReadingDesk() {
  return (
    <div className="home-fieldnotes">
      {desk.map((item) => (
        <article className={'fieldnote ' + item.kind} key={item.href}>
          <a href={item.href}>
            <figure>
              <img src={assetUrl(item.image)} alt={item.alt} loading="lazy" />
              <figcaption>{item.credit}</figcaption>
            </figure>
            <div className="fieldnote-copy">
              <small>{item.label}</small>
              <h3>{item.title}</h3>
              <p>{item.body}</p>
              <ArrowUpRight size={18} />
            </div>
          </a>
        </article>
      ))}
    </div>
  )
}
const archiveGroups = [
  {
    label: '观测文件',
    items: [
      [
        '太阳与地球',
        '2024 年 5 月的耀斑与地磁暴',
        '#/research?view=space-weather',
      ],
      ['行星地震', 'InSight 的三通道地震记录', '#/resources?task=mars-seis'],
      [
        '地球观测',
        '珠江三角洲的一景漏扫影像',
        '#/research?view=data&case=landsat7',
      ],
      [
        '原始观测',
        'Galileo 木星大气的压力与温度',
        '#/research?view=data&case=galileo-asi',
      ],
    ],
  },
  {
    label: '任务档案',
    items: [
      [
        '火星表面',
        '维京一号最早的两张地面影像',
        '#/vehicles?read=vehicle%2Fviking-1-lander',
      ],
      ['任务通话', '鹰号下降时的五次计算机告警', '#/research?view=apollo11'],
      [
        '彗星影像',
        '在双叶彗核的阴影中寻找菲莱',
        '#/vehicles?read=vehicle%2Frosetta',
      ],
      [
        '光学系统',
        '哈勃维修前后的光路与成像',
        '#/vehicles?read=vehicle%2Fhubble',
      ],
    ],
  },
  {
    label: '轨道实验',
    items: [
      ['光行时间', '旅行者 1 号与一光日的距离', '#/lab?experiment=light-time'],
      [
        '卫星测地',
        '下里的单发回波与标准点',
        '#/lab?experiment=laser-ranging&station=simosato&point=3',
      ],
      ['地面轨迹', '比较轨道与地面轨迹', '#/lab'],
      ['数值积分', '以开普勒解检查步长误差', '#/lab?experiment=numerical'],
    ],
  },
]
function ArchiveShelf() {
  const [active, setActive] = useState(0)
  return (
    <>
      <div className="archive-selector" role="group" aria-label="查找往期研究">
        {archiveGroups.map((g, i) => (
          <button
            key={g.label}
            aria-pressed={active === i}
            onClick={() => setActive(i)}
          >
            {g.label}
          </button>
        ))}
      </div>
      {archiveGroups[active].items.map(([tag, title, href]) => (
        <a className="journal17-row" key={href} href={href}>
          <span>{tag}</span>
          <strong>{title}</strong>
          <ArrowUpRight size={15} />
        </a>
      ))}
    </>
  )
}
export default function HomePage({
  briefings,
  onSearch,
}: {
  briefings: { id: string; date: string; title: string }[]
  onSearch: () => void
}) {
  const openMedia = useMediaViewer()
  const gallery = [
    'tess-ground-test',
    'sdo-may14-flare',
    'viking-lander-components',
  ]
    .map((id) => mediaItems.find((m) => m.id === id))
    .filter((m) => !!m)
  return (
    <div className="home-v16 journal17 observatory-home">
      <ObservationCover />
      <nav className="home16-paths" aria-label="选择研究入口">
        {paths.map(({ title, description, href, Icon }) => (
          <a href={href} key={href}>
            <Icon size={22} strokeWidth={1.4} />
            <div>
              <strong>{title}</strong>
              <span>{description}</span>
            </div>
            <ArrowUpRight size={15} />
          </a>
        ))}
      </nav>
      <section className="journal17-desk">
        <header>
          <h2>从实验记录读起</h2>
          <button onClick={onSearch}>
            <Search size={16} />
            站内检索
          </button>
        </header>
        <ReadingDesk />
      </section>
      <div className="journal17-lower">
        <section>
          <header>
            <h2>研究情报</h2>
            <a href="#/intelligence">
              全部情报 <ArrowRight size={14} />
            </a>
          </header>
          {briefings.map((b) => (
            <a
              className="journal17-row"
              key={b.id}
              href={'#/intelligence?read=briefing%2F' + b.id}
            >
              <time>{b.date.replaceAll('-', '.')}</time>
              <strong>{b.title}</strong>
              <ArrowUpRight size={15} />
            </a>
          ))}
        </section>
        <section>
          <header>
            <h2>往期研究</h2>
            <a href="#/research">
              研究索引 <ArrowRight size={14} />
            </a>
          </header>
          <ArchiveShelf />
        </section>
      </div>
      <section className="home16-images">
        <header className="home16-section-heading">
          <div>
            <h2>任务影像</h2>
          </div>
          <a href="#/images">
            影像图鉴
            <ArrowUpRight size={16} />
          </a>
        </header>
        <div>
          {gallery.map((m) => (
            <button key={m.id} onClick={() => openMedia(m, gallery)}>
              <div>
                <img src={m.src} alt={m.alt} loading="lazy" />
              </div>
              <h3>
                {m.title}
                <Expand size={15} />
              </h3>
              <p>
                {m.credit} · {m.kind}
              </p>
            </button>
          ))}
        </div>
      </section>
    </div>
  )
}
