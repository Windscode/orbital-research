import { useState } from 'react'
import {
  Bookmark,
  Check,
  ChevronDown,
  Database,
  FileText,
  GitCompareArrows,
  Orbit,
  Box,
  Activity,
  DraftingCompass,
  Waves,
  ArrowUpRight,
  ExternalLink,
} from 'lucide-react'
import type { Resource } from './types'
import { assetUrl } from './assetUrl'
import { resourceAccess } from './resourceAccess'
import { isApplicationEvidence } from './UsageEvidence'
import marks from '../research/software-marks.json'
import {fieldHref, fieldNoteFor} from './softwareFieldData'
import { items as instrumentPlates, plateAddress } from './instrumentPlates'

const markIndex = new Map(marks.map((m) => [m.id, m]))
const labels = {
  open: '开放 / 科研',
  source: '源码受限',
  commercial: '商业许可',
  restricted: '需申请',
  data: '公开数据',
  standard: '工程规范',
}
function Mark({ r, read }: { r: Resource; read: () => void }) {
  const mark = markIndex.get(r.id)
  if (mark)
    return (
      <button
        type="button" className={'sw-logo sw-logo-' + r.id}
        onClick={read} title={r.title} aria-label={'打开' + r.title + '档案'}
      >
        <img
          src={assetUrl('/images/software-marks/' + r.id + '.webp')}
          alt=""
          loading="lazy"
          width="76"
          height="38"
        />
      </button>
    )
  const access = resourceAccess(r)
  const Glyph =
    access === 'data'
      ? Database
      : access === 'standard'
        ? FileText
        : r.category === '轨道与任务'
          ? Orbit
          : r.category === '设计与优化'
            ? DraftingCompass
            : r.category === '多物理场'
              ? Waves
              : r.category === '飞行动力学'
                ? Activity
                : Box
  return (
    <span className="sw-symbol" aria-hidden="true">
      <Glyph size={24} strokeWidth={1.45} />
    </span>
  )
}
export function SoftwareRecord({
  resource: r,
  read,
  saved,
  toggle,
  chosen,
  full,
  compare,
  applications,
}: {
  resource: Resource
  read: () => void
  saved: boolean
  toggle: () => void
  chosen: boolean
  full: boolean
  compare: () => void
  applications: boolean
}) {
  const [open, setOpen] = useState(false)
  const evidence = r.usageEvidence?.find(isApplicationEvidence)
  const example = fieldNoteFor(r.id)
  const plate = instrumentPlates.find(p=>p.resourceIds.includes(r.id))
  const access = resourceAccess(r)
  return (
    <article className={'sw-record' + (open ? ' is-open' : '') + (chosen ? ' is-chosen' : '')}>
      <div className="sw-record-line">
        <Mark r={r} read={read} />
        <div className="sw-record-title">
          <button type="button" onClick={read}>
            {r.title}
          </button>
        </div>
        <div className="sw-record-copy">
          <p>{r.summary}</p>
          {example && <a href={fieldHref(r.id)}>
            <strong>实例</strong>{example.caseTitle}<ArrowUpRight size={14} />
          </a>}
          {plate && <a href={plateAddress(plate.id,false)} onClick={()=>requestAnimationFrame(()=>document.querySelector('.tool-gallery')?.scrollIntoView({block:'start'}))}>
            <strong>图版</strong>{plate.title}<ArrowUpRight size={14} />
          </a>}
        </div>
        <span className={'sw-access sw-access-' + access}>
          <i />
          {labels[access]}
        </span>
        <div className="sw-row-actions">
          <button
            type="button"
            onClick={toggle}
            aria-label={(saved ? '取消收藏' : '收藏') + r.title}
            aria-pressed={saved}
            title={saved ? '移出收藏' : '收藏'}
          >
            <Bookmark size={16} fill={saved ? 'currentColor' : 'none'} />
          </button>
          <button
            type="button"
            className="sw-add-compare"
            aria-label={r.title + ' 对比'}
            aria-pressed={chosen}
            disabled={full && !chosen}
            onClick={compare}
            title={chosen ? '移出对比' : full ? '最多可对比三项' : '加入对比'}
          >
            {chosen ? <Check size={16} /> : <GitCompareArrows size={17} />}
            {chosen ? '已选' : '对比'}
          </button>
          <button
            type="button"
            onClick={() => setOpen(!open)}
            aria-expanded={open}
            aria-label={(open ? '收起' : '展开') + r.title + '摘要'}
            title="输入、输出与范围"
          >
            <ChevronDown size={16} />
          </button>
        </div>
      </div>
      {open && (
        <div className="sw-row-body">
          <dl>
            {[
              ['输入', r.inputs],
              ['输出', r.outputs],
              ['边界', r.limitations],
              ['许可', r.license],
              ['实例', example?.status],
            ]
              .filter(([, v]) => v)
              .map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
          </dl>
          <div className="sw-more-line">
            {example && <a href={fieldHref(r.id)}>查看工程实例{example.files?.length ? '与 ' + example.files.length + ' 份附件' : ''}</a>}
            <button onClick={read}>
              {r.starterWorkflow?.length ? '打开步骤与资料' : '打开完整档案'}
            </button>
            {markIndex.has(r.id) && <a href={markIndex.get(r.id)!.page} target="_blank" rel="noreferrer">标识来源</a>}
            <a href={r.docsUrl} target="_blank" rel="noreferrer">
              官方文档 <ExternalLink size={12} />
            </a>
          </div>
        </div>
      )}
      {evidence && (open || applications) && (
        <div className="sw-proof">
          <b>{evidence.organization}</b>
          <p>{evidence.context}</p>
          <a href={evidence.sourceUrl} target="_blank" rel="noreferrer">
            应用记录 <ExternalLink size={12} />
          </a>
        </div>
      )}
    </article>
  )
}
