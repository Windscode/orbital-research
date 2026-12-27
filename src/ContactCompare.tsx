import { useState } from 'react'
import { Film, Focus } from 'lucide-react'
import { assetUrl } from './assetUrl'
import film from '../research/bennu-contact-v24.json'
import './contact-compare.css'
export default function ContactCompare() {
  const [position, setPosition] = useState(48)
  const before = film.frames[film.sample.frameIndex],
    after = film.frames[film.sample.frameIndex + 1]
  const delta = (Date.parse(after.utc) - Date.parse(before.utc)) / 1000
  return (
    <section className="contact-compare">
      <header>
        <small>OSIRIS-REx · SamCam</small>
        <h2>
          贝努取样，接触前后的
          <br />
          <em>{delta.toFixed(3)} 秒</em>
        </h2>
        <p>沿取样盘边缘找到一块亮石，拖动分界线，比较两次曝光中它的位置和阴影。</p>
        <div className="compare-times">
          <div>
            <i />
            接触前 <b>{before.timeLabel}</b>
          </div>
          <div>
            <i />
            接触后 <b>{after.timeLabel}</b>
          </div>
        </div>
        <p className="compare-note">
          2020.10.20 UTC · 原相机视场。航天器也在移动，两幅影像保留各自的拍摄视角。
        </p>
        <div className="compare-links">
          <a href={'#/home?edition=bennu&exposure=' + (film.sample.frameIndex + 1)}>
            <Film size={15} />
            查看整段连拍
          </a>
          <a href={'#/home?edition=bennu&exposure=' + (film.sample.frameIndex + 1) + '&view=pixels'}>
            <Focus size={15} />
            读取像元
          </a>
        </div>
      </header>
      <figure>
        <div className="contact-pair">
          <img src={assetUrl(after.src)} alt={after.alt} />
          <img
            className="compare-before"
            src={assetUrl(before.src)}
            alt={before.alt}
            style={{ clipPath: 'inset(0 ' + (100 - position) + '% 0 0)' }}
          />
          <div className="contact-seam" style={{ left: position + '%' }}>
            <b aria-hidden="true">↔</b>
          </div>
          <input
            aria-label="接触前后影像分界"
            aria-valuetext={'左侧接触前占 ' + position + '%'}
            type="range"
            min="0"
            max="100"
            value={position}
            onChange={(e) => setPosition(Number(e.target.value))}
          />
          <span className="contact-side pre">接触前</span>
          <span className="contact-side post">接触后</span>
        </div>
        <figcaption>
          {film.sequence.credit} ·{' '}
          <a href={film.sequence.sourceUrl} target="_blank" rel="noreferrer">
            影像出处
          </a>
        </figcaption>
      </figure>
    </section>
  )
}
