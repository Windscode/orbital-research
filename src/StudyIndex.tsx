import { filterStudies, materialGroups, studies } from './studyCatalog'
import { useEffect, useState } from 'react'
import { ArrowRight, ArrowUpRight, Search } from 'lucide-react'
import { assetUrl } from './assetUrl'
import './study-index.css'

const plates: Record<string, { src: string; alt: string }> = {
  records: {
    src: '/data/soho-recovery/working.webp',
    alt: 'SOHO 恢复工作期间的任务控制室',
  },
  observations: {
    src: '/data/soho-recovery/42089365.webp',
    alt: 'EIT 171 埃通道原幅缩略图',
  },
  bench: {
    src: '/data/project-bearing/instrument.webp',
    alt: '钢板承压试验的相机和夹具',
  },
  models: { src: '/data/project-bearing/mesh.webp', alt: '有限元网格局部' },
}
const groups = ['全部', '任务与系统', '公开数据', '解析基准', '估计与验证']
function readFilters() {
  const p = new URLSearchParams(location.hash.split('?')[1]),
    type = p.get('type') || '全部'
  return {
    type: groups.includes(type) ? type : '全部',
    q: p.get('q') || '',
    expanded: p.get('layout') === 'detail',
    material: materialGroups.find((m) => m.id === p.get('material'))?.id || '',
  }
}
export default function StudyIndex({
  saved,
  toggle,
}: {
  saved: string[]
  toggle: (id: string) => void
}) {
  const [filters, setFilters] = useState(readFilters),
    { type: filter, q: query, material, expanded } = filters
  useEffect(() => {
    const restore = () => setFilters(readFilters())
    window.addEventListener('hashchange', restore)
    return () => window.removeEventListener('hashchange', restore)
  }, [])
  function update(
    type: string,
    q: string,
    replace = false,
    nextMaterial = material,
    showDetails = expanded,
  ) {
    const p = new URLSearchParams()
    if (type !== '全部') p.set('type', type)
    if (q) p.set('q', q)
    if (showDetails) p.set('layout', 'detail')
    if (nextMaterial) p.set('material', nextMaterial)
    const address = '#/research' + (p.size ? '?' + p : '')
    setFilters({ type, q, material: nextMaterial, expanded: showDetails })
    if (location.hash !== address) {
      if (replace) history.replaceState(history.state, '', address)
      else location.hash = address
    }
  }

  const results = filterStudies(filter, query, material)
  return (
    <div className="study-index content-wrap">
      <header className="research-material-desk">
        <div>
          <span className="study-overline">ORBITAL / RESEARCH</span>
          <h1>研究专题</h1>
          <p>
            从任务日志、仪器原始数据、试验记录和计算模型查阅专题。
          </p>
          <button
            className="study-all-material"
            aria-pressed={!material}
            onClick={() => update(filter, query, false, '')}
          >
            全部资料形态
          </button>
        </div>
        <div
          className="material-plates"
          role="group"
          aria-label="按资料形态筛选"
        >
          {materialGroups.map((m) => (
            <button
              key={m.id}
              aria-pressed={material === m.id}
              onClick={() =>
                update(filter, query, false, material === m.id ? '' : m.id)
              }
            >
              <img src={assetUrl(plates[m.id].src)} alt={plates[m.id].alt} />
              <span>
                {m.label}
                <b>{filterStudies(filter, query, m.id).length}</b>
              </span>
            </button>
          ))}
        </div>
      </header>
      <div className="study-index-controls">
        <label className="mobile-facet">类型<select aria-label="选择研究类型" value={filter} onChange={e=>update(e.target.value,query)}>{groups.map(f=><option key={f}>{f}</option>)}</select></label>
        <div role="group" aria-label="筛选研究类型">
          {groups.map((f) => (
            <button
              key={f}
              aria-pressed={filter === f}
              onClick={() => update(f, query)}
            >
              {f}{' '}
              <small>
                {f === '全部'
                  ? studies.length
                  : studies.filter((s) => s.group === f).length}
              </small>
            </button>
          ))}
        </div>
        <label>
          <Search size={16} />
          <input
            aria-label="搜索研究与算例"
            placeholder="搜索任务、仪器、气动力、轨道…"
            value={query}
            onChange={(e) => update(filter, e.target.value, true)}
          />
        </label>
      </div>
      <div className="study-result-bar">
        <div className="study-result-count" role="status">
          {results.length} 项研究
          {(query || filter !== '全部' || material) && (
            <button
              className="study-reset"
              onClick={() => update('全部', '', false, '')}
            >
              清除全部筛选
            </button>
          )}
        </div>
        <div
          className="study-layout-choice"
          role="group"
          aria-label="索引显示形式"
        >
          <button
            aria-pressed={!expanded}
            onClick={() => update(filter, query, false, material, false)}
          >
            题名目录
          </button>
          <button
            aria-pressed={expanded}
            onClick={() => update(filter, query, false, material, true)}
          >
            资料与结果
          </button>
        </div>
      </div>
      <div className={'study-index-grid' + (expanded ? '' : ' study-lines')}>
        {results.map((s) => (
          <article className={`study-index-card ${s.accent || ''}`} key={s.id}>
            <div className="study-card-meta">
              <span>
                {s.group} / {s.field}
              </span>
              <button
                className="study-bookmark"
                aria-label={
                  s.title +
                  ' · ' +
                  (saved.includes('study-' + s.id)
                    ? '移出阅读队列'
                    : '加入阅读队列')
                }
                aria-pressed={saved.includes('study-' + s.id)}
                onClick={() => toggle('study-' + s.id)}
              >
                {saved.includes('study-' + s.id) ? '已收藏' : '收藏'}
              </button>
            </div>
            <h2>
              <a href={s.href}>
                {s.title}
                <ArrowUpRight size={19} />
              </a>
            </h2>
            <p className="study-card-question">{s.question}</p>
            <dl>
              <div>
                <dt>
                  {s.group === '任务与系统' || s.group === '公开数据'
                    ? '使用资料'
                    : '输入'}
                </dt>
                <dd>{s.input}</dd>
              </div>
              <div>
                <dt>
                  {s.group === '任务与系统'
                    ? '阅读重点'
                    : s.group === '公开数据'
                      ? '可以检查'
                      : '计算结果'}
                </dt>
                <dd>{s.output}</dd>
              </div>
            </dl>
            <footer>
              <span>{s.files}</span>
              <a href={s.href}>
                打开研究
                <ArrowRight size={16} />
              </a>
            </footer>
          </article>
        ))}
      </div>
      {!results.length && (
        <p className="study-empty">
          没有匹配的研究。可以清空搜索，或切换研究类型。
        </p>
      )}
      <section className="study-next">
        <div>
          <span className="study-overline">RESEARCH PLANS</span>
          <h2>研究计划与工具链</h2>
          <p>
            六条研究路线列出所需知识、输入文件和验收条件。工具目录可按工作任务筛选软件。
          </p>
        </div>
        <a href="#/research?view=routes">
          查看研究路线
          <ArrowUpRight size={17} />
        </a>
        <a href="#/resources">
          查找工具与数据
          <ArrowUpRight size={17} />
        </a>
      </section>
    </div>
  )
}
