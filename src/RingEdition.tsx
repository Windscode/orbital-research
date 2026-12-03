import { useState } from 'react'
import { AudioLines, Expand, SlidersHorizontal } from 'lucide-react'
import { assetUrl } from './assetUrl'
import plates from '../research/media-saturn-v25.json'
import sample from '../research/ring-foundation-v25.json'
import { features, fmtKm, ringStudy } from './ringSignals'
import './ring-edition.css'
const frames = [
  plates.find((i) => i.id === 'saturn-jewel-v25')!,
  plates.find((i) => i.id === 'saturn-portrait-v25')!,
  plates.find((i) => i.id === 'saturn-backlight-v25')!,
]
const labels = ['北半球', '环与影', '逆光面']
const moving = sample.points
const graph = (field: number) =>
  moving
    .map(
      (r, n) =>
        (n ? 'L' : 'M') +
        (((r[0] - 73700) / 71280) * 322).toFixed(2) +
        ' ' +
        (70 - (Math.min(1.08, r[field]) / 1.08) * 66).toFixed(2),
    )
    .join(' ')
const paths = [graph(3), graph(4)]
export default function RingEdition() {
  const [slide, select] = useState(0),
    [preset, pick] = useState(2)
  const frame = frames[slide],
    f = features[preset],
    r = moving.find((p) => p[0] === f.km)!
  const marker = ((f.km - 73700) / 71280) * 322
  return (
    <section className="ring-issue" aria-labelledby="ring-issue-title">
      <header className="ring-mast">
        <div>
          <div className="ring-byline">
            <span /> CASSINI <i>/</i> RADIO SCIENCE
          </div>
          <h1 id="ring-issue-title">
            土星环<span>观测室</span>
          </h1>
        </div>
        <p>
          从相机里看环的明暗，再换到地面的接收天线。卡西尼的两束无线电波穿过了哪些缝隙？
        </p>
      </header>
      <div className="ring-spread">
        <div className="ring-photo">
          <img
            key={frame.id}
            src={assetUrl(frame.src)}
            alt={frame.alt}
            fetchPriority={slide === 0 ? 'high' : 'auto'}
            className={'photo-' + slide}
            srcSet={
              slide === 0
                ? assetUrl('/images/saturn-v25/jewel-small.webp') +
                  ' 880w, ' +
                  assetUrl(frame.src) +
                  ' 2240w'
                : undefined
            }
            sizes="(max-width:760px) 98vw, 61vw"
          />
          <div className="ring-photo-id">
            <span>ISS / {frame.photojournalId}</span>
            <time>{frame.observationDate}</time>
          </div>
          <div className="ring-plate-bottom">
            <div>
              <small>{frame.credit}</small>
              <strong>{frame.title}</strong>
            </div>
            <a
              href={frame.sourceUrl}
              aria-label="查阅这幅土星影像原版"
              target="_blank"
              rel="noreferrer"
            >
              <Expand size={17} />
            </a>
          </div>
        </div>
        <div className="issue-receiver">
          <div className="receiver-tag">
            <AudioLines size={17} /> RSS / DSS-43
          </div>
          <h2>环后面的信号</h2>
          <p>
            2005.05.03 <span>·</span> 第 7 圈出掩
          </p>
          <label className="receiver-radius">
            距土星中心{' '}
            <strong>
              {fmtKm(f.km)} <em>km</em>
            </strong>
          </label>
          <svg
            className="receiver-spark"
            viewBox="0 0 322 79"
            role="img"
            aria-label="X 与 S 波段接收功率随环半径变化的抽样预览"
          >
            <path
              d="M0 8H322 M0 39H322 M0 70H322"
              stroke="#54616d"
              strokeDasharray="2 6"
              fill="none"
            />
            {paths.map((p, i) => (
              <path
                d={p}
                key={i}
                stroke={i ? '#6dd3d1' : '#ffb17b'}
                strokeWidth="1.35"
                fill="none"
              />
            ))}
            <path
              d={'M' + marker + ' 2V76'}
              stroke="#f5f1dd"
              strokeWidth="1.15"
            />
          </svg>
          <div className="receiver-output">
            {[3, 4].map((col, i) => (
              <div key={col}>
                <small>
                  <i /> {i ? 'S 波段' : 'X 波段'} · 相对功率
                </small>
                <strong>
                  {(r[col] * 100).toFixed(2)}
                  <em>%</em>
                </strong>
              </div>
            ))}
          </div>
          <div className="receiver-bookmarks" aria-label="选择环区位置">
            {features.map((t, n) => (
              <button
                aria-pressed={preset === n}
                key={t.km}
                onClick={() => pick(n)}
              >
                {t.name}
              </button>
            ))}
          </div>
          <a className="ring-open" href={ringStudy(f.km)}>
            <SlidersHorizontal size={17} />
            打开完整观测台
          </a>
        </div>
        <nav className="ring-contact" aria-label="选看土星实拍">
          <a className="ring-archive-link" href="#/images?collection=saturn">
            相机图版 ↗
          </a>
          {frames.map((p, i) => (
            <button
              key={p.id}
              onClick={() => select(i)}
              aria-pressed={slide === i}
            >
              <img
                src={assetUrl(
                  i === 0 ? '/images/saturn-v25/jewel-small.webp' : p.src,
                )}
                alt=""
                loading="lazy"
              />
              <strong>{labels[i]}</strong>
            </button>
          ))}
        </nav>
        <a
          className="ring-instrument-link"
          href="#/vehicles?exhibit=index&pose=cassini"
        >
          <img
            src={assetUrl('/images/model-turns-v25/cassini-face.webp')}
            alt=""
          />
          <span>
            <small>飞行构型转台</small>
            <b>卡西尼与惠更斯</b>
          </span>
        </a>
      </div>
    </section>
  )
}
