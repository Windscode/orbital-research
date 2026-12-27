import { useState } from 'react'
import { ChevronDown, ExternalLink, FileCheck2 } from 'lucide-react'
import updates from '../research/document-revisions-v29.json'
import flags from 'virtual:orbital-review-flags'

import type AuditData from '../research/tools-audit-v26.json'
type RecordFile = typeof AuditData
const titles = {
  homepage: '项目主页',
  docs: '技术文档',
  license: '许可与获取',
  application: '工程应用',
}
const stateLabels = {
  verified: '已核对',
  blocked: '访问受限',
  pending: '待确认',
  na: '无直接案例',
}

export default function ToolReview({ id }: { id: string }) {
  const [report, put] = useState<RecordFile>()
  const [error, failed] = useState(false)
  const states = flags[id]
  const update = updates.find((r) => r.id === id)
  if (!states) return null
  const row = report?.records.find((r) => r.id === id)
  const caution =
    states.license === 'pending'
      ? '许可范围待确认'
      : states.docs === 'blocked'
        ? '文档直连受限'
        : states.homepage === 'blocked'
          ? '主页直连受限'
          : states.docs === 'pending'
            ? '文档待确认'
            : states.homepage === 'pending'
              ? '主页待确认'
              : ''
  async function fetchReport() {
    if (report) return
    failed(false)
    try {
      put((await import('../research/tools-audit-v26.json')).default)
    } catch {
      failed(true)
    }
  }
  return (
    <details
      className="reader-check"
      onToggle={(e) => {
        if (e.currentTarget.open) void fetchReport()
      }}
    >
      <summary>
        <FileCheck2 size={18} />
        <b>资料核查记录</b>
        <span data-caution={!!caution}>
          {update
            ? '另有勘误版'
            : caution ||
              (states.application === 'verified' ? '含应用出处' : '文档与许可')}
        </span>
        <ChevronDown size={17} />
      </summary>
      {error ? (
        <button onClick={fetchReport}>重新载入记录</button>
      ) : row && report ? (
        <div>
          {update && (
            <div className="check-intro">
              <time>{update.checkedOn}</time>
              <span>
                {update.label}。{update.scope}
              </span>
            </div>
          )}
          <div className="check-intro">
            <time>{report.checkedOn}</time>
            <span>{row.note}</span>
          </div>
          <dl>
            {(['license', 'application', 'homepage', 'docs'] as const).map(
              (k) => {
                const entry = row[k]
                const refs = 'sources' in entry ? entry.sources : [entry.url]
                return (
                  <div key={k}>
                    <dt>
                      {titles[k]}
                      <span data-status={states[k]}>
                        {stateLabels[states[k]]}
                      </span>
                    </dt>
                    <dd>
                      <p>{entry.reason}</p>
                      {refs.map((url, i) => (
                        <a
                          href={url}
                          key={url}
                          target="_blank"
                          rel="noreferrer"
                        >
                          <span>
                            {'title' in entry && entry.title
                              ? entry.title
                              : (refs.length > 1 ? i + 1 + ' · ' : '') +
                                new URL(url).hostname}
                          </span>
                          <ExternalLink size={13} />
                        </a>
                      ))}
                      {'http' in entry && entry.http !== null && (
                        <small>
                          HTTP {entry.http}
                          {'finalUrl' in entry &&
                          entry.finalUrl &&
                          entry.finalUrl !== entry.url
                            ? '　转至 ' + new URL(entry.finalUrl).hostname
                            : ''}
                        </small>
                      )}
                    </dd>
                  </div>
                )
              },
            )}
          </dl>
          <p className="check-note">
            链接状态记录当日公开访问的结果。受限可能来自登录要求、访问检查或网络条件。许可与案例按各自的原文核对，适用版本和使用范围以出处为准。
          </p>
        </div>
      ) : (
        <p role="status">正在读取核查记录…</p>
      )}
    </details>
  )
}
