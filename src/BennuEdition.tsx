import { useEffect, useState } from 'react'
import { Box, Film, Images } from 'lucide-react'
import { assetUrl } from './assetUrl'
import { currentExposure, exposureHref } from './bennuData'
import film from '../research/cover-bootstrap.json'
import ObservatoryCover from './ObservatoryCover'
import Darkroom from './BennuDarkroom'
import './bennu-edition.css'

export default function BennuEdition() {
  const [hash, setHash] = useState(location.hash)
  useEffect(() => {
    const sync = () => setHash(location.hash)
    window.addEventListener('hashchange', sync)
    window.addEventListener('popstate', sync)
    return () => {
      window.removeEventListener('hashchange', sync)
      window.removeEventListener('popstate', sync)
    }
  }, [])
  const solar = new URLSearchParams(hash.split('?')[1]).get('edition') === 'soho'
  const frame = currentExposure(hash, film.count)
  // Opening a record over an exposure uses pushState, which does not dispatch
  // hashchange. On the app's render, give that dialog the foreground.
  const live = new URLSearchParams(location.hash.split('?')[1])
  const covered = !!(live.get('read') || live.get('model'))
  function openExposure(e: React.MouseEvent<HTMLAnchorElement>, index: number) {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    e.preventDefault()
    history.pushState({ orbitalFilm: true }, '', exposureHref(index))
    setHash(location.hash)
  }
  return (
    <>
      {solar ? (
        <ObservatoryCover />
      ) : (
        <section className="bennu-cover" aria-labelledby="bennu-title">
          <div className="bennu-globe">
            <img src={assetUrl(film.cover.src)} alt={film.cover.alt} fetchPriority="high" />
          </div>
          <div className="bennu-cover-inner">
            <div className="bennu-cover-copy">
              <p className="bennu-byline">
                <i /> OSIRIS-REx <span>/</span> 2020.10.20
              </p>
              <h1 id="bennu-title">
                触碰<em>贝努</em>
              </h1>
              <p className="bennu-lead">
                采样头碰上碎石，颗粒从边缘翻起。跟随 SamCam 的连续曝光，看 OSIRIS-REx
                怎样从一颗小行星上取样。
              </p>
              <div className="bennu-actions">
                <a
                  className="bennu-primary"
                  href={exposureHref()}
                  onClick={(e) => openExposure(e, 0)}
                >
                  <Film size={18} />
                  逐帧看采样
                </a>
                <a className="bennu-secondary" href="#/vehicles?model=osiris-rex">
                  <Box size={17} />
                  查看探测器构型
                </a>
              </div>
            </div>
            <a
              className="bennu-globe-note"
              href={film.cover.sourceUrl}
              target="_blank"
              rel="noreferrer"
            >
              <span>101955 BENNU</span>
              <small>
                {film.cover.title} · {film.cover.credit}
              </small>
            </a>
          </div>
          <div className="bennu-film-ribbon">
            <div className="bennu-film-caption">
              <Images size={19} />
              <div>
                <b>采样相机底片</b>
                <small>SamCam · {film.count} 帧选片</small>
              </div>
            </div>
            <div className="bennu-contact-strip">
              {film.strip.map((f) => (
                <a
                  href={exposureHref(f.index)}
                  onClick={(e) => openExposure(e, f.index)}
                  key={f.index}
                  aria-label={'检查第 ' + (f.index + 1) + ' 帧，' + f.title}
                >
                  <img src={assetUrl(f.thumbnail)} alt="" loading="lazy" />
                  <span>{f.title}</span>
                </a>
              ))}
            </div>
          </div>
        </section>
      )}
      {frame !== null && !covered && (
        <Darkroom
          initial={frame}
          close={() => {
            if (history.state?.orbitalFilm) {
              history.back()
              return
            }
            history.replaceState(history.state, '', '#/home?edition=bennu')
            setHash(location.hash)
          }}
        />
      )}
    </>
  )
}
