import type { ResearchMedia } from './media'
import { assetUrl } from './assetUrl'
import './photo-collections.css'
const collections = [
  {
    id: 'saturn',
    label: '土星与环带',
    photo: '/images/saturn-v25/portrait.webp',
    test: (m: ResearchMedia) =>
      m.id.startsWith('saturn-') && m.id.endsWith('-v25'),
  },
  {
    id: 'esa',
    label: '欧洲科学飞行器',
    photo: '/images/european-v25/huygens-shell.webp',
    test: (m: ResearchMedia) => m.id.startsWith('europe-'),
  },
  {
    id: 'bennu',
    label: '贝努与取样器',
    photo: '/images/bennu-v24/osiris-rex-array-test.webp',
    test: (m: ResearchMedia) =>
      m.vehicleIds?.includes('osiris-rex') ||
      m.missionIds?.includes('osiris-rex') ||
      m.id.includes('bennu'),
  },
]
export function photoSelection() {
  const id = new URLSearchParams(location.hash.split('?')[1]).get('collection')
  return collections.find((c) => c.id === id)?.id || ''
}
export function selectPhotographs(media: ResearchMedia[], id: string) {
  const c = collections.find((c) => c.id === id)
  return c ? media.filter(c.test) : media
}
export default function PhotoCollections({
  id,
  items,
}: {
  id: string
  items: ResearchMedia[]
}) {
  return (
    <nav className="archive-drawers" aria-label="按任务图集筛选">
      <a href="#/images" aria-current={!id ? 'page' : undefined}>
        <small>摄影档案</small>
        <strong>全部影像</strong>
        <span>{items.length} 幅</span>
      </a>
      {collections.map((c) => (
        <a
          key={c.id}
          href={'#/images?collection=' + c.id}
          aria-current={id === c.id ? 'page' : undefined}
        >
          <img src={assetUrl(c.photo)} alt="" />
          <div>
            <strong>{c.label}</strong>
            <span>{selectPhotographs(items, c.id).length} 幅</span>
          </div>
        </a>
      ))}
    </nav>
  )
}
