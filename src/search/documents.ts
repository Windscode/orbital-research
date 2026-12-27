import type { ResearchCatalog } from '../catalog'
import type { Detail } from '../types'
import { studySearchEntries } from '../studyCatalog'
import { workedExamples } from '../workedExampleIndex'
import { labSearchEntries } from '../lab/catalog'
import { searchCatalog } from '../catalogData'
import type { SearchableResearch } from '../researchSearch'

export type Destination =
  | { page: string }
  | { plan: string }
  | { image: string }
  | { kind: Exclude<Detail['kind'], 'about'> }
export type SearchDocument = SearchableResearch & Destination
export type SearchHeading = Omit<SearchableResearch, 'searchText'> & Destination
type Catalog = Pick<
  ResearchCatalog,
  | 'lessons'
  | 'resources'
  | 'vehicles'
  | 'mediaItems'
  | 'briefings'
  | 'dossiers'
  | 'workflows'
>
// Run inside the build, never fetch whole application records to build the client index.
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

export function makeDocuments({
  lessons,
  resources,
  vehicles,
  briefings,
  workflows,
  dossiers,
  mediaItems,
}: Catalog): SearchDocument[] {
  return [
    ...studySearchEntries([
      ...searchCatalog.collectionEntries,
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
        summary: '把 15 种航天器的太阳翼放在同一把尺上，核对任务手册与结构点。',
        searchText:
          '翼展 模型 Dawn InSight Lucy OSIRIS-REx 天舟 天宫 天问 罗塞塔 火星快车 金星快车 MRO 贝皮科伦坡 JUICE MAVEN Landsat 1 磁强计 陆地卫星 木星冰卫星',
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
        searchText: '软件目录 标志 工具图表 许可 分布矩阵 网格 剖面 Gmsh',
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
        searchText: 'Galileo ASI PDS 木星 仪器 压力 温度 采样 TAB CSV Python',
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
      kind: 'lesson' as const,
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
      kind: 'resource' as const,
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
        ...(item.dataProducts || []).map((d) => d.name + ' ' + d.description),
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
      kind: 'vehicle' as const,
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
        ...(item.technicalNotes || []).map((n) => n.title + ' ' + n.detail),
        item.source.title,
        ...(item.additionalSources || []).map((s) => s.title),
        ...item.tags,
      ].join(' '),
      label: '研究情报',
      kind: 'briefing' as const,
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
      plan: program.id,
    })),
    ...(searchCatalog.intelligenceSources ?? []).map((source) => ({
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
      image: media.src,
    })),
  ]
}
