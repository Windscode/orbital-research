import { lazy, Suspense, useEffect, useState } from 'react'
import { BookOpen, Box, ChevronDown, Ruler, ScanLine } from 'lucide-react'
import specimens from '../research/fleet-scale-v24.json'
import { assetUrl } from './assetUrl'
import type { Vehicle } from './types'
import FleetExhibit from './FleetExhibit'
import './fleet-scale.css'

const MissionIndex = lazy(() => import('./MissionIndex'))
const AgencyRoom = lazy(() => import('./AgencyModelRoom'))
type Props = {
  vehicles: Vehicle[]
  total: number
  region: string
  onRead: (v: Vehicle) => void
  onModel: (v: Vehicle) => void
  filtered: boolean
}
type Pair = [string, string]
const initialPair: Pair = ['dawn', 'osiris-rex']
function readScale() {
  const p = new URLSearchParams(location.hash.split('?')[1])
  const values = (p.get('pair') || '').split(',')
  const pair: Pair =
    values.length === 2 &&
    values[0] !== values[1] &&
    values.every((id) => specimens.some((s) => s.id === id))
      ? [values[0], values[1]]
      : initialPair
  return { index:p.get('exhibit')==='index'||(!p.has('exhibit')&&!['pair','family','era','region','q','media'].some(k=>p.has(k))), single: p.get('exhibit') === 'single', external: p.get('exhibit') === 'external', pair }
}
function deckRoute(single: boolean, pair: Pair) {
  const p = new URLSearchParams(location.hash.split('?')[1])
  p.delete('read')
  p.delete('model')
  p.delete('part')
  p.delete('object')
  for(const param of ['find','source','field','pose','comparePose']) p.delete(param)
  p.set('exhibit', single ? 'single' : 'scale')
  if (pair.join(',') !== initialPair.join(',')) p.set('pair', pair.join(','))
  else p.delete('pair')
  return '#/vehicles' + (p.size ? '?' + p : '')
}
export default function FleetScale(props: Props) {
  const [route, setRoute] = useState(readScale)
  const [showEvidence, setShowEvidence] = useState(false)
  useEffect(() => {
    const sync = () => setRoute(readScale())
    window.addEventListener('hashchange', sync)
    window.addEventListener('popstate', sync)
    return () => {
      window.removeEventListener('hashchange', sync)
      window.removeEventListener('popstate', sync)
    }
  }, [])
  const pair = route.pair.map((id) => specimens.find((s) => s.id === id)!)
  const single = route.single || props.filtered
  function choose(side: number, id: string) {
    const next: Pair = [...route.pair]
    if (next[1 - side] === id) next[1 - side] = next[side]
    next[side] = id
    location.hash = deckRoute(false, next)
  }
  const larger = pair[0].span > pair[1].span ? pair[0] : pair[1],
    smaller = larger === pair[0] ? pair[1] : pair[0]
  return (
    <div className="hangar">
      <nav className="hangar-switch" aria-label="选择飞行器陈列方式">
        <div>
          <a href="#/vehicles?exhibit=index" aria-current={route.index?'page':undefined}>型号总目</a>
          {!props.filtered && (
            <a
              href={deckRoute(false, route.pair)}
              aria-current={!single && !route.external && !route.index ? 'page' : undefined}
            >
              <Ruler size={16} />
              同尺陈列
            </a>
          )}
          <a
            href={deckRoute(true, route.pair)}
            aria-current={single && !route.external ? 'page' : undefined}
          >
            <Box size={15} />
            逐型浏览
          </a>
          <a href="#/vehicles?exhibit=external" aria-current={route.external ? 'page' : undefined}>
            机构原模
          </a>
        </div>
        {!route.external && !route.index && (
          <button
            onClick={() => {
              const field = document.querySelector<HTMLInputElement>('.atlas-controls input')
              field?.focus({ preventScroll: true })
              field?.scrollIntoView({ block: 'center' })
            }}
          >
            检索 {props.total} 个型号
          </button>
        )}
      </nav>
      {route.index ? <Suspense fallback={<p role="status">正在打开飞行器图鉴…</p>}><MissionIndex vehicles={props.vehicles} onRead={props.onRead} onModel={props.onModel}/></Suspense> : route.external ? (
        <Suspense fallback={<p role="status">正在打开机构模型馆藏…</p>}>
          <AgencyRoom vehicles={props.vehicles} onModel={props.onModel} />
        </Suspense>
      ) : single ? (
        <FleetExhibit {...props} />
      ) : (
        <section className="scale-bay">
          <header className="scale-copy">
            <span className="scale-kicker">SPACECRAFT / AT SCALE</span>
            <h1>飞行器档案</h1>
            <h2>
              把太阳翼放在
              <br />
              同一把尺上
            </h2>
            <p>沿正上方看四种双翼航天器。选两种型号，观察太阳翼展开以后，整机横向占多宽。</p>
            <div className="scale-ratio">
              <strong>
                {(larger.span / smaller.span).toFixed(2)}
                <small> 倍</small>
              </strong>
              <span>
                {larger.name} 与 {smaller.name} 的标称展开宽度之比
              </span>
            </div>
          </header>
          <div className="scale-table">
            <div className="scale-table-head">
              <b>
                <ScanLine size={15} />
                展开构型的正投影
              </b>
              <span>横轴 / m</span>
            </div>
            <div className="scale-axis" aria-hidden="true">
              {[0, 5, 10, 15, 20].map((n) => (
                <span style={{ left: n * 5 + '%' }} key={n}>
                  {n}
                </span>
              ))}
            </div>
            {pair.map((item, i) => {
              const vehicle = props.vehicles.find((v) => v.id === item.id)
              return (
                <div key={i} className="scale-row">
                  <div className="scale-row-info">
                    <label>
                      <select
                        aria-label={i === 0 ? '上方陈列型号' : '下方陈列型号'}
                        value={item.id}
                        onChange={(e) => choose(i, e.target.value)}
                      >
                        {specimens.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name} · {s.display}
                          </option>
                        ))}
                      </select>
                    </label>
                    <b>
                      {item.span} <small>m</small>
                    </b>
                  </div>
                  <div className="scale-floor">
                    <div className="scale-object" style={{ width: (item.span / 20) * 100 + '%' }}>
                      <img
                        src={assetUrl('/images/scale-v24/' + item.id + '.webp')}
                        alt={item.display + '太阳翼展开的俯视模型'}
                      />
                      <span aria-hidden="true" />
                    </div>
                  </div>
                  <div className="scale-links">
                    <span>{item.measure}</span>
                    {vehicle && (
                      <>
                        <button onClick={() => props.onModel(vehicle)}>
                          <Box size={14} />
                          拆看构型
                        </button>
                        <button onClick={() => props.onRead(vehicle)}>
                          <BookOpen size={14} />
                          档案
                        </button>
                      </>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
          <div className="scale-evidence">
            <button aria-expanded={showEvidence} onClick={() => setShowEvidence(!showEvidence)}>
              <Ruler size={15} />
              标尺、构型与出处 <ChevronDown size={14} />
            </button>
            {showEvidence && (
              <div>
                <p>
                  每幅图从对应的三维档案沿 +Y
                  轴正投影。横向两个翼端之间按公开展开宽度标定，纵横比保持一致。机身细节的比例取自本站教学模型。
                </p>
                {pair.map((s) => (
                  <p key={s.id}>
                    <b>{s.name}</b>　{s.feature}{' '}
                    <a href={s.url} target="_blank" rel="noreferrer">
                      {s.source}
                    </a>
                  </p>
                ))}
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  )
}
