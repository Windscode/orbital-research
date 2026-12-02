import { lazy, Suspense, useState } from 'react'
import { Expand, Layers, GalleryHorizontalEnd } from 'lucide-react'
import { mediaItems, type ResearchMedia } from './media'

const ContactCompare=lazy(()=>import('./ContactCompare'))
const picks = [
  'rosetta-agilkia-navcam',
  'apollo11-eagle-descent',
  'webb-lights-out-inspection',
  'hubble-m100-wfpc-1993',
].map((id) => mediaItems.find((m) => m.id === id)!)
const labels = ['彗核表面', '月轨飞行', '地面试验', '星系成像']
export default function FolioLead({
  open,
}: {
  open: (m: ResearchMedia, list: ResearchMedia[]) => void
}) {
  const [active, setActive] = useState(0)
  const [pair,setPair]=useState(true)
  const item = picks[active]
  return (
    <><nav className="media-lead-switch" aria-label="影像阅览方式"><button aria-pressed={pair} onClick={()=>setPair(true)}><Layers size={15}/>双帧对读</button><button aria-pressed={!pair} onClick={()=>setPair(false)}><GalleryHorizontalEnd size={15}/>馆藏选片</button></nav>{pair?<Suspense fallback={<p role="status">正在打开双帧曝光…</p>}><ContactCompare/></Suspense>:<header className="image-folio">
      <div className="image-folio-intro">
        <small>MISSION IMAGE ARCHIVE</small>
        <h1>
          任务影像
          <br />
          与技术图解
        </h1>
        <p>
          查阅 {mediaItems.length}{' '}
          幅任务照片、仪器图与观测图。选择一幅影像，可以放大检查并追到原始出处。
        </p>
        <div
          className="folio-thumbs"
          role="group"
          aria-label="选择展出的任务影像"
        >
          {picks.map((m, i) => (
            <button
              key={m.id}
              onClick={() => setActive(i)}
              aria-pressed={i === active}
            >
              <img src={m.src} alt="" />
              <span>{labels[i]}</span>
            </button>
          ))}
        </div>
      </div>
      <figure>
        <button
          onClick={() => open(item, picks)}
          aria-label={'放大' + item.title}
        >
          <img
            key={item.id}
            src={item.src}
            alt={item.alt}
            style={{ objectFit: item.fit === 'contain' ? 'contain' : 'cover' }}
          />
          <span>
            <Expand size={16} /> 查看原幅
          </span>
        </button>
        <figcaption>
          <b>{item.title}</b>
          <small>{item.credit}</small>
        </figcaption>
      </figure>
    </header>}</>
  )
}
