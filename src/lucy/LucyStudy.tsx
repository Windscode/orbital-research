import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowUpRight, Check, ChevronDown, Copy } from 'lucide-react'
import { usePublicData } from '../usePublicData'
import { assetUrl } from '../assetUrl'
import { onAddress, readView } from '../research/routes'
import { metadata, fits, pdf, sis, local } from './data'
import {
  findFrame,
  readLucy,
  lucyLink,
  sections,
  type Session,
  type Section,
} from './session'
import type { Geometry } from './imaging'
import { DataWait, External } from './Common'
import Flyby from './Flyby'
import './lucy.css'

const CCD = lazy(() => import('./CcdView'))
const Pointing = lazy(() => import('./Pointing'))
const Stereo = lazy(() => import('./StereoView'))
function Notes({ g, v }: { g: Geometry; v: Session }) {
  const f = findFrame(
    g,
    v.section === 'ccd' || v.section === 'error'
      ? 3607
      : v.section === 'stereo'
        ? v.pick
        : v.frame,
  )
  return (
    <details className="lu-source">
      <summary>
        数据、复算文件与引用 <ChevronDown />
      </summary>
      <div>
        <section>
          <h3>找回相机产品</h3>
          <p>
            美国行星数据系统 PDS 发布的 L’LORRI 1×1 产品。FITS
            存储顺序的首行放在上方，坐标从 0 开始。下载文件后，读第一个 HDU
            取得信号，接下来的两个图像扩展给出不确定度与质量位。
          </p>
          <div>
            <External href={fits(f.file)}>第 {f.id} 帧 · FITS</External>
            <External href={fits(f.file).replace('.fit', '.xml')}>
              XML 标签
            </External>
          </div>
          <div>
            <External href="https://doi.org/10.26007/kvc4-2t38">
              部分处理影像
            </External>
            <External href="https://doi.org/10.26007/pf3e-hw18">
              原始影像
            </External>
          </div>
          <External href={sis}>仪器数据接口说明 · SIS</External>
        </section>
        <section>
          <h3>任务与论文</h3>
          <p>
            2023 年 11 月 1 日，露西号在主小行星带飞过
            Dinkinesh。团队在相继下传的画面中认出一颗卫星，随后辨认出它由两个接触的部分组成。研究团队还结合了地面光变和形状分析。
          </p>
          <div>
            <External href="https://science.nasa.gov/solar-system/asteroids/dinkinesh/">
              NASA 任务记录
            </External>
            <External href={pdf}>Levison 等，2024 · Nature</External>
          </div>
          <External href="https://naif.jpl.nasa.gov/pub/naif/pds/pds4/lucy/lucy_spice/document/spiceds_v003.html">
            NAIF 飞行数据说明
          </External>
        </section>
        <section>
          <h3>从 80 份输入复算</h3>
          <p>
            把清单与脚本存到同一目录。安装 NumPy、Astropy、Pillow 和
            SpiceyPy，按脚本开头的命令下载约 455 MB
            文件。脚本逐份核对摘要，输出图像、标定、视线与姿态试算值。
          </p>
          <div>
            <a download href={assetUrl('/repro/lucy_dinkinesh.py')}>
              Python 脚本
            </a>
            <a download href={assetUrl('/repro/lucy-inputs.json')}>
              地址与 SHA-256
            </a>
          </div>
          <div>
            <a download href={local('geometry.json')}>
              几何
            </a>
            <a download href={local('checks.json')}>
              交会
            </a>
            <a download href={local('calibration.json')}>
              标定
            </a>
          </div>
          <External href="https://github.com/Windscode/orbital-research/blob/main/docs/LUCY_V26.md">
            推导与验证记录
          </External>
        </section>
      </div>
    </details>
  )
}
function Reader({ g }: { g: Geometry }) {
  const [v, set] = useState(() => readLucy(g, location.hash))
  const last = useRef(v)
  const [copied, show] = useState('')
  const link = new URL(lucyLink(v), location.href).href
  useEffect(
    () =>
      onAddress(() => {
        if (readView() === 'lucy') {
          const next = readLucy(g, location.hash)
          set(next)
          last.current = next
          show('')
        }
      }),
    [g],
  )
  function change(patch: Partial<Session>) {
    if (readView() !== 'lucy') return
    if (
      patch.section &&
      patch.section !== last.current.section &&
      window.scrollY > 100
    )
      window.scrollTo({ top: 0, behavior: 'instant' })
    const next = { ...last.current, ...patch }
    last.current = next
    history.replaceState(history.state, '', lucyLink(next, location.hash))
    set(next)
    show('')
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(link)
      show('ok')
    } catch {
      show('link')
    }
  }
  const props = { g, v, change }
  return (
    <>
      <nav className="lu-top" aria-label="露西号研究资料">
        <a href="#/research">
          <ArrowLeft />
          研究专题
        </a>
        <span>LUCY　/　2023.11.01</span>
        <a href="#/vehicles?model=lucy&part=llorri">
          三维相机
          <ArrowUpRight />
        </a>
        <button onClick={copy}>
          {copied === 'ok' ? (
            <>
              <Check />
              已复制
            </>
          ) : (
            <>
              <Copy />
              复制视图
            </>
          )}
        </button>
      </nav>
      {copied === 'link' && (
        <input
          className="lu-copy"
          aria-label="复制链接"
          readOnly
          value={link}
          onFocus={(e) => e.target.select()}
        />
      )}
      <header className="lu-title">
        <div>
          <h1>露西号飞过双小行星</h1>
          <p>152830 Dinkinesh　/　Selam</p>
        </div>
        <nav aria-label="切换露西号实验">
          {(Object.keys(sections) as Section[]).map((s, i) => (
            <button
              key={s}
              aria-pressed={v.section === s}
              onClick={() => change({ section: s })}
            >
              <span>0{i + 1}</span>
              {sections[s]}
            </button>
          ))}
        </nav>
      </header>
      <Suspense fallback={<DataWait>读取相机实验…</DataWait>}>
        {v.section === 'flyby' ? (
          <Flyby {...props} />
        ) : v.section === 'stereo' ? (
          <Stereo {...props} />
        ) : v.section === 'pointing' ? (
          <Pointing {...props} />
        ) : (
          <CCD {...props} />
        )}
      </Suspense>
      <div className="lu-credit">
        <span>NASA / Goddard / SwRI / Johns Hopkins APL · Lucy L’LORRI</span>
        <span>2023-11-01　UTC</span>
      </div>
      <Notes g={g} v={v} />
      <footer>
        <a href="#/research?view=disr">
          惠更斯号的三扇窗 <ArrowUpRight />
        </a>
        <a href="#/research?view=bennu">
          贝努采样的 1.219 秒 <ArrowUpRight />
        </a>
      </footer>
    </>
  )
}
export default function LucyStudy() {
  const s = usePublicData(metadata)
  return (
    <article className="lu-page">
      {s.data ? (
        <Reader g={s.data} />
      ) : (
        <DataWait {...s}>正在读取曝光目录…</DataWait>
      )}
    </article>
  )
}
