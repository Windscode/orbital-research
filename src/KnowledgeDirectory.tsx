import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import {
  Bookmark,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Filter,
  Network,
  Search,
  X,
} from 'lucide-react'
import type { KnowledgeGraphData, Lesson } from './types'
import { rankResearchSearch, searchExcerpt } from './researchSearch'
import { lessonImages } from './media'
import { assetUrl } from './assetUrl'
import './knowledge-directory.css'
import './reading-room.css'

const KnowledgeMap = lazy(() => import('./KnowledgeMap'))
const plates = [
  {lesson:'radio-occultation',label:'无线电掩星',instrument:'CASSINI / RSS',date:'2005.05.03',title:'B 环深处还能收到什么？',body:'土星环受光面的亮带在无线电剖面里可以非常暗。107,000 km 处，卡西尼的两路信号都触及当地门限。',asset:'去 B 环中心读数',href:'#/research?view=rings&radius=107000&field=tau',image:'/images/saturn-v25/sweep.webp',alt:'卡西尼相机从受光面拍下的土星主环，光学照片摄于 2008 年',credit:'NASA / JPL / Space Science Institute · ISS 2008.11.26'},
  {lesson:'catalogue-crossmatch',label:'星表匹配',instrument:'GAIA / DR3',date:'J2016.0',title:'M67 的恒星怎样运动',body:'这幅投影来自 756 条实际星表记录。橙点落在同一个自行圈内，改变圈的半径，入选天体也随之变化。',asset:'检查双图与源编号',href:'#/resources?bench=gaia-archive',image:'/images/software-v25/m67-field.webp',alt:'M67 选区的样本天球投影，自行落在给定圈内的源为橙色',credit:'ESA / Gaia / DPAC · NASA/IPAC IRSA · 本站绘图'},
  {
    lesson: 'verification-uncertainty', label: '在轨维修', instrument: 'HST / STS-125',
    date: '2009.05.19', title: '哈勃维修之后', body: '亚特兰蒂斯号乘组在五次舱外作业后释放哈勃。照片记录了自由飞行的构型，判断新装仪器工作得怎样，还要回到在轨调试和定标记录。',
    asset: '哈勃飞行档案', href: '#/vehicles?read=vehicle%2Fhubble',
    image: '/images/editorial-v23/hubble-release.webp', alt: '地球边缘上空，哈勃空间望远镜重新自由飞行',
    credit: 'NASA · STS-125 乘组',
  },
  {
    lesson: 'space-environment',
    label: '太阳观测',
    instrument: 'SDO / AIA',
    date: '2024.05.14',
    title: '同一场耀斑，两种观测',
    body: '太阳右缘的亮区出现在 SDO 的极紫外影像里。要给耀斑定级，还要读 GOES 的全日面软 X 射线辐照度。',
    asset: '查阅 GOES 与 GFZ 观测',
    href: '#/research?view=space-weather',
    image: 'space-weather/sdo-may14-flare.webp',
    alt: 'SDO 多波段合成的太阳全日面，右缘有亮斑',
    credit: 'NASA / SDO · 极紫外多波段合成',
  },
  {
    lesson: 'earth-observation-quality',
    label: '地球观测',
    instrument: 'LANDSAT 7 / ETM+',
    date: '2006.12.20',
    title: '珠江口影像里的斜条纹',
    body: '轨迹中线两侧的缺测条带逐渐变宽。放大到原网格，质量位能帮你分辨没有扫描到的像元与真正的水面。',
    asset: '检查 GeoTIFF 原网格',
    href: '#/research?view=data&case=landsat7',
    image: 'landsat7-delta/scene.webp',
    alt: '珠江三角洲的多光谱合成图，边缘可见条带',
    credit: 'USGS / Landsat 7 · 本站合成',
  },
  {
    lesson: 'flight-configuration',
    label: '飞行复验',
    instrument: 'SOHO / EIT',
    date: '1998.10.13',
    title: '相机重新拍到太阳之后',
    body: '恢复成像当晚，171 Å 通道的原始图像里有三个全零块。查验曝光、数据传输和辐射定标，每一步需要不同的记录。',
    asset: '打开 EIT 原始曝光',
    href: '#/research?view=soho&stage=image&frame=42089365',
    image: 'soho-recovery/42089365.webp',
    alt: 'SOHO 恢复运行后 EIT 171 埃曝光中的太阳',
    credit: 'SOHO（ESA / NASA）· EIT / NRL 归档',
  },
  {
    lesson: 'systems-engineering',
    label: '工程验收',
    instrument: 'AcubeSAT / OBC',
    date: '板卡记录',
    title: '同一块板上的十一处测点',
    body: '先在铜层和焊盘上找出仿真测点，再比较三代运行归档。两个时刻的温度读数相同，仍需另查区间记录才知道其间的热量收支。',
    asset: '比较三代运行归档',
    href: '#/project?section=recording-comparison',
    image: 'project-board-thermal/probe-layout.webp',
    alt: 'AcubeSAT 星载计算机板的走线和位置标注',
    credit: 'SpaceDot / AcubeSAT · 本站叠加仿真测点',
  },
]
type Props = {
  lessons: Lesson[]
  graph: KnowledgeGraphData
  onRead: (l: Lesson) => void
  saved: string[]
  toggle: (id: string) => void
  completed: string[]
  children: React.ReactNode
}
const getHash = () => new URLSearchParams(location.hash.split('?')[1])
function libraryAddress(field: string, q: string, page = 1) {
  const p = new URLSearchParams()
  if (field !== '全部') p.set('field', field)
  if (q) p.set('q', q)
  if (page > 1) p.set('page', String(page))
  return '#/knowledge' + (p.size ? '?' + p : '')
}
function ReadingPlate({
  lessons,
  onRead,
}: {
  lessons: Lesson[]
  onRead: (l: Lesson) => void
}) {
  const [active, setActive] = useState(0),
    p = plates[active],
    note = lessons.find((l) => l.id === p.lesson)
  return (
    <section className="k22-folio" aria-label="实物与方法笔记">
      <header className="room-folio-label"><span>本期图版</span><span>{String(active+1).padStart(2,'0')} / {String(plates.length).padStart(2,'0')}</span></header>
      <div className="k22-feature">
        <figure>
          <img
            src={assetUrl(p.image.startsWith('/') ? p.image : '/data/' + p.image)}
            alt={p.alt}
            fetchPriority="high"
          />
          <figcaption>{p.credit}</figcaption>
        </figure>
        <div className="k22-annotation" aria-live="polite">
          <div className="k22-plate-meta">
            <span>{p.instrument}</span>
            <time>{p.date}</time>
          </div>
          <h2>{p.title}</h2>
          <p>{p.body}</p>
          <div className="k22-plate-links">
            {note && (
              <button onClick={() => onRead(note)}>
                <BookOpen size={15} />
                方法笔记
              </button>
            )}
            <a href={p.href}>{p.asset}</a>
          </div>
        </div>
      </div>
      <div className="k22-contact-sheet" role="group" aria-label="选择研究图版">
        {plates.map((v, i) => (
          <button
            key={v.lesson}
            aria-pressed={i === active}
            onClick={() => setActive(i)}
          >
            <img src={assetUrl(v.image.startsWith('/') ? v.image : '/data/' + v.image)} alt="" loading="lazy" />
            <span>
              <small>{v.label}</small>
              <b>{v.instrument}</b>
            </span>
          </button>
        ))}
      </div>
    </section>
  )
}
export default function KnowledgeDirectory({
  lessons,
  graph,
  onRead,
  saved,
  toggle,
  completed,
  children,
}: Props) {
  const [params, setParams] = useState(getHash)
  useEffect(() => {
    const read = () => setParams(getHash())
    window.addEventListener('hashchange', read)
    return () => window.removeEventListener('hashchange', read)
  }, [])
  const field =
      graph.domains.find(
        (d) => d.label === (params.get('field') || params.get('libraryField')),
      )?.label || '全部',
    q = params.get('q') || params.get('libraryQuery') || ''
  const graphMode = params.get('view') === 'graph',
    libraryRef = useRef<HTMLElement>(null)
  const fieldObj = graph.domains.find((d) => d.label === field)
  const graphHref =
    '#/knowledge?view=graph' +
    (fieldObj
      ? '&domain=' + fieldObj.id + '&libraryField=' + encodeURIComponent(field)
      : '') +
    (q ? '&libraryQuery=' + encodeURIComponent(q) : '')
  function update(nextField: string, query: string, page = 1, replace = false) {
    const href = libraryAddress(nextField, query, page)
    if (location.hash === href) return
    if (replace) {
      history.replaceState(history.state, '', href)
      setParams(getHash())
    } else location.hash = href
  }
  const entries = useMemo(
    () =>
      lessons.map((item) => ({
        id: item.id,
        title: item.title,
        summary: item.summary,
        searchText: [
          item.category,
          ...item.body,
          ...(item.bodyHeadings || []),
          item.formula || '',
        ].join(' '),
        label: item.category,
        item,
      })),
    [lessons],
  )
  const results = useMemo(
    () =>
      rankResearchSearch(
        entries.filter((v) => field === '全部' || v.label === field),
        q,
      ),
    [entries, field, q],
  )
  const pageSize = 12,
    totalPages = Math.max(1, Math.ceil(results.length / pageSize)),
    requested = Number(params.get('page') || 1)
  const page = Math.min(
    totalPages,
    Number.isSafeInteger(requested) && requested > 0 ? requested : 1,
  )
  const counts = useMemo(
    () =>
      Object.fromEntries(
        graph.domains.map((d) => [
          d.id,
          lessons.filter((l) => l.category === d.label).length,
        ]),
      ),
    [graph, lessons],
  )
  function turnPage(n: number) {
    update(field, q, n)
    libraryRef.current?.scrollIntoView({ block: 'start', behavior: 'instant' })
  }
  return (
    <div className={'k22-directory content-wrap '+ (graphMode ? 'atlas-edition' : 'library-edition')}>
      <header className="k22-header">
        <div>
          <span>{graphMode ? 'ORBITAL  /  CONCEPT ATLAS' : 'ORBITAL  /  FIELD LIBRARY'}</span>
          <h1>{graphMode ? '知识图谱' : '知识与方法'}</h1>
        </div>
        <div className="k22-tabnav" role="navigation" aria-label="知识浏览方式">
          <a
            href={libraryAddress(field, q)}
            aria-current={!graphMode ? 'page' : undefined}
          >
            <BookOpen size={16} />
            笔记目录 <span>{lessons.length}</span>
          </a>
          <a href={graphHref} aria-current={graphMode ? 'page' : undefined}>
            <Network size={17} />
            知识图谱 <span>{graph.edges.length} 条关系</span>
          </a>
        </div>
      </header>
      {graphMode ? (
        <Suspense fallback={<p>正在读取图谱…</p>}>
          <KnowledgeMap
            graph={graph}
            lessons={lessons}
            onRead={onRead}
            completed={completed}
          />
        </Suspense>
      ) : (
        <div className={'room-spread'+(!q && field==='全部' && page===1?'':' room-filtered')}>
          {!q && field === '全部' && page === 1 && (
            <ReadingPlate lessons={lessons} onRead={onRead} />
          )}
          <section
            className="k22-library"
            ref={libraryRef}
            aria-label="方法笔记索引"
          >
            <div className="k22-index">
              <div className="k22-index-head">
                <div>
                  <h2>{field === '全部' ? '方法笔记' : field}</h2>
                  <span role="status">{results.length} 篇</span>
                </div>
                <label>
                  <Search size={16} />
                  <input
                    aria-label="搜索知识库"
                    value={q}
                    placeholder="检索术语、仪器或正文"
                    onChange={(e) => update(field, e.target.value, 1, true)}
                  />
                  {q && (
                    <button
                      aria-label="清除笔记搜索"
                      onClick={() => update(field, '')}
                    >
                      <X size={14} />
                    </button>
                  )}
                </label>
              </div>
              <div className="room-filter">
                <label><Filter size={14}/><select aria-label="按研究领域筛选笔记" value={field} onChange={e=>update(e.target.value,q)}>
                  <option value="全部">全部学科 · {lessons.length}</option>
                  {graph.domains.map(d=><option key={d.id} value={d.label}>{d.label} · {counts[d.id]}</option>)}
                </select></label>
                <a href={graphHref}><Network size={15}/>{field==='全部'?'在星图中浏览':'查看领域关系'}</a>
              </div>
              {results
                .slice((page - 1) * pageSize, page * pageSize)
                .map((row) => {
                  const item = row.item
                  const thumb = lessonImages(item.id).find(m=>m.kind!=='生成概念')
                  return (
                    <article key={item.id} className="room-note">
                      <div>
                        <div className="k22-note-meta">
                          <span>{item.category}</span>
                          <span>
                            <Clock3 size={12} />
                            {item.readTime} 分钟
                          </span>
                          {completed.includes(item.id) && (
                            <span>
                              <Check size={12} />
                              已读
                            </span>
                          )}
                        </div>
                        <h3>
                          <button onClick={() => onRead(item)}>
                            {item.title}
                          </button>
                        </h3>
                        <p>{q ? searchExcerpt(row, q) : item.summary}</p>
                      </div>
                      {thumb && <button className="room-thumb" tabIndex={-1} aria-label={'阅读'+item.title} onClick={()=>onRead(item)}><img src={thumb.src} alt={thumb.alt} style={{objectPosition:thumb.focus}} loading="lazy"/></button>}
                      <button
                        className="k22-save"
                        aria-label={
                          (saved.includes(item.id) ? '取消收藏' : '收藏') +
                          item.title
                        }
                        aria-pressed={saved.includes(item.id)}
                        onClick={() => toggle(item.id)}
                      >
                        <Bookmark
                          size={16}
                          fill={
                            saved.includes(item.id) ? 'currentColor' : 'none'
                          }
                        />
                      </button>
                    </article>
                  )
                })}
              {!results.length && (
                <div className="k22-empty">
                  <p>当前领域没有匹配的笔记。</p>
                  <button onClick={() => update('全部', '')}>
                    查看全部笔记
                  </button>
                </div>
              )}
              {totalPages > 1 && (
                <nav className="k22-pages" aria-label="笔记目录翻页">
                  <span>
                    第 {(page - 1) * pageSize + 1}–
                    {Math.min(page * pageSize, results.length)} 篇 /{' '}
                    {results.length}
                  </span>
                  <button
                    disabled={page <= 1}
                    onClick={() => turnPage(page - 1)}
                  >
                    <ChevronLeft size={14} />
                    上一页
                  </button>
                  <button
                    disabled={page >= totalPages}
                    onClick={() => turnPage(page + 1)}
                  >
                    下一页
                    <ChevronRight size={14} />
                  </button>
                </nav>
              )}
            </div>
          </section>
        </div>
      )}
      <details className="k22-records">
        <summary>
          学习记录与备份 <span>{completed.length} 篇已读</span>
        </summary>
        {children}
      </details>
    </div>
  )
}
