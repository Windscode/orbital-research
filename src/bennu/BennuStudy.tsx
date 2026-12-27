import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  Copy,
  Download,
  ChevronDown,
} from 'lucide-react'
import { assetUrl } from '../assetUrl'
import { osirisPoseAt, type OsirisTimeline } from '../osirisPose'
import { makeSite, type Site, type SiteData } from './site'
import { loadAcceleration, type Reading } from './acceleration'
import {
  readSession,
  sessionHash,
  bounds,
  changeSection,
  type Section,
  type Session,
} from './session'
import { ContactPlate } from './ContactPlate'
import FlightPanel from './FlightPanel'
import ImuPanel from './ImuPanel'
import './bennu.css'

const PairsPanel = lazy(() => import('./PairsPanel'))
const files = (name: string) => assetUrl('/data/osiris/' + name)
type Data = { site: Site; t: OsirisTimeline; records: Reading[] }
const modes: [Section, string][] = [
  ['photo', '影像与地形'],
  ['pairs', '影像配准'],
  ['flight', '四小时飞行'],
  ['imu', '加速度积分'],
]
const active = () => {
  const [page, q] = location.hash.split('?')
  return page === '#/research' && new URLSearchParams(q).get('view') === 'bennu'
}

function Methods({ t, site }: { t: OsirisTimeline; site: Site }) {
  const e = t.peakInterpolationError
  const m = site.meta
  return (
    <section className="bn-refs">
      <details>
        <summary>
          数据来源、计算方法与复算文件
          <ChevronDown />
        </summary>
        <div>
          <section>
            <h3>如何对齐相机和轨道</h3>
            <p>
              位置和速度取自 OSIRIS-REx 的 OD294 重建解，目标 −64 相对
              2101955，IAU_BENNU 坐标系，不加光行时与光行差修正。姿态用
              CK，机体系指向贝努固定系的四元数按 x、y、z、w
              排列。机体中心与仪器甲板参考点分开定位。
            </p>
            <p>
              轨道表保存 {t.samples.length.toLocaleString('en-US')} 个节点，保留
              14
              帧的曝光起始和几何历元。节点间对位置、速度、翼角和半径分别做线性插值，姿态做球面线性插值。与{' '}
              {t.validationCount.toLocaleString('en-US')} 个时刻对照，位置最大差{' '}
              {(e.positionM * 100).toFixed(2)} cm，速度{' '}
              {(e.velocityMps * 1000).toFixed(3)} mm/s，姿态{' '}
              {e.attitudeDeg.toFixed(4)}°，翼角 {e.wingDeg.toFixed(3)}
              °。这些数只度量抽样压缩影响。
            </p>
            <p>
              采样臂按 225°、225°、90°
              的标称关节姿态绘制。接触前后的腕部转动、弹簧压缩、地形变化与喷气没有建模。即使图上出现穿透或间隙，也不能据此量取贯入深度。光照为观察地形和机体而设置。
            </p>
            <a
              href="https://www.nasa.gov/solar-system/osiris-rex-tags-surface-of-asteroid-bennu/"
              target="_blank"
              rel="noreferrer"
            >
              NASA 采样影像说明 <ArrowUpRight />
            </a>
          </section>
          <section>
            <h3>射线和地形使用什么近似</h3>
            <p>
              把实拍列、行记作 u、v。名义光轴穿过 (511.5, 511.5)。以针孔近似沿
              ((511.5−u) s, (511.5−v) s, 1) 发射射线。按镜头参数时 s = 0.0085 /
              24.4，按名义视场则 s = tan(10.22°) /
              512。两者都未进行畸变校正。光心按结构核中的相机参考点近似。
            </p>
            <p>
              夜莺局部形状核 v021 与论文影像分析使用的 v20
              分属不同版本。本站保留 401 × 401 个顶点和 320,000
              个三角面，沿用原始对角线划分。顶点位移按 0.2 mm
              存储，最大顶点位置差 {(m.mesh.peakErrorM * 1000).toFixed(4)}{' '}
              mm。与 SPICE 参考射线比较，另验像元横纵轴和首个相交面。
            </p>
            <p>
              先将三个 Python 文件放到同一目录。安装 NumPy 和
              SpiceyPy，用同一缓存重建轨迹和采样区。首次运行需下载约 330 MB
              的核和影像归档。
            </p>
            <code>
              python osiris_tag.py --cache cache --output tag.json
              <br />
              python osiris_site.py --cache cache --out .
              <br />
              python osiris_pairs.py --cache cache --out .
            </code>
          </section>
        </div>
        <nav aria-label="下载复算材料">
          {['osiris_tag', 'osiris_site', 'osiris_pairs'].map((id) => (
            <a key={id} href={assetUrl('/repro/' + id + '.py')} download>
              <Download />
              {id}.py
            </a>
          ))}
          {[
            ['tag.json', '轨迹与姿态'],
            ['site.json', '地形与相机参数'],
            ['nightingale.i16', '局部地形'],
            ['checks.json', '交点与积分基准'],
            ['imu.txt', '加速度原始记录'],
            ['pairs.json', '像对与相关峰'],
            ['pairs.f32', '56 组 I/F 窗口'],
          ].map(([name, title]) => (
            <a key={name} download href={files(name)}>
              <Download />
              {title}
            </a>
          ))}
        </nav>
        <details>
          <summary>
            {t.kernels.length} 项内核与加载清单
            <ChevronDown />
          </summary>
          <ul>
            {t.kernels.map((k) => (
              <li key={k.file}>
                <a href={k.url} rel="noreferrer" target="_blank">
                  {k.file}
                </a>
                <code>{k.sha256}</code>
              </li>
            ))}
          </ul>
        </details>
        <details>
          <summary>
            14 次曝光对应的原始标识
            <ChevronDown />
          </summary>
          <ul>
            {t.frames.map((f) => (
              <li key={f.sourceIndex}>
                <a href={f.registryUrl} rel="noreferrer" target="_blank">
                  {f.sourceIndex} · {f.productId}
                </a>
                <a href={f.sourceUrl} target="_blank" rel="noreferrer">
                  FITS 与 PDS 标签包
                </a>
              </li>
            ))}
          </ul>
        </details>
        <p>
          Walsh 等人发表的{' '}
          <a href={m.accelerometer.paper} target="_blank" rel="noreferrer">
            Science Advances 论文与图 2
          </a>{' '}
          及 <a href={m.accelerometer.sourceUrl}>数据文件 S1</a> 按{' '}
          <a href={m.accelerometer.license} target="_blank" rel="noreferrer">
            CC BY 4.0
          </a>{' '}
          提供。保留原文件，本站独立绘图与积分。航天器的相机与关节锚点可查{' '}
          <a href={assetUrl('/repro/asteroid_frames.py')} download>
            结构核复算脚本
          </a>
          。
        </p>
      </details>
    </section>
  )
}

function Study({ site, t, records }: Data) {
  const [s, write] = useState(() => readSession(t, location.hash))
  const [playing, play] = useState(false)
  const [copied, show] = useState<'ok' | 'link' | ''>('')
  const state = useRef(s)
  state.current = s
  const current = useRef(playing)
  current.current = playing
  const step = (partial: Partial<Session>) => {
    play(false)
    if (partial.section && partial.section !== s.section) {
      window.scrollTo({ top: 0, behavior: 'instant' })
      const selected = partial.section
      document
        .querySelector<HTMLButtonElement>(
          '.bn-head button[data-section="' + selected + '"]',
        )
        ?.focus({ preventScroll: true })
    }
    write((old) => ({ ...old, ...partial }))
  }
  const canonical = sessionHash(t, s)
  const p = useMemo(() => osirisPoseAt(t, t.startMs + s.t)!, [t, s.t])
  useEffect(() => {
    const restore = () => {
      if (active()) {
        play(false)
        write(readSession(t, location.hash))
      }
    }
    const freeze = () => {
      if (document.hidden) play(false)
    }
    window.addEventListener('hashchange', restore)
    window.addEventListener('popstate', restore)
    document.addEventListener('visibilitychange', freeze)
    return () => {
      window.removeEventListener('hashchange', restore)
      window.removeEventListener('popstate', restore)
      document.removeEventListener('visibilitychange', freeze)
    }
  }, [t])
  useEffect(() => {
    if (!playing || s.section !== 'flight') return
    const [first, last] = bounds(t, s.span)
    const rate = s.span === 'all' ? 600 : s.span === 'site' ? 15 : 0.25
    const origin = performance.now()
    const t0 = state.current.t >= last ? first : state.current.t
    let id = 0
    function tick(timestamp: number) {
      const next = Math.min(
        last,
        Math.round(t0 + Math.max(0, timestamp - origin) * rate),
      )
      if (!current.current) return
      write((old) => ({ ...old, t: next }))
      if (next >= last) play(false)
      else id = requestAnimationFrame(tick)
    }
    id = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(id)
  }, [playing, t, s.section, s.span])
  useEffect(() => {
    if (playing) return
    const old = location.hash
    const id = window.setTimeout(() => {
      if (active() && old === location.hash) {
        const hash = sessionHash(
          t,
          state.current,
          new URLSearchParams(old.split('?')[1]),
        )
        if (hash !== old) history.replaceState(history.state, '', hash)
      }
    }, 90)
    return () => clearTimeout(id)
  }, [canonical, t, playing])
  useEffect(() => {
    show('')
  }, [canonical])
  const link = new URL(canonical, location.href).href
  const copy = async () => {
    play(false)
    try {
      await navigator.clipboard.writeText(link)
      show('ok')
    } catch {
      show('link')
    }
  }
  const sight = { s, p, site, t, set: step }
  return (
    <article className="bn-page">
      <div className="bn-path">
        <a href="#/research">
          <ArrowLeft />
          研究专题
        </a>
        <span>小天体 / OSIRIS-REx</span>
        <button onClick={copy}>
          {copied === 'ok' ? <Check /> : <Copy />}
          {copied === 'ok' ? '已复制' : '复制链接'}
        </button>
      </div>
      {copied === 'link' && (
        <input
          className="bn-manual"
          aria-label="当前视图链接"
          value={link}
          readOnly
          onFocus={(e) => e.target.select()}
        />
      )}
      <header className="bn-head">
        <div>
          <h1>贝努采样的 1.219 秒</h1>
          <p>
            第 69 帧，采样头还在石块上方。第 70
            帧，碎屑已经扬起。两次曝光之间发生了什么？
          </p>
        </div>
        <nav aria-label="贝努采样研究">
          {modes.map(([key, label]) => (
            <button
              key={key}
              data-section={key}
              aria-pressed={key === s.section}
              onClick={() => step(changeSection(t, s, key))}
            >
              {label}
            </button>
          ))}
        </nav>
      </header>
      {s.section === 'pairs' ? (
        <Suspense fallback={<p role="status">正在打开影像配准…</p>}>
          <PairsPanel s={s} t={t} set={step} />
        </Suspense>
      ) : s.section === 'imu' ? (
        <ImuPanel s={s} set={step} records={records} meta={site.meta} />
      ) : s.section === 'flight' ? (
        <FlightPanel {...sight} playing={playing} play={play} />
      ) : (
        <ContactPlate {...sight} />
      )}
      <div className="bn-next">
        {modes
          .filter(([id]) => id !== s.section)
          .map(([id, label]) => (
            <button
              key={id}
              onClick={() => {
                step(changeSection(t, s, id))
              }}
            >
              {label} <ArrowUpRight />
            </button>
          ))}
        <a href="#/vehicles?model=osiris-rex">
          拆解探测器 <ArrowUpRight />
        </a>
        <a href="#/home?exposure=6&view=pixels">
          读取第 69 帧 FITS <ArrowUpRight />
        </a>
      </div>
      <Methods t={t} site={site} />
    </article>
  )
}

export default function BennuStudy() {
  const [data, store] = useState<Data>()
  const [bad, fail] = useState(false)
  const [attempt, retry] = useState(0)
  useEffect(() => {
    const ac = new AbortController()
    const get = async (path: string) => {
      const r = await fetch(files(path), { signal: ac.signal })
      if (!r.ok) throw Error(path)
      return r
    }
    fail(false)
    Promise.all([
      get('tag.json').then((r) => r.json() as Promise<OsirisTimeline>),
      get('site.json').then((r) => r.json() as Promise<SiteData>),
      get('nightingale.i16').then((r) => r.arrayBuffer()),
      get('imu.txt').then((r) => r.text()),
    ])
      .then(([t, meta, terrain, text]) => {
        if (ac.signal.aborted) return
        if (
          t.version !== 1 ||
          t.frames.length !== 14 ||
          !t.samples.length ||
          t.frames[5].sourceIndex !== 69
        )
          throw Error('时间轴版本')
        store({
          t,
          site: makeSite(meta, terrain),
          records: loadAcceleration(text),
        })
      })
      .catch(() => {
        if (!ac.signal.aborted) fail(true)
      })
    return () => ac.abort()
  }, [attempt])
  if (data) return <Study {...data} />
  return (
    <div className="bn-page" role="status">
      {bad ? (
        <p>
          采样档案未能完整载入。
          <button onClick={() => retry((n) => n + 1)}>重新读取</button>　
          <a href="#/research">返回研究专题</a>
        </p>
      ) : (
        '正在读取影像标签、局部地形与加速度记录…'
      )}
    </div>
  )
}
