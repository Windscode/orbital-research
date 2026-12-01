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
import './recovery-home.css'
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

const checkpoints = [
  {
    date: '07.23',
    id: 'radar',
    label: '雷达回波',
    detail:
      '阿雷西博与深空网确认了探测器的位置和自旋。此时地面还读不到星上温度。',
  },
  {
    date: '08.08',
    id: 'telemetry',
    label: '遥测解码',
    detail:
      '值班日记记下七组完整遥测。第二天又有两段下传，分别持续约四分钟和五分钟。',
  },
  {
    date: '10.13',
    id: 'image',
    label: '科学影像',
    detail:
      '当夜第一份归档曝光落在 195 Å 通道。随后 40 分钟，EIT 又留下四份全日面图像。',
  },
]
function ObservationCover() {
  const [index, setIndex] = useState(0)
  const selected = checkpoints[index]
  return (
    <div className="recovery-home">
      <header className="recovery-mast">
        <div>
          <span>ORBITAL RESEARCH</span>
          <h1>航天仿真研究手记</h1>
        </div>
        <p>任务档案 · 观测数据 · 工程实验</p>
      </header>
      <section className="recovery-lead">
        <div className="recovery-copy">
          <small>飞行记录　/　1998</small>
          <h2>
            SOHO
            <br />
            <em>失联以后</em>
          </h2>
          <p>
            六月失联，七月被雷达发现。八月，控制室终于收到可读的遥测。到十月，太阳才重新出现在
            EIT 相机的画面里。
          </p>
          <a href="#/research?view=soho">
            翻开任务日志 <ArrowUpRight size={17} />
          </a>
        </div>
        <figure>
          <img
            src={assetUrl('/data/soho-recovery/night-watch.webp')}
            width="630"
            height="386"
            fetchPriority="high"
            alt="SOHO 恢复工作期间的夜班控制室与亮着的监视器"
          />
          <figcaption>
            <b>夜班控制室</b>
            <span>1998 年 9 月 16 至 17 日　SOHO / EIT</span>
          </figcaption>
        </figure>
      </section>
      <div className="recovery-selector">
        <div role="group" aria-label="切换恢复记录">
          {checkpoints.map((c, i) => (
            <button
              key={c.id}
              aria-pressed={i === index}
              onClick={() => setIndex(i)}
            >
              <time>{c.date}</time>
              {c.label}
            </button>
          ))}
        </div>
        <p aria-live="polite">{selected.detail}</p>
        <a href={'#/research?view=soho&stage=' + selected.id}>
          读当班记录 <ArrowUpRight size={16} />
        </a>
      </div>
    </div>
  )
}
const desk = [
  {
    href: '#/vehicles?read=vehicle%2Fvoyager-1',
    label: '飞行器档案 / Voyager 1',
    title: '星际空间里的一段电场记录',
    body: '对照宽带频谱与研究团队标记的谱线，看看怎样区分航天器自身的干扰和周围的等离子体。',
    image: '/data/voyager-pws/voyager-testing.webp',
    alt: '1977 年旅行者探测器在空间模拟设施中进行试验',
    credit: 'NASA / JPL-Caltech · 旅行者地面试验',
    kind: 'voyager',
  },
  {
    href: '#/resources?task=telemetry-packets',
    label: '工具与数据 / CTIM',
    title: '从一包字节读到仪器字段',
    body: '打开 LASP 的实测包流，按任务字典边界读取字段，再比较在轨科学产品给出的两种太阳辐照度。',
    image: '/data/ctim-telemetry/radiometer.webp',
    alt: 'CTIM 任务使用的微型太阳辐射计芯片',
    credit: 'NIST / Nathan Tomlin · 辐射计芯片',
    kind: 'ctim',
  },
  {
    href: '#/project?section=bearing-test',
    label: '个人项目 / AerospaceSimUE',
    title: '销孔钢板在峰值前后',
    body: '在公开试验曲线上找到两次 120 kN，查看相机与试验机测量的位置，再核对有限元求解实际停在哪一步。',
    image: '/data/project-bearing/instrument.webp',
    alt: '钢板销孔试验的加载装置与光学测量区域',
    credit: 'Studer & Taras · 2024 年试验装置',
    kind: 'bearing',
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
      ['空间测光', 'TESS：一颗恒星的 28 个像元', '#/research?view=tess'],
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
        '任务跟踪',
        'Hera 两种相机所见的小行星',
        '#/intelligence?view=missions&mission=hera',
      ],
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
      ['惯量试验', '摆架的六次自由振荡', '#/project?section=swing-inertia'],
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
    'voyager-simulator-1977',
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
