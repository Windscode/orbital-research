import {
  lazy,
  Suspense,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import {
  Box,
  BookOpen,
  ChevronDown,
  Search,
  ExternalLink,
  Download,
} from 'lucide-react'
import vehicles from 'virtual:orbital-fleet'
import { assetUrl } from './assetUrl'
import { objectAddress } from './agencyData'
import LageosExhibit from './optics/LageosExhibit'
const MissionTurntable = lazy(() => import('./MissionTurntable'))
import {
  europeanCount,
  filterMissions,
  missionIndex,
  nasaCount,
  sourceLabels,
} from './missionIndexData'
import './mission-index.css'
const read = () => new URLSearchParams(location.hash.split('?')[1])
function initial() {
  const p = read()
  return {
    query: p.get('find') || '',
    field: p.get('field') || '',
    source: p.get('source') || 'all',
    sort: p.get('sort') || 'coverage',
  }
}
export default function MissionIndex({
  navigation,
  turning,
  onModel,
  onRead,
}: {
  navigation: ReactNode
  turning: boolean
  onModel: (v: { id: string }) => void
  onRead: (v: { id: string }) => void
}) {
  const [state, setState] = useState(initial),
    [limit, more] = useState(12)
  useEffect(() => {
    const sync = () => {
      setState(initial())
      more(12)
    }
    addEventListener('hashchange', sync)
    addEventListener('popstate', sync)
    return () => {
      removeEventListener('hashchange', sync)
      removeEventListener('popstate', sync)
    }
  }, [])
  const rows = useMemo(() => missionIndex(vehicles), []),
    fields = [...new Set(rows.map((r) => r.field))]
  const score = (r: (typeof rows)[number]) =>
    Number(!!r.vehicle) + Number(!!r.nasa.length) + Number(!!r.esa.length)
  const filtered = filterMissions(
      rows,
      state.query,
      state.field,
      state.source,
    ).sort((a, b) =>
      state.sort === 'name'
        ? a.name.localeCompare(b.name, 'zh-CN')
        : state.sort === 'year'
          ? (Number(a.vehicle?.year) || 9999) -
            (Number(b.vehicle?.year) || 9999)
          : score(b) - score(a),
    ),
    screening = !!state.query.trim() || !!state.field || state.source !== 'all'
  function change(patch: Partial<typeof state>, replace = false) {
    const next = { ...state, ...patch }
    setState(next)
    more(12)
    const p = read()
    p.set('exhibit', 'index')
    p.delete('model')
    p.delete('assembly')
    p.delete('part')
    for (const [k, v] of [
      ['find', next.query],
      ['field', next.field],
      ['source', next.source],
      ['sort', next.sort === 'coverage' ? '' : next.sort],
    ])
      if (v && v !== 'all') p.set(k, v)
      else p.delete(k)
    const href = '#/vehicles?' + p
    if (replace) history.replaceState(history.state, '', href)
    else if (location.hash !== href) location.hash = href
  }
  return (
    <section className="mission-index">
      <header className="fleet-top">
        {navigation}
        <div className="mi-lookup">
          <label>
            <Search size={20} />
            <input
              type="search"
              value={state.query}
              onChange={(e) => change({ query: e.target.value }, true)}
              aria-label="跨馆检索型号和构型"
              placeholder={'检索 ' + rows.length + ' 组'}
            />
          </label>
        </div>
      </header>
      {!screening &&
        (turning ? (
          <Suspense fallback={<p role="status">正在载入构型转台…</p>}>
            <MissionTurntable />
          </Suspense>
        ) : (
          <LageosExhibit />
        ))}
      <div className="mi-shelf">
        <header>
          <div className="mi-counts">
            <h2>
              型号索引 <output aria-live="polite">{filtered.length} 组</output>
            </h2>
            <p>
              本站模型 {vehicles.length}　NASA 原件 {nasaCount}　ESA 发布{' '}
              {europeanCount}
            </p>
          </div>
          {screening && (
            <button
              className="mi-reset"
              onClick={() =>
                change({
                  query: '',
                  field: '',
                  source: 'all',
                  sort: 'coverage',
                })
              }
            >
              清除筛选
            </button>
          )}
          <label>
            <span>任务领域</span>
            <select
              value={state.field}
              onChange={(e) => change({ field: e.target.value })}
            >
              <option value="">全部领域</option>
              {fields.map((f) => (
                <option key={f}>{f}</option>
              ))}
            </select>
          </label>
          <label>
            <span>资料来源</span>
            <select
              value={state.source}
              onChange={(e) => change({ source: e.target.value })}
            >
              {Object.entries(sourceLabels).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span>排列</span>
            <select
              value={state.sort}
              onChange={(e) => change({ sort: e.target.value })}
            >
              <option value="coverage">多来源优先</option>
              <option value="year">首飞年份优先</option>
              <option value="name">型号名称</option>
            </select>
          </label>
        </header>
        {filtered.slice(0, limit).map((r) => (
          <details key={r.id} className="mi-record">
            <summary>
              <span className="mi-thumb">
                <img
                  src={assetUrl(
                    r.nasa[0]?.preview ||
                      (r.vehicle
                        ? '/images/fleet-v26/' + r.id + '.webp'
                        : r.esa[0].preview),
                  )}
                  loading="lazy"
                  alt=""
                />
              </span>
              <span className="mi-title">
                <strong>{r.name}</strong>
                <small>
                  {r.vehicle?.year && r.vehicle.year + '　·　'}
                  {r.nasa[0]?.original ||
                    r.esa[0]?.original ||
                    r.vehicle?.organization}
                </small>
              </span>
              <span className="mi-domain">{r.field}</span>
              <span className="mi-badges">
                {r.vehicle && <i>可拆解</i>}
                {r.nasa.length > 0 && <i>NASA</i>}
                {r.esa.length > 0 && <i>ESA</i>}
              </span>
              <ChevronDown size={16} />
            </summary>
            <div className="mi-links">
              {r.vehicle && (
                <div>
                  <strong>本站构型</strong>
                  <button onClick={() => onModel(r.vehicle!)}>
                    <Box size={15} />
                    拆看部件
                  </button>
                  <button onClick={() => onRead(r.vehicle!)}>
                    <BookOpen size={15} />
                    型号档案
                  </button>
                </div>
              )}
              {r.nasa.map((o) => (
                <div key={o.id}>
                  <img loading="lazy" src={assetUrl(o.preview)} alt="" />
                  <strong>NASA · GLB</strong>
                  <a href={objectAddress(o.id)}>{o.name}</a>
                  <small>{(o.bytes / 1e6).toFixed(2)} MB</small>
                </div>
              ))}
              {r.esa.map((e) => (
                <div key={e.id}>
                  <img
                    loading="lazy"
                    src={assetUrl(e.preview)}
                    alt={e.name + '官方构型投影'}
                  />
                  <strong>ESA · {e.kind}</strong>
                  <a href={e.viewer} rel="noreferrer" target="_blank">
                    {e.name}
                    <ExternalLink size={13} />
                  </a>
                  <a href={e.obj} target="_blank" rel="noreferrer">
                    <Download size={14} /> OBJ · {(e.bytes / 1e6).toFixed(2)} MB
                  </a>
                  <a href={e.directory} target="_blank" rel="noreferrer">
                    格式目录
                  </a>
                </div>
              ))}
            </div>
          </details>
        ))}
        {!filtered.length && (
          <div className="mi-empty">
            <p>没有符合当前条件的型号。</p>
            <button
              onClick={() => change({ query: '', field: '', source: 'all' })}
            >
              显示全部型号
            </button>
          </div>
        )}
        {filtered.length > limit && (
          <button className="mi-more" onClick={() => more(limit + 18)}>
            继续浏览 · 还有 {filtered.length - limit} 组
          </button>
        )}
      </div>
    </section>
  )
}
