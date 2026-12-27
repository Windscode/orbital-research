import { useState } from 'react'
import { ArrowUpRight, Download, Link2, X } from 'lucide-react'
import { comparisonCsv, comparisonRows } from './softwareComparisons'
import { matrixDomains } from './softwareMatrixData'
import { isApplicationEvidence } from './UsageEvidence'
import { fieldHref, fieldNoteFor } from './softwareFieldIndex'
import SoftwareCasePlate from './SoftwareCasePlate'
import type { ToolCard } from './directoryData'
import './software-comparison.css'

function sources(resource: ToolCard) {
  const evidence = resource.usageEvidence ?? []
  const applications = evidence.filter(isApplicationEvidence)
  const platform = evidence.filter((e) => e.evidenceType === '相关软件平台案例')
  const items = applications.length ? applications : platform.length ? platform : evidence
  const note = fieldNoteFor(resource.id)
  return (
    <div className="sw-compare-sources">
      {note && <a href={fieldHref(note.id)}>工程实例 · {note.caseTitle} <ArrowUpRight size={14} /></a>}
      {!applications.length && !!platform.length && <p>资料确认采用所属平台，未明确是否使用此模块。</p>}
      {items.map((item) => (
        <div key={item.organization + item.sourceUrl}>
          <small>{item.evidenceType}</small>
          <a href={item.sourceUrl} target="_blank" rel="noreferrer">{item.organization} <ArrowUpRight size={14} /></a>
          <p>{item.context}</p>
        </div>
      ))}
      <a href={resource.docsUrl} target="_blank" rel="noreferrer">官方文档 <ArrowUpRight size={14} /></a>
    </div>
  )
}

function download(items: ToolCard[]) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([comparisonCsv(items)], { type: 'text/csv;charset=utf-8' }))
  link.download = 'orbital-' + items.map((r) => r.id).join('-') + '.csv'
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}

const rows = [...comparisonRows, { name: '应用与依据', value: sources }]

export default function SoftwareComparison({ resources, comparing, onRead, update, close }: {
  resources: ToolCard[]
  comparing: ToolCard[]
  onRead: (r: ToolCard) => void
  update: (next: string[]) => void
  close: () => void
}) {
  const ids = comparing.map((r) => r.id)
  const [copied, setCopied] = useState('')
  const [fallback, setFallback] = useState('')
  const href = location.href
  async function share() {
    try {
      await navigator.clipboard.writeText(href)
      setCopied(href)
      setFallback('')
    } catch {
      setFallback(href)
    }
  }
  return (
    <>
      <header className="sw-compare-head">
        <h2>工具能力对比</h2>
        <div>
          <button onClick={share}><Link2 size={16} /><span aria-live="polite">{copied === href ? '链接已复制' : '复制链接'}</span></button>
          <button onClick={() => download(comparing)}><Download size={16} />导出 CSV</button>
          <button onClick={close} aria-label="关闭工具对比"><X size={17} />收起</button>
        </div>
      </header>
      {fallback === href && <label className="sw-copy-fallback">请复制此链接
        <input readOnly value={href} onFocus={(e) => e.currentTarget.select()} autoFocus />
      </label>}
      <div className="sw-compare-pick" role="group" aria-label="更换对比工具">
        {[0, 1, 2].map((position) => (
          <label key={position}>
            <span>0{position + 1}</span>
            <select
              aria-label={'对比工具 ' + (position + 1)}
              value={ids[position] ?? ''}
              onChange={(e) => {
                const next = [...ids]
                next[position] = e.target.value
                update(next.filter(Boolean))
              }}
            >
              {position === 2 && <option value="">{ids[2] ? '移除第三项' : '添加第三项'}</option>}
              {matrixDomains.map((category) => (
                <optgroup label={category} key={category}>
                  {resources.filter((r) => r.category === category).map((r) => (
                    <option value={r.id} key={r.id} disabled={ids[position] !== r.id && ids.includes(r.id)}>{r.title}</option>
                  ))}
                </optgroup>
              ))}
            </select>
          </label>
        ))}
      </div>
      <SoftwareCasePlate ids={ids} />
      <table className="sw-criteria" aria-label="工具选型依据">
        <thead>
          <tr>
            <th scope="col">选型依据</th>
            {comparing.map((r) => (
              <th scope="col" key={r.id}>
                <button onClick={() => onRead(r)}>{r.title} <ArrowUpRight size={15} /></button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.name}>
              <th scope="row">{row.name}</th>
              {comparing.map((r) => (
                <td key={r.id}>
                  <button className="sw-compact-name" onClick={() => onRead(r)}>{r.title} <ArrowUpRight size={14} /></button>
                  {row.value(r)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </>
  )
}
