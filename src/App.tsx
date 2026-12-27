import { followInline } from './inlineTarget'
import SearchResultType from './SearchResultType'
import Navigation, { Identity, navItems } from './Navigation'
import { studies, studySearchEntries } from './studyCatalog'
import { readSavedList, toggleSavedList } from './savedLists'
import { workedExamples } from './workedExampleIndex'
import { labSearchEntries } from './lab/catalog'
import { lazy, Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Bookmark,
  Box,
  Check,
  Compass,
  Orbit,
  Search,
  X,
} from 'lucide-react'

import type { Vehicle, Detail } from './types'
import { homeHeadlines, homeCatalog, useResearchCatalog } from './catalog'
import type { ResearchCatalog } from './catalog'
const StationIndex = lazy(() => import('./StationIndex'))
const OrbitLab = lazy(() => import('./OrbitLab'))
const IntelligenceHub = lazy(() => import('./IntelligenceHub'))
import HomePage from './HomePage'
import './catalog-reading.css'
const ProjectShowcase = lazy(() => import('./ProjectShowcase'))
const KnowledgeDirectory = lazy(() => import('./KnowledgeDirectory'))

const VehicleAtlas = lazy(() => import('./VehicleAtlas'))
import { workflowStepKey } from './researchWorkflow'
const ResearchHub = lazy(() => import('./ResearchHub'))
const ResearchWorkspace = lazy(() => import('./ResearchWorkspace'))

import { useMediaViewer } from './MediaContext'
const MediaLibrary = lazy(() => import('./missionArchive/MediaLibrary'))
import { rankResearchSearch, searchExcerpt } from './researchSearch'
import {
  findResearchDetail,
  parseResearchHash,
  researchHash,
  useStudyRecords,
} from './reading'
import type { ReaderTarget } from './reading'
const VehicleExplorer = lazy(() => import('./VehicleExplorer'))

const StudyArchive = lazy(() => import('./StudyArchive'))
const ReadingWorkspace = lazy(() => import('./ReadingWorkspace'))
const ReaderArticle = lazy(() => import('./ReaderArticle'))
const StudyProgress = lazy(() =>
  import('./ReadingWorkspace').then((m) => ({ default: m.StudyProgress })),
)

const missionStudySearch = {
  id: 'europa-clipper-study',
  title: 'Europa Clipper：任务、仪器与系统设计',
  summary: '科学问题、9 种仪器、工程取舍、任务进程和公开数据。',
  searchText:
    'Europa Clipper 木卫二 冰壳 海洋 REASON PIMS EIS MISE SUDA MASPEX 仪器 辐射 太阳翼',
  label: '研究专题',
  page: 'research?view=mission',
}
const intelligenceSourceSearch = {
  id: 'intelligence-source-library',
  title: '情报来源库与搜集流程',
  summary: '机构、企业、论文、软件数据与专业媒体；关注、检索模板和维护资料包。',
  searchText: '来源库 搜集 维护 新闻 论文 企业 情报 检索 资料 source',
  label: '研究情报',
  page: 'intelligence?view=sources',
}
const projectSearch = {
  id: 'aerospace-sim-ue-project',
  title: 'AerospaceSimUE · 个人仿真项目',
  summary:
    '从装配、时间推进、热传导到地面接收，查代码核对笔记、独立示例和历史试验。',
  searchText:
    '装配 采样 试飞 地面接收 回传 残包 站点 C++20 UE5 12 GiB 内存 温度场 初始化 运行记录 ZIP SHA-256 JSON 文件身份 证据 Unreal Engine UE5 SimCore C++20 Bridge RK4 Dormand Prince DP5 ODE 自适应 积分器 六自由度 变质量 惯量 电芯 电路板 双温场 接触 库仑 摩擦 粘滑 供液 CSV 管径 换热 281 地面 672 电芯 20 导体 1356 接口 焦耳热 7S96P 平台 装配 任务 遥测 回放 地月 航天仿真',
  label: '个人项目',
  page: 'project',
}
import { modelAddress } from './modelAddress'
import ReadingConnections from './ReadingConnections'
const route = () => parseResearchHash(location.hash).page
const detailFromLocation = (data: ResearchCatalog = homeCatalog) =>
  findResearchDetail(location.hash, data)
function navigate(page: string) {
  location.hash = `/${page}`
}

function rememberReadingPlace() {
  const sheet=document.querySelector<HTMLDialogElement>('dialog.reader-modal[open]')
  if(!sheet||!sheet.querySelector('.reader-content'))return
  const read=parseResearchHash(location.hash).read
  if(!read)return
  history.replaceState({...history.state,orbitalPosition:{read,top:sheet.scrollTop}},'',location.href)
}

function Modal({
  children,
  onClose,
  className = '',
  label,
}: {
  children: React.ReactNode
  onClose: () => void
  className?: string
  label: string
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const el = ref.current
    el?.showModal()
    return () => { el?.close() }
  }, [])
  return (
    <dialog
      className={`modal ${className}`}
      ref={ref}
      aria-label={label}
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      onClick={(e) => {
        if (e.target === ref.current) onClose()
      }}
    >
      <div className="modal-inner">{children}</div>
    </dialog>
  )
}
function PageHeading({
  index,
  kicker,
  title,
  description,
  children,
}: {
  index: string
  kicker: string
  title: string
  description: string
  children?: React.ReactNode
}) {
  return (
    <header className="page-heading">
      <div className="eyebrow">
        <span>{index} /</span> {kicker}
      </div>
      <h1>{title}</h1>
      <p>{description}</p>
      {children}
    </header>
  )
}
function SaveButton({
  id,
  saved,
  toggle,
}: {
  id: string
  saved: string[]
  toggle: (id: string) => void
}) {
  return (
    <button
      className={`icon-button save-button ${saved.includes(id) ? 'is-saved' : ''}`}
      aria-label={saved.includes(id) ? '从阅读队列移除' : '加入阅读队列'}
      aria-pressed={saved.includes(id)}
      onClick={(e) => {
        e.stopPropagation()
        toggle(id)
      }}
    >
      <Bookmark size={16} fill={saved.includes(id) ? 'currentColor' : 'none'} />
    </button>
  )
}

export default function App() {
  const [page, setPage] = useState(route)
  const [selectedProgram, setSelectedProgram] = useState('ground-replay')
  const [programEpoch, setProgramEpoch] = useState(0)

  const [menuOpen, setMenuOpen] = useState(false)
  const mobileToggle = useRef<HTMLButtonElement>(null)
  const [detail, setDetailState] = useState<Detail | null>(detailFromLocation)
  const study = useStudyRecords()
  const currentPage = useRef(route())
  const currentHash = useRef(location.hash),
    pendingReaderClose = useRef(false)
  function closeReader() {
    setDetailState(null)
    const depth = history.state?.orbitalReaderDepth
    if (Number.isInteger(depth) && depth > 0) {
      pendingReaderClose.current = true
      history.go(-depth)
    } else {
      const hash = researchHash(route(), null, location.hash)
      history.replaceState(history.state, '', hash)
      currentHash.current = hash
      setLocationVersion((n) => n + 1)
    }
  }
  function setDetail(next: ReaderTarget | null) {
    if (!next) {
      closeReader()
      return
    }
    const hash = researchHash(route(), next, location.hash)
    if (location.hash !== hash) {
      const previous = parseResearchHash(location.hash).read
        ? history.state?.orbitalReaderDepth
        : 0
      const depth =
        Number.isInteger(previous) && previous > 0 ? previous + 1 : 1
      rememberReadingPlace()
      const address=new URLSearchParams(location.hash.split('?')[1])
      const from=address.has('read')?'article':address.has('model')?'model':undefined
      history.pushState({ orbitalReaderDepth: depth,orbitalFrom:from }, '', hash)
      currentHash.current = hash
      setLocationVersion((n) => n + 1)
    }
    setDetailState(detailFromLocation(catalog.data))
  }
  const [searchOpen, setSearchOpen] = useState(false)
  const [savedOnly, setSavedOnly] = useState(false)
  const [query, setQuery] = useState('')
  const [searchScope, setSearchScope] = useState('全部')
  const [searchLimit, setSearchLimit] = useState(24)
  useEffect(
    () => setSearchLimit(24),
    [query, searchScope, savedOnly, searchOpen],
  )
  const openMedia = useMediaViewer()
  const [, setLocationVersion] = useState(0)
  const requestedRead = parseResearchHash(location.hash).read
  const researchParams = new URLSearchParams(location.hash.split('?')[1])
  const requestedModel = researchParams.get('model')
  const modelPart = researchParams.get('part') || undefined
  const catalog = useResearchCatalog(page, researchParams, searchOpen)
  const {
    mediaItems,
    lessons,
    resources,
    vehicles,
    briefings,
    workflows,
    dossiers,
    graph: knowledgeGraph,
  } = catalog.data
  const modelVehicle =
    requestedModel && !requestedRead
      ? vehicles.find((v) => v.id === requestedModel && v.model)
      : undefined
  const pageReady = catalog.pageStatus === 'ready'
  const missingRead =
    catalog.readerStatus === 'ready' &&
    !!requestedRead &&
    !detailFromLocation(catalog.data)
  const studyLabels = useMemo(
    () =>
      new Map([
        ['about', '关于本站'] as const,
        ...Object.values(catalog.data.references).map(
          (r) => [r.id, r.title] as const,
        ),
        ...workflows.flatMap((w) =>
          w.steps.map(
            (s) =>
              [
                workflowStepKey(w.id, s.id),
                `${w.shortTitle} / ${s.title}`,
              ] as const,
          ),
        ),
      ]),
    [catalog.data.references, workflows],
  )
  useEffect(() => {
    if (catalog.readerStatus === 'ready' && !pendingReaderClose.current)
      setDetailState(detailFromLocation(catalog.data))
  }, [catalog.data, catalog.readerStatus])
  const [saved, setSaved] = useState<string[]>(() => {
    try {
      const value = JSON.parse(
        localStorage.getItem('orbital-reading-list') || '[]',
      )
      return Array.isArray(value)
        ? value.filter((v) => typeof v === 'string')
        : []
    } catch {
      return []
    }
  })
  const [toast, setToast] = useState('')
  const toastTimer = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  )
  const flash = (message: string) => {
    setToast(message)
    clearTimeout(toastTimer.current)
    toastTimer.current = setTimeout(() => setToast(''), 2600)
  }
  const toggleSaved = async (id: string) => {
    const { values, persisted } = await toggleSavedList(
      'orbital-reading-list',
      id,
      saved,
    )
    setSaved(values)
    flash(
      persisted
        ? values.includes(id)
          ? '已加入阅读队列'
          : '已移出阅读队列'
        : '已在本次会话保存；浏览器未允许本地存储',
    )
  }
  useEffect(() => {
    const change = () => {
      if (currentHash.current === location.hash && !pendingReaderClose.current)
        return
      const wasEdition = new URLSearchParams(
        currentHash.current.split('?')[1],
      ).get('edition')
      const closing = pendingReaderClose.current
      pendingReaderClose.current = false
      if (closing)
        history.replaceState(
          history.state,
          '',
          researchHash(route(), null, location.hash),
        )
      currentHash.current = location.hash
      setLocationVersion((n) => n + 1)
      const next = route()
      setPage(next)
      setMenuOpen(false)
      setSearchOpen(false)
      setDetailState(closing ? null : detailFromLocation(catalog.data))
      if (
        currentPage.current !== next ||
        (next === 'home' &&
          wasEdition !==
            new URLSearchParams(location.hash.split('?')[1]).get('edition'))
      ) {
        window.scrollTo({ top: 0, behavior: 'instant' })
      }
      currentPage.current = next
    }
    window.addEventListener('hashchange', change)
    window.addEventListener('popstate', change)
    return () => {
      window.removeEventListener('hashchange', change)
      window.removeEventListener('popstate', change)
    }
  }, [catalog.data])
  const activeStudy = studies
    .filter(
      (s) => s.href === location.hash || location.hash.startsWith(s.href + '&'),
    )
    .sort((a, b) => b.href.length - a.href.length)[0]
  const readerTitle =
    detail?.kind === 'about'
      ? '关于本站'
      : detail?.kind === 'vehicle'
        ? detail.item.name
        : detail?.item.title
  const pageTitle =
    readerTitle ||
    (modelVehicle ? modelVehicle.name + ' 三维构型' : null) ||
    activeStudy?.title ||
    navItems.find((n) => n.id === page)?.label ||
    '轨研'
  useEffect(() => {
    document.title = pageTitle + ' · ORBITAL 航天仿真研究站'
  }, [pageTitle])
  useEffect(() => {
    const sync = (e: StorageEvent) => {
      if (e.key === null || e.key === 'orbital-reading-list')
        setSaved((current) => readSavedList('orbital-reading-list', current))
    }
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [])
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault()
        setMenuOpen(false)
        setSavedOnly(false)
        setSearchOpen((v) => !v)
        setQuery('')
        setSearchScope('全部')
      }
    }
    document.addEventListener('keydown', key)
    return () => document.removeEventListener('keydown', key)
  }, [])
  const allEntries = useMemo(
    () =>
      !searchOpen
        ? []
        : [
            ...studySearchEntries([
              ...catalog.data.collectionEntries,
              {
                id: 'bennu-contact',
                title: 'OSIRIS-REx · 贝努采样接触序列',
                summary: '逐帧阅读 SamCam 影像与对应的资料记录。',
                searchText: '贝努 碎石 TAG SAMCAM 触地 采样',
                label: '公开数据研究',
                page: 'home?exposure=1',
              },
              {
                id: 'wing-dimensions',
                title: '同尺陈列 · 太阳翼展开宽度',
                summary: '把 11 种航天器的太阳翼放在同一把尺上，核对任务手册与结构点。',
                searchText: '翼展 模型 Dawn InSight Lucy OSIRIS-REx 天舟 天宫 天问 罗塞塔 金星快车 MRO 贝皮科伦坡',
                label: '飞行器档案',
                page: 'vehicles?exhibit=scale',
              },
              {
                id: 'software-casebook',
                title: '工程软件实例 · 输入、运行与验收',
                summary: '读取原始软件样本，对照原件和技术文档。',
                searchText: '软件案例 BDF pyNastran REBOUND 结构 仿真 GNSS',
                label: '工具与数据',
                page: 'resources?bench=pynastran',
              },
              {
                id: 'plate-mro',
                title: 'SPICE · 火星轨道器的星下轨迹',
                summary: '在火星地形上查看 289 组状态和前两小时的轨迹。',
                searchText: 'MRO CSPICE Horizons MOLA 火星 软件 图版',
                label: '工程图版',
                page: 'resources?plate=mro-groundtrack',
              },
              {
                id: 'plate-su2',
                title: 'SU2 · 翼型跨声速流场',
                summary: '查看 NACA 0012 算例的局部马赫数、声速线和流线。',
                searchText: '马赫 SU2 翼型 流体力学 CFD',
                label: '工程图版',
                page: 'resources?plate=su2-mach',
              },
              {
                id: 'plate-gdal',
                title: 'GDAL · 珠江口的近红外河网',
                summary: '以假彩色查看 Landsat 7 的河网、植被和扫描缺口。',
                searchText: 'GDAL Landsat 近红外 缺测 遥感',
                label: '工程图版',
                page: 'resources?plate=landsat-delta',
              },
              {
                id: 'plate-gmsh',
                title: 'Gmsh · 光学转接环的体网格',
                summary: '旋转剖面，下载转接环的几何和原生网格。',
                searchText: 'Gmsh 四面体 网格 剖切 msh geo 教学几何',
                label: '工程图版',
                page: 'resources?plate=optical-ring',
              },
              {
                id: 'atlas-overview',
                title: '知识图谱 · 全站关系',
                summary: '按学科、概念和关联类型追踪先修与验证关系。',
                searchText: '知识星图 圆环 弦图 先修 耦合 关系网络',
                label: '知识库',
                page: 'knowledge?view=graph',
              },
              {
                id: 'software-atlas',
                title: '工程软件与数据索引',
                summary: '用任务与许可矩阵查找软件，旋转或剖开 Gmsh 样件。',
                searchText:
                  '软件目录 标志 工具图表 许可 分布矩阵 网格 剖面 Gmsh',
                label: '工具与数据',
                page: 'resources',
              },
              {
                id: 'landsat7-scene',
                title: 'Landsat 7：珠江三角洲影像与扫描空缺',
                summary: '在两个 GeoTIFF 窗口读取像元、质量位与实际缺测覆盖。',
                searchText:
                  '遥感 载荷故障 Landsat ETM+ SLC-off 缺测 QA_PIXEL QA_RADSAT 质量位 GeoTIFF USGS WRS 地表反射率',
                label: '公开数据研究',
                page: 'research?view=data&case=landsat7',
              },
              missionStudySearch,
              ...labSearchEntries,
              intelligenceSourceSearch,
              projectSearch,
              {
                id: 'estimation-study',
                title: '观测中断与滤波一致性',
                summary:
                  '200 次独立试验，比较缺测、噪声错配与固定偏置；逐时 ANEES / ANIS、误差带与独立 Python 复算。',
                searchText:
                  'Kalman KF NIS NEES 滤波 估计 协方差 偏置 噪声 观测 Monte Carlo',
                label: '计算算例',
                page: 'research?view=estimation',
              },
              {
                id: 'galileo-asi-study',
                title: 'Galileo 木星大气原始观测',
                summary:
                  '8 行压力和 821 行大气温度，按原始采样时间读数、选区、单位转换与统计；附 PDS 原文件和 Python。',
                searchText:
                  'Galileo ASI PDS 木星 仪器 压力 温度 采样 TAB CSV Python',
                label: '公开数据研究',
                page: 'research?view=data&case=galileo-asi',
              },
              {
                id: 'thermal-cycle-study',
                title: '轨道昼夜：两节点热瞬态',
                summary:
                  '设备与散热板温度时序、日照与地影切换、能量残差和步长检查；提供独立 Python 复算。',
                searchText:
                  '热控 温度 热容 热导 辐射 eclipse thermal transient Python CSV',
                label: '计算算例',
                page: 'research?view=thermal',
              },
              {
                id: 'naca0012-pressure-study',
                title: 'NACA 0012：压力积分与气动力',
                summary:
                  '3 个迎角、每组 513 个压力点；逐面元积分与采样敏感性，比较压力阻力和总阻力。',
                searchText:
                  'NASA TMR CFD CFL3D SA Cp Cl Cd 气动 翼型 压力 升力 阻力 积分 Python',
                label: '公开数据研究',
                page: 'research?view=data&case=naca0012',
              },
              {
                id: 'mro-data-study',
                title: 'MRO 火星轨道复算',
                summary:
                  '289 个公开星历样本、二体传播、RTN差值与步长验证；附原始数据和 Python 脚本。',
                searchText: 'MRO Horizons SPICE 火星 星历 二体 数据 复算 RTN',
                label: '公开数据研究',
                page: 'research?view=data',
              },
              ...workedExamples.map((e) => ({
                id: 'example-' + e.id,
                title: e.title,
                summary: e.summary,
                searchText:
                  e.subtitle +
                  ' ' +
                  e.lessonIds.join(' ') +
                  ' ' +
                  e.resourceIds.join(' ') +
                  ' JSON CSV Python 复算',
                label: '计算算例',
                page: 'research?view=examples&case=' + e.id,
              })),
            ]),
            ...dossiers.map((d) => ({
              id: d.id,
              title: d.title,
              summary: d.summary,
              searchText: [
                d.question,
                ...d.domains,
                ...d.dataChecklist,
                ...d.investigation.map((s) => s.detail),
              ].join(' '),
              label: '研究专题',
              page: `research?topic=${d.id}`,
            })),
            ...lessons.map((item) => ({
              id: item.id,
              title: item.title,
              summary: item.summary,
              searchText: [
                item.id,
                item.category,
                item.formula,
                ...item.sources.map((s) => s.title + ' ' + s.url),
                ...item.body,
                item.pitfall,
                item.exercise,
                ...(item.objectives || []),
                ...(item.applications || []),
                ...(item.steps || []).map((s) => s.title + ' ' + s.detail),
              ].join(' '),
              label: '知识库',
              detail: { kind: 'lesson', item } as Detail,
            })),
            ...resources.map((item) => ({
              id: item.id,
              title: item.title,
              summary: item.summary,
              searchText: [
                item.id,
                item.sourceTitle,
                item.url,
                item.docsUrl,
                item.language,
                item.category,
                item.kind,
                item.details,
                ...item.tags,
                item.inputs,
                item.outputs,
                item.limitations,
                ...(item.workflow || []),
                ...(item.starterWorkflow || []),
                ...(item.selectionQuestions || []),
                ...(item.usageEvidence || []).map(
                  (e) => e.organization + ' ' + e.context,
                ),
              ].join(' '),
              label: '工具与数据',
              detail: { kind: 'resource', item } as Detail,
            })),
            ...vehicles.map((item) => ({
              id: item.id,
              title: item.name,
              summary: item.summary,
              searchText: [
                item.id,
                item.organization,
                item.family,
                item.country,
                item.mission,
                ...item.sources.map((s) => s.title + ' ' + s.url),
                ...(item.studyQuestions || []),
                ...(item.dataProducts || []).map(
                  (d) => d.name + ' ' + d.description,
                ),
                ...(item.history || []),
                ...(item.systems || []).map((s) => s.name + ' ' + s.function),
                ...item.publicData.map((d) => d.parameter + ' ' + d.value),
                ...item.inference.map((d) => d.parameter + ' ' + d.method),
                item.model?.review?.configuration,
                ...(item.model?.review?.features || []).map(
                  (f) => f.title + ' ' + f.detail,
                ),
              ].join(' '),
              label: '飞行器档案',
              detail: { kind: 'vehicle', item } as Detail,
            })),
            ...briefings.map((item) => ({
              id: item.id,
              title: item.title,
              summary: item.summary,
              searchText: [
                item.id,
                item.category,
                item.analysis,
                item.implication,
                ...(item.technicalNotes || []).map(
                  (n) => n.title + ' ' + n.detail,
                ),
                item.source.title,
                ...(item.additionalSources || []).map((s) => s.title),
                ...item.tags,
              ].join(' '),
              label: '研究情报',
              detail: { kind: 'briefing', item } as Detail,
            })),
            ...workflows.map((program) => ({
              id: program.id,
              title: program.shortTitle,
              summary: program.summary,
              searchText: [
                program.title,
                program.question,
                ...program.contract.map((c) => c.value),
                ...program.steps.map((s) => s.title + ' ' + s.detail),
                ...program.validation,
                ...program.pitfalls,
              ].join(' '),
              label: '研究方案',
              program,
            })),
            ...(catalog.data.intelligenceSources ?? []).map((source) => ({
              id: 'source-' + source.id,
              title: source.name,
              summary: source.description,
              searchText: [
                source.url,
                source.type,
                ...source.topics,
                ...source.whatToLookFor,
                ...source.queryExamples,
                source.accessNote,
              ].join(' '),
              label: '情报来源',
              page: 'intelligence?view=sources&source=' + source.id,
            })),
            ...mediaItems.map((media) => ({
              id: media.id,
              title: media.title,
              summary: media.caption,
              searchText: [
                media.kind,
                media.credit,
                ...(media.vehicleIds || []),
                ...(media.lessonIds || []),
                ...(media.missionIds || []),
              ].join(' '),
              label: '影像图鉴',
              media,
            })),
          ],
    [catalog.data, searchOpen],
  )
  const matches = rankResearchSearch(
    allEntries.filter((e) => !savedOnly || saved.includes(e.id)),
    query,
  )
  const scopeCounts = new Map<string, number>()
  for (const entry of matches)
    scopeCounts.set(entry.label, (scopeCounts.get(entry.label) || 0) + 1)
  const scopes = [
    '全部',
    '知识库',
    '个人项目',
    '交互实验',
    '公开数据研究',
    '计算算例',
    '研究专题',
    '研究方案',
    '工具与数据',
    '飞行器档案',
    '机构原模',
    'ESA 发布模型',
    '工程实例',
    '研究情报',
    '情报来源',
    '影像图鉴',
  ].filter(
    (scope) =>
      scope === '全部' || scope === searchScope || scopeCounts.has(scope),
  )
  const scopeCount = (scope: string) =>
    scope === '全部' ? matches.length : scopeCounts.get(scope) || 0
  const results = matches.filter(
    (e) => searchScope === '全部' || e.label === searchScope,
  )
  const openSearch = (onlySaved = false) => {
    setMenuOpen(false)
    setSavedOnly(onlySaved)
    setQuery('')
    setSearchScope('全部')
    setSearchOpen(true)
  }

  const go = (id: string) => { rememberReadingPlace(); navigate(id) }
  const openModel = (
    v: Pick<Vehicle, 'id'>,
    part?: string,
    assembly?: string,
  ) => {
    rememberReadingPlace()
    const hash = modelAddress(location.hash, v.id, part, assembly)
    if (location.hash !== hash)
      history.pushState({ orbitalModelLayer: true }, '', hash)
    currentHash.current = hash
    setDetailState(null)
    setSearchOpen(false)
    setLocationVersion((n) => n + 1)
  }
  useEffect(() => {
    const follow = (event: MouseEvent) => {
      if(event.target instanceof Element&&event.target.closest('.reader-content a[href^="#/"]'))rememberReadingPlace()
      const next = followInline(event)
      if (!next) return
      event.preventDefault()
      if (next.type === 'model')
        openModel({ id: next.id }, next.part, next.assembly)
      else setDetail(next.reader)
    }
    document.addEventListener('click', follow)
    return () => document.removeEventListener('click', follow)
  }, [catalog.data])
  const closeModel = () => {
    if (history.state?.orbitalModelLayer) {
      history.back()
      return
    }
    const hash = modelAddress(location.hash)
    history.replaceState(history.state, '', hash)
    currentHash.current = hash
    setLocationVersion((n) => n + 1)
  }
  const rememberPart = (part?: string, assembly?: string) => {
    if (!modelVehicle) return
    const hash = modelAddress(location.hash, modelVehicle.id, part, assembly)
    if (hash !== location.hash) {
      history.replaceState(history.state, '', hash)
      currentHash.current = hash
    }
  }

  return (
    <>
      <a
        className="skip-link"
        href="#main-content"
        onClick={(e) => {
          e.preventDefault()
          document.getElementById('main-content')?.focus()
        }}
      >
        跳转到内容
      </a>
      <Navigation
        page={page}
        saved={saved.length}
        onSearch={openSearch}
        buttonRef={mobileToggle}
        menuOpen={menuOpen}
        onMenu={() => setMenuOpen(true)}
      />
      {menuOpen && (
        <Suspense fallback={null}>
          <StationIndex
            returnFocus={mobileToggle.current}
            close={() => setMenuOpen(false)}
          />
        </Suspense>
      )}

      <main id="main-content" data-section={page} tabIndex={-1}>
        <Suspense fallback={<CatalogStatus />}>
          {!pageReady && (
            <CatalogStatus
              error={catalog.pageStatus === 'error'}
              onRetry={catalog.retry}
            />
          )}
          {page === 'home' && (
            <HomePage
              briefings={homeHeadlines}
              onSearch={() => openSearch()}
              archive={
                researchParams.has('edition') || researchParams.has('exposure')
              }
            />
          )}

          {pageReady && page === 'research' && (
            <ResearchWorkspace
              saved={saved}
              toggleSaved={toggleSaved}
              catalog={catalog.data}
              onRead={setDetail}
              completed={catalog.data.routeLinks.lessons
                .filter((l) => study.entries[l.id]?.completed)
                .map((l) => l.id)}
            />
          )}
          {pageReady && page === 'knowledge' && (
            <KnowledgeDirectory
              lessons={lessons}
              graph={knowledgeGraph}
              saved={saved}
              toggle={toggleSaved}
              onRead={(item) => setDetail({ kind: 'lesson', item })}
              completed={lessons
                .filter((l) => study.entries[l.id]?.completed)
                .map((l) => l.id)}
            >
              <StudyProgress
                total={lessons.length}
                completed={
                  lessons.filter((l) => study.entries[l.id]?.completed).length
                }
                notes={lessons.filter((l) => study.entries[l.id]?.note).length}
                onExport={study.exportRecords}
              />
              <StudyArchive
                entries={study.entries}
                labels={studyLabels}
                onRestore={study.restore}
              />
            </KnowledgeDirectory>
          )}

          {pageReady && page === 'resources' && (
            <div className="content-wrap inner-page research-page software-hub-page">
              <ResearchHub
                key={programEpoch}
                workflows={workflows}
                selectedId={selectedProgram}
                onSelect={setSelectedProgram}
                resources={resources}
                routeLinks={catalog.data.routeLinks}
                onRead={setDetail}
                saved={saved}
                toggle={toggleSaved}
                records={study.entries}
                onUpdate={study.update}
              />
            </div>
          )}

          {pageReady && page === 'intelligence' && (
            <div className="content-wrap inner-page">
              <IntelligenceHub
                briefings={briefings}
                onRead={(item) => setDetail({ kind: 'briefing', item })}
                saved={saved}
                toggle={toggleSaved}
              />
            </div>
          )}

          {pageReady && page === 'vehicles' && (
            <div className="content-wrap inner-page vehicle-gallery-page">
              <VehicleAtlas
                onRead={(v) => setDetail({ kind: 'vehicle', item: v })}
                onModel={openModel}
                saved={saved}
                toggle={toggleSaved}
              />
            </div>
          )}

          {pageReady && page === 'images' && (
            <div className="content-wrap inner-page visual-library-page">
              <MediaLibrary
                onVehicle={(id) => setDetail({ kind: 'vehicle', item: { id } })}
                onLesson={(id) => setDetail({ kind: 'lesson', item: { id } })}
              />
            </div>
          )}
          {page === 'lab' && (
            <div className="content-wrap inner-page">
              <OrbitLab />
            </div>
          )}

          {page === 'project' && <ProjectShowcase />}

          {!navItems.some((n) => n.id === page) && (
            <div className="content-wrap inner-page">
              <PageHeading
                index="404"
                kicker="OFF TRAJECTORY"
                title="页面未找到"
                description="页面地址无效，请从导航或研究总览打开内容。"
              />
              <button className="button primary" onClick={() => go('home')}>
                返回总览
                <ArrowRight size={17} />
              </button>
            </div>
          )}
        </Suspense>
      </main>
      <ReadingConnections
        page={page}
        href={location.hash || '#/home'}
        title={
          readerTitle ||
          (modelVehicle ? modelVehicle.name + ' 三维构型' : null) ||
          (researchParams.has('bench')
            ? (resources.find((r) => r.id === researchParams.get('bench'))
                ?.title || '工程软件') + ' 实例'
            : pageTitle)
        }
      />
      <footer className="site-footer">
        <div className="footer-main">
          <Identity />
          <div>
            <a href="#/knowledge">知识库</a>
            <a href="#/resources">工具与数据</a>
            <a href="#/images">影像图鉴</a>
            <a href="#/project">我的研究</a>
            <button onClick={() => setDetail({ kind: 'about' })}>
              关于本站
              <ArrowUpRight size={13} />
            </button>
          </div>
          <button
            className="back-top"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          >
            回到顶部 <ArrowUpRight size={14} />
          </button>
        </div>
        <div className="footer-bottom">
          <span>© 2026 轨研 ORBITAL · 独立航天仿真研究</span>
          <span>
            <i className="status-dot" /> SPACEFLIGHT / MODELS / RESEARCH
          </span>
          <span>最近更新 2026.12.26</span>
        </div>
      </footer>

      {searchOpen && (
        <Modal
          onClose={() => setSearchOpen(false)}
          label={savedOnly ? '阅读队列' : '全站搜索'}
          className="search-modal"
        >
          <div className="search-modal-head">
            <Search size={20} />
            <input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                savedOnly
                  ? '搜索我的阅读队列…'
                  : '搜索知识、工具、飞行器或影像…'
              }
              aria-label="全站搜索关键词"
            />
            <button
              className="icon-button"
              onClick={() => setSearchOpen(false)}
              aria-label="关闭搜索"
            >
              <X size={20} />
            </button>
          </div>
          <div className="search-mode">
            <button
              className={!savedOnly ? 'active' : ''}
              onClick={() => setSavedOnly(false)}
            >
              全部内容{' '}
              <span>
                {catalog.status === 'ready' ? allEntries.length : '…'}
              </span>
            </button>
            <button
              className={savedOnly ? 'active' : ''}
              onClick={() => setSavedOnly(true)}
            >
              <Bookmark size={13} /> 阅读队列 <span>{saved.length}</span>
            </button>
          </div>
          <div className="search-scope" role="group" aria-label="搜索内容类型">
            {scopes.map((scope) => (
              <button
                key={scope}
                className={searchScope === scope ? 'active' : ''}
                aria-pressed={searchScope === scope}
                onClick={() => setSearchScope(scope)}
              >
                {scope}
                <span>
                  {catalog.status !== 'ready' ? '…' : scopeCount(scope)}
                </span>
              </button>
            ))}
          </div>
          <label className="search-scope-mobile">
            结果类型
            <select
              aria-label="选择搜索结果类型"
              value={searchScope}
              onChange={(e) => setSearchScope(e.target.value)}
            >
              {scopes.map((scope) => (
                <option key={scope} value={scope}>
                  {scope}　{scopeCount(scope)}
                </option>
              ))}
            </select>
          </label>
          <div className="search-results">
            {catalog.status !== 'ready' && (
              <CatalogStatus
                error={catalog.status === 'error'}
                onRetry={catalog.retry}
              />
            )}
            {catalog.status === 'ready' &&
              results.slice(0, searchLimit).map((e) => (
                <button
                  key={e.id}
                  className="search-result"
                  onClick={() => {
                    setSearchOpen(false)
                    if ('media' in e) openMedia(e.media)
                    else if ('page' in e) {
                      go(e.page)
                      window.scrollTo({ top: 0 })
                    } else if ('program' in e) {
                      setSelectedProgram(e.program.id)
                      setProgramEpoch((v) => v + 1)
                      go(`resources?plan=${e.program.id}`)
                      window.scrollTo({ top: 0 })
                    } else setDetail(e.detail)
                  }}
                >
                  <SearchResultType
                    id={e.id}
                    label={e.label}
                    image={'media' in e ? e.media.src : undefined}
                  />
                  <div>
                    <strong>{e.title}</strong>
                    <p>{searchExcerpt(e, query)}</p>
                  </div>
                  <ArrowUpRight size={16} />
                </button>
              ))}
            {catalog.status === 'ready' && results.length > searchLimit && (
              <button
                className="search-next-batch"
                onClick={() => setSearchLimit((n) => n + 24)}
              >
                再显示 {Math.min(24, results.length - searchLimit)} 项（还余{' '}
                {results.length - searchLimit} 项）
              </button>
            )}
            {catalog.status === 'ready' && results.length === 0 && (
              <EmptyState
                text={
                  savedOnly
                    ? '当前筛选下没有已收藏条目。可切换内容类型或搜索词。'
                    : '当前筛选没有匹配内容。可切换类型，或试试「轨道」「SPICE」「Apollo」。'
                }
              />
            )}
          </div>
          <div className="search-modal-footer">
            <span>
              {catalog.status === 'ready'
                ? results.length + ' 项结果'
                : '正在加载完整目录'}{' '}
              · 标题优先 · 空格分隔多关键词
            </span>
            <span>
              <kbd>Esc</kbd> 关闭
            </span>
          </div>
        </Modal>
      )}

      {requestedRead &&
        requestedRead !== 'about' &&
        !pendingReaderClose.current &&
        (catalog.readerStatus !== 'ready' || missingRead) && (
          <Modal
            onClose={() => closeReader()}
            label="资料加载"
            className="reader-modal"
          >
            <button
              className="icon-button"
              aria-label="关闭资料加载"
              onClick={() => closeReader()}
            >
              <X size={20} />
            </button>
            {catalog.readerStatus === 'ready' ? (
              <div className="empty-state">
                <h2>没有找到这个资料条目</h2>
                <p>链接中的条目标识可能已变更。</p>
                <button
                  className="button secondary"
                  onClick={() => closeReader()}
                >
                  返回当前页面
                </button>
              </div>
            ) : (
              <CatalogStatus
                error={catalog.readerStatus === 'error'}
                onRetry={catalog.retry}
              />
            )}
          </Modal>
        )}
      {requestedModel && !modelVehicle && !requestedRead && pageReady && (
        <Modal label="型号链接" onClose={closeModel}>
          {catalog.readerStatus === 'ready' ? (
            <div className="empty-state">
              <h2>没有找到这个模型</h2>
              <button className="button primary" onClick={closeModel}>
                返回目录
              </button>
            </div>
          ) : (
            <>
              <button
                className="icon-button"
                aria-label="关闭模型加载"
                onClick={closeModel}
              >
                <X size={20} />
              </button>
              <CatalogStatus
                error={catalog.readerStatus === 'error'}
                onRetry={catalog.retry}
              />
            </>
          )}
        </Modal>
      )}
      {modelVehicle && (
        <Modal
          key={modelVehicle.id}
          onClose={closeModel}
          label={`${modelVehicle.name} 三维结构`}
          className="model-modal"
        >
          <div className="reader-toolbar">
            <span>
              <Box size={16} /> 轨研　/　三维构型
            </span>
            <button
              className="icon-button"
              onClick={closeModel}
              aria-label="关闭三维模型"
            >
              <X size={22} />
            </button>
          </div>
          <Suspense
            fallback={<div className="empty-state">正在加载三维引擎…</div>}
          >
            <VehicleExplorer
              initialAssembly={researchParams.get('assembly') || undefined}
              initialPart={modelPart}
              vehicle={modelVehicle}
              onPartChange={rememberPart}
              onRead={() => setDetail({ kind: 'vehicle', item: modelVehicle })}
            />
          </Suspense>
        </Modal>
      )}
      {detail &&
        (detail.kind === 'about' || catalog.readerStatus === 'ready') && (
          <Modal
            key={detail.kind === 'about' ? 'about' : detail.item.id}
            onClose={() => setDetail(null)}
            label={detail.kind === 'about' ? '关于本站' : '研究详情'}
            className="reader-modal"
          >
            <div className="reader-toolbar">
              {history.state?.orbitalFrom&&<button className="reader-back" onClick={()=>history.back()}><ArrowLeft size={17}/>{history.state.orbitalFrom==='model'?'返回模型':'上一篇'}</button>}
              <span>
                <b>ORBITAL</b> <i>/</i>{' '}
                {detail.kind === 'lesson'
                  ? '方法笔记'
                  : detail.kind === 'resource'
                    ? '工程软件与数据'
                    : detail.kind === 'briefing'
                      ? '研究情报'
                      : detail.kind === 'vehicle'
                        ? '飞行器档案'
                        : '关于本站'}
              </span>
              <div>
                {detail.kind !== 'about' && (
                  <SaveButton
                    id={detail.item.id}
                    saved={saved}
                    toggle={toggleSaved}
                  />
                )}
                <button
                  className="icon-button"
                  onClick={() => setDetail(null)}
                  aria-label="关闭详情"
                >
                  <X size={22} />
                </button>
              </div>
            </div>
            {toast&&<div className="reader-toast" role="status">{toast}</div>}
            <Suspense
              fallback={
                <p className="reader-lead" role="status">
                  正在打开正文与资料…
                </p>
              }
            >
              <ReadingWorkspace
                id={detail.kind === 'about' ? 'about' : detail.item.id}
                record={
                  study.entries[
                    detail.kind === 'about' ? 'about' : detail.item.id
                  ]
                }
                onUpdate={(v) =>
                  study.update(
                    detail.kind === 'about' ? 'about' : detail.item.id,
                    v,
                  )
                }
                onCopyLink={async () => {
                  try {
                    await navigator.clipboard.writeText(
                      `${location.origin}${location.pathname}${researchHash(route(), detail, location.hash)}`,
                    )
                    flash('条目链接已复制')
                  } catch {
                    flash('无法写入剪贴板，请复制浏览器地址栏')
                  }
                }}
              >
                <ReaderArticle
                  detail={detail}
                  data={catalog.data}
                  go={go}
                  onPlan={(id) => {
                    setSelectedProgram(id)
                    setProgramEpoch((v) => v + 1)
                  }}
                  setDetail={setDetail}
                  openModel={openModel}
                />
              </ReadingWorkspace>
            </Suspense>
          </Modal>
        )}
      {toast && !detail && (
        <div className="toast" role="status">
          <Check size={16} />
          {toast}
        </div>
      )}
    </>
  )
}
function EmptyState({ text }: { text: string }) {
  return (
    <div className="empty-state">
      <Compass size={36} strokeWidth={1} />
      <p>{text}</p>
    </div>
  )
}

function CatalogStatus({
  error = false,
  onRetry,
}: {
  error?: boolean
  onRetry?: () => void
}) {
  return (
    <div className="catalog-status" role="status">
      <Orbit size={30} strokeWidth={1} />
      <h2>{error ? '资料暂时未能加载' : '正在打开研究资料'}</h2>
      <p>
        {error
          ? '请检查网络连接并重试；若网站刚更新，也可刷新页面。已有笔记仍保留在当前浏览器。'
          : '按需加载当前工作区所需的内容。'}
      </p>
      {error && (
        <button className="button secondary" onClick={onRetry}>
          重试加载
        </button>
      )}
    </div>
  )
}
