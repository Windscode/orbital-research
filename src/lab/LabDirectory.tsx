import { ArrowDown, ArrowRight, ArrowUpRight } from 'lucide-react'
import { assetUrl } from '../assetUrl'
import { defaultMission, groundTrack } from '../orbitMission'
import { orbitElements } from '../orbit'
import TransferPreview from './TransferPreview'
import { experiments, families, labHref } from './catalog'
import './lab-directory.css'
const tracks = groundTrack(
  defaultMission,
  3 * orbitElements(400, 400).period,
  721,
)
const trackPath = tracks
  .map(
    (line) =>
      'M' +
      line
        .map(({ longitude, latitude }) =>
          [360 + longitude * 2, 180 - latitude * 2]
            .map((x) => x.toFixed(2))
            .join(','),
        )
        .join('L'),
  )
  .join('')
function Picture({ group }: { group: (typeof families)[number] }) {
  const shot = group.id === 'orbit'
  const optics = group.id === 'instruments'
  return (
    <figure className={'lp-art lp-art-' + group.id}>
      <div>
        {shot ? (
          <svg
            viewBox="0 0 720 360"
            role="img"
            aria-label="400 km 圆轨道，倾角 51.6 度，三圈的星下点曲线"
          >
            <image
              href={assetUrl('/images/lab/earth-blue-marble-2004-07.webp')}
              x="0"
              y="0"
              width="720"
              height="360"
              opacity=".68"
            />
            {Array.from({ length: 11 }, (_, i) => (
              <path
                key={i}
                stroke="#adceff44"
                d={
                  'M' +
                  60 * (i + 1) +
                  ',0v360' +
                  (i < 5 ? 'M0,' + 60 * (i + 1) + 'h720' : '')
                }
              />
            ))}
            <path
              d={trackPath}
              fill="none"
              strokeWidth="2.2"
              stroke="#fac28e"
            />
          </svg>
        ) : optics ? (
          <img
            src={assetUrl('/images/plates/lageos-assembly.webp')}
            alt="两个半球壳之间是一块圆柱形配重"
            loading="lazy"
          />
        ) : (
          <>
            <img
              src={assetUrl('/images/docking/tianzhou.webp')}
              alt="天舟一号"
              loading="lazy"
            />
            <img
              src={assetUrl('/images/docking/tiangong-2.webp')}
              alt="天宫二号"
              loading="lazy"
            />
          </>
        )}
      </div>
      <figcaption>{group.caption}</figcaption>
    </figure>
  )
}
export default function LabDirectory() {
  const jump = (id: string) => {
    const target = document.getElementById(id)
    if (!target) return
    target.scrollIntoView({
      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches
        ? 'instant'
        : 'smooth',
      block: 'start',
    })
    target.focus({ preventScroll: true })
  }
  return (
    <div className="lp">
      <header className="lp-head">
        <h1>仿真实验室</h1>
        <nav aria-label="实验分类">
          {families.map((g) => (
            <button key={g.id} onClick={() => jump('lp-' + g.id)}>
              {g.title}
              <ArrowDown />
            </button>
          ))}
        </nav>
      </header>
      <TransferPreview />
      <section className="lp-catalog" aria-labelledby="lp-all">
        <header>
          <h2 id="lp-all">
            全部实验 <span>{experiments.length}</span>
          </h2>
          <a href="#/research">
            研究专题
            <ArrowRight />
          </a>
        </header>
        {families.map((g) => (
          <section
            key={g.id}
            aria-labelledby={'lp-' + g.id}
            className="lp-chapter"
          >
            <div>
              <h3 tabIndex={-1} id={'lp-' + g.id}>
                {g.title}
              </h3>
              <Picture group={g} />
            </div>
            <div className="lp-entries">
              {experiments.map((e, i) =>
                e.family !== g.id ? null : (
                  <a key={e.id} href={labHref(e.id)}>
                    <span>{String(i + 1).padStart(2, '0')}</span>
                    <div>
                      <h4>{e.title}</h4>
                      <p>{e.detail}</p>
                    </div>
                    <span>{e.method}</span>
                    <ArrowUpRight />
                  </a>
                ),
              )}
            </div>
          </section>
        ))}
      </section>
      <footer className="lp-foot">
        <h2>从实验回到原始记录</h2>
        <p>
          对照观测条件与数据字段，查看软件怎样读取同一份轨道核、激光标准点和红外影像，或用太阳光谱复算一次曝光。
        </p>
        <div>
          <a href="#/project?section=lunar-eclipse">
            复算月面日食 <ArrowRight />
          </a>
          <a href="#/resources?bench=spiceypy">
            读取轨道核 <ArrowRight />
          </a>
          <a href="#/resources?task=slr-points">
            复算标准点 <ArrowRight />
          </a>
          <a href="#/resources?task=mars-ir">
            读红外像元 <ArrowRight />
          </a>
        </div>
      </footer>
    </div>
  )
}
