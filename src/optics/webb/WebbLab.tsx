import { lazy, Suspense, useEffect, useState } from 'react'
import { ArrowUpRight, Check, ChevronDown, Copy, RotateCcw } from 'lucide-react'
import { assetUrl } from '../../assetUrl'
import { onAddress } from '../../research/routes'
import { readExperiment } from '../../lab/catalog'
import { usePublicData } from '../../usePublicData'
import { webbSources } from './reference'
import {
  panels,
  readWebb,
  webbLink,
  start,
  type Bind,
  type State,
} from './session'
import { source } from './waveSource'
import WavePair from './WavePair'
import './webb.css'

const Pupil = lazy(() => import('./Pupil'))
const Geometric = lazy(() => import('./Geometric'))
const active = () => readExperiment(location.hash)?.id === 'webb'
function WavePanel(bind: Bind) {
  const { data, error, retry } = usePublicData(source)
  return data ? (
    bind.s.view === 'psf' ? (
      <WavePair {...bind} {...data} />
    ) : (
      <Pupil {...bind} {...data} />
    )
  ) : error ? (
    <div className="wb-loading" role="alert">
      波前数据未通过读取或校验。<button onClick={retry}>重试</button>
    </div>
  ) : (
    <p className="wb-loading" role="status">
      读取两次波前与公共口径，576 KiB…
    </p>
  )
}
function References() {
  return (
    <details className="wb-references">
      <summary>
        资料来源、计算约定与复算文件
        <ChevronDown />
      </summary>
      <div>
        <section>
          <h3>两次在轨测量</h3>
          <p>
            MAST 归档的韦布波前感知子系统 WSS，校正组 R2022080601。FITS
            的观测日期为 2022 年 8 月 5 日，产品制作于次日。两次使用同一
            NRCA3_FP1 孔径。光程差由离焦影像反演，保留了相机贡献。
          </p>
          <div>
            {[0, 1].map((i) => (
              <a
                key={i}
                target="_blank"
                rel="noreferrer"
                href={
                  'https://mast.stsci.edu/api/v0.1/Download/file?uri=mast:JWST/product/R2022080601-NRCA3_FP1-' +
                  i +
                  '.fits'
                }
              >
                {i ? '调镜后' : '调镜前'} FITS <ArrowUpRight />
              </a>
            ))}
          </div>
          <a
            href="https://stpsf.readthedocs.io/en/stable/jwst_measured_opds.html"
            target="_blank"
            rel="noreferrer"
          >
            STPSF 的在轨波前处理 <ArrowUpRight />
          </a>
          <a
            href="https://science.nasa.gov/blogs/webb/2024/11/08/monitoring-webbs-mirrors-for-optimal-optics/"
            target="_blank"
            rel="noreferrer"
          >
            NASA 如何监测镜面 <ArrowUpRight />
          </a>
        </section>
        <section>
          <h3>名义光路与视场</h3>
          <p>
            主镜片投影及支架轮廓引自 STPSF 2.3.1。曲面参数取自 McElwain 等的表
            2，天空参考点和角点取自 STScI 孔径表
            1。几何实验不使用这两次在轨测量。
          </p>
          <a href={webbSources.prescription} target="_blank" rel="noreferrer">
            NASA NTRS · 光学设计 <ArrowUpRight />
          </a>
          <div>
            <a href={webbSources.telescope} target="_blank" rel="noreferrer">
              STScI 光学系统 <ArrowUpRight />
            </a>
            <a href={webbSources.fields} target="_blank" rel="noreferrer">
              NIRCam 孔径表 <ArrowUpRight />
            </a>
          </div>
          <a href={assetUrl('/data/jwst/LICENSE-STPSF.txt')}>
            STPSF 许可与署名
          </a>
        </section>
        <section>
          <h3>从输入独立计算</h3>
          <p>
            波前脚本用 Astropy 读取原始文件，NumPy
            生成对照。网页用独立的二维傅里叶变换。几何脚本以数据方式读取固定版本的投影轮廓。两份脚本都包含文件校验值。
          </p>
          <div>
            <a download href={assetUrl('/repro/webb_wavefront.py')}>
              在轨波前 · Python
            </a>
            <a download href={assetUrl('/repro/webb_pupil.py')}>
              几何光线 · Python
            </a>
          </div>
          <div>
            <a download href={assetUrl('/data/jwst/wss.json')}>
              逐片参考值
            </a>
            <a download href={assetUrl('/data/jwst/webb-psf-checks.json')}>
              衍射参考值
            </a>
          </div>
          <a
            target="_blank"
            rel="noreferrer"
            href="https://github.com/Windscode/orbital-research/blob/main/docs/WEBB_V26.md"
          >
            实验记录与验证范围 <ArrowUpRight />
          </a>
        </section>
      </div>
    </details>
  )
}
const intro = {
  psf: [
    '一颗星的光，落在哪里？',
    '用韦布两次在轨波前测量，算出同一束单色星光在调镜前后的分布。',
  ],
  pupil: [
    '哪一片镜子的变化最大？',
    '按同一批有效采样点对齐两次光程差，分辨偏移、倾斜与不规则变化。',
  ],
  rays: ['一束光的四次反射', '在主镜上选一个落点，检查光线能否到达精跟踪镜。'],
}
export default function WebbLab() {
  const [s, put] = useState(() => readWebb(location.hash))
  const [copied, show] = useState('')
  useEffect(
    () =>
      onAddress(() => {
        if (active()) {
          put(readWebb(location.hash))
          show('')
        }
      }),
    [],
  )
  function set(patch: Partial<State>) {
    if (!active()) return
    const next = { ...s, ...patch }
    if (next.view !== s.view && window.scrollY > 75)
      window.scrollTo({ top: 0, behavior: 'instant' })
    put(next)
    history.replaceState(history.state, '', webbLink(next, location.hash))
    show('')
  }
  const link = new URL(webbLink(s), location.href).href
  async function copy() {
    try {
      await navigator.clipboard.writeText(link)
      show('ok')
    } catch {
      show('manual')
    }
  }
  const [title, desc] = intro[s.view]
  return (
    <article className="wb-page">
      <header className="wb-intro">
        <div>
          <h2>{title}</h2>
          <p>{desc}</p>
        </div>
        <nav aria-label="韦布光学实验">
          {(Object.keys(panels) as State['view'][]).map((view, i) => (
            <button
              key={view}
              onClick={() => set({ view })}
              aria-pressed={s.view === view}
            >
              <small>0{i + 1}</small>
              {panels[view]}
            </button>
          ))}
        </nav>
      </header>
      <Suspense
        fallback={
          <p className="wb-loading" role="status">
            准备光学实验…
          </p>
        }
      >
        {s.view === 'rays' ? (
          <Geometric s={s} set={set} />
        ) : (
          <WavePanel s={s} set={set} />
        )}
      </Suspense>
      <div className="wb-actions">
        <span>
          NASA / ESA / CSA · STScI ·{' '}
          {s.view === 'rays'
            ? 'Optical Telescope Element'
            : 'MAST / WSS · 2022.08.05'}
        </span>
        <button onClick={() => set({ ...start, view: s.view })}>
          <RotateCcw />
          重置
        </button>
        <button onClick={copy}>
          {copied === 'ok' ? (
            <>
              <Check />
              已复制
            </>
          ) : (
            <>
              <Copy />
              复制实验
            </>
          )}
        </button>
        <a href="#/vehicles?model=jwst&part=aft-optics">
          整机档案
          <ArrowUpRight />
        </a>
      </div>
      {copied === 'manual' && (
        <input
          className="wb-copy"
          aria-label="复制实验地址"
          readOnly
          value={link}
          onFocus={(e) => e.target.select()}
        />
      )}
      <References />
    </article>
  )
}
