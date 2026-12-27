import { ArrowUpRight } from 'lucide-react'
import type { Source } from './types'
export default function SourceLinks({ sources }: { sources: Source[] }) {
  return (
    <div className="sources">
      <h4>引用资料</h4>
      {sources.map((s, i) => (
        <a key={i} href={s.url} target="_blank" rel="noreferrer">
          <span className="mono">{String(i + 1).padStart(2, '0')}</span>
          <span className="source-title-host">
            {s.title}
            <small>{new URL(s.url).hostname}</small>
          </span>
          <ArrowUpRight size={15} />
        </a>
      ))}
    </div>
  )
}
