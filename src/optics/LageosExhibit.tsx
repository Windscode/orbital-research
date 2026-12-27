import { canUseNavigationKey } from '../navigationKeys'
import { useEffect, useMemo, useState } from 'react'
import type { KeyboardEvent, PointerEvent } from 'react'
import {
  ArrowUpRight,
  Box,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
} from 'lucide-react'
import { assetUrl } from '../assetUrl'
import {
  apertureMap,
  bestCamera,
  cameras,
  experimentFor,
  hitTest,
  identifier,
  illumination,
  nearestSite,
  plateUrl,
  plates,
  poseFrom,
  projectSite,
  rowPage,
  siteCode,
  type Camera,
  type Pose,
  typeLabel,
  viewNames,
  visible,
} from './array'
import { reflectorSites, type Site } from './geometry'
import { report } from './settings'
import './lageos-exhibit.css'

const blueprint =
  'https://ntrs.nasa.gov/api/citations/19790015288/downloads/19790015288.pdf#page=58'
const entries = {
  sphere: {
    name: '整星',
    text: '直径 60 厘米的铝球，表面嵌着 422 枚熔石英棱镜和 4 枚锗棱镜。点选一枚，沿观察方向追踪光线。',
  },
  assembly: {
    name: '拆解',
    text: '铝球沿赤道分成两半。中间的螺柱沿两极连线穿过黄铜芯，把两侧铝壳连在一起。试着在三维视图隐藏一侧的壳体。',
  },
  inside: {
    name: '芯体',
    text: '上方半球移开后，黄铜芯仍坐在另一半球的凹槽里。用密度更大的材料增加质量，卫星的迎风面积可以保持不变。',
  },
  glass: {
    name: '棱镜',
    text: '把第二半球极点的压环和角锥沿轴线取出。圆形端面后有三个接近直角的反射面。三次反射后，光线朝来时的方向返回。',
  },
}
const facts = {
  assembly: {
    label: '铝质半球',
    value: '213 枚 / 半球',
    label2: '黄铜连接螺柱',
    value2: '直径 19.05 mm',
    source: blueprint,
    link: '装配图 2',
    part: 'south',
  },
  inside: {
    label: '黄铜芯直径',
    value: '317.6 mm',
    label2: '芯体长度',
    value2: '275.0 mm',
    source: blueprint,
    link: '装配图 2',
    part: 'core',
  },
  glass: {
    label: '入射口径',
    value: '38.1 mm',
    label2: '顶点到端面',
    value2: '27.8384 mm',
    source: report + '#page=8',
    link: '角锥规格',
    part: 'south-optics',
  },
}
const labels = {
  assembly: '沿极轴分开的两半铝壳、黄铜芯和螺柱',
  glass: '从第二半球极点拆出的压环与石英角反射器',
  inside: '移除第一半球后可见黄铜芯和两半球结合面',
}
function Seat({ site, choose }: { site: Site; choose: (s: Site) => void }) {
  const inRing = reflectorSites.filter(
    (s) => s.side === site.side && s.ring === site.ring,
  )
  const ring = (value: number) => {
    const next = reflectorSites.filter(
      (s) => s.side === site.side && s.ring === value,
    )
    choose(next[Math.min(site.number, next.length) - 1])
  }
  return (
    <div className="lg-selects">
      <select
        aria-label="选择半球"
        value={site.side}
        onChange={(e) =>
          choose(
            reflectorSites.find(
              (s) =>
                s.side === +e.target.value &&
                s.number === site.number &&
                s.ring === site.ring,
            )!,
          )
        }
      >
        <option value={1}>第一半球</option>
        <option value={-1}>第二半球</option>
      </select>
      <select
        aria-label="从赤道起的圈号"
        value={site.ring}
        onChange={(e) => ring(+e.target.value)}
      >
        {Array.from({ length: 10 }, (_, i) => (
          <option value={i + 1} key={i}>
            第 {i + 1} 圈
          </option>
        ))}
      </select>
      <select
        aria-label="圈内棱镜编号"
        value={site.number}
        onChange={(e) => choose(inRing[+e.target.value - 1])}
      >
        {inRing.map((s) => (
          <option key={s.number} value={s.number}>
            {s.number} 号{s.infrared ? ' · 锗' : ''}
          </option>
        ))}
      </select>
    </div>
  )
}
function Ring({
  site,
  camera,
  active,
}: {
  site: Site
  camera: Camera
  active?: boolean
}) {
  const { transform } = projectSite(site, camera)
  return (
    <g transform={transform} fill="none" strokeWidth=".174">
      <circle r="1.12" stroke="#0e1926" strokeWidth=".28" opacity=".89" />
      <circle r="1.12" stroke={active ? '#ff8549' : '#fff'} />
      {active && <circle r=".14" fill="#fff0d5" />}
    </g>
  )
}
function Sphere({
  pose,
  change,
}: {
  pose: Pose
  change: (s: Partial<Pose>) => void
}) {
  const { site, camera } = pose
  const [hover, highlight] = useState<Site>()
  const { width, height, sites } = useMemo(() => apertureMap(camera), [camera])
  const index = viewNames.indexOf(camera)
  function move(e: PointerEvent<SVGSVGElement>, pick: boolean) {
    const mat = e.currentTarget.getScreenCTM()
    if (!mat) return
    const { x, y } = new DOMPoint(e.clientX, e.clientY).matrixTransform(
      mat.inverse(),
    )
    const target = hitTest(sites, x, y)
    if (pick && target) change({ site: target })
    else highlight(target)
  }
  function view(k: Camera) {
    highlight(undefined)
    change({ camera: k, site: visible(site, k) ? site : nearestSite(k) })
  }
  function rotate(step: number) {
    view(viewNames[(index + step + viewNames.length) % viewNames.length])
  }
  function key(e: KeyboardEvent) {
    if (!canUseNavigationKey(e)) return
    const i = sites.findIndex((s) => s.site === site)
    const map: Record<string, number> = {
      ArrowLeft: i - 1,
      ArrowRight: i + 1,
      ArrowDown: i - 1,
      ArrowUp: i + 1,
      Home: 0,
      End: sites.length - 1,
    }
    if (!Object.hasOwn(map, e.key)) return
    e.preventDefault()
    change({ site: sites[(map[e.key] + sites.length) % sites.length].site })
  }
  return (
    <>
      <div
        className="lg-aperture"
        style={{ aspectRatio: width + '/' + height }}
      >
        <img
          key={camera}
          alt="LAGEOS-1 球面阵列的正交投影"
          draggable={false}
          src={assetUrl('/images/plates/lageos-' + camera + '.webp')}
          fetchPriority="high"
        />
        <svg
          role="slider"
          aria-label="按方向键选择画面内的反射器"
          aria-valuemin={1}
          aria-valuemax={sites.length}
          aria-valuenow={sites.findIndex((s) => s.site === site) + 1}
          aria-valuetext={identifier(site) + '，' + typeLabel(site)}
          tabIndex={0}
          onKeyDown={key}
          viewBox={'0 0 ' + width + ' ' + height}
          onPointerMove={(e) => {
            if (e.pointerType === 'mouse') move(e, false)
          }}
          onPointerUp={(e) => {
            if (e.button === 0) move(e, true)
          }}
          onPointerLeave={() => highlight(undefined)}
        >
          <Ring site={site} camera={camera} active />
          {hover && hover !== site && visible(hover, camera) && (
            <Ring site={hover} camera={camera} />
          )}
        </svg>
      </div>
      <div className="lg-cameras">
        <button onClick={() => rotate(-1)} aria-label="上一个观察方向">
          <ChevronLeft size={17} />
        </button>
        <select
          aria-label="选择观察方向"
          value={camera}
          onChange={(e) => view(e.target.value as Camera)}
        >
          {viewNames.map((key, i) => (
            <option key={key} value={key}>
              {i + 1} / 7　{cameras[key]}
            </option>
          ))}
        </select>
        <button onClick={() => rotate(1)} aria-label="下一个观察方向">
          <ChevronRight size={17} />
        </button>
      </div>
    </>
  )
}
export default function LageosExhibit() {
  const [pose, set] = useState(() => poseFrom(location.hash))
  useEffect(() => {
    const sync = () => set(poseFrom(location.hash))
    window.addEventListener('hashchange', sync)
    window.addEventListener('popstate', sync)
    return () => {
      window.removeEventListener('hashchange', sync)
      window.removeEventListener('popstate', sync)
    }
  }, [])
  const { plate, site, camera } = pose
  const exhibit = entries[plate]
  const data = plate === 'sphere' ? null : facts[plate]
  const glass = plate === 'glass'
  const observation = glass
    ? {
        site: reflectorSites.at(-1)!,
        plate: 'sphere' as const,
        camera: 'south' as const,
      }
    : pose
  const trial = illumination(observation)
  const link = data?.source || report + '#page=' + rowPage(site)
  const code = observation.site.infrared
    ? 'infrared'
    : observation.site.side === 1
      ? 'north-optics'
      : 'south-optics'
  function change(patch: Partial<Pose>) {
    const next = { ...pose, ...patch }
    if (!visible(next.site, next.camera)) next.camera = bestCamera(next.site)
    set(next)
    history.replaceState(history.state, '', plateUrl(next))
  }
  return (
    <section
      className="lg-exhibit"
      data-plate={plate}
      aria-label="LAGEOS-1 交互展品"
    >
      <div className="lg-intro">
        <span>1976　 /　 NASA　 /　 激光测地卫星</span>
        <h2>LAGEOS-1</h2>
        <div className="lg-phases" role="group" aria-label="查看不同装配层次">
          {plates.map((k) => (
            <button
              key={k}
              onClick={() => change({ plate: k })}
              aria-pressed={plate === k}
            >
              {entries[k].name}
            </button>
          ))}
        </div>
      </div>
      <div className="lg-show">
        {plate === 'sphere' ? (
          <Sphere pose={pose} change={change} />
        ) : (
          <img
            key={plate}
            src={assetUrl('/images/plates/lageos-' + plate + '.webp')}
            alt={labels[plate]}
          />
        )}
        <small>结构重建</small>
      </div>
      <div className="lg-detail">
        <p>{exhibit.text}</p>
        {!data ? (
          <div className="lg-selection">
            <Seat site={site} choose={(s) => change({ site: s })} />
            <div className="lg-output">
              <output aria-live="polite">
                {typeLabel(site)}　α {site.alpha}°　入射{' '}
                {trial.incidence.toFixed(1)}°
              </output>
              <a href={link} target="_blank" rel="noreferrer">
                原表 2 <ExternalLink size={12} />
              </a>
            </div>
          </div>
        ) : (
          <div className="lg-measures">
            <div>
              <span>{data.label}</span>
              <b>{data.value}</b>
            </div>
            <div>
              <span>{data.label2}</span>
              <b>{data.value2}</b>
            </div>
            <a href={link} target="_blank" rel="noreferrer">
              {data.link} <ExternalLink size={13} />
            </a>
          </div>
        )}
        <div className="lg-acts">
          <a
            href={
              '#/vehicles?model=lageos-1' + (data ? '&part=' + data.part : '')
            }
          >
            <Box size={17} />
            拆看三维模型
          </a>
          {!data || glass ? (
            <a href={experimentFor(observation)}>
              跟踪这束光 <ArrowUpRight size={16} />
            </a>
          ) : (
            <a href="#/vehicles?read=vehicle%2Flageos-1">
              查阅型号档案 <ArrowUpRight size={16} />
            </a>
          )}
        </div>
      </div>
      <details className="lg-context">
        <summary>怎样读这幅图</summary>
        <div>
          <p>
            七幅整星图来自同一份几何模型，采用正交投影。每个视角只允许选择入射角不超过
            70°
            的反射器，减少球缘遮挡造成的误选。也可以直接按编号选择，必要时画面会转到较正的方向。全阵列有
            426 个孔位。
          </p>
          <p>
            α
            是端面内从局部北向逆时针转到一条真实棱的角度。阵列表把锗和熔石英分开编排。按两半球交替读取，每次增加
            47°，以 120° 折回，可以复现表中的转角。这是从表格归纳出的规律。
          </p>
          <p>
            假设一束平行光沿当前观察方向射向球心。光路实验按这束光相对所选棱镜的方向设置入射角和方位角，四舍五入至
            0.1°。入射点在实验中另选，未使用真实测站或卫星的在轨姿态。
          </p>
          <p>
            压环形状、内腔间隙和轴端紧固件为示意。分解图沿轴向移开零件，材质和照明用于辨认结构。
            <a href={'#/vehicles?model=lageos-1&part=' + code}>
              查看所选棱镜组
            </a>
            　<a href="#/vehicles?read=vehicle%2Flageos-1">查阅结构来源</a>　
            <a href="#/lab?experiment=laser-ranging">三座测站的真实回波</a>
          </p>
        </div>
      </details>
    </section>
  )
}
