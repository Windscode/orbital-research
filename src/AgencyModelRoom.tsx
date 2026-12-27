import { lazy, Suspense, useEffect, useState } from 'react'
import { Box, ChevronDown, Download, ExternalLink, Image as Picture, Search } from 'lucide-react'
import { assetUrl } from './assetUrl'
import { agencyCollection, objectAddress } from './agencyData'
import vehicles from 'virtual:orbital-fleet'
import './agency-room.css'

const Viewport = lazy(() => import('./AgencyViewport'))
export default function AgencyModelRoom({
  onModel,
}: {
  onModel: (v: {id:string}) => void
}) {
  const groupName = '全部学科'
  const [group, setGroup] = useState(groupName),
    [query, setQuery] = useState(''),
    [live, setLive] = useState(false)
  const readObject = () =>
    new URLSearchParams(location.hash.split('?')[1]).get('object') || 'chandra'
  const [choice, setChoice] = useState(readObject)
  useEffect(() => {
    const sync = () => {
      setChoice(readObject())
      setLive(false)
    }
    window.addEventListener('hashchange', sync)
    return () => window.removeEventListener('hashchange', sync)
  }, [])
  const entries = agencyCollection?.entries || []
  const groups = [groupName, ...new Set(entries.map((o) => o.group))]
  const list = entries.filter(
    (o) =>
      (group === groupName || o.group === group) &&
      [o.name, o.original].join(' ').toLowerCase().includes(query.trim().toLowerCase()),
  )
  const record = list.find((o) => o.id === choice) || list[0]
  const local = vehicles.find((v) => v.id === record?.id) || vehicles.find((v) => v.id === record?.missionId)
  return (
    <section className="agency-room">
      <header className="agency-mast">
        <div>
          <small>NASA / 3D RESOURCES</small>
          <h2 className="agency-heading">NASA 原始模型</h2>
          <p>
            从 NASA 三维资源库筛入 {entries.length}{' '}
            件民用科学任务模型。查看原发布构型、旋转网格，或下载相同版本的 GLB。
          </p>
        </div>
        <a href={agencyCollection?.source} target="_blank" rel="noreferrer">
          NASA 馆藏 <ExternalLink size={14} />
        </a>
      </header>
      <div className="agency-desk">
        <aside className="agency-index">
          <div className="agency-filter">
            <label>
              <Search size={15} />
              <input
                aria-label="检索机构原模"
                placeholder="任务名称或缩写"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value)
                  setLive(false)
                }}
              />
            </label>
            <select
              value={group}
              aria-label="原模所属学科"
              onChange={(e) => {
                setGroup(e.target.value)
                setLive(false)
              }}
            >
              {groups.map((g) => (
                <option key={g}>{g}</option>
              ))}
            </select>
          </div>
          <div className="agency-count">{list.length} 件模型</div>
          <label className="agency-mob-picker">
            选择原模
            <select
              aria-label="选择机构原模"
              value={record?.id || ''}
              onChange={(e) => {
                location.hash = objectAddress(e.target.value)
              }}
            >
              {list.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
          <nav aria-label="机构原模型号">
            {list.map((s) => (
              <a
                key={s.id}
                href={objectAddress(s.id)}
                aria-current={record?.id === s.id ? 'page' : undefined}
              >
                <img src={assetUrl(s.preview)} loading="lazy" alt="" />
                <span>{s.name}</span>
              </a>
            ))}
          </nav>
        </aside>
        {record ? (
          <div className="agency-plinth">
            <div className="agency-frame">
              {live ? (
                <Suspense fallback={<p role="status">正在打开三维视图…</p>}>
                  <Viewport key={record.id} record={record} />
                </Suspense>
              ) : (
                <button
                  onClick={() => setLive(true)}
                  className="agency-stage"
                  aria-label={'旋转查看' + record.name + '原模'}
                >
                  <img src={assetUrl(record.preview)} alt={record.name + '的三维模型投影'} />
                  <span>
                    <Box size={16} />
                    打开三维原件
                  </span>
                </button>
              )}
            </div>
            <div className="agency-description">
              <span>
                {record.group}　/　GLB {(record.bytes / 1e6).toFixed(2)} MB
              </span>
              <h2>{record.name}</h2>
              <p>{record.original}　·　{record.previewKind || '该构型官方预览'}</p>
              <div className="agency-counts">
                <span>
                  <b>{record.meshes}</b> 网格定义
                </span>
                <span>
                  <b>{record.materials}</b> 材质
                </span>
                <span>
                  <b>{record.nodes}</b> 场景节点
                </span>
              </div>
              <div className="agency-actions">
                <button onClick={() => setLive(!live)}>
                  {live ? <Picture size={15} /> : <Box size={15} />}{' '}
                  {live ? '返回馆藏投影' : '旋转查看'}
                </button>
                <a
                  href={record.local ? assetUrl(record.local) : record.asset}
                  download={record.id + '.glb'}
                >
                  <Download size={15} />
                  下载 GLB
                </a>
                <a href={record.page} target="_blank" rel="noreferrer">
                  原发布目录 <ExternalLink size={14} />
                </a>
                {local && <button onClick={() => onModel(local)}>对读本站部件模型</button>}
              </div>
              <details>
                <summary>
                  原件与使用说明 <ChevronDown size={13} />
                </summary>
                <p>
                  模型取自 NASA-3D-Resources 的固定版本，投影来源标在型号下方。GLB
                  保存原发布方的网格与材质。页面会将整机居中以便旋转，内部的网格命名及分组依原文件；显示大小不代表实际尺寸。
                </p>
                <a href={agencyCollection.rights} target="_blank" rel="noreferrer">
                  NASA 媒体使用说明
                </a>
                <br />
                <small>Git blob　{record.blob}</small>
              </details>
            </div>
          </div>
        ) : (
          <div className="agency-empty">
            <h2>没有匹配的型号</h2>
            <button
              onClick={() => {
                setGroup(groupName)
                setQuery('')
              }}
            >
              显示全部机构原模
            </button>
          </div>
        )}
      </div>
    </section>
  )
}
