import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { RefObject } from 'react'
import type { Continuation } from './research/continuations'
import { ArrowUpRight, History, LibraryBig } from 'lucide-react'
import { assetUrl } from './assetUrl'

const plates = {
  ring: {
    name: 'B 环深处的两路接收信号',
    kind: '卡西尼 · 无线电科学',
    href: '#/research?view=rings&radius=107000&field=tau',
    img: '/images/saturn-v25/jewel-small.webp',
  },
  star: {
    name: '圈选 M67 的共同自行',
    kind: 'Gaia DR3 · 目录数据',
    href: '#/resources?bench=gaia-archive',
    img: '/images/software-v25/m67-field.webp',
  },
  frame: {
    name: '读一帧土星的原始与标定像元',
    kind: 'VICAR · 影像样本',
    href: '#/resources?bench=jpl-vicar',
    img: '/data/software-v25/iss-iof.webp',
  },
  pixels: {
    name: '采样头触地前的一帧',
    kind: '观测原件 · SamCam',
    href: '#/home?exposure=6&view=pixels',
    img: '/images/bennu-v24/samcam-069-thumb.webp',
  },
  structure: {
    name: 'OSIRIS-REx 的取样臂与返回舱',
    kind: '飞行器 · 三维构型',
    href: '#/vehicles?model=osiris-rex',
    img: '/images/bennu-v24/osiris-rex-array-test.webp',
  },
  mesh: {
    name: '从 BDF 节点读出面板质量',
    kind: '工程实例 · pyNastran',
    href: '#/resources?bench=pynastran',
    img: '/images/software-marks/pynastran.webp',
  },
  model: {
    name: '两组太阳翼并排有多宽',
    kind: '型号档案 · 尺度对照',
    href: '#/vehicles?exhibit=scale',
    img: '/models/dawn.webp',
  },
  mars: {
    name: '火星轨道器在地表经过哪里',
    kind: '工程图版 · SPICE',
    href: '#/resources?plate=mro-groundtrack',
    img: '/images/instruments/mro-groundtrack.webp',
  },
  earth: {
    name: '近地轨道在地面留下什么轨迹',
    kind: '轨道实验 · 坐标与时间',
    href: '#/lab?experiment=observe',
    img: '/images/editorial-v23/hubble-release.webp',
  },
  lens: {
    name: '珠江口的假彩色河网',
    kind: '遥感图版 · GDAL',
    href: '#/resources?plate=landsat-delta',
    img: '/images/instruments/landsat-delta.webp',
  },
  hera: {
    name: '同一个小行星的两个波段',
    kind: '任务情报 · Hera',
    href: '#/intelligence?observation=channels&channel=tiri',
    img: '/images/editorial-v23/hera-didymos.webp',
  },
  project: {
    name: '销孔钢板载荷的两次交点',
    kind: '个人项目 · 结构实验',
    href: '#/project?section=bearing-test',
    img: '/data/project-bearing/instrument.webp',
  },
  graph: {
    name: '从坐标与时间开始',
    kind: '知识图谱 · 轨道与任务',
    href: '#/knowledge?view=graph&node=frames-and-time',
    img: '/images/editorial-v23/goldstone-dss14.webp',
  },
} as const
const related: Record<string, (keyof typeof plates)[]> = {
  home: ['ring', 'frame'],
  vehicles: ['pixels', 'hera'],
  resources: ['project', 'mars'],
  lab: ['mars', 'graph'],
  research: ['mesh', 'lens'],
  knowledge: ['star', 'ring'],
  intelligence: ['star', 'structure'],
  project: ['mesh', 'graph'],
  images: ['frame', 'ring'],
}
type Visit = { href: string; title: string }
const key = 'orbital-tab-reading'
const localRoute = /^#\/(?:home|research|knowledge|intelligence|resources|vehicles|lab|project|images)(?:\?|$)/
function saveLog(next: Visit[]) {
  try {
    if (next.length) sessionStorage.setItem(key, JSON.stringify(next))
    else sessionStorage.removeItem(key)
  } catch {
    /* The current tab can still display its in-memory list. */
  }
}
function readLog(): Visit[] {
  try {
    const data = JSON.parse(sessionStorage.getItem(key) || '[]')
    return Array.isArray(data)
      ? data
          .filter(
            (v) =>
              typeof v?.title === 'string' &&
              typeof v?.href === 'string' &&
              localRoute.test(v.href),
          )
          .slice(0, 7)
      : []
  } catch {
    return []
  }
}
export default function ReadingConnections({
  page,
  href,
  title,
  study,
  capture,
}: {
  capture: RefObject<(() => void) | null>
  study?: string
  page: string
  href: string
  title: string
}) {
  const [tab, setTab] = useState<'related' | 'recent'>('related'),
    [visits, setVisits] = useState<Visit[]>(readLog)
  const [collection, setCollection] = useState<{
    id: string
    links: Continuation[]
  } | null>(null)
  useEffect(() => {
    if (!study) return
    let active = true
    import('./research/continuations')
      .then(({ continueStudy }) => {
        if (active) setCollection({ id: study, links: continueStudy(study) })
      })
      .catch(() => {
        if (active) setCollection({ id: study, links: [] })
      })
    return () => {
      active = false
    }
  }, [study])
  const suggestions =
    collection && collection.id === study ? collection.links : []
  const persisted = useRef(visits)
  useEffect(() => {
    if (visits !== persisted.current) {
      persisted.current = visits
      saveLog(visits)
    }
  }, [visits])
  // Instruments replace the address without re-rendering App. Commit the
  // final position on departure only, never one visit per drag. When Back
  // fires popstate first, keep its source even if React renders before hashchange.
  const beforePop = useRef<string | null>(null)
  useLayoutEffect(() => {
    function remember(from: string, to: string) {
      if (from === to || !localRoute.test(to)) return
      const [page, query] = from.split('?')
      const [destination, updated] = to.split('?')
      if (page !== destination) return
      const a = new URLSearchParams(query)
      const b = new URLSearchParams(updated)
      if (['read', 'model', 'bench'].some(k => a.get(k) !== b.get(k))) return
      setVisits(old => {
        if (!old.some(v => v.href === from) || old.some(v => v.href === to)) return old
        return old.map(v => v.href === from ? { ...v, href: to } : v)
      })
    }
    const pop = () => { beforePop.current = href }
    const change = (event: HashChangeEvent) => {
      const from = beforePop.current ?? href
      beforePop.current = null
      if (event.oldURL) remember(from, new URL(event.oldURL).hash)
    }
    // Inline readers and models use pushState, which emits neither event.
    capture.current = () => remember(href, location.hash)
    window.addEventListener('popstate', pop)
    window.addEventListener('hashchange', change)
    return () => {
      capture.current = null
      window.removeEventListener('popstate', pop)
      window.removeEventListener('hashchange', change)
    }
  }, [href, capture])
  useEffect(() => {
    if (!title || !localRoute.test(href)) return
    setVisits((old) => {
      if (old[0]?.title === title && old[0]?.href === href) return old
      const next = [
        { title, href },
        ...old.filter((v) => v.title !== title && v.href !== href),
      ].slice(0, 7)
      return next
    })
  }, [href, title])
  const recent = visits.filter((v) => v.href !== href).slice(0, 5)
  return (
    <aside className="reading-connections" aria-label="延伸阅读与本页足迹">
      <div className="connections-head">
        <div>
          <button
            onClick={() => setTab('related')}
            aria-pressed={tab === 'related'}
          >
            <LibraryBig size={17} />
            {study ? '接着研究' : '相关案卷'}
          </button>
          <button
            onClick={() => setTab('recent')}
            aria-pressed={tab === 'recent'}
          >
            <History size={17} />
            本次阅读
          </button>
        </div>
        {tab === 'recent' && visits.length > 0 && (
          <button
            onClick={() => setVisits([])}
          >
            清空足迹
          </button>
        )}
      </div>
      {tab === 'related' ? (
        <div
          className={
            suggestions.length
              ? 'connections-plates has-studies'
              : 'connections-plates'
          }
        >
          {study && study !== collection?.id ? (
            <span className="connections-pending" role="status">
              正在读取相关研究…
            </span>
          ) : suggestions.length ? (
            suggestions.map((p) => (
              <a key={p.id} href={p.href} className="continuation">
                <img
                  className={p.model ? 'study-model' : ''}
                  src={assetUrl(p.img)}
                  alt=""
                  loading="lazy"
                  decoding="async"
                />
                <span>
                  <small>{p.kind}</small>
                  <strong>{p.name}</strong>
                  <em>{p.reason}</em>
                </span>
                <ArrowUpRight size={17} aria-hidden="true" />
              </a>
            ))
          ) : (
            (Object.hasOwn(related, page) ? related[page] : related.home).map((k) => {
              const p = plates[k]
              return (
                <a key={k} href={p.href}>
                  <img src={assetUrl(p.img)} alt="" loading="lazy" />
                  <span>
                    <small>{p.kind}</small>
                    <strong>{p.name}</strong>
                  </span>
                </a>
              )
            })
          )}
        </div>
      ) : (
        <div className="connections-log">
          {recent.length ? (
            recent.map((v, i) => (
              <a key={v.href} href={v.href}>
                <small>{i === 0 ? '上次打开' : '已浏览'}</small>
                {v.title}
              </a>
            ))
          ) : (
            <p>打开其他资料后，可在这里找回这个标签页里读过的内容。</p>
          )}
        </div>
      )}
    </aside>
  )
}
