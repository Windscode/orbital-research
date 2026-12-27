import { canUseNavigationKey } from './navigationKeys'
import { useState } from 'react'
import { Focus, Minus, Plus, Network, BookOpen } from 'lucide-react'
import frames from '../research/soho-frames-v21.json'
import { assetUrl } from './assetUrl'

const exposures = ['42089365', '42089364', '42089366', '42089368'].map(
  (id) => frames.find((f) => f.id === id)!,
)
const palettes: Record<string, string> = {
  '171A': 'sepia(1) saturate(2.6) hue-rotate(134deg)',
  '195A': 'sepia(1) saturate(3.2) hue-rotate(346deg)',
  '284A': 'sepia(1) saturate(3.3) hue-rotate(318deg)',
  '304A': 'sepia(1) saturate(2.6) hue-rotate(280deg)',
}
const bounded = (v: number) => Math.max(15, Math.min(85, v))
export default function ObservatoryCover() {
  const [frame, setFrame] = useState(exposures[1]),
    [zoom, setZoom] = useState(false),
    [point, setPoint] = useState({ x: 50, y: 50 })
  const channel = frame.sector.replace('A', '')
  const select = (id: string) => {
    setFrame(exposures.find((f) => f.id === id)!)
    setPoint({ x: 50, y: 50 })
  }
  return (
    <section className="observatory-cover">
      <div className="cover-introduction">
        <span className="cover-series">
          <i /> ORBITAL RESEARCH NOTES
        </span>
        <h1>
          航天仿真
          <br />
          <em>研究手记</em>
        </h1>
        <p>
          从一帧太阳影像、一份任务日志，到一次地面试验。在这里查阅飞行档案，拆看航天器构型，也可以沿着原始数据重做实验。
        </p>
        <div className="cover-actions">
          <a href="#/knowledge?view=graph">
            <Network size={17} /> 探索知识图谱
          </a>
          <a href="#/research">
            <BookOpen size={16} /> 研究专题
          </a>
        </div>
      </div>
      <div className="cover-instrument">
        <div className="cover-caption">
          <span>
            <i /> 归档观测
          </span>
          <span>
            SOHO<span className="quiet"> / </span>EIT
          </span>
        </div>
        <button
          className={'solar-optic' + (zoom ? ' magnified' : '')}
          type="button"
          aria-label={
            zoom ? '恢复全日面，方向键可移动放大视野' : '放大日冕影像'
          }
          aria-pressed={zoom}
          onClick={() => setZoom(!zoom)}
          onPointerMove={(e) => {
            if (!zoom || e.pointerType === 'touch') return
            const r = e.currentTarget.getBoundingClientRect()
            setPoint({
              x: bounded((100 * (e.clientX - r.x)) / r.width),
              y: bounded((100 * (e.clientY - r.y)) / r.height),
            })
          }}
          onKeyDown={(e) => {
            if (!canUseNavigationKey(e)) return
            if (
              !zoom ||
              !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(
                e.key,
              )
            )
              return
            e.preventDefault()
            setPoint((p) => ({
              x: bounded(
                p.x +
                  (e.key === 'ArrowRight' ? 5 : e.key === 'ArrowLeft' ? -5 : 0),
              ),
              y: bounded(
                p.y +
                  (e.key === 'ArrowDown' ? 5 : e.key === 'ArrowUp' ? -5 : 0),
              ),
            }))
          }}
        >
          <img
            key={frame.id}
            src={assetUrl('/data/soho-recovery/' + frame.id + '.webp')}
            alt={channel + ' 埃通道的日冕结构，归档图像作伪彩显示'}
            width="1024"
            height="1024"
            fetchPriority="high"
            style={{
              filter: palettes[frame.sector],
              transformOrigin: point.x + '% ' + point.y + '%',
            }}
          />
          <span className="optic-target" aria-hidden="true" />
          <span className="optic-zoom">
            {zoom ? <Minus size={13} /> : <Plus size={13} />}{' '}
            {zoom ? '恢复全幅' : '放大日冕'}
          </span>
        </button>
        <div className="cover-readout">
          <span>1998.10.13</span>
          <b>{frame.time.slice(0, 8)} UTC</b>
          <small>曝光 {frame.exposure.toFixed(2)} s</small>
        </div>
        <div className="cover-instrument-foot">
          <div>
            <span>极紫外通道 · 伪彩</span>
            <div role="group" aria-label="切换 EIT 波段">
              {exposures.map((f) => (
                <button
                  key={f.id}
                  aria-pressed={f.id === frame.id}
                  onClick={() => select(f.id)}
                >
                  {f.sector.replace('A', '')} <small>Å</small>
                </button>
              ))}
            </div>
          </div>
          <a href={'#/research?view=soho&stage=image&frame=' + frame.id}>
            <Focus size={17} /> 原始曝光
          </a>
        </div>
      </div>
    </section>
  )
}
