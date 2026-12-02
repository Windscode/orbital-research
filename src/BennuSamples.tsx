import { useState } from 'react'
import { ArrowUpRight, Images } from 'lucide-react'
import images from '../research/media-bennu-v24.json'
import { assetUrl } from './assetUrl'
import './bennu-samples.css'

const specimens = images.filter((image) => image.id.startsWith('bennu-sample-'))
const labels = ['团粒样', '均质粉末']

export default function BennuSamples() {
  const [index, select] = useState(0)
  const photo = specimens[index]
  return (
    <section className="bennu-specimens" aria-labelledby="bennu-specimen-heading">
      <div className="specimen-strip-head">
        <h2 id="bennu-specimen-heading">归还馆藏的两份样品</h2>
        <div role="group" aria-label="选择返回样品">
          {specimens.map((p, i) => (
            <button key={p.id} aria-pressed={index === i} onClick={() => select(i)}>
              {labels[i]}
            </button>
          ))}
        </div>
      </div>
      <figure>
        <a
          href={photo.assetUrl}
          target="_blank"
          rel="noreferrer"
          aria-label={'打开馆藏原图，' + photo.title}
        >
          <img
            src={assetUrl(photo.src)}
            width={photo.width}
            height={photo.height}
            alt={photo.alt}
          />
        </a>
        <figcaption aria-live="polite">
          <small>
            <Images size={14} /> NASA / JSC · ARES
          </small>
          <strong>{photo.title}</strong>
          <p>{photo.caption}</p>
          <a href={photo.sourceUrl} target="_blank" rel="noreferrer">
            保管员图注 <ArrowUpRight size={15} />
          </a>
        </figcaption>
      </figure>
      <footer>
        <a href="#/images">对照触地前后的照片</a>
        <a href="#/vehicles?model=osiris-rex&part=tagsam-arm">查看 TAGSAM 取样臂</a>
      </footer>
    </section>
  )
}
