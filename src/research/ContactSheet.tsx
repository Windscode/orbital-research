import { useState } from 'react'
import { ArrowUpRight, ZoomIn, ZoomOut } from 'lucide-react'
import { assetUrl } from '../assetUrl'
import record from '../../research/bennu-contact-v24.json'
import './contact-sheet.css'

type Focus = { u: number; v: number }
export const issues = [
  {
    a: 4,
    label: '靠近',
    title: '圆盘下的碎石',
    body: '探测器下降，同一镜头覆盖的地面范围逐渐收窄。试着在第二幅照片里找到第一幅的亮石。',
    href: 'section=pairs',
    action: '检查影像配准',
  },
  {
    a: 5,
    label: '接触',
    title: '贝努采样的 1.219 秒',
    body: '第一幅，采样头还在石块上方。第二幅，碎屑已经扬起。从采样头贴合地表到拍下第二幅，沿轴向移动了多远？',
    href: 'section=imu',
    action: '用加速度估算位移',
  },
  {
    a: 6,
    label: '扬尘',
    title: '采样头附近的尘幕',
    body: '氮气释放，颗粒涌入镜头。把第 71 帧与静态地形并排看，哪些细节已被遮住？',
    href: 'frame=71&sight=sensor',
    action: '对照三维地形',
  },
]
const hold = (v: number) => Math.max(0, Math.min(1023, Math.floor(v)))
const anchor = { u: 330, v: 431 }
const shifts: Record<string, number[]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
}
function Frame({
  i,
  point,
  choose,
}: {
  i: number
  point: Focus | null
  choose: (p: Focus | null) => void
}) {
  const f = record.frames[i]
  const src = assetUrl(f.src)
  const pos = point || anchor
  const u = (pos.u + 0.5) / 1024,
    v = (pos.v + 0.5) / 1024
  return (
    <figure className="ri-frame">
      <button
        type="button"
        aria-label={
          '放大第 ' +
          f.sourceIndex +
          ' 帧。点击任意位置同步放大两幅。方向键移动，按 Shift 微调，Esc 关闭。'
        }
        aria-pressed={!!point}
        onClick={(e) => {
          if (e.detail === 0) {
            choose(point ? null : anchor)
            return
          }
          const r = e.currentTarget.getBoundingClientRect()
          choose({
            u: hold(((e.clientX - r.left) * 1024) / r.width),
            v: hold(((e.clientY - r.top) * 1024) / r.height),
          })
        }}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            choose(null)
            return
          }
          const d = shifts[e.key]
          if (!d) return
          e.preventDefault()
          const n = e.shiftKey ? 1 : 20
          choose({ u: hold(pos.u + n * d[0]), v: hold(pos.v + n * d[1]) })
        }}
      >
        <img
          src={src}
          alt={f.alt}
          draggable={false}
          width="1024"
          height="1024"
        />
        {point && (
          <span
            className="ri-lens"
            aria-hidden="true"
            style={{ left: 100 * u + '%', top: 100 * v + '%' }}
          >
            <img
              src={src}
              alt=""
              draggable={false}
              style={{ left: 50 - 600 * u + '%', top: 50 - 600 * v + '%' }}
            />
          </span>
        )}
      </button>
      <figcaption>
        <span>#{String(f.sourceIndex).padStart(3, '0')}</span>
        <time dateTime={f.utc}>{f.utc.slice(11, -1)}</time>
      </figcaption>
    </figure>
  )
}
export default function ContactSheet() {
  const [index, select] = useState(1),
    [point, choose] = useState<Focus | null>(null)
  const issue = issues[index],
    a = record.frames[issue.a],
    b = record.frames[issue.a + 1]
  const gap = (Date.parse(b.utc) - Date.parse(a.utc)) / 1000
  const base = '#/research?view=bennu&'
  return (
    <section className="ri-sheet" aria-label="精选观测 · SamCam 接触序列">
      <div className="ri-narrative">
        <div className="ri-expedition">
          <i />
          OSIRIS-REx <span>/</span> 2020.10.20
        </div>
        <h2>{issue.title}</h2>
        <p>{issue.body}</p>
        <nav aria-label="采样过程">
          {issues.map((o, i) => (
            <button
              key={i}
              aria-pressed={i === index}
              onClick={() => select(i)}
            >
              {o.label}
            </button>
          ))}
        </nav>
        <a
          className="ri-begin"
          href={
            base +
            (point
              ? 'frame=' +
                a.sourceIndex +
                '&u=' +
                point.u +
                '&v=' +
                point.v +
                '&sight=sensor'
              : issue.href)
          }
        >
          {point ? '把此点投到地形' : issue.action}
          <ArrowUpRight size={18} />
        </a>
      </div>
      <div className="ri-film">
        <div className="ri-plates">
          <Frame i={issue.a} point={point} choose={choose} />
          <Frame i={issue.a + 1} point={point} choose={choose} />
        </div>
        <div className="ri-keys">
          <span aria-live="polite">
            {point
              ? '同一像元 (' + point.u + ', ' + point.v + ')'
              : 'SamCam　/　UTC　+' + gap.toFixed(3) + ' s'}
          </span>
          <button onClick={() => choose(point ? null : anchor)}>
            {point ? <ZoomOut size={15} /> : <ZoomIn size={15} />}
            {point ? '收起放大镜' : '同步放大'}
          </button>
        </div>
      </div>
      <footer>
        <span>
          {point
            ? '两幅图的行列一致，地面位置可能不同。'
            : 'NASA / Goddard / University of Arizona'}
        </span>
        <a href={base + 'frame=' + a.sourceIndex}>
          查看观测记录
          <ArrowUpRight size={14} />
        </a>
      </footer>
    </section>
  )
}
