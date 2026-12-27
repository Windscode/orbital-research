import { lazy, Suspense, useState, useMemo } from 'react'
import { ArrowRight, Download, RotateCcw } from 'lucide-react'
import {
  fields,
  fieldInfo,
  fmt,
  clip,
  download,
  start,
  type State,
  type Bind,
} from './session'
import { angle, rayCSV, names, outcomes } from './path'
import {
  webbSegments,
  webbStruts,
  webbParaxial,
  webbPlateCheck,
  webbProjected,
  sampleWebb,
  traceWebb,
  type WebbTrace,
} from './index'
import SidePath from './SidePath'
const Scene = lazy(() => import('./WebbScene'))
const options = { wide: '整套光路', rear: '三镜与平镜', side: '侧投影' }
const scale = webbPlateCheck()!
function PupilPoint({ s, set, ray }: { ray: WebbTrace } & Bind) {
  return (
    <div className="wb-selector">
      <svg
        viewBox="-3.36 -3.36 6.72 6.72"
        role="img"
        aria-label={'入瞳投影，当前选择 ' + (ray.segment ?? '开口外')}
        onClick={(e) => {
          const m = e.currentTarget.getScreenCTM()
          if (!m) return
          const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(
            m.inverse(),
          )
          set({
            u: clip(+pt.x.toFixed(4), -3.3, 3.3),
            v: clip(-+pt.y.toFixed(4), -3.3, 3.3),
          })
        }}
      >
        <g transform="scale(1,-1)">
          {webbSegments.map((seg) => (
            <polygon
              key={seg.id}
              points={seg.corners.map((p) => p.join(',')).join(' ')}
              fill={seg.id === ray.segment ? '#f2a250' : '#d7bd86'}
              stroke="#f9faf9"
              strokeWidth=".045"
            />
          ))}
          {webbStruts.map((seg) => (
            <polygon
              key={seg.id}
              points={seg.corners.map((p) => p.join(',')).join(' ')}
              fill="#33495a"
            />
          ))}
          <circle
            cx={s.u}
            cy={s.v}
            r=".19"
            fill="#fff"
            stroke="#092a40"
            strokeWidth=".095"
          />
          <circle cx={s.u} cy={s.v} r=".067" fill="#0b526c" />
        </g>
      </svg>
      <div>
        {(['u', 'v'] as const).map((k, i) => (
          <label key={k} className="wb-slider">
            V{i + 2}
            <b>{fmt(s[k], 4)} m</b>
            <input
              value={s[k]}
              min="-3.3"
              max="3.3"
              step="0.0001"
              type="range"
              aria-label={'主镜 V' + (i + 2) + ' 坐标，米'}
              onChange={(e) => set({ [k]: +e.target.value })}
            />
          </label>
        ))}
      </div>
    </div>
  )
}
function RayTable({ ray }: { ray: WebbTrace }) {
  const rows = ray.reflections
  return (
    <div className="wb-raytable">
      <div className="wb-head">
        <h3>每次反射的落点</h3>
        <button
          className="wb-link"
          onClick={() => download('ray', rayCSV(ray))}
        >
          <Download />
          光线 CSV
        </button>
      </div>
      {!rows.length ? (
        <p>该点没有入射到有效主镜表面。移动入瞳选点，或切回 A5 通光示例。</p>
      ) : (
        <table>
          <caption>坐标单位为毫米，入射角相对镜面法线。</caption>
          <thead>
            <tr>
              <th scope="col">表面</th>
              <th>V2</th>
              <th>V3</th>
              <th>V1</th>
              <th>入射角</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={r.mirror}>
                <th scope="row">
                  <span>{i + 1}</span> {names[r.mirror]}
                </th>
                {r.point.map((a, j) => (
                  <td key={j}>{fmt(a * 1000)}</td>
                ))}
                <td>{fmt(angle(r))}°</td>
              </tr>
            ))}
            {ray.exit && (
              <tr>
                <th scope="row">截面</th>
                {ray.exit.map((a, j) => (
                  <td key={j}>{fmt(a * 1000)}</td>
                ))}
                <td>—</td>
              </tr>
            )}
          </tbody>
        </table>
      )}
      {ray.missed && (
        <p>
          光线越过{names[ray.missed]}的示意边界。
          {ray.missPoint && (
            <>
              延长曲面的交点为 (
              {ray.missPoint.map((a) => fmt(a * 1000)).join(', ')}) mm。
            </>
          )}
        </p>
      )}
      <p>
        主镜、次镜和三镜依次采用二次曲面，精跟踪镜取零倾角平面。三镜边界简化为
        728 × 517 mm 矩形，中心在 V3 = +223 mm。V1 = −1.96 m
        的截面只用来比较位置。
      </p>
    </div>
  )
}
export default function Geometric({ s, set }: Bind) {
  const [reset, bump] = useState(0)
  const f = fieldInfo(s.field)
  const field = useMemo(
    () => (s.spot ? f.corners[s.spot - 1] : f.ref),
    [s.field, s.spot],
  )
  const ray = useMemo(
    () => traceWebb({ field, point: [s.u, s.v] }),
    [field, s.u, s.v],
  )
  const group = useMemo(() => sampleWebb(field), [field])
  const props = { ray, rays: group.rays, s, reset }
  const n = webbSegments.findIndex((seg) => seg.id === ray.segment) + 1
  const first = { u: start.u, v: start.v, field: start.field, spot: 0 }
  return (
    <>
      <div className="wb-work wb-geo">
        <div className="wb-bench wb-chamber">
          <div className="wb-toolbar">
            <div className="wb-strip">
              {(Object.keys(options) as State['camera'][]).map((camera) => (
                <button
                  key={camera}
                  aria-pressed={camera === s.camera}
                  onClick={() => {
                    set({ camera })
                    bump((i) => i + 1)
                  }}
                >
                  {options[camera]}
                </button>
              ))}
            </div>
            {s.camera !== 'side' && (
              <button
                className="wb-icon"
                aria-label="恢复三维视角"
                title="恢复三维视角"
                onClick={() => bump((i) => i + 1)}
              >
                <RotateCcw />
              </button>
            )}
          </div>
          <div className="wb-canvas">
            {s.camera === 'side' ? (
              <SidePath {...props} />
            ) : (
              <Suspense fallback={<SidePath {...props} />}>
                <Scene {...props} />
              </Suspense>
            )}
          </div>
          <div className="wb-trace-label">
            <b>
              {ray.segment ?? '空区'} ·{' '}
              {ray.missed ? names[ray.missed] + '越界' : outcomes[ray.status]}
            </b>
            <label>
              <input
                type="checkbox"
                checked={s.beam}
                onChange={(e) => set({ beam: e.target.checked })}
              />
              参考光线　{group.counts.pass} / 36 通过
            </label>
          </div>
        </div>
        <aside className="wb-tune">
          <label className="wb-select">
            天空方向
            <select
              value={s.field}
              onChange={(e) =>
                set({ field: e.target.value as State['field'], spot: 0 })
              }
            >
              {fields.map((field) => (
                <option key={field} value={field}>
                  {field === 'AXIS'
                    ? 'V1 轴向'
                    : field === 'ALL'
                      ? 'ALL · 模块之间'
                      : field +
                        ' · ' +
                        (fieldInfo(field).channel === 'SW' ? '短波' : '长波')}
                </option>
              ))}
            </select>
          </label>
          {!!f.corners.length && (
            <div className="wb-strip">
              {[0, 1, 2, 3, 4].map((spot) => (
                <button
                  key={spot}
                  aria-pressed={spot === s.spot}
                  onClick={() => set({ spot })}
                >
                  {spot ? '角 ' + spot : '参考点'}
                </button>
              ))}
            </div>
          )}
          <p>
            V2 {fmt(field[0])}″　V3 {fmt(field[1])}″<br />
            {s.field === 'ALL'
              ? '即使全部通过，模块间也没有探测器。'
              : s.field === 'AXIS'
                ? '这个场角离开了 NIRCam 的视场。'
                : 'NIRCam 的 ' + s.field + ' 表示探测器，和镜片编号无关。'}
          </p>
          <p className="wb-minihead">选取主镜落点</p>
          <PupilPoint s={s} set={set} ray={ray} />
          <div className="wb-examples">
            <button onClick={() => set(first)}>A5 通光</button>
            <button onClick={() => set({ ...first, u: 0 })}>支架挡光</button>
            <button onClick={() => set({ ...first, u: 0, v: 0 })}>
              中央开口
            </button>
            <button
              onClick={() => set({ ...first, field: 'AXIS', camera: 'rear' })}
            >
              错过三镜
            </button>
          </div>
          {n > 0 && (
            <button
              className="wb-link"
              onClick={() => set({ view: 'pupil', id: n, map: 'change' })}
            >
              看 {ray.segment} 的在轨波前
              <ArrowRight />
            </button>
          )}
        </aside>
      </div>
      <p className="wb-caption">
        {s.camera === 'side'
          ? '沿 V2 方向投影，曲线表示母曲面的轴截面，离轴交点投影可能偏离曲线。'
          : '拖动旋转，双指或滚轮缩放。只展示光学系统，省略遮光筒和其余舱段。'}{' '}
        青色代表选中光路，橙色为每片中心沿 V2 左右各移 0.22 m
        的参考光线。虚线延伸到曲面外的假想交点。
      </p>
      <div className="wb-notes">
        <RayTable ray={ray} />
        <div>
          <h3>在截面上量一角秒</h3>
          <p>
            取 A5 与 B5 的参考方向，间隔 {fmt(scale.separationArcsec, 3)}
            ″。分别求 36 条光线的等权落点中心，两点相距{' '}
            {fmt(scale.distanceMm, 3)} mm。相除得到{' '}
            <b>{fmt(scale.sectionMmPerArcsec, 6)} mm/角秒</b>，比按 131.4 m
            名义焦距得到的值高 {fmt(scale.fractionalDifference * 100, 3)}%。
          </p>
          <p>
            独立地把论文表 2 的曲面按近轴近似展开，可得{' '}
            {fmt(webbParaxial.final.eflM, 3)} m，比名义焦距高{' '}
            {fmt(100 * webbParaxial.fractionalDifference)}
            %。两次检查的基准不同。模型没有仪器内光路和弯曲像面，不能据此标定相机。
          </p>
          <p>
            显示的光束只取有限条样线。入射光在到达主镜前按固定的二维支架投影判断遮挡，画面中的结构件不参与碰撞检测。
          </p>
        </div>
      </div>
      <details className="wb-method">
        <summary>为什么同一面主镜会有几个面积？</summary>
        <p>
          STPSF 十八片投影多边形合计 {fmt(webbProjected.primaryM2, 4)}{' '}
          m²，减去支架重叠面积 {fmt(webbProjected.supportM2, 4)} m² 后为{' '}
          {fmt(webbProjected.unmaskedM2, 4)} m²。把 6.6 m 正方形分成 256²
          格按中心采样，会得到 {fmt(group.grid.projectedM2, 4)}{' '}
          m²，细缝和支架不一定能被采到。
        </p>
        <p>
          STScI 给出的无遮挡面积为 25.4
          m²。几何投影、用于反演的采样掩膜、仪器测光采用的有效收集面积定义各异。这里只跟踪几何方向，未加入透过率、反射率和衍射。另两页星像由实测波前单独计算。
        </p>
      </details>
    </>
  )
}
