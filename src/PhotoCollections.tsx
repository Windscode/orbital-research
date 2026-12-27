import { ChevronDown } from 'lucide-react'
import type { ResearchMedia } from './media'
import { archiveHash, collections, selectPhotographs } from './missionArchive/archive'
import './photo-collections.css'

export default function PhotoCollections({ id, items }: { id: string; items: ResearchMedia[] }) {
  const tabs = collections.map(c => ({
    ...c, count: selectPhotographs(items, c.id).length,
    href: archiveHash(location.hash, { collection: c.id, image: '', compare: false }),
  }))

  return <nav className="plates-collections" aria-label="按任务图集筛选">
    <div>
      {tabs.map(c => <a href={c.href} key={c.id} aria-current={id === c.id ? 'page' : undefined}>
        {c.label} <small>{c.count}</small>
      </a>)}
    </div>
    <label>
      <select aria-label="选择任务图集" value={id} onChange={event => {
        const tab = tabs.find(c => c.id === event.target.value)
        if (tab) location.hash = tab.href
      }}>
        {tabs.map(c => <option key={c.id} value={c.id}>{c.label}　{c.count}</option>)}
      </select>
      <ChevronDown size={15} aria-hidden="true"/>
    </label>
  </nav>
}
